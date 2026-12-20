import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    const auth = await authenticatePortalApiRequest(req, [
        "DIRECTOR",
        "ADMIN",
        "TEACHER",
        "STUDENT",
        "PARENT",
        "SUPERADMIN",
    ]);
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    const user = await prisma.user.findUnique({
        where: { id: auth.context.user.id },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            mustChangePassword: true,
            adminProfile: { select: { roleTitle: true, isApproved: true } },
            school: { select: { id: true, name: true, subdomain: true } },
            directorProfile: {
                select: {
                    group: { select: { id: true, name: true, subdomain: true } },
                },
            },
        },
    });

    if (!user) {
        return portalJson({ error: "Account not found" }, { status: 404 });
    }

    const isDemoLocked =
        user.school?.subdomain === "demo" ||
        user.directorProfile?.group?.subdomain === "demo";

    return portalJson({
        profile: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
            roleTitle: user.adminProfile?.roleTitle || null,
            mustChangePassword: Boolean(user.mustChangePassword),
            isDemoLocked,
        },
    });
}

export async function PATCH(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, [
            "DIRECTOR",
            "ADMIN",
            "TEACHER",
            "STUDENT",
            "PARENT",
            "SUPERADMIN",
        ]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const body = await req.json();
        const name = String(body?.name || "").trim();
        const email = body?.email !== undefined ? String(body.email).trim().toLowerCase() : undefined;
        const password = typeof body?.password === "string" ? body.password.trim() : "";

        if (!name || name.length < 2) {
            return portalJson({ error: "Full name is required (at least 2 characters)." }, { status: 400 });
        }

        const currentUser = await prisma.user.findUnique({
            where: { id: auth.context.user.id },
            include: {
                school: { select: { subdomain: true } },
                directorProfile: { include: { group: { select: { subdomain: true } } } },
                adminProfile: { select: { id: true, roleTitle: true } },
            },
        });

        if (!currentUser) {
            return portalJson({ error: "User account not found." }, { status: 404 });
        }

        if (email && email !== currentUser.email) {
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                return portalJson({ error: "Please provide a valid email address." }, { status: 400 });
            }
            const conflict = await prisma.user.findUnique({
                where: { email },
                select: { id: true },
            });
            if (conflict && conflict.id !== currentUser.id) {
                return portalJson(
                    { error: "That email address is already registered to another account." },
                    { status: 409 }
                );
            }
        }

        const updateData: Record<string, any> = { name };
        if (email) {
            updateData.email = email;
        }

        if (password) {
            if (currentUser.role === "STUDENT") {
                return portalJson(
                    {
                        error: "Student self-service password changes are disabled. Contact your school administrator for PIN help.",
                    },
                    { status: 403 }
                );
            }

            const isDemo =
                currentUser.school?.subdomain === "demo" ||
                currentUser.directorProfile?.group?.subdomain === "demo";
            if (isDemo) {
                return portalJson(
                    { error: "Password changes are disabled on the public Demo account." },
                    { status: 403 }
                );
            }

            if (["ADMIN", "TEACHER", "DIRECTOR", "SUPERADMIN"].includes(currentUser.role)) {
                const isStrong =
                    password.length >= 8 &&
                    /[A-Z]/.test(password) &&
                    /[a-z]/.test(password) &&
                    /[0-9]/.test(password) &&
                    /[^A-Za-z0-9]/.test(password);
                if (!isStrong) {
                    return portalJson(
                        {
                            error: "Staff passwords must be at least 8 characters and include uppercase, lowercase, a number, and a special symbol.",
                        },
                        { status: 400 }
                    );
                }
            } else if (password.length < 6) {
                return portalJson(
                    { error: "Password must be at least 6 characters long." },
                    { status: 400 }
                );
            }

            updateData.hashedPassword = await bcrypt.hash(password, 12);
            // Wipe AES vault copy once user sets a personal password
            updateData.encryptedPassword = null;
            updateData.mustChangePassword = false;
        }

        const updated = await prisma.user.update({
            where: { id: currentUser.id },
            data: updateData,
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                mustChangePassword: true,
            },
        });

        // Security: AdminProfile.roleTitle cannot be self-modified by the account holder
        const updatedRoleTitle: string | null = currentUser.adminProfile?.roleTitle || null;

        return portalJson({
            success: true,
            user: {
                ...updated,
                roleTitle: updatedRoleTitle,
            },
        });
    } catch (error: any) {
        console.error("[portal/profile PATCH] Error:", error);
        return portalJson(
            { error: error?.message || "Failed to update profile." },
            { status: 500 }
        );
    }
}

