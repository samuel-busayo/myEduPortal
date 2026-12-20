import React from "react";
import { NextResponse } from "next/server";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { decryptPassword } from "@/lib/password-vault";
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
        const [school, allTeachers] = await Promise.all([
            prisma.school.findUnique({
                where: { id: schoolId },
                select: {
                    name: true,
                    campusName: true,
                    themePrimary: true,
                    group: { select: { name: true, themePrimary: true } },
                },
            }),
            prisma.teacherProfile.findMany({
                where: { user: { schoolId } },
                include: {
                    user: {
                        select: {
                            name: true,
                            email: true,
                            mustChangePassword: true,
                            encryptedPassword: true,
                        },
                    },
                    subjectAssignments: {
                        include: {
                            subject: { select: { name: true } },
                            class: { select: { id: true, name: true } },
                            classArm: { select: { id: true, name: true } },
                        },
                    },
                    classTeacherRoles: {
                        include: {
                            class: { select: { id: true, name: true } },
                            classArm: { select: { id: true, name: true } },
                        },
                    },
                },
                orderBy: { user: { name: "asc" } },
            }),
        ]);

        const q = typeof body?.q === "string" ? body.q.trim().toLowerCase() : "";
        const roleFilter = typeof body?.role === "string" ? body.role : "ALL";
        const classIdFilter = typeof body?.classId === "string" ? body.classId : "ALL";
        const subjectFilter = typeof body?.subject === "string" ? body.subject : "ALL";

        const filtered = allTeachers.filter((t) => {
            const classRoles = t.classTeacherRoles || [];
            const subjects = t.subjectAssignments || [];
            if (roleFilter === "CLASS" && classRoles.length === 0) return false;
            if (roleFilter === "SUBJECT" && subjects.length === 0) return false;
            if (roleFilter === "UNASSIGNED" && (classRoles.length > 0 || subjects.length > 0)) {
                return false;
            }
            if (classIdFilter !== "ALL") {
                const matchesClass =
                    classRoles.some((r) => r.class?.id === classIdFilter) ||
                    subjects.some((s) => s.class?.id === classIdFilter);
                if (!matchesClass) return false;
            }
            if (subjectFilter !== "ALL") {
                if (!subjects.some((s) => s.subject?.name === subjectFilter)) return false;
            }
            if (q) {
                const subText = subjects
                    .map((s) => `${s.subject?.name || ""} ${s.class?.name || ""} ${s.classArm?.name || ""}`)
                    .join(" ");
                const roleText = classRoles
                    .map((r) => `${r.class?.name || ""} ${r.classArm?.name || ""}`)
                    .join(" ");
                const haystack = `${t.user?.name || ""} ${t.user?.email || ""} ${t.phone || ""} ${subText} ${roleText}`.toLowerCase();
                if (!haystack.includes(q)) return false;
            }
            return true;
        });

        const schoolName = school?.campusName
            ? `${school.group?.name || school.name} — ${school.campusName}`
            : school?.name || "School Portal";
        const themePrimary = school?.themePrimary || school?.group?.themePrimary || "#141f52";

        const [{ renderToBuffer }, { TeacherRosterPdfDoc }] = await Promise.all([
            import("@react-pdf/renderer"),
            import("@/lib/pdf-export-templates"),
        ]);

        const rows = filtered.map((t) => {
            const firstInit = (t.firstName || "t").trim().charAt(0).toLowerCase() || "t";
            const lastClean = (t.lastName || "staff").trim().toLowerCase().replace(/\s+/g, "");
            const decryptedTemp =
                t.user?.mustChangePassword && t.user?.encryptedPassword
                    ? decryptPassword(t.user.encryptedPassword)
                    : null;
            const defaultPassword = decryptedTemp || `${firstInit}.${lastClean}`;

            const uniqueSubjects = Array.from(
                new Set(
                    (t.subjectAssignments || []).map(
                        (s) =>
                            `${s.subject?.name || "?"} (${s.class?.name || "?"}${
                                s.classArm?.name ? ` ${s.classArm.name}` : ""
                            })`
                    )
                )
            );
            const roleText =
                (t.classTeacherRoles || []).length > 0
                    ? t.classTeacherRoles
                          .map((r) => `${r.class?.name || "?"}${r.classArm?.name ? ` ${r.classArm.name}` : ""}`)
                          .join(", ")
                    : "—";

            return {
                firstName: t.firstName,
                lastName: t.lastName,
                fullName: t.user?.name || `${t.firstName} ${t.lastName}`.trim(),
                gender: t.gender || "N/A",
                phone: t.phone || "N/A",
                subjectsText: uniqueSubjects.length > 0 ? uniqueSubjects.join(", ") : "None",
                classRoleText: roleText,
                email: t.user?.email || "N/A",
                defaultPassword,
            };
        });

        const buffer = await renderToBuffer(
            React.createElement(TeacherRosterPdfDoc, {
                schoolName,
                themePrimary,
                teachers: rows,
            }) as any
        );

        const dateStr = new Date().toLocaleDateString().replace(/\//g, "-");
        const safeName = `${schoolName.replace(/[^a-zA-Z0-9._-]/g, "_")}_Staff_Roster_${dateStr}.pdf`;

        await recordAuditLog({
            schoolId,
            groupId: auth.context.user.groupId,
            actorUserId: auth.context.user.id,
            actorName: auth.context.user.name,
            actorEmail: auth.context.user.email,
            actorRole: auth.context.user.role,
            action: "EXPORT_TEACHERS_PDF",
            resourceType: "TEACHER_ROSTER",
            ...extractRequestMeta(req),
            metadata: {
                count: rows.length,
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
        console.error("[export/teachers-pdf POST] Error:", error);
        return portalJson({ error: "Failed to generate staff directory PDF" }, { status: 500 });
    }
}

