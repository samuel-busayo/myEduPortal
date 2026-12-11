import { NextRequest, NextResponse } from "next/server";
import { persistAndGradeCbtSubmission } from "@/lib/cbt-grading";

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
        const { submissionId, examId, studentId, answers, submittedAt, startedAt, submissionMethod } =
            body || {};

        const result = await persistAndGradeCbtSubmission({
            submissionId,
            examId,
            studentId,
            answers: Array.isArray(answers) ? answers : [],
            submittedAt,
            startedAt,
            submissionMethod,
        });

        if (!result.ok) {
            if (result.status === 409) {
                return NextResponse.json(
                    { message: result.error, id: result.existingId },
                    { status: 409, headers: CORS_HEADERS }
                );
            }
            return NextResponse.json(
                { error: result.error },
                { status: result.status, headers: CORS_HEADERS }
            );
        }

        console.log(
            `[web-cbt-submit] Submission processed: ${result.id} (status: ${result.status}, score: ${result.score})`
        );
        return NextResponse.json(
            {
                success: true,
                id: result.id,
                score: result.score,
                percentage: result.percentage,
                grade: result.grade,
                status: result.status,
            },
            { status: 201, headers: CORS_HEADERS }
        );
    } catch (error) {
        console.error("[web-cbt-submit] Failed to process submission:", error);
        return NextResponse.json(
            { error: "Failed to process submission." },
            { status: 500, headers: CORS_HEADERS }
        );
    }
}
