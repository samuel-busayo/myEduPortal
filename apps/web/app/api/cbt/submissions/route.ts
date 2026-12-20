import { NextRequest } from "next/server";
import { persistAndGradeCbtSubmission } from "@/lib/cbt-grading";
import { authenticateCbtStudentRequest } from "@/lib/cbt-api-auth";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

// POST /api/cbt/submissions — Accept and batch-process standalone CBT/CBE/CBP submissions
export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { submissionId, examId, studentId, answers, submittedAt, startedAt, submissionMethod } =
            body || {};

        const auth = await authenticateCbtStudentRequest(req, studentId ? String(studentId) : null);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const result = await persistAndGradeCbtSubmission({
            submissionId,
            examId,
            studentId: auth.studentId,
            answers: Array.isArray(answers) ? answers : [],
            submittedAt,
            startedAt,
            submissionMethod,
        });

        if (!result.ok) {
            if (result.status === 409) {
                return portalJson(
                    { message: result.error, id: result.existingId },
                    { status: 409 },
                    req
                );
            }
            return portalJson(
                { error: result.error },
                { status: result.status },
                req
            );
        }

        console.log(
            `[web-cbt-submit] Submission processed: ${result.id} (status: ${result.status}, score: ${result.score})`
        );
        return portalJson(
            {
                success: true,
                id: result.id,
                score: result.score,
                percentage: result.percentage,
                grade: result.grade,
                status: result.status,
                grading: {
                    score: result.score,
                    maxScore: result.maxScore,
                    percentage: result.percentage,
                    cbtScore: result.cbtScore,
                    cbtMaxScore: result.cbtMaxScore,
                    cbtPercentage: result.cbtPercentage,
                    practicalMaxScore: result.practicalMaxScore,
                    totalMaxScore: result.totalMaxScore,
                    isCbe: result.isCbe,
                },
            },
            { status: 201 },
            req
        );
    } catch (error) {
        console.error("[web-cbt-submit] Failed to process submission:", error);
        return portalJson(
            { error: "Failed to process submission." },
            { status: 500 },
            req
        );
    }
}
