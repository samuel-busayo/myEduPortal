import { NextResponse } from "next/server";
import { authenticateWebCbtStudentFast } from "@/lib/cbt-web-auth";
import { persistAndGradeCbtSubmission } from "@/lib/cbt-grading";

export async function POST(req: Request) {
    try {
        const auth = await authenticateWebCbtStudentFast(req);
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error }, { status: auth.status });
        }

        const body = await req.json();
        const {
            submissionId,
            examId,
            studentId,
            answers,
            submittedAt,
            startedAt,
            submissionMethod,
        } = body || {};

        if (studentId && studentId !== auth.studentId) {
            return NextResponse.json(
                { error: "Forbidden: Student scope mismatch." },
                { status: 403 }
            );
        }

        const result = await persistAndGradeCbtSubmission({
            submissionId,
            examId: String(examId || ""),
            studentId: auth.studentId,
            verifiedSchoolId: auth.schoolId,
            answers: Array.isArray(answers) ? answers : [],
            submittedAt,
            startedAt,
            submissionMethod,
        });

        if (!result.ok) {
            if (result.status === 409) {
                return NextResponse.json(
                    {
                        message: result.error,
                        id: result.existingId,
                        score: result.existingScore ?? null,
                        percentage: result.existingPercentage ?? null,
                    },
                    { status: 409 }
                );
            }
            return NextResponse.json(
                { error: result.error },
                { status: result.status }
            );
        }

        return NextResponse.json(
            {
                success: true,
                id: result.id,
                score: result.score,
                maxScore: result.maxScore,
                percentage: result.percentage,
                cbtScore: result.cbtScore,
                cbtMaxScore: result.cbtMaxScore,
                cbtPercentage: result.cbtPercentage,
                practicalMaxScore: result.practicalMaxScore,
                totalMaxScore: result.totalMaxScore,
                isCbe: result.isCbe,
                grade: result.grade,
                status: result.status,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error("[cbt/web/submissions POST] Error:", error);
        return NextResponse.json(
            { error: "Failed to process submission." },
            { status: 500 }
        );
    }
}

