import { prisma as db } from "@/lib/db";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { studentId, termId, sessionId, isPublished, campusId } = body || {};

        const auth = await authenticatePortalApiRequest(
            req,
            ["ADMIN", "DIRECTOR", "SUPERADMIN"],
            campusId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }
        const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
        if (denied) return denied;

        if (!studentId || !termId || !sessionId) {
            return portalJson({ error: "Missing required fields" }, { status: 400 });
        }

        const student = await db.studentProfile.findFirst({
            where: auth.context.activeSchoolId
                ? { id: studentId, schoolId: auth.context.activeSchoolId }
                : { id: studentId },
            select: { id: true, schoolId: true },
        });
        if (!student) {
            return portalJson({ error: "Student not found in campus" }, { status: 404 });
        }

        const reportStatus = await db.studentReportStatus.upsert({
            where: {
                studentId_termId_sessionId: {
                    studentId,
                    termId,
                    sessionId
                }
            },
            update: {
                isPublished
            },
            create: {
                studentId,
                schoolId: student.schoolId,
                termId,
                sessionId,
                isPublished
            }
        });

        return portalJson(reportStatus);
    } catch (error) {
        console.error("[STUDENT_REPORT_TOGGLE_POST]", error);
        return portalJson({ error: "Internal Error" }, { status: 500 });
    }
}
