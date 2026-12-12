import { randomUUID } from "crypto";
import { prisma } from "@/lib/db";
import { sanitizeIncomingCbtAnswer } from "@/lib/cbt-storage";

export interface IncomingCbtAnswerPayload {
    questionId: string;
    selectedOptionId?: string | null;
    openAnswer?: string | null;
    fileUploadUrl?: string | null;
    fileUploadName?: string | null;
}

export type PersistCbtSubmissionResult =
    | { ok: false; status: 400 | 403 | 404 | 409; error: string; existingId?: string; existingScore?: number | null; existingPercentage?: number | null }
    | {
        ok: true;
        id: string;
        score: number | null;
        maxScore: number;
        percentage: number | null;
        cbtScore: number;
        cbtMaxScore: number;
        cbtPercentage: number;
        practicalMaxScore: number;
        totalMaxScore: number;
        isCbe: boolean;
        grade: string | null;
        status: "SUBMITTED" | "GRADED";
    };

function calculateGradeLabel(pct: number): string {
    if (pct >= 75) return "A";
    if (pct >= 65) return "B";
    if (pct >= 55) return "C";
    if (pct >= 45) return "D";
    if (pct >= 40) return "E";
    return "F";
}

export function classifyAssessmentMode(
    assessmentType: string | null | undefined,
    allowFileUpload: boolean | null | undefined,
    questions: { questionType?: string | null }[]
): { isCbe: boolean; isCbp: boolean; hasPractical: boolean } {
    const rawType = (assessmentType || "CBT").toUpperCase().trim();
    const hasPracticalQ = questions.some(
        (q) => (q.questionType || "").toUpperCase() === "PRACTICAL"
    );
    const hasMcqQ = questions.some(
        (q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL"
    );

    const isCbe =
        rawType.endsWith("_CBE") ||
        rawType === "CBE" ||
        rawType.includes("COMBINED") ||
        (hasPracticalQ && hasMcqQ);
    const isCbp =
        !isCbe &&
        (rawType.endsWith("_CBP") ||
            rawType === "CBP" ||
            rawType.includes("CBP") ||
            rawType.includes("PRACTICAL") ||
            rawType === "ASSIGNMENT" ||
            (rawType.startsWith("ASSIGNMENT") && !rawType.endsWith("_CBT")) ||
            Boolean(allowFileUpload && !rawType.endsWith("_CBT") && rawType !== "CBT") ||
            (hasPracticalQ && !hasMcqQ));

    return { isCbe, isCbp, hasPractical: isCbp || isCbe };
}

/**
 * Deduplicates, offloads practical attachments, auto-grades MCQ items, and persists an
 * ExamSubmission + ExamAnswer batch atomically. Shared by Native Tauri CBT & Web CBT endpoints.
 */
export async function persistAndGradeCbtSubmission(params: {
    submissionId?: string | null;
    examId: string;
    studentId: string;
    answers: IncomingCbtAnswerPayload[];
    submittedAt?: string | null;
    startedAt?: string | null;
    submissionMethod?: string | null;
}): Promise<PersistCbtSubmissionResult> {
    const submissionId = params.submissionId?.trim() || randomUUID();
    const { examId, studentId, answers, submittedAt, startedAt, submissionMethod } = params;

    if (!examId || !studentId) {
        return { ok: false, status: 400, error: "examId and studentId are required." };
    }

    if (params.submissionId) {
        const existingById = await prisma.examSubmission.findUnique({
            where: { id: params.submissionId },
            select: { id: true, score: true, percentage: true },
        });
        if (existingById) {
            return {
                ok: false,
                status: 409,
                error: "Duplicate submission ignored.",
                existingId: existingById.id,
                existingScore: existingById.score,
                existingPercentage: existingById.percentage,
            };
        }
    }

    const existingByPair = await prisma.examSubmission.findUnique({
        where: { examId_studentId: { examId, studentId } },
        select: { id: true, status: true, score: true, percentage: true },
    });
    if (
        existingByPair &&
        (existingByPair.status === "SUBMITTED" || existingByPair.status === "GRADED")
    ) {
        return {
            ok: false,
            status: 409,
            error: "Student already submitted this exam.",
            existingId: existingByPair.id,
            existingScore: existingByPair.score,
            existingPercentage: existingByPair.percentage,
        };
    }

    const [student, exam, questions] = await Promise.all([
        prisma.studentProfile.findUnique({
            where: { id: studentId },
            select: { schoolId: true },
        }),
        prisma.exam.findUnique({
            where: { id: examId },
            select: {
                totalScore: true,
                assessmentType: true,
                allowFileUpload: true,
                startAt: true,
                status: true,
            },
        }),
        prisma.question.findMany({
            where: { examId },
            select: {
                id: true,
                scoreValue: true,
                questionType: true,
                options: {
                    where: { isCorrect: true },
                    select: { id: true, isCorrect: true },
                },
            },
        }),
    ]);

    if (!student) {
        return { ok: false, status: 404, error: "Student not found." };
    }
    if (!exam) {
        return { ok: false, status: 404, error: "Exam not found." };
    }
    if (exam.status === "DRAFT") {
        return { ok: false, status: 403, error: "Assessment is not published." };
    }
    if (exam.startAt && new Date(exam.startAt).getTime() - 60_000 > Date.now()) {
        return {
            ok: false,
            status: 403,
            error: "This assessment has not reached its scheduled start time yet.",
        };
    }

    const { isCbe, isCbp, hasPractical } = classifyAssessmentMode(
        exam.assessmentType,
        exam.allowFileUpload,
        questions
    );

    const qMap = new Map(questions.map((q) => [q.id, q]));
    const correctOptionMap = new Map(
        questions.map((q) => [
            q.id,
            q.options?.find((o) => Boolean(o.isCorrect)),
        ])
    );
    const validQuestionIds = new Set(questions.map((q) => q.id));

    let totalScore = 0;
    const rawMappedAnswers: {
        questionId: string;
        selectedOptionId: string | null;
        isCorrect: boolean | null;
        openAnswer: string | null;
        fileUploadUrl: string | null;
        fileUploadName: string | null;
    }[] = [];

    for (const a of answers || []) {
        if (!a || !a.questionId || !validQuestionIds.has(a.questionId)) continue;
        const q = qMap.get(a.questionId);
        const correctOpt = correctOptionMap.get(a.questionId);
        const isPracticalQ =
            (q?.questionType || "").toUpperCase() === "PRACTICAL" ||
            Boolean(a.openAnswer) ||
            Boolean(a.fileUploadUrl) ||
            isCbp;
        const isMcq = !isPracticalQ;
        const isCorrect =
            isMcq && !isCbp && Boolean(correctOpt && a.selectedOptionId === correctOpt.id);
        if (isCorrect && q && !isCbp) {
            totalScore += q.scoreValue || 0;
        }
        rawMappedAnswers.push({
            questionId: a.questionId,
            selectedOptionId: a.selectedOptionId || null,
            isCorrect: isPracticalQ ? null : isCorrect,
            openAnswer: a.openAnswer || null,
            fileUploadUrl: a.fileUploadUrl || null,
            fileUploadName: a.fileUploadName || null,
        });
    }

    const mappedAnswers = await Promise.all(
        rawMappedAnswers.map(async (ans) => {
            if (!ans.openAnswer && !ans.fileUploadUrl) return ans;
            const sanitized = await sanitizeIncomingCbtAnswer(ans, {
                schoolId: student.schoolId,
                examId,
            });
            return {
                ...ans,
                openAnswer: sanitized.openAnswer,
                fileUploadUrl: sanitized.fileUploadUrl,
                fileUploadName: sanitized.fileUploadName,
            };
        })
    );

    const totalMaxScore = exam.totalScore ?? 100;
    const sumCbtVal = questions
        .filter((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL")
        .reduce((acc, q) => acc + (Number(q.scoreValue) || 0), 0);
    const cbtMaxScore =
        sumCbtVal > 0 ? sumCbtVal : isCbe ? Math.round(totalMaxScore / 2) : totalMaxScore;
    const sumPracticalVal = questions
        .filter((q) => (q.questionType || "").toUpperCase() === "PRACTICAL")
        .reduce((acc, q) => acc + (Number(q.scoreValue) || 0), 0);
    const practicalMaxScore =
        sumPracticalVal > 0 ? sumPracticalVal : Math.max(0, totalMaxScore - cbtMaxScore);

    const percentage = hasPractical
        ? null
        : totalMaxScore > 0
            ? Math.round((totalScore / totalMaxScore) * 100)
            : 0;
    const cbtPercentage =
        !isCbp && cbtMaxScore > 0 ? Math.round((totalScore / cbtMaxScore) * 100) : 0;
    const grade = hasPractical || percentage === null ? null : calculateGradeLabel(percentage);
    const submissionStatus: "SUBMITTED" | "GRADED" = hasPractical ? "SUBMITTED" : "GRADED";
    const finalScore = isCbp ? null : totalScore;
    const normalizedMethod =
        submissionMethod === "APP_EXIT" || submissionMethod === "TIMEOUT"
            ? submissionMethod
            : "NORMAL";

    await prisma.$transaction(
        async (tx) => {
            const submission = await tx.examSubmission.upsert({
                where: { examId_studentId: { examId, studentId } },
                update: {
                    startedAt: startedAt
                        ? new Date(startedAt)
                        : submittedAt
                            ? new Date(submittedAt)
                            : new Date(),
                    submittedAt: submittedAt ? new Date(submittedAt) : new Date(),
                    status: submissionStatus,
                    syncStatus: "SYNCED",
                    submissionMethod: normalizedMethod,
                    score: finalScore,
                    percentage,
                    grade,
                    rejectionReason: null,
                    rejectedAt: null,
                    rejectedBy: null,
                },
                create: {
                    id: submissionId,
                    examId,
                    studentId,
                    schoolId: student.schoolId,
                    startedAt: startedAt
                        ? new Date(startedAt)
                        : submittedAt
                            ? new Date(submittedAt)
                            : new Date(),
                    submittedAt: submittedAt ? new Date(submittedAt) : new Date(),
                    status: submissionStatus,
                    syncStatus: "SYNCED",
                    submissionMethod: normalizedMethod,
                    score: finalScore,
                    percentage,
                    grade,
                    rejectionReason: null,
                    rejectedAt: null,
                    rejectedBy: null,
                },
            });

            await tx.examAnswer.deleteMany({ where: { submissionId: submission.id } });
            if (mappedAnswers.length > 0) {
                await tx.examAnswer.createMany({
                    data: mappedAnswers.map((ans) => ({
                        ...ans,
                        submissionId: submission.id,
                    })),
                });
            }
        },
        { timeout: 30000, maxWait: 10000 }
    );

    return {
        ok: true,
        id: submissionId,
        score: finalScore,
        maxScore: isCbe ? cbtMaxScore : totalMaxScore,
        percentage,
        cbtScore: isCbp ? 0 : totalScore,
        cbtMaxScore: isCbp ? 0 : cbtMaxScore,
        cbtPercentage,
        practicalMaxScore,
        totalMaxScore,
        isCbe,
        grade,
        status: submissionStatus,
    };
}

