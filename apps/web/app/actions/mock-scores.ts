"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { authorizeScoreMutation, authorizeScoreReviewMutation } from "@/lib/score-action-auth";

/**
 * Saves or updates a single student's MOCK score (exam-only, 0–100).
 */
export async function saveMockScore(data: {
    studentId: string;
    subjectId: string;
    mockId: string;
    examScore: number | null;
}) {
    try {
        const { studentId, subjectId, mockId, examScore } = data;
        const auth = await authorizeScoreMutation({
            subjectId,
            studentIds: [studentId],
            mockId,
        });
        const total = examScore ?? 0;

        const score = await (prisma as any).mockScore.upsert({
            where: {
                studentId_subjectId_mockId: { studentId, subjectId, mockId },
            },
            update: { examScore: total, totalScore: total },
            create: { studentId, subjectId, mockId, schoolId: auth.schoolId, examScore: total, totalScore: total },
        });

        return { success: true, score };
    } catch (error: any) {
        console.error("Save Mock Score Error:", error);
        return { success: false, error: error?.message || "Failed to save mock score." };
    }
}

/**
 * Bulk saves array of mock scores.
 */
export async function bulkSaveMockScores(data: {
    subjectId: string;
    mockId: string;
    scores: {
        studentId: string;
        examScore: number | null;
    }[];
}) {
    try {
        const { subjectId, mockId, scores } = data;
        const auth = await authorizeScoreMutation({
            subjectId,
            studentIds: scores.map((s) => s.studentId),
            mockId,
        });

        await (prisma as any).$transaction(
            scores.map((scoreObj) => {
                const total = scoreObj.examScore ?? 0;

                return (prisma as any).mockScore.upsert({
                    where: {
                        studentId_subjectId_mockId: {
                            studentId: scoreObj.studentId,
                            subjectId,
                            mockId,
                        },
                    },
                    update: { examScore: total, totalScore: total },
                    create: {
                        studentId: scoreObj.studentId,
                        subjectId,
                        mockId,
                        schoolId: auth.schoolId,
                        examScore: total,
                        totalScore: total,
                    },
                });
            })
        );

        return { success: true };
    } catch (error: any) {
        console.error("Bulk Save Mock Score Error:", error);
        return { success: false, error: error?.message || "Failed to save bulk mock scores." };
    }
}

/**
 * Submits mock scores for admin review (creates/updates a MockSubmission).
 */
export async function submitMockScores(data: {
    mockId: string;
    subjectId: string;
    classId: string;
    classArmId?: string | null;
    teacherId: string;
    sessionId: string;
    termId: string;
    schoolId: string;
}) {
    try {
        const { mockId, subjectId, classId, classArmId, teacherId, sessionId, termId, schoolId } = data;
        const auth = await authorizeScoreMutation({
            subjectId,
            mockId,
            classId,
            classArmId,
            sessionId,
            termId,
            schoolId,
        });
        const verifiedTeacherId = auth.teacherProfileId ?? teacherId;
        const armId = classArmId ?? null;

        // Use findFirst — Prisma rejects null in composite unique keys with upsert/findUnique
        const existing = await (prisma as any).mockSubmission.findFirst({
            where: { mockId, subjectId, classId, classArmId: armId, schoolId: auth.schoolId },
        });

        let submission;
        if (existing) {
            submission = await (prisma as any).mockSubmission.update({
                where: { id: existing.id },
                data: { status: "PENDING", submittedAt: new Date() },
            });
        } else {
            submission = await (prisma as any).mockSubmission.create({
                data: {
                    mockId,
                    subjectId,
                    classId,
                    classArmId: armId,
                    teacherId: verifiedTeacherId,
                    sessionId,
                    termId,
                    schoolId: auth.schoolId,
                    status: "PENDING",
                },
            });
        }

        revalidatePath("/teacher/scores");
        return { success: true, submission };
    } catch (error: any) {
        console.error("Submit Mock Scores Error:", error);
        return { success: false, error: error?.message || "Failed to submit mock scores." };
    }
}

/**
 * Administrative action: approve a mock submission.
 */
export async function approveMockSubmission(submissionId: string) {
    try {
        await authorizeScoreReviewMutation("MOCK", submissionId);
        await (prisma as any).mockSubmission.update({
            where: { id: submissionId },
            data: { status: "APPROVED" },
        });
        revalidatePath("/admin/submissions");
        revalidatePath("/teacher/scores");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error?.message || "Failed to approve mock submission." };
    }
}

/**
 * Administrative action: return/reopen a mock submission back to DRAFT for teacher editing.
 */
export async function reopenMockSubmission(submissionId: string) {
    try {
        await authorizeScoreReviewMutation("MOCK", submissionId);
        await (prisma as any).mockSubmission.update({
            where: { id: submissionId },
            data: { status: "DRAFT" },
        });
        revalidatePath("/admin/submissions");
        revalidatePath("/teacher/scores");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error?.message || "Failed to return mock submission." };
    }
}
