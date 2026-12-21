import { prisma, SAFE_QUESTION_FOR_STUDENT_SELECT } from "@/lib/db";
import {
    attachAnswerPresenceFlags,
    LIGHTWEIGHT_ANSWER_SELECT,
} from "@/lib/cbt-results-query";
import { deduplicateOpenAnswerAttachment } from "@/lib/cbt-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import {
    getAssessmentWindowState,
    resolveDefaultAcademicWindow,
} from "@/lib/cbt-category";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["STUDENT"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const userId = auth.context.user.id;
        const { searchParams } = new URL(req.url);
        const submissionId = searchParams.get("submissionId");

        const student = await prisma.studentProfile.findUnique({
            where: { userId },
            select: {
                id: true,
                schoolId: true,
                classId: true,
                classArmId: true,
                subjectExclusions: { select: { subjectId: true } },
            },
        });
        if (!student) {
            return portalJson({ error: "Student profile not found" }, { status: 404 });
        }

        // On-demand detail script loader for CBE / CBP answer review
        if (submissionId) {
            const sub = await prisma.examSubmission.findFirst({
                where: { id: submissionId, studentId: student.id },
                include: {
                    exam: {
                        include: {
                            subject: { select: { name: true } },
                            class: { select: { name: true } },
                            questions: {
                                select: SAFE_QUESTION_FOR_STUDENT_SELECT,
                                orderBy: { orderIndex: "asc" },
                            },
                        },
                    },
                    answers: {
                        include: {
                            question: {
                                select: {
                                    id: true,
                                    body: true,
                                    questionType: true,
                                    scoreValue: true,
                                    filePrompt: true,
                                    orderIndex: true,
                                },
                            },
                            selectedOption: {
                                select: { id: true, label: true, body: true },
                            },
                        },
                        orderBy: { question: { orderIndex: "asc" } },
                    },
                },
            });

            if (!sub) {
                return portalJson({ error: "Submission not found" }, { status: 404 });
            }

            const answers = sub.answers.map((a) => {
                const dedup = deduplicateOpenAnswerAttachment(a.openAnswer, a.fileUploadUrl);
                return {
                    ...a,
                    openAnswer: dedup.cleanedOpenAnswer,
                    fileUploadUrl: a.fileUploadUrl || (dedup.extractedDataUrl ? "inline-available" : null),
                    fileUploadName: a.fileUploadName || dedup.extractedFileName || null,
                    hasOpenAnswer: Boolean(dedup.cleanedOpenAnswer),
                    hasFileUpload: Boolean(a.fileUploadUrl || dedup.extractedDataUrl || a.fileUploadName),
                };
            });

            return portalJson({ submission: { ...sub, answers } });
        }

        const now = new Date();
        const excludedIds = new Set(student.subjectExclusions.map((e) => e.subjectId));

        const classWideArmConditions: any[] = [
            { classArmId: null, targetArmIds: { isEmpty: true } },
            { classArmId: null, targetArmIds: { equals: [] } },
        ];
        const armFilter = student.classArmId
            ? {
                  OR: [
                      { classArmId: student.classArmId },
                      { targetArmIds: { has: student.classArmId } },
                      ...classWideArmConditions,
                  ],
              }
            : { OR: classWideArmConditions };

        const [examsRaw, rawSubmissions, sessions] = await Promise.all([
            prisma.exam.findMany({
                where: {
                    schoolId: student.schoolId,
                    classId: student.classId,
                    ...armFilter,
                    status: { in: ["PUBLISHED", "ACTIVE", "CLOSED"] },
                },
                include: {
                    subject: { select: { id: true, name: true } },
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    _count: { select: { questions: true } },
                },
                orderBy: { startAt: "asc" },
            }),
            prisma.examSubmission.findMany({
                where: {
                    studentId: student.id,
                    OR: [{ syncStatus: "SYNCED" }, { rejectionReason: { not: null } }],
                },
                include: {
                    exam: {
                        include: {
                            subject: { select: { name: true } },
                            class: { select: { name: true } },
                            questions: {
                                select: SAFE_QUESTION_FOR_STUDENT_SELECT,
                                orderBy: { orderIndex: "asc" },
                            },
                        },
                    },
                    answers: {
                        select: LIGHTWEIGHT_ANSWER_SELECT,
                        orderBy: { question: { orderIndex: "asc" } },
                    },
                },
                orderBy: { submittedAt: "desc" },
            }),
            prisma.academicSession.findMany({
                where: { schoolId: student.schoolId },
                include: {
                    terms: {
                        orderBy: { startDate: "asc" },
                    },
                },
                orderBy: { startDate: "desc" },
            }),
        ]);

        const submissions = await attachAnswerPresenceFlags(rawSubmissions);
        const submissionMap = new Map(submissions.map((s) => [s.examId, s]));

        const nowMs = now.getTime();
        const examsWithStatus = examsRaw
            .filter((ex) => !excludedIds.has(ex.subjectId))
            .map((ex) => {
                const win = getAssessmentWindowState(ex, nowMs);
                return {
                    ...ex,
                    submission: submissionMap.get(ex.id) || null,
                    isUpcoming: win.isUpcoming,
                    isActive: win.isLive,
                    isClosed: win.isClosed,
                };
            });

        const assignments = examsWithStatus.filter((ex) =>
            (ex.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT")
        );
        const testExams = examsWithStatus.filter(
            (ex) => !(ex.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT")
        );

        const win = resolveDefaultAcademicWindow(sessions);

        return portalJson({
            assignments,
            testExams,
            submissions,
            sessions,
            activeSessionId: win.activeSessionId,
            activeTermId: win.activeTermId,
        });
    } catch (error) {
        console.error("[portal/student/assessments GET] Error:", error);
        return portalJson({ error: "Failed to load student assessments" }, { status: 500 });
    }
}

