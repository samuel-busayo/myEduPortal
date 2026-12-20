import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { canUserManageLessonNotesAsAdmin } from "@/lib/lesson-notes/access";
import { getLessonNoteWorkspace } from "@/lib/lesson-notes/service";
import {
    PORTAL_CORS_HEADERS,
    portalJson,
    portalOptionsResponse,
} from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

export async function GET(req: NextRequest) {
    try {
        const { searchParams } = new URL(req.url);
        const campusId = searchParams.get("campusId") || undefined;
        const auth = await authenticatePortalApiRequest(
            req,
            ["ADMIN", "DIRECTOR", "SUPERADMIN"],
            campusId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No active campus selected" }, { status: 400 }, req);
        }

        if (!canUserManageLessonNotesAsAdmin(auth.context.user)) {
            return portalJson(
                { error: "Academics & Exams scope required to export compliance matrix" },
                { status: 403 },
                req
            );
        }

        const workspace = await getLessonNoteWorkspace({
            schoolId,
            user: auth.context.user,
            filters: {
                sessionId: searchParams.get("sessionId") || undefined,
                termId: searchParams.get("termId") || undefined,
                departmentId: searchParams.get("departmentId") || undefined,
            },
        });

        const weeks = workspace.settings.defaultWeeksPerTerm || 12;
        const sheetRows = workspace.complianceByTeacher.map((row) => {
            const record: Record<string, string | number> = {
                Teacher: row.teacherName,
                Email: row.email,
                "Assigned Slots": row.assignedSubjectCount,
                "Expected Term Notes": row.expected,
                Prepared: row.prepared,
                Submitted: row.submitted,
                Approved: row.approved,
                Returned: row.returned,
                Outstanding: row.outstanding,
                "Compliance %": `${row.compliancePct}%`,
            };
            for (let i = 0; i < weeks; i++) {
                record[`Wk ${i + 1}`] = row.weekStatuses[i] || "MISSING";
            }
            return record;
        });

        const deptRows = workspace.departments.map((d) => {
            const deptNotes = workspace.notes.filter((n) => n.departmentId === d.id);
            return {
                Department: d.name,
                HOD: d.hodTeacherName || "Unassigned",
                Subjects: d.subjectCount,
                "Prepared Notes": deptNotes.length,
                "Pending HOD": deptNotes.filter((n) => n.status === "SUBMITTED_HOD").length,
                "Pending Principal": deptNotes.filter((n) => n.status === "SUBMITTED_ADMIN").length,
                Approved: deptNotes.filter((n) => n.status === "APPROVED").length,
                Returned: deptNotes.filter((n) => n.status === "RETURNED").length,
            };
        });

        const wb = XLSX.utils.book_new();
        const wsTeachers = XLSX.utils.json_to_sheet(
            sheetRows.length > 0 ? sheetRows : [{ Teacher: "No teachers found" }]
        );
        XLSX.utils.book_append_sheet(wb, wsTeachers, "Teacher Compliance");

        const wsDepts = XLSX.utils.json_to_sheet(
            deptRows.length > 0 ? deptRows : [{ Department: "No departments configured" }]
        );
        XLSX.utils.book_append_sheet(wb, wsDepts, "Departments");

        const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
        const filename = `LessonNote_Compliance_${new Date().toISOString().slice(0, 10)}.xlsx`;

        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                ...PORTAL_CORS_HEADERS,
                "Content-Type":
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                "Content-Disposition": `attachment; filename="${filename}"`,
                "Content-Length": String(buffer.byteLength),
            },
        });
    } catch (err: any) {
        console.error("[lesson-note-compliance GET] Error:", err);
        return portalJson(
            { error: err?.message || "Failed to generate compliance export" },
            { status: 500 },
            req
        );
    }
}

