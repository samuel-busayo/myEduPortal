import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveTenant, getTenantInfo } from "@/lib/tenant";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

function maskNamePart(raw?: string | null): string {
    const clean = String(raw || "").trim();
    if (!clean) return "";
    if (clean.length <= 1) return `${clean}*`;
    return `${clean[0]}${"*".repeat(Math.min(Math.max(clean.length - 1, 2), 5))}`;
}

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const admissionNumber = searchParams.get("admissionNumber");
        const subdomain = searchParams.get("subdomain");

        if (!admissionNumber || !subdomain) {
            return NextResponse.json({ error: "Missing required query parameters." }, { status: 400 });
        }

        const tenant = await resolveTenant(subdomain);
        const info = getTenantInfo(tenant);
        if (!info || info.status !== "ACTIVE") {
            return NextResponse.json({ error: "School portal not found." }, { status: 404 });
        }

        const schoolIds = info.campuses.map((c) => c.id);

        // Allow unmasked student preview only for signed-in Parent/Admin/Director/SuperAdmin
        // belonging to the resolved institution; public signup receives masked initials only.
        let isAuthorizedForSchool = false;
        const session = await getServerSession(authOptions);
        const sessionUser = session?.user as
            | { id?: string; role?: string; schoolId?: string | null; groupId?: string | null }
            | undefined;

        if (sessionUser?.role && ["PARENT", "ADMIN", "DIRECTOR", "SUPERADMIN"].includes(sessionUser.role)) {
            if (sessionUser.role === "SUPERADMIN") {
                isAuthorizedForSchool = true;
            } else if (sessionUser.role === "DIRECTOR") {
                isAuthorizedForSchool = sessionUser.groupId === info.id;
            } else if (sessionUser.schoolId && schoolIds.includes(sessionUser.schoolId)) {
                isAuthorizedForSchool = true;
            }
        }

        if (!isAuthorizedForSchool) {
            const bearerAuth = await authenticatePortalApiRequest(req, [
                "PARENT",
                "ADMIN",
                "DIRECTOR",
                "SUPERADMIN",
            ]);
            if (bearerAuth.ok) {
                const u = bearerAuth.context.user;
                if (u.role === "SUPERADMIN") {
                    isAuthorizedForSchool = true;
                } else if (u.role === "DIRECTOR") {
                    isAuthorizedForSchool = u.groupId === info.id;
                } else if (u.schoolId && schoolIds.includes(u.schoolId)) {
                    isAuthorizedForSchool = true;
                }
            }
        }

        const student = await prisma.studentProfile.findFirst({
            where: {
                admissionNumber: { equals: admissionNumber.trim(), mode: "insensitive" },
                schoolId: { in: schoolIds },
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                parentId: true,
                schoolId: true,
            },
        });

        if (!student) {
            return NextResponse.json({ error: "Student not found in this school." }, { status: 404 });
        }

        if (!isAuthorizedForSchool) {
            return NextResponse.json({
                id: student.id,
                firstName: maskNamePart(student.firstName),
                lastName: maskNamePart(student.lastName),
                middleName: null,
                admissionNumber: student.admissionNumber,
                parentId: student.parentId ? "LINKED" : null,
                schoolId: student.schoolId,
                masked: true,
            });
        }

        return NextResponse.json(student);
    } catch (error) {
        console.error("Resolve Student API Error:", error);
        return NextResponse.json({ error: "Internal server error." }, { status: 500 });
    }
}
