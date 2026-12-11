import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateWebCbtStudent } from "@/lib/cbt-web-auth";

interface RejectedExamEntry {
    examId: string;
    examTitle: string;
    subjectName: string;
    assessmentType: string;
    reason: string;
    rejectedBy: string;
    rejectedAt: string;
}

export async function POST(
    req: Request,
    context: { params: Promise<{ studentId: string }> }
) {
    try {
        const auth = await authenticateWebCbtStudent(req);
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error }, { status: auth.status });
        }

        const { studentId } = await context.params;
        if (studentId !== auth.student.id) {
            return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }

        const body = await req.json().catch(() => ({}));
        const submittedExamIds: string[] = Array.isArray(body?.submittedExamIds)
            ? body.submittedExamIds.filter((id: unknown) => typeof id === "string")
            : [];

        if (submittedExamIds.length === 0) {
            return NextResponse.json({ resetExamIds: [], rejectedExams: [] });
        }

        const existing = await prisma.examSubmission.findMany({
            where: {
                studentId: auth.student.id,
                examId: { in: submittedExamIds },
                submittedAt: { not: null },
                status: { in: ["SUBMITTED", "GRADED"] },
            },
            select: { examId: true },
        });

        const existingIds = new Set(existing.map((s) => s.examId));
        const resetExamIds = submittedExamIds.filter((id) => !existingIds.has(id));

        let rejectedExams: RejectedExamEntry[] = [];
        if (resetExamIds.length > 0) {
            const [records, examsMeta] = await Promise.all([
                prisma.examSubmission.findMany({
                    where: { studentId: auth.student.id, examId: { in: resetExamIds } },
                    select: {
                        examId: true,
                        rejectionReason: true,
                        rejectedBy: true,
                        rejectedAt: true,
                        updatedAt: true,
                        exam: {
                            select: {
                                title: true,
                                assessmentType: true,
                                subject: { select: { name: true } },
                            },
                        },
                    },
                }),
                prisma.exam.findMany({
                    where: { id: { in: resetExamIds } },
                    select: {
                        id: true,
                        title: true,
                        assessmentType: true,
                        subject: { select: { name: true } },
                    },
                }),
            ]);

            const examMetaMap = new Map(examsMeta.map((e) => [e.id, e]));
            rejectedExams = resetExamIds.map((examId) => {
                const sub = records.find((r) => r.examId === examId);
                const exam = examMetaMap.get(examId) || sub?.exam;
                return {
                    examId,
                    examTitle: exam?.title ?? sub?.exam?.title ?? "Assessment",
                    subjectName: exam?.subject?.name ?? sub?.exam?.subject?.name ?? "General",
                    assessmentType: exam?.assessmentType ?? sub?.exam?.assessmentType ?? "CBT",
                    reason:
                        sub?.rejectionReason ??
                        "Examiner has reset your assessment attempt. You can now retake this assessment.",
                    rejectedBy: sub?.rejectedBy ?? "Examiner",
                    rejectedAt:
                        sub?.rejectedAt?.toISOString() ??
                        sub?.updatedAt?.toISOString() ??
                        new Date().toISOString(),
                };
            });
        }

        return NextResponse.json({ resetExamIds, rejectedExams });
    } catch (error) {
        console.error("[cbt/web/resets POST] Error:", error);
        return NextResponse.json({ error: "Failed to check resets." }, { status: 500 });
    }
}
