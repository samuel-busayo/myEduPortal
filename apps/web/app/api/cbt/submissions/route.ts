import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sanitizeIncomingCbtAnswer } from "@/lib/cbt-storage";

const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
    return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

// POST /api/cbt/submissions — Accept and batch-process standalone CBT/CBE/CBP submissions
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { submissionId, examId, studentId, answers, submittedAt, startedAt, submissionMethod } = body;

        if (!examId || !studentId) {
            return NextResponse.json(
                { error: "examId and studentId are required." },
                { status: 400, headers: CORS_HEADERS }
            );
        }

        // 1. Deduplication Safety Check — by submissionId
        if (submissionId) {
            const existingById = await (prisma as any).examSubmission.findUnique({
                where: { id: submissionId },
                select: { id: true },
            });
            if (existingById) {
                return NextResponse.json(
                    { message: "Duplicate submission ignored.", id: submissionId },
                    { status: 409, headers: CORS_HEADERS }
                );
            }
        }

        // Also check by the unique (examId, studentId) pair
        const existingByPair = await (prisma as any).examSubmission.findUnique({
            where: { examId_studentId: { examId, studentId } },
            select: { id: true, status: true },
        });
        if (existingByPair && (existingByPair.status === "SUBMITTED" || existingByPair.status === "GRADED")) {
            console.log(`[web-cbt-submit] Student ${studentId} already submitted exam ${examId}. Returning existing.`);
            return NextResponse.json(
                { message: "Student already submitted this exam.", id: existingByPair.id },
                { status: 409, headers: CORS_HEADERS }
            );
        }

        // 2. Resolve schoolId from student profile & fetch exam + questions in parallel
        const [student, exam, questions] = await Promise.all([
            (prisma as any).studentProfile.findUnique({
                where: { id: studentId },
                select: { schoolId: true },
            }),
            (prisma as any).exam.findUnique({
                where: { id: examId },
                select: { totalScore: true, assessmentType: true, allowFileUpload: true },
            }),
            (prisma as any).question.findMany({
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
            return NextResponse.json({ error: "Student not found." }, { status: 404, headers: CORS_HEADERS });
        }

        if (!exam) {
            return NextResponse.json({ error: "Exam not found." }, { status: 404, headers: CORS_HEADERS });
        }

        const rawType = (exam.assessmentType || "CBT").toUpperCase().trim();
        const hasPracticalQ = questions.some((q: any) => (q.questionType || "").toUpperCase() === "PRACTICAL");
        const hasMcqQ = questions.some((q: any) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL");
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
                Boolean(exam.allowFileUpload && !rawType.endsWith("_CBT") && rawType !== "CBT") ||
                (hasPracticalQ && !hasMcqQ));
        const hasPractical = isCbp || isCbe;

        const qMap = new Map<string, any>(questions.map((q: any) => [q.id, q]));
        const correctOptionMap = new Map<string, any>(
            questions.map((q: any) => [
                q.id,
                q.options?.find((o: any) => o.isCorrect === true || o.isCorrect === 1),
            ])
        );
        const validQuestionIds = new Set(questions.map((q: any) => q.id));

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
                !!a.openAnswer ||
                !!a.fileUploadUrl ||
                isCbp;
            const isMcq = !isPracticalQ;
            const isCorrect = isMcq && !isCbp && Boolean(correctOpt && a.selectedOptionId === correctOpt.id);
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

        // 3b. Deduplicate & offload any Base64 practical attachments OUTSIDE the DB transaction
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

        const percentage = hasPractical
            ? null
            : exam.totalScore > 0
                ? Math.round((totalScore / exam.totalScore) * 100)
                : 0;
        function calculateGrade(pct: number): string {
            if (pct >= 75) return "A";
            if (pct >= 65) return "B";
            if (pct >= 55) return "C";
            if (pct >= 45) return "D";
            if (pct >= 40) return "E";
            return "F";
        }
        const grade = hasPractical || percentage === null ? null : calculateGrade(percentage);
        const submissionStatus = hasPractical ? "SUBMITTED" : "GRADED";
        const finalScore = isCbp ? null : totalScore;

        // 4. Fast, lightweight atomic database transaction (no multi-MB TOAST blobs inside tx)
        await (prisma as any).$transaction(
            async (tx: any) => {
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
                        submissionMethod: submissionMethod || "NORMAL",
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
                        submissionMethod: submissionMethod || "NORMAL",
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

        console.log(
            `[web-cbt-submit] Submission processed: ${submissionId} (status: ${submissionStatus}, score: ${finalScore}, answers: ${mappedAnswers.length})`
        );
        return NextResponse.json(
            {
                success: true,
                id: submissionId,
                score: finalScore,
                percentage,
                grade,
                status: submissionStatus,
            },
            { status: 201, headers: CORS_HEADERS }
        );
    } catch (error: any) {
        console.error("[web-cbt-submit] Failed to process submission:", error);
        return NextResponse.json(
            { error: "Failed to process submission." },
            { status: 500, headers: CORS_HEADERS }
        );
    }
}
