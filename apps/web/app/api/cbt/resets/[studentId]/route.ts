import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateCbtStudentRequest } from "@/lib/cbt-api-auth";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

// POST /api/cbt/resets/[studentId]
// Returns reset / rejected assessments for the authenticated student
export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ studentId: string }> }
) {
    try {
        const { studentId } = await params;
        const auth = await authenticateCbtStudentRequest(req, studentId);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const body = await req.json().catch(() => ({}));
        const rawIds = body?.submittedExamIds;
        const submittedExamIds: string[] = Array.isArray(rawIds)
            ? (rawIds.filter((id) => typeof id === "string") as string[])
            : [];

        if (submittedExamIds.length === 0) {
            return portalJson({ resetExamIds: [], rejectedExams: [] }, { status: 200 }, req);
        }

        const existing = await (prisma as any).examSubmission.findMany({
            where: {
                studentId: auth.studentId,
                examId: { in: submittedExamIds },
                submittedAt: { not: null },
                status: { in: ["SUBMITTED", "GRADED"] },
            },
            select: { examId: true },
        });

        const existingIds = new Set(existing.map((s: any) => s.examId as string));
        const resetExamIds = submittedExamIds.filter((id) => !existingIds.has(id));

        let rejectedExams: any[] = [];
        if (resetExamIds.length > 0) {
            const records = await (prisma as any).examSubmission.findMany({
                where: {
                    studentId: auth.studentId,
                    examId: { in: resetExamIds },
                },
                include: {
                    exam: {
                        select: {
                            title: true,
                            subject: { select: { name: true } },
                            assessmentType: true,
                        },
                    },
                },
            });

            const examsMeta = await (prisma as any).exam.findMany({
                where: { id: { in: resetExamIds }, schoolId: auth.schoolId },
                select: {
                    id: true,
                    title: true,
                    subject: { select: { name: true } },
                    assessmentType: true,
                },
            });
            const examMetaMap = new Map(examsMeta.map((e: any) => [e.id, e]));

            rejectedExams = resetExamIds.map((examId) => {
                const sub = records.find((r: any) => r.examId === examId);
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

        return portalJson({ resetExamIds, rejectedExams }, { status: 200 }, req);
    } catch (error) {
        console.error("CBT Reset Check Error:", error);
        return portalJson({ error: "Failed to check resets." }, { status: 500 }, req);
    }
}
