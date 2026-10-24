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

// GET /api/cbt/exams/[id]/questions — Download full question set for offline use
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const payload = verifyToken(req);
    if (!payload) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

    const { id: examId } = await params;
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

        const exam = await (prisma as any).exam.findFirst({
            where: {
                id: examId,
                schoolId: payload.schoolId,
                classId: payload.classId,
                ...armFilter,
                status: { in: ["PUBLISHED", "ACTIVE"] },
                endAt: { gte: now },
            },
        });

        if (!exam) {
            return NextResponse.json({ error: "Exam not found or not available." }, { status: 404 });
        }

        // Check if student already submitted
        const existingSubmission = await (prisma as any).examSubmission.findFirst({
            where: { examId, studentId: payload.studentId },
        });
        if (existingSubmission?.status === "SUBMITTED" || existingSubmission?.status === "GRADED") {
            return NextResponse.json({ error: "You have already submitted this exam." }, { status: 409 });
        }

        // Return questions with options but WITHOUT isCorrect to prevent cheating
        const questions = await (prisma as any).question.findMany({
            where: { examId },
            select: {
                id: true,
                body: true,
                imageUrl: true,
                orderIndex: true,
                questionType: true,
                filePrompt: true,
                scoreValue: true,
                options: {
                    select: {
                        id: true,
                        label: true,
                        body: true,
                        imageUrl: true,
                        // isCorrect is intentionally excluded for security
                    },
                    orderBy: { label: "asc" },
                },
            },
            orderBy: { orderIndex: "asc" },
        });

        return NextResponse.json({
            exam: {
                id: exam.id,
                title: exam.title,
                duration: exam.duration,
                totalScore: exam.totalScore,
                startAt: exam.startAt,
                endAt: exam.endAt,
                instructions: exam.instructions,
                assessmentType: exam.assessmentType,
                allowFileUpload: exam.allowFileUpload,
            },
            questions,
        });
    } catch (error) {
        console.error("CBT Questions Fetch Error:", error);
        return NextResponse.json({ error: "Failed to fetch questions." }, { status: 500 });
    }
}
