"use server";

import { recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { authorizeScoreMutation, authorizeScoreReviewMutation } from "@/lib/score-action-auth";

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
        const auth = await authorizeScoreMutation({
            subjectId,
            studentIds: [studentId],
            sessionId,
            termId,
        });

        // Auto-calculate Total
        const totalScore = (caScore || 0) + (examScore || 0);

        const score = await (prisma as any).score.upsert({
            where: {
                studentId_subjectId_termId_sessionId: {
                    studentId,
                    subjectId,
                    termId,
                    sessionId,
                },
            },
            update: {
                caScore,
                examScore,
                totalScore,
            },
            create: {
                studentId,
                subjectId,
                schoolId: auth.schoolId,
                sessionId,
                termId,
                caScore: caScore ?? 0,
                examScore: examScore ?? 0,
                totalScore,
            },
        });

        await recordAuditLog({
            schoolId: auth.schoolId,
            actorUserId: auth.userId,
            actorRole: auth.role,
            action: "SCORE_UPSERT",
            resourceType: "SCORE",
            resourceId: score.id,
            metadata: { studentId, subjectId, sessionId, termId, caScore, examScore, totalScore },
        });

        return { success: true, score };
    } catch (error: any) {
        console.error("Save Score Error:", error);
        return { success: false, error: error?.message || "Failed to persist score to database." };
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
        const auth = await authorizeScoreMutation({
            subjectId,
            studentIds: scores.map((s) => s.studentId),
            sessionId,
            termId,
        });

        await (prisma as any).$transaction(
            scores.map((scoreObj) => {
                const totalScore = (scoreObj.caScore || 0) + (scoreObj.examScore || 0);

                return (prisma as any).score.upsert({
                    where: {
                        studentId_subjectId_termId_sessionId: {
                            studentId: scoreObj.studentId,
                            subjectId,
                            termId,
                            sessionId,
                        },
                    },
                    update: {
                        caScore: scoreObj.caScore,
                        examScore: scoreObj.examScore,
                        totalScore,
                    },
                    create: {
                        studentId: scoreObj.studentId,
                        subjectId,
                        schoolId: auth.schoolId,
                        sessionId,
                        termId,
                        caScore: scoreObj.caScore ?? 0,
                        examScore: scoreObj.examScore ?? 0,
                        totalScore,
                    },
                });
            })
        );

        await recordAuditLog({
            schoolId: auth.schoolId,
            actorUserId: auth.userId,
            actorRole: auth.role,
            action: "SCORE_BULK_SAVE",
            resourceType: "SCORE_BATCH",
            resourceId: subjectId,
            metadata: { subjectId, sessionId, termId, count: scores.length },
        });

        return { success: true };
    } catch (error: any) {
        console.error("Bulk Save Score Error:", error);
        return { success: false, error: error?.message || "Failed to persist bulk scores to database." };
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
        const { subjectId, classId, classArmId, termId, sessionId, teacherId, schoolId } = data;
        const auth = await authorizeScoreMutation({
            subjectId,
            classId,
            classArmId,
            termId,
            sessionId,
            schoolId,
        });
        const verifiedTeacherId = auth.teacherProfileId ?? teacherId;
        const armId = classArmId ?? null;

        // Use findFirst instead of findUnique — Prisma rejects null in composite unique keys with upsert/findUnique
        const existing = await (prisma as any).scoreSubmission.findFirst({
            where: { subjectId, classId, classArmId: armId, termId, sessionId, schoolId: auth.schoolId },
        });

        let submission;
        if (existing) {
            submission = await (prisma as any).scoreSubmission.update({
                where: { id: existing.id },
                data: { status: "PENDING", submittedAt: new Date() },
            });
        } else {
            submission = await (prisma as any).scoreSubmission.create({
                data: {
                    subjectId,
                    classId,
                    classArmId: armId,
                    termId,
                    sessionId,
                    teacherId: verifiedTeacherId,
                    schoolId: auth.schoolId,
                    status: "PENDING",
                },
            });
        }

        revalidatePath("/teacher/scores");
        return { success: true, submission };
    } catch (error: any) {
        console.error("Submit Scores Error:", error);
        return { success: false, error: error?.message || "Failed to submit scores for review." };
    }
}

/**
 * Administrative action to approve a set of student results.
 */
export async function approveSubmission(submissionId: string) {
    try {
        const auth = await authorizeScoreReviewMutation("SCORE", submissionId);
        await (prisma as any).scoreSubmission.update({
            where: { id: submissionId },
            data: { status: "APPROVED" },
        });
        await recordAuditLog({
            schoolId: auth.schoolId,
            actorUserId: auth.userId,
            actorRole: auth.role,
            action: "SCORE_SUBMISSION_APPROVE",
            resourceType: "SCORE_SUBMISSION",
            resourceId: submissionId,
        });
        revalidatePath("/admin/submissions");
        revalidatePath("/admin/broadsheet");
        revalidatePath("/teacher/scores");
        return { success: true };
    } catch (error: any) {
        console.error("Approve Submission Error:", error);
        return { error: error?.message || "Failed to approve submission." };
    }
}

/**
 * Administrative action to return/reopen a score submission back to DRAFT for teacher editing.
 */
export async function reopenSubmission(submissionId: string) {
    try {
        const auth = await authorizeScoreReviewMutation("SCORE", submissionId);
        await (prisma as any).scoreSubmission.update({
            where: { id: submissionId },
            data: { status: "DRAFT" },
        });
        await recordAuditLog({
            schoolId: auth.schoolId,
            actorUserId: auth.userId,
            actorRole: auth.role,
            action: "SCORE_SUBMISSION_REOPEN",
            resourceType: "SCORE_SUBMISSION",
            resourceId: submissionId,
        });
        revalidatePath("/admin/submissions");
        revalidatePath("/admin/broadsheet");
        revalidatePath("/teacher/scores");
        return { success: true };
    } catch (error: any) {
        console.error("Reopen Submission Error:", error);
        return { success: false, error: error?.message || "Failed to return submission to draft." };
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
        const auth = await authorizeScoreMutation({
            subjectId: params.subjectId,
            classId: params.classId,
            classArmId: params.classArmId,
            termId: params.termId,
            sessionId: params.sessionId,
            schoolId: params.schoolId,
        });
        const submission = await (prisma as any).scoreSubmission.findFirst({
            where: {
                subjectId: params.subjectId,
                classId: params.classId,
                classArmId: params.classArmId ?? null,
                termId: params.termId,
                sessionId: params.sessionId,
                schoolId: auth.schoolId,
            },
        });
        return submission?.status || "DRAFT";
    } catch {
        return "DRAFT";
    }
}
