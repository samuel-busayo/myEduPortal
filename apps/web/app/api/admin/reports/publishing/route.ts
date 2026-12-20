import { prisma as db } from "@/lib/db";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const auth = await authenticatePortalApiRequest(
        req,
        ["ADMIN", "DIRECTOR", "SUPERADMIN"],
        searchParams.get("campusId") || searchParams.get("schoolId") || undefined
    );
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }
    const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
    if (denied) return denied;

    const schoolId = auth.context.activeSchoolId;
    if (!schoolId) {
        return portalJson({ error: "Campus schoolId is required" }, { status: 400 });
    }

    // Fetch all termly submissions for the school
    const submissions = await db.termlyReportSubmission.findMany({
        where: { schoolId },
        include: {
            class: true,
            classArm: true,
            term: true,
            session: true
        },
        orderBy: { updatedAt: 'desc' } as any
    });

    return portalJson(submissions);
}

export async function POST(req: Request) {
    const body = await req.json();
    const { submissionId, status, campusId } = body || {};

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

    const schoolId = auth.context.activeSchoolId;
    if (!schoolId) {
        return portalJson({ error: "Campus schoolId is required" }, { status: 400 });
    }

    const submission = await db.termlyReportSubmission.findUnique({
        where: { id: submissionId },
        include: { class: true, classArm: true }
    });

    if (!submission || submission.schoolId !== schoolId) {
        return portalJson({ error: "Not Found" }, { status: 404 });
    }

    // Update the submission status
    const updated = await db.termlyReportSubmission.update({
        where: { id: submissionId },
        data: { status }
    });

    // If PUBLISHED, update all students' individual status in this class/arm
    if (status === "PUBLISHED") {
        const students = await db.studentProfile.findMany({
            where: {
                classId: submission.classId,
                ...(submission.classArmId ? { classArmId: submission.classArmId } : {}),
                schoolId
            }
        });

        // Upsert individual report status for each student
        const tasks = students.map(student =>
            db.studentReportStatus.upsert({
                where: {
                    studentId_termId_sessionId: {
                        studentId: student.id,
                        termId: submission.termId,
                        sessionId: submission.sessionId
                    }
                },
                create: {
                    studentId: student.id,
                    schoolId,
                    termId: submission.termId,
                    sessionId: submission.sessionId,
                    isPublished: true
                },
                update: {
                    isPublished: true
                }
            })
        );

        await Promise.all(tasks);
    }

    return portalJson(updated);
}
