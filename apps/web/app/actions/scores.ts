"use server";

import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

/**
 * Saves or updates a single student's score for a specific subject/session/term.
 * Implements automatic Total Score calculation (CA + Exam).
 */
export async function saveStudentScore(data: {
    studentId: string;
    subjectId: string;
    sessionId: string;
    termId: string;
    caScore?: number | null;
    examScore?: number | null;
}) {
    try {
        const { studentId, subjectId, sessionId, termId, caScore, examScore } = data;

        // Auto-calculate Total
        const totalScore = (caScore || 0) + (examScore || 0);

        const score = await (prisma as any).score.upsert({
            where: {
                studentId_subjectId_termId_sessionId: {
                    studentId,
                    subjectId,
                    termId,
                    sessionId
                }
            },
            update: {
                caScore,
                examScore,
                totalScore,
            },
            create: {
                studentId,
                subjectId,
                sessionId,
                termId,
                caScore: caScore || 0,
                examScore: examScore || 0,
                totalScore,
            }
        });

        // Optional: We don't necessarily need revalidatePath for auto-save if client-side state is reliable
        // revalidatePath('/teacher/scores');

        return { success: true, score };
    } catch (error) {
        console.error("Save Score Error:", error);
        return { error: "Failed to persist score to database." };
    }
}

/**
 * Bulk saves array of student scores.
 */
export async function bulkSaveStudentScores(data: {
    subjectId: string;
    sessionId: string;
    termId: string;
    scores: {
        studentId: string;
        caScore: number | null;
        examScore: number | null;
    }[];
}) {
    try {
        const { subjectId, sessionId, termId, scores } = data;

        await (prisma as any).$transaction(
            scores.map((scoreObj) => {
                const totalScore = (scoreObj.caScore || 0) + (scoreObj.examScore || 0);

                return (prisma as any).score.upsert({
                    where: {
                        studentId_subjectId_termId_sessionId: {
                            studentId: scoreObj.studentId,
                            subjectId,
                            termId,
                            sessionId
                        }
                    },
                    update: {
                        caScore: scoreObj.caScore,
                        examScore: scoreObj.examScore,
                        totalScore
                    },
                    create: {
                        studentId: scoreObj.studentId,
                        subjectId,
                        sessionId,
                        termId,
                        caScore: scoreObj.caScore || 0,
                        examScore: scoreObj.examScore || 0,
                        totalScore
                    }
                });
            })
        );

        return { success: true };
    } catch (error) {
        console.error("Bulk Save Score Error:", error);
        return { error: "Failed to persist bulk scores to database." };
    }
}

/**
 * Transitions a subject assignment's scores to PENDING review status.
 */
export async function submitScoresForReview(data: {
    subjectId: string;
    classId: string;
    classArmId?: string | null;
    termId: string;
    sessionId: string;
    teacherId: string;
    schoolId: string;
}) {
    try {
        const submission = await (prisma as any).scoreSubmission.upsert({
            where: {
                subjectId_classId_classArmId_termId_sessionId_schoolId: {
                    subjectId: data.subjectId,
                    classId: data.classId,
                    classArmId: data.classArmId || null,
                    termId: data.termId,
                    sessionId: data.sessionId,
                    schoolId: data.schoolId
                }
            },
            update: {
                status: "PENDING",
                submittedAt: new Date()
            },
            create: {
                ...data,
                status: "PENDING"
            }
        });
        revalidatePath("/teacher/scores");
        return { success: true, submission };
    } catch (error) {
        console.error("Submit Scores Error:", error);
        return { error: "Failed to submit scores for review." };
    }
}

/**
 * Administrative action to approve a set of student results.
 */
export async function approveSubmission(submissionId: string) {
    try {
        await (prisma as any).scoreSubmission.update({
            where: { id: submissionId },
            data: { status: "APPROVED" }
        });
        revalidatePath("/admin/submissions");
        revalidatePath("/teacher/scores");
        return { success: true };
    } catch (error) {
        console.error("Approve Submission Error:", error);
        return { error: "Failed to approve submission." };
    }
}

/**
 * Fetches the current submission status for a specific subject assignment.
 */
export async function getSubmissionStatus(params: {
    subjectId: string;
    classId: string;
    classArmId?: string | null;
    termId: string;
    sessionId: string;
    schoolId: string;
}) {
    try {
        const submission = await (prisma as any).scoreSubmission.findUnique({
            where: {
                subjectId_classId_classArmId_termId_sessionId_schoolId: {
                    subjectId: params.subjectId,
                    classId: params.classId,
                    classArmId: params.classArmId || null,
                    termId: params.termId,
                    sessionId: params.sessionId,
                    schoolId: params.schoolId
                }
            }
        });
        return submission?.status || "DRAFT";
    } catch (error) {
        return "DRAFT";
    }
}
