"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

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
        const total = examScore ?? 0;

        const score = await (prisma as any).mockScore.upsert({
            where: {
                studentId_subjectId_mockId: { studentId, subjectId, mockId }
            },
            update: { examScore: total, totalScore: total },
            create: { studentId, subjectId, mockId, examScore: total, totalScore: total }
        });

        return { success: true, score };
    } catch (error) {
        console.error("Save Mock Score Error:", error);
        return { error: "Failed to save mock score." };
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

        await (prisma as any).$transaction(
            scores.map((scoreObj) => {
                const total = scoreObj.examScore ?? 0;

                return (prisma as any).mockScore.upsert({
                    where: {
                        studentId_subjectId_mockId: { 
                            studentId: scoreObj.studentId, 
                            subjectId, 
                            mockId 
                        }
                    },
                    update: { examScore: total, totalScore: total },
                    create: { 
                        studentId: scoreObj.studentId, 
                        subjectId, 
                        mockId, 
                        examScore: total, 
                        totalScore: total 
                    }
                });
            })
        );

        return { success: true };
    } catch (error) {
        console.error("Bulk Save Mock Score Error:", error);
        return { error: "Failed to save bulk mock scores." };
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
        const submission = await (prisma as any).mockSubmission.upsert({
            where: {
                subjectId_classId_classArmId_mockId_schoolId: {
                    subjectId: data.subjectId,
                    classId: data.classId,
                    classArmId: data.classArmId || null,
                    mockId: data.mockId,
                    schoolId: data.schoolId,
                }
            },
            update: { status: "PENDING", submittedAt: new Date() },
            create: { ...data, classArmId: data.classArmId || null, status: "PENDING" }
        });
        revalidatePath("/teacher/scores");
        return { success: true, submission };
    } catch (error) {
        console.error("Submit Mock Scores Error:", error);
        return { error: "Failed to submit mock scores." };
    }
}

/**
 * Administrative action: approve a mock submission.
 */
export async function approveMockSubmission(submissionId: string) {
    try {
        await (prisma as any).mockSubmission.update({
            where: { id: submissionId },
            data: { status: "APPROVED" }
        });
        revalidatePath("/admin/submissions");
        revalidatePath("/teacher/scores");
        return { success: true };
    } catch (error) {
        return { error: "Failed to approve mock submission." };
    }
}
