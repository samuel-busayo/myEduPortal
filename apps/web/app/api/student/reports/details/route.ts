import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";

export async function GET(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    const termId = searchParams.get("termId");
    const sessionId = searchParams.get("sessionId");
    const mockId = searchParams.get("mockId");

    if (!studentId || !termId || !sessionId) {
        return new NextResponse("Missing parameters", { status: 400 });
    }

    // Security: Students can only see their own reports
    if ((session.user as any).role === "STUDENT" && (session.user as any).studentProfileId !== studentId) {
        const user = await db.user.findUnique({
            where: { id: (session.user as any).id },
            include: { studentProfile: true }
        });
        if (user?.studentProfile?.id !== studentId) {
            return new NextResponse("Forbidden", { status: 403 });
        }
    }

    try {
        let scoresPromise, mockPromise;

        if (mockId) {
            scoresPromise = (db as any).mockScore.findMany({
                where: { studentId, mockId },
                include: { subject: true }
            });
            mockPromise = (db as any).mockExam.findUnique({
                where: { id: mockId }
            });
        } else {
            scoresPromise = db.score.findMany({
                where: { studentId, termId, sessionId },
                include: { subject: true }
            });
            mockPromise = Promise.resolve(null);
        }

        const [student, scores, defaultGradingSystem, reportStatus, school, mock, term, acaSession] = await Promise.all([
            db.studentProfile.findUnique({
                where: { id: studentId },
                include: { class: true, classArm: true, user: { select: { name: true, email: true } } }
            }),
            scoresPromise,
            db.gradingSystem.findFirst({
                where: { schoolId: (session.user as any).schoolId, isDefault: true },
                include: { rules: true }
            }),
            db.studentReportStatus.findUnique({
                where: { studentId_termId_sessionId: { studentId, termId, sessionId } }
            }),
            db.school.findUnique({
                where: { id: (session.user as any).schoolId }
            }),
            mockPromise,
            db.academicTerm.findUnique({ where: { id: termId } }),
            db.academicSession.findUnique({ where: { id: sessionId } })
        ]);

        if (!student) return new NextResponse("Student not found", { status: 404 });

        let finalGradingSystem = defaultGradingSystem;
        if (mock && mock.gradingSystemId) {
            const mgSys = await db.gradingSystem.findUnique({
                where: { id: mock.gradingSystemId },
                include: { rules: true }
            });
            if (mgSys) finalGradingSystem = mgSys;
        }

        return NextResponse.json({
            student,
            scores,
            gradingSystem: finalGradingSystem,
            reportStatus,
            school,
            metadata: {
                term: mock ? { ...term, name: mock.name } : term,
                session: acaSession,
                isMock: !!mockId
            }
        });
    } catch (error) {
        console.error("[REPORT_DETAILS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
