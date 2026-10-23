import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.NEXTAUTH_SECRET || "cbt-fallback-secret";

function verifyToken(req: NextRequest) {
    const auth = req.headers.get("Authorization");
    if (!auth?.startsWith("Bearer ")) return null;
    try {
        return jwt.verify(auth.slice(7), JWT_SECRET) as any;
    } catch {
        return null;
    }
}

// GET /api/cbt/exams — Returns published/active exams for the student's class
export async function GET(req: NextRequest) {
    const payload = verifyToken(req);
    if (!payload) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

    const now = new Date();

    try {
        const armFilter = payload.classArmId
            ? {
                OR: [
                    { targetArmIds: { has: payload.classArmId } },
                    {
                        AND: [
                            { targetArmIds: { equals: [] } },
                            { classArmId: null }
                        ]
                    },
                    { classArmId: payload.classArmId }
                ]
              }
            : {
                AND: [
                    { targetArmIds: { equals: [] } },
                    { classArmId: null }
                ]
              };

        // Check which exams the student has already submitted (and not reset)
        const submissions = await (prisma as any).examSubmission.findMany({
            where: {
                studentId: payload.studentId,
                OR: [
                    { status: { in: ["SUBMITTED", "GRADED"] } },
                    { submittedAt: { not: null } }
                ],
            },
            select: { examId: true, status: true, syncStatus: true },
        });

        const submittedExamIds = submissions.map((s: any) => s.examId);

        const exams = await (prisma as any).exam.findMany({
            where: {
                schoolId: payload.schoolId,
                classId: payload.classId,
                ...armFilter,
                status: { in: ["PUBLISHED", "ACTIVE"] },
                endAt: { gte: now }, // Only exams that haven't ended
                ...(submittedExamIds.length > 0 ? { id: { notIn: submittedExamIds } } : {}),
            },
            select: {
                id: true,
                title: true,
                subjectId: true,
                classId: true,
                classArmId: true,
                totalScore: true,
                duration: true,
                startAt: true,
                endAt: true,
                status: true,
                passMark: true,
                instructions: true,
                assessmentType: true,
                allowFileUpload: true,
                subject: { select: { name: true } },
                _count: { select: { questions: true } },
            },
            orderBy: { startAt: "asc" },
        });

        const submissionMap = new Map(submissions.map((s: any) => [s.examId, s]));

        const examsWithStatus = exams.map((exam: any) => ({
            ...exam,
            questionCount: exam._count.questions,
            submission: submissionMap.get(exam.id) || null,
        }));

        return NextResponse.json({ exams: examsWithStatus });
    } catch (error) {
        console.error("CBT Exams Fetch Error:", error);
        return NextResponse.json({ error: "Failed to fetch exams." }, { status: 500 });
    }
}
