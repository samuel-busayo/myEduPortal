import { prisma as db } from "@/lib/db";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    const auth = await authenticatePortalApiRequest(req, ["TEACHER"]);
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    const teacherUserId = auth.context.user.id;
    const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
    if (!schoolId) {
        return portalJson({ error: "No school context found" }, { status: 400 });
    }

    // Get active session and term
    const [activeSession, activeTerm] = await Promise.all([
        db.academicSession.findFirst({ where: { schoolId, isActive: true } }),
        db.academicTerm.findFirst({ where: { schoolId, isActive: true } })
    ]);

    if (!activeSession || !activeTerm) {
        return portalJson({ error: "No active session or term found" }, { status: 400 });
    }

    // Find the teacher's active class teacher assignment (respecting multi-class switcher & All-Arms assignments)
    const { active: role } = await resolveActiveClassTeacher(
        teacherUserId,
        auth.context.requestedActiveClassId
    );

    if (!role) {
        return portalJson({
            isClassTeacher: false,
            message: "You are not assigned as a Class Teacher to any class arm."
        });
    }

    if (!role.class) {
        return portalJson({
            isClassTeacher: false,
            message: "Class assignment is incomplete. Contact Admin."
        });
    }

    const classId = role.classId;
    const classArmId: string | null = role.classArmId ?? null;
    const classArm = role.classArm as any;
    const className = classArm
        ? `${role.class.name || "Class"} ${classArm.name || ""}`.trim()
        : `${role.class.name || "Class"} (All Arms)`.trim();

    // Fetch all subjects for this class
    const classSubjects = await db.subject.findMany({
        where: { classId },
        orderBy: { name: "asc" }
    });

    // Fetch all score submissions for this class arm + term + session
    const submissions = await db.scoreSubmission.findMany({
        where: {
            classId,
            classArmId: classArmId || undefined,
            termId: activeTerm.id,
            sessionId: activeSession.id
        },
        include: {
            teacher: { include: { user: { select: { name: true } } } },
            subject: true
        }
    });

    // Fetch the termly batch submission status (class-level)
    // classArmId is nullable — use findFirst to avoid Prisma null-in-unique-where error
    const termlyBatch = await db.termlyReportSubmission.findFirst({
        where: {
            classId,
            classArmId: classArmId ?? null,
            termId: activeTerm.id,
            sessionId: activeSession.id,
            schoolId
        }
    });

    // Build the subject-level completion matrix
    const matrix = classSubjects.map(subject => {
        const sub = submissions.find(s => s.subjectId === subject.id);
        return {
            subjectId: subject.id,
            subjectName: subject.name,
            status: sub ? sub.status : "NOT_SUBMITTED",
            teacherName: sub?.teacher?.user?.name || "Unassigned",
            lastUpdated: sub?.updatedAt ?? null
        };
    });

    const stats = {
        total: matrix.length,
        submitted: matrix.filter(m => m.status === "PENDING" || m.status === "APPROVED").length,
        approved: matrix.filter(m => m.status === "APPROVED").length,
        notSubmitted: matrix.filter(m => m.status === "NOT_SUBMITTED").length
    };

    return portalJson({
        isClassTeacher: true,
        className,
        classId,
        classArmId,
        activeTermName: activeTerm.name,
        activeSessionName: activeSession.name,
        matrix,
        termlyStatus: termlyBatch?.status || "DRAFT",
        stats
    });
}

export async function POST(req: Request) {
    const auth = await authenticatePortalApiRequest(req, ["TEACHER"]);
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    const teacherUserId = auth.context.user.id;
    const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
    if (!schoolId) {
        return portalJson({ error: "No school context found" }, { status: 400 });
    }
    const { classId, classArmId } = await req.json();

    if (!classId) {
        return portalJson({ error: "classId is required" }, { status: 400 });
    }

    // Verify teacher is a class teacher for this class arm
    const teacherProfile = await db.teacherProfile.findFirst({
        where: {
            userId: teacherUserId,
            classTeacherRoles: {
                some: { classId, classArmId: classArmId || null }
            }
        }
    });

    if (!teacherProfile) {
        return portalJson({ error: "Unauthorized: Not your class" }, { status: 403 });
    }

    const [activeSession, activeTerm] = await Promise.all([
        db.academicSession.findFirst({ where: { schoolId, isActive: true } }),
        db.academicTerm.findFirst({ where: { schoolId, isActive: true } })
    ]);

    if (!activeSession || !activeTerm) {
        return portalJson({ error: "No active session or term found" }, { status: 400 });
    }

    // Upsert the termly batch submission as SUBMITTED
    // classArmId is nullable — use findFirst + create/update to avoid Prisma null-in-unique-where error
    const normalizedArmId: string | null = classArmId || null;
    const existingBatch = await db.termlyReportSubmission.findFirst({
        where: {
            classId,
            classArmId: normalizedArmId,
            termId: activeTerm.id,
            sessionId: activeSession.id,
            schoolId,
        },
    });
    const submission = existingBatch
        ? await db.termlyReportSubmission.update({
            where: { id: existingBatch.id },
            data: { status: "SUBMITTED", updatedAt: new Date() },
        })
        : await db.termlyReportSubmission.create({
            data: {
                classId,
                classArmId: normalizedArmId,
                termId: activeTerm.id,
                sessionId: activeSession.id,
                schoolId,
                status: "SUBMITTED",
            },
        });

    return portalJson({ success: true, submission });
}
