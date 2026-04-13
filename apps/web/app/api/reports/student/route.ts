import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import { formatReportBreakdown, calculateGrade } from "@/lib/grading";

export async function GET(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    const termId = searchParams.get("termId");
    const sessionId = searchParams.get("sessionId");

    if (!studentId || !termId || !sessionId) {
        return new NextResponse("Missing parameters", { status: 400 });
    }

    const schoolId = (session.user as any).schoolId;

    // 1. Fetch scores and active grading system
    const [scores, reportSettings] = await Promise.all([
        db.score.findMany({
            where: { studentId, termId, sessionId },
            include: { subject: { select: { name: true } } }
        }),
        db.reportSettings.findUnique({
            where: { schoolId },
            include: { gradingSystem: { include: { rules: true } } }
        })
    ]);

    const gradingSystem = reportSettings?.gradingSystem as any;

    // 2. Format breakdown using the grading utility
    const breakdown = scores.map(score => {
        const total = (score.caScore || 0) + (score.examScore || 0); // Using caScore as simplified CA for now
        const { grade, remark } = calculateGrade(total, gradingSystem);
        
        return {
            subject: (score as any).subject?.name || "Unknown",
            ca1: score.caScore,
            ca2: 0,
            exam: score.examScore,
            total,
            grade,
            remark
        };
    });

    // 3. Calculate Summary Stats
    const totalSubjects = breakdown.length;
    const totalScore = breakdown.reduce((acc, curr) => acc + curr.total, 0);
    const averageScore = totalSubjects > 0 ? (totalScore / totalSubjects).toFixed(2) : "0.00";

    return NextResponse.json({
        breakdown,
        summary: {
            totalScore,
            averageScore,
            totalSubjects,
            gradingSystemName: gradingSystem?.name || "Standard"
        }
    });
}
