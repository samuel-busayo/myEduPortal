import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateWebCbtStudent } from "@/lib/cbt-web-auth";

export async function GET(req: Request) {
    try {
        const auth = await authenticateWebCbtStudent(req);
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error }, { status: auth.status });
        }

        const { searchParams } = new URL(req.url);
        const requestedStudentId = searchParams.get("studentId")?.trim();
        if (requestedStudentId && requestedStudentId !== auth.student.id) {
            return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }

        const rows = await prisma.examSubmission.findMany({
            where: {
                studentId: auth.student.id,
                OR: [
                    { status: { in: ["SUBMITTED", "GRADED"] } },
                    { submittedAt: { not: null } },
                ],
            },
            select: {
                id: true,
                examId: true,
                studentId: true,
                score: true,
                percentage: true,
                status: true,
                submittedAt: true,
                createdAt: true,
                exam: {
                    select: {
                        title: true,
                        totalScore: true,
                        assessmentType: true,
                        subject: { select: { name: true } },
                        questions: {
                            select: { questionType: true, scoreValue: true },
                        },
                    },
                },
            },
            orderBy: { submittedAt: "desc" },
        });

        const formatted = rows.map((sub) => {
            const qs = sub.exam?.questions || [];
            const cbtMax = qs
                .filter((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL")
                .reduce((acc, q) => acc + (Number(q.scoreValue) || 0), 0);
            const practicalMax = qs
                .filter((q) => (q.questionType || "").toUpperCase() === "PRACTICAL")
                .reduce((acc, q) => acc + (Number(q.scoreValue) || 0), 0);

            return {
                id: sub.id,
                examId: sub.examId,
                studentId: sub.studentId,
                examTitle: sub.exam?.title || "Assessment",
                subjectName: sub.exam?.subject?.name || "General",
                score: sub.score,
                maxScore: sub.exam?.totalScore ?? 100,
                percentage: sub.percentage,
                submittedAt: (sub.submittedAt || sub.createdAt).toISOString(),
                assessmentType: sub.exam?.assessmentType || "CBT",
                status: sub.status,
                cbtMaxScore: cbtMax > 0 ? cbtMax : null,
                practicalMaxScore: practicalMax > 0 ? practicalMax : null,
            };
        });

        return NextResponse.json(formatted, { status: 200 });
    } catch (error) {
        console.error("[cbt/web/history GET] Error:", error);
        return NextResponse.json(
            { error: "Failed to load submission history." },
            { status: 500 }
        );
    }
}

