import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import jwt from "jsonwebtoken";
import { resolveAssessmentCategory } from "@/lib/cbt-category";
import { sanitizeIncomingCbtAnswer } from "@/lib/cbt-storage";
import { getCbtJwtSecret } from "@/lib/env-secrets";

function verifyToken(req: NextRequest) {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return null;
    try {
        return jwt.verify(auth.slice(7), getCbtJwtSecret()) as any;
    } catch {
        return null;
    }
}

// POST /api/cbt/submit — Accept and grade a student exam submission
export async function POST(req: NextRequest) {
    const payload = verifyToken(req);
    if (!payload) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

    try {
        const body = await req.json();
        const { examId, startedAt, submittedAt, deviceId, answers, submissionMethod } = body;
        // answers: { questionId: string; selectedOptionId: string | null; openAnswer?: string | null }[]

        if (!examId || !answers || !Array.isArray(answers)) {
            return NextResponse.json({ error: "examId and answers array are required." }, { status: 400 });
        }

        // ── Idempotency: Check for duplicate submission ──────────────────────
        const existing = await (prisma as any).examSubmission.findFirst({
            where: { examId, studentId: payload.studentId },
        });
        if (existing?.status === "SUBMITTED" || existing?.status === "GRADED") {
            return NextResponse.json(
                { error: "Duplicate submission rejected.", submissionId: existing.id },
                { status: 409 }
            );
        }

        // ── Validate exam is accessible ──────────────────────────────────────
        const armFilter = payload.classArmId
            ? {
                OR: [
                    { targetArmIds: { has: payload.classArmId } },
                    {
                        AND: [
                            { targetArmIds: { equals: [] } },
                            { classArmId: null }
                        ]
                    },
                    { classArmId: payload.classArmId }
                ]
              }
            : {
                AND: [
                    { targetArmIds: { equals: [] } },
                    { classArmId: null }
                ]
              };

        const exam = await (prisma as any).exam.findFirst({
            where: {
                id: examId,
                schoolId: payload.schoolId,
                classId: payload.classId,
                ...armFilter,
                status: { in: ["PUBLISHED", "ACTIVE", "CLOSED"] },
            },
        });
        if (!exam) {
            return NextResponse.json({ error: "Exam not found." }, { status: 404 });
        }
        if (exam.startAt && new Date(exam.startAt).getTime() - 60_000 > Date.now()) {
            return NextResponse.json(
                { error: "This assessment has not reached its scheduled start time yet." },
                { status: 403 }
            );
        }

        // ── Fetch only minimal question grading fields + correct options ─────
        const questions = await (prisma as any).question.findMany({
            where: { examId },
            select: {
                id: true,
                scoreValue: true,
                questionType: true,
                options: {
                    where: { isCorrect: true },
                    select: { id: true },
                },
            },
        });

        const correctMap = new Map<string, { correctOptionId: string | undefined; scoreValue: number; questionType: string }>(
            questions.map((q: any) => [q.id, { correctOptionId: q.options[0]?.id as string | undefined, scoreValue: q.scoreValue as number, questionType: q.questionType }])
        );

        const examCategory = resolveAssessmentCategory({
            assessmentType: exam.assessmentType,
            allowFileUpload: exam.allowFileUpload,
            questions,
            answers,
        });
        const isCbp = examCategory === "CBP";
        const isCbe = examCategory === "CBE";
        const isCbt = examCategory === "CBT";
        const hasPractical = isCbp || isCbe;

        // ── Grade answers ────────────────────────────────────────────────────
        let totalScore = 0;
        const rawMappedAnswers = answers.map((ans: { questionId: string; selectedOptionId?: string | null; openAnswer?: string | null; fileUploadUrl?: string | null; fileUploadName?: string | null }) => {
            const correct = correctMap.get(ans.questionId);
            const isPracticalQ = correct?.questionType === "PRACTICAL" || isCbp || !!ans.openAnswer || !!ans.fileUploadUrl;
            const isCorrect = !isPracticalQ && !isCbp && correct && ans.selectedOptionId === correct.correctOptionId;
            if (isCorrect && correct && !isCbp) totalScore += correct.scoreValue;
            return {
                questionId: ans.questionId,
                selectedOptionId: ans.selectedOptionId ?? null,
                isCorrect: isPracticalQ ? null : !!isCorrect,
                openAnswer: ans.openAnswer ?? null,
                fileUploadUrl: ans.fileUploadUrl ?? null,
                fileUploadName: ans.fileUploadName ?? null,
            };
        });

        // Deduplicate & offload Base64 attachments outside the transaction
        const mappedAnswers = await Promise.all(
            rawMappedAnswers.map(async (ans) => {
                if (!ans.openAnswer && !ans.fileUploadUrl) return ans;
                const sanitized = await sanitizeIncomingCbtAnswer(ans, {
                    schoolId: payload.schoolId,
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

        // CBP & CBE submissions MUST NEVER be marked as GRADED or have finalized percentage/grade upon initial submission
        // For CBP: score is null, percentage is null, grade is null, status is "SUBMITTED"
        // For CBE: score is the auto-graded objective part, percentage is null (pending practical), grade is null, status is "SUBMITTED"
        // For pure CBT: fully graded upon submission
        const percentage = (isCbp || isCbe) ? null : parseFloat(((totalScore / exam.totalScore) * 100).toFixed(2));
        const grade = (isCbp || isCbe) ? null : calculateGrade(percentage!);
        const submissionStatus = hasPractical ? "SUBMITTED" : "GRADED";
        const finalScore = isCbp ? null : totalScore;

        // ── Persist Submission ───────────────────────────────────────────────
        const submission = await (prisma as any).$transaction(async (tx: any) => {
            let sub;
            if (existing) {
                // Update an in-progress submission
                sub = await tx.examSubmission.update({
                    where: { id: existing.id },
                    data: {
                        score: finalScore,
                        percentage,
                        grade,
                        status: submissionStatus,
                        syncStatus: "SYNCED",
                        submittedAt: submittedAt ? new Date(submittedAt) : new Date(),
                        deviceId: deviceId ?? null,
                        submissionMethod: submissionMethod || "NORMAL",
                        rejectionReason: null,
                        rejectedAt: null,
                        rejectedBy: null,
                    },
                });
            } else {
                sub = await tx.examSubmission.create({
                    data: {
                        examId,
                        studentId: payload.studentId,
                        schoolId: payload.schoolId,
                        startedAt: startedAt ? new Date(startedAt) : new Date(),
                        submittedAt: submittedAt ? new Date(submittedAt) : new Date(),
                        score: finalScore,
                        percentage,
                        grade,
                        status: submissionStatus,
                        syncStatus: "SYNCED",
                        submissionMethod: submissionMethod || "NORMAL",
                        deviceId: deviceId ?? null,
                    },
                });
            }

            // Save answers with openAnswer and attachments
            await tx.examAnswer.deleteMany({ where: { submissionId: sub.id } });
            await tx.examAnswer.createMany({
                data: mappedAnswers.map(a => ({
                    submissionId: sub.id,
                    schoolId: payload.schoolId,
                    questionId: a.questionId,
                    selectedOptionId: a.selectedOptionId,
                    isCorrect: a.isCorrect,
                    openAnswer: a.openAnswer,
                    fileUploadUrl: a.fileUploadUrl,
                    fileUploadName: a.fileUploadName,
                })),
            });

            return sub;
        });

        return NextResponse.json({
            success: true,
            submissionId: submission.id,
            score: finalScore,
            percentage,
            grade,
            status: submissionStatus,
            totalScore: exam.totalScore,
        });
    } catch (error) {
        console.error("CBT Submit Error:", error);
        return NextResponse.json({ error: "Failed to process submission." }, { status: 500 });
    }
}

// GET /api/cbt/submit — Check sync status for a submission
export async function GET(req: NextRequest) {
    const payload = verifyToken(req);
    if (!payload) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const submissionId = searchParams.get("id");

    if (!submissionId) return NextResponse.json({ error: "submissionId required." }, { status: 400 });

    const submission = await (prisma as any).examSubmission.findFirst({
        where: { id: submissionId, studentId: payload.studentId },
        select: { id: true, status: true, syncStatus: true, score: true, percentage: true, grade: true },
    });

    if (!submission) return NextResponse.json({ error: "Submission not found." }, { status: 404 });
    return NextResponse.json(submission);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function calculateGrade(percentage: number): string {
    if (percentage >= 75) return "A";
    if (percentage >= 65) return "B";
    if (percentage >= 55) return "C";
    if (percentage >= 45) return "D";
    if (percentage >= 40) return "E";
    return "F";
}
