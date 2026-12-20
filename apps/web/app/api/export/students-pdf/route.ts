import React from "react";
import { NextResponse } from "next/server";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const auth = await requireCampusPortalAuth(
            req,
            ["ADMIN", "DIRECTOR", "SUPERADMIN"],
            body?.campusId
        );
        if (!auth.ok) return auth.response;
        const denied = checkApiAdminScope(auth.context.user, ["USERS_MANAGE", "COMPLIANCE_EXPORT"]);
        if (denied) return denied;

        const schoolId = auth.schoolId;
        const where: any = { schoolId };

        const q = typeof body?.q === "string" ? body.q.trim() : "";
        if (q) {
            where.OR = [
                { firstName: { contains: q, mode: "insensitive" } },
                { lastName: { contains: q, mode: "insensitive" } },
                { middleName: { contains: q, mode: "insensitive" } },
                { admissionNumber: { contains: q, mode: "insensitive" } },
                { parentName: { contains: q, mode: "insensitive" } },
            ];
        }
        if (body?.classId && body.classId !== "ALL") where.classId = String(body.classId);
        if (body?.classArmId && body.classArmId !== "ALL") where.classArmId = String(body.classArmId);
        if (body?.gender && body.gender !== "ALL") where.gender = String(body.gender);
        if (body?.status && body.status !== "ALL") where.status = String(body.status);

        const [school, students] = await Promise.all([
            prisma.school.findUnique({
                where: { id: schoolId },
                select: {
                    name: true,
                    campusName: true,
                    themePrimary: true,
                    group: { select: { name: true, themePrimary: true } },
                },
            }),
            prisma.studentProfile.findMany({
                where,
                select: {
                    admissionNumber: true,
                    firstName: true,
                    lastName: true,
                    middleName: true,
                    gender: true,
                    dateOfBirth: true,
                    parentPhone: true,
                    user: { select: { email: true } },
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                },
                orderBy: [{ class: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
            }),
        ]);

        const schoolName = school?.campusName
            ? `${school.group?.name || school.name} — ${school.campusName}`
            : school?.name || "School Portal";
        const themePrimary = school?.themePrimary || school?.group?.themePrimary || "#141f52";

        const [{ renderToBuffer }, { StudentRosterPdfDoc }] = await Promise.all([
            import("@react-pdf/renderer"),
            import("@/lib/pdf-export-templates"),
        ]);

        const buffer = await renderToBuffer(
            React.createElement(StudentRosterPdfDoc, {
                schoolName,
                themePrimary,
                students: students.map((s) => ({
                    admissionNumber: s.admissionNumber,
                    firstName: s.firstName,
                    lastName: s.lastName,
                    middleName: s.middleName,
                    gender: s.gender,
                    dateOfBirth: s.dateOfBirth,
                    parentPhone: s.parentPhone,
                    email: s.user?.email || null,
                    className: s.class?.name || "Unassigned",
                    armName: s.classArm?.name || null,
                })),
            }) as any
        );

        const dateStr = new Date().toLocaleDateString().replace(/\//g, "-");
        const safeName = `${schoolName.replace(/[^a-zA-Z0-9._-]/g, "_")}_Full_Roster_${dateStr}.pdf`;

        await recordAuditLog({
            schoolId,
            groupId: auth.context.user.groupId,
            actorUserId: auth.context.user.id,
            actorName: auth.context.user.name,
            actorEmail: auth.context.user.email,
            actorRole: auth.context.user.role,
            action: "EXPORT_STUDENTS_PDF",
            resourceType: "STUDENT_ROSTER",
            ...extractRequestMeta(req),
            metadata: {
                count: students.length,
                classId: body?.classId || "ALL",
                status: body?.status || "ALL",
                filename: safeName,
            },
        });

        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                ...PORTAL_CORS_HEADERS,
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${safeName}"`,
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        console.error("[export/students-pdf POST] Error:", error);
        return portalJson({ error: "Failed to generate student directory PDF" }, { status: 500 });
    }
}

