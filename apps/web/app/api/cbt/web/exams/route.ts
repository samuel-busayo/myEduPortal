import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateWebCbtStudent } from "@/lib/cbt-web-auth";

const SAFE_QUESTION_SELECT = {
    id: true,
    body: true,
    imageUrl: true,
    orderIndex: true,
    scoreValue: true,
    questionType: true,
    filePrompt: true,
    options: {
        select: {
            id: true,
            label: true,
            body: true,
            imageUrl: true,
        },
        orderBy: { label: "asc" as const },
    },
};

export async function GET(req: Request) {
    try {
        const auth = await authenticateWebCbtStudent(req);
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error }, { status: auth.status });
        }

        const { student, excludedSubjectIds } = auth;
        const { searchParams } = new URL(req.url);
        const requestedExamId = searchParams.get("examId")?.trim() || null;
        const now = new Date();

        const classWideArmConditions = [
            { classArmId: null, targetArmIds: { isEmpty: true } },
            { classArmId: null, targetArmIds: { equals: [] as string[] } },
        ];
        const armFilter = student.classArmId
            ? {
                OR: [
                    { classArmId: student.classArmId },
                    { targetArmIds: { has: student.classArmId } },
                    ...classWideArmConditions,
                ],
            }
            : { OR: classWideArmConditions };

        if (requestedExamId) {
            const exam = await prisma.exam.findFirst({
                where: {
                    id: requestedExamId,
                    schoolId: student.schoolId,
                    classId: student.classId,
                    ...armFilter,
                    status: { in: ["PUBLISHED", "ACTIVE"] },
                    endAt: { gte: now },
                },
                select: {
                    id: true,
                    title: true,
                    subjectId: true,
                    classId: true,
                    classArmId: true,
                    targetArmIds: true,
                    totalScore: true,
                    duration: true,
                    startAt: true,
                    endAt: true,
                    status: true,
                    shuffleItems: true,
                    assessmentType: true,
                    allowFileUpload: true,
                    subject: { select: { name: true } },
                    questions: {
                        select: SAFE_QUESTION_SELECT,
                        orderBy: { orderIndex: "asc" },
                    },
                },
            });

            if (!exam || excludedSubjectIds.has(exam.subjectId)) {
                return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
            }

            if (new Date(exam.startAt).getTime() > now.getTime()) {
                return NextResponse.json(
                    {
                        error: `This assessment is scheduled to start on ${new Date(exam.startAt).toLocaleString()} and is not open yet.`,
                        code: "NOT_STARTED",
                        startAt: exam.startAt,
                    },
                    { status: 403 }
                );
            }

            return NextResponse.json({
                ...exam,
                subjectName: exam.subject?.name || "General",
                questionCount: exam.questions.length,
            });
        }

        const existingSubmissions = await prisma.examSubmission.findMany({
            where: {
                studentId: student.id,
                OR: [
                    { status: { in: ["SUBMITTED", "GRADED"] } },
                    { submittedAt: { not: null } },
                ],
            },
            select: { examId: true },
        });
        const submittedExamIds = new Set(existingSubmissions.map((s) => s.examId));

        const examsRaw = await prisma.exam.findMany({
            where: {
                schoolId: student.schoolId,
                classId: student.classId,
                ...armFilter,
                status: { in: ["PUBLISHED", "ACTIVE"] },
                endAt: { gte: now },
            },
            select: {
                id: true,
                title: true,
                subjectId: true,
                classId: true,
                classArmId: true,
                targetArmIds: true,
                totalScore: true,
                duration: true,
                startAt: true,
                endAt: true,
                status: true,
                passMark: true,
                instructions: true,
                shuffleItems: true,
                assessmentType: true,
                allowFileUpload: true,
                subject: { select: { name: true } },
                questions: {
                    select: SAFE_QUESTION_SELECT,
                    orderBy: { orderIndex: "asc" },
                },
            },
            orderBy: { startAt: "asc" },
        });

        const nowMs = now.getTime();
        const visibleRaw = examsRaw.filter(
            (exam) =>
                !submittedExamIds.has(exam.id) &&
                !excludedSubjectIds.has(exam.subjectId)
        );

        const activeExams = visibleRaw
            .filter((exam) => new Date(exam.startAt).getTime() <= nowMs)
            .map((exam) => ({
                ...exam,
                schoolId: student.schoolId,
                studentId: student.id,
                subjectName: exam.subject?.name || "General",
                questionCount: exam.questions.length,
            }));

        const upcomingExams = visibleRaw
            .filter((exam) => new Date(exam.startAt).getTime() > nowMs)
            .map((exam) => ({
                id: exam.id,
                title: exam.title,
                subjectId: exam.subjectId,
                subjectName: exam.subject?.name || "General",
                classId: exam.classId,
                classArmId: exam.classArmId,
                targetArmIds: exam.targetArmIds,
                totalScore: exam.totalScore,
                duration: exam.duration,
                startAt: exam.startAt,
                endAt: exam.endAt,
                status: exam.status,
                passMark: exam.passMark,
                assessmentType: exam.assessmentType,
                allowFileUpload: exam.allowFileUpload,
                schoolId: student.schoolId,
                studentId: student.id,
                questionCount: exam.questions.length,
            }));

        return NextResponse.json({ exams: activeExams, upcomingExams });
    } catch (error) {
        console.error("[cbt/web/exams GET] Error:", error);
        return NextResponse.json(
            { error: "Failed to fetch active assessments." },
            { status: 500 }
        );
    }
}
