import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { sendAdminWelcomeEmail } from "@/lib/email";
import { createOneTimePasswordSetupLink } from "@/lib/password-reset";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const body = await req.json();
        const campusName = String(body?.campusName || "").trim();
        const adminName = String(body?.adminName || "").trim();
        const adminEmail = String(body?.adminEmail || "").trim().toLowerCase();
        const adminPassword = String(body?.adminPassword || "").trim();
        const roleTitle = String(body?.roleTitle || "Campus Administrator").trim();

        if (!campusName || !adminName || !adminEmail || !adminPassword) {
            return portalJson(
                { error: "All required campus and administrator fields must be filled." },
                { status: 400 }
            );
        }

        const directorProfile = await prisma.directorProfile.findUnique({
            where: { userId: auth.context.user.id },
            include: { group: true },
        });
        if (!directorProfile?.group) {
            return portalJson({ error: "Director group not found" }, { status: 404 });
        }

        const group = directorProfile.group;
        const currentCampusCount = await prisma.school.count({
            where: { groupId: group.id, deletedAt: null },
        });

        if (currentCampusCount >= group.maxCampuses) {
            return portalJson(
                {
                    error: `Campus quota reached (${group.maxCampuses}/${group.maxCampuses}). Upgrade via SuperAdmin.`,
                },
                { status: 400 }
            );
        }

        const existingUser = await prisma.user.findUnique({
            where: { email: adminEmail },
            select: { id: true },
        });
        if (existingUser) {
            return portalJson(
                { error: "Administrator email is already registered on the platform." },
                { status: 400 }
            );
        }

        const hashedPassword = await bcrypt.hash(adminPassword, 12);
        const campusSlug = `${group.subdomain}-${campusName
            .toLowerCase()
            .replace(/[^a-z0-9]/g, "")}-${Date.now().toString(36)}`;

        const newCampus = await prisma.$transaction(async (tx) => {
            const school = await tx.school.create({
                data: {
                    name: group.name,
                    campusName,
                    subdomain: campusSlug,
                    groupId: group.id,
                    logoUrl: group.logoUrl,
                    themePrimary: group.themePrimary,
                    themeSecondary: group.themeSecondary,
                    status: "ACTIVE",
                },
            });

            const adminUser = await tx.user.create({
                data: {
                    name: adminName,
                    email: adminEmail,
                    hashedPassword,
                    encryptedPassword: null,
                    mustChangePassword: true,
                    role: "ADMIN",
                    schoolId: school.id,
                },
            });

            await tx.adminProfile.create({
                data: {
                    userId: adminUser.id,
                    schoolId: school.id,
                    roleTitle,
                    isApproved: true,
                },
            });

            return school;
        });

        try {
            const setupLink = await createOneTimePasswordSetupLink(adminEmail);
            await sendAdminWelcomeEmail({
                adminName,
                adminEmail,
                schoolName: `${group.name} (${campusName})`,
                subdomain: group.subdomain,
                onboarderName: auth.context.user.name || "School Director",
                onboarderRole: "Executive Directorate",
                setupLink,
            });
        } catch (emailErr) {
            console.error("[portal/director/campuses POST] email error:", emailErr);
        }

        return portalJson({ success: true, campus: newCampus }, { status: 201 });
    } catch (error) {
        console.error("[portal/director/campuses POST] Error:", error);
        return portalJson({ error: "Failed to provision campus" }, { status: 500 });
    }
}

export async function PATCH(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const directorProfile = await prisma.directorProfile.findUnique({
            where: { userId: auth.context.user.id },
            select: { groupId: true },
        });
        if (!directorProfile) {
            return portalJson({ error: "Director group not found" }, { status: 404 });
        }

        const body = await req.json();
        const action = String(body?.action || "").toUpperCase();

        if (action === "TOGGLE_CAMPUS_STATUS") {
            const campusId = String(body?.campusId || "").trim();
            const campus = await prisma.school.findFirst({
                where: {
                    id: campusId,
                    groupId: directorProfile.groupId,
                    deletedAt: null,
                },
            });
            if (!campus) {
                return portalJson({ error: "Campus not found" }, { status: 404 });
            }
            const nextStatus = campus.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
            const updated = await prisma.school.update({
                where: { id: campus.id },
                data: { status: nextStatus },
                select: { id: true, status: true },
            });
            return portalJson({ success: true, campus: updated });
        }

        if (action === "APPROVE_ADMIN" || action === "SUSPEND_ADMIN") {
            const adminProfileId = String(body?.adminProfileId || "").trim();
            const profile = await prisma.adminProfile.findFirst({
                where: {
                    id: adminProfileId,
                    school: { groupId: directorProfile.groupId },
                },
            });
            if (!profile) {
                return portalJson({ error: "Administrator profile not found" }, { status: 404 });
            }
            const updated = await prisma.adminProfile.update({
                where: { id: profile.id },
                data: { isApproved: action === "APPROVE_ADMIN" },
                select: { id: true, isApproved: true },
            });
            return portalJson({ success: true, adminProfile: updated });
        }

        if (action === "REJECT_ADMIN") {
            const adminProfileId = String(body?.adminProfileId || "").trim();
            const profile = await prisma.adminProfile.findFirst({
                where: {
                    id: adminProfileId,
                    school: { groupId: directorProfile.groupId },
                },
            });
            if (!profile) {
                return portalJson({ error: "Administrator profile not found" }, { status: 404 });
            }
            await prisma.user.delete({
                where: { id: profile.userId },
            });
            return portalJson({ success: true, deletedUserId: profile.userId });
        }

        return portalJson({ error: "Unsupported director campus action" }, { status: 400 });
    } catch (error) {
        console.error("[portal/director/campuses PATCH] Error:", error);
        return portalJson({ error: "Failed to update campus state" }, { status: 500 });
    }
}

