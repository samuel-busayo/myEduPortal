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

    if (!studentId || !termId || !sessionId) {
        return new NextResponse("Missing parameters", { status: 400 });
    }

    // Security: Students can only see their own reports
    if ((session.user as any).role === "STUDENT" && (session.user as any).studentProfileId !== studentId) {
        // Double check studentProfileId from user
        const user = await db.user.findUnique({
            where: { id: (session.user as any).id },
            include: { studentProfile: true }
        });
        if (user?.studentProfile?.id !== studentId) {
            return new NextResponse("Forbidden", { status: 403 });
        }
    }

    try {

        const [student, scores, gradingSystem, reportStatus, school] = await Promise.all([
            db.studentProfile.findUnique({
                where: { id: studentId },
                include: {
                    class: true,
                    classArm: true,
                    user: {
                        select: { name: true, email: true }
                    }
                }
            }),
            db.score.findMany({
                where: {
                    studentId,
                    termId,
                    sessionId
                },
                include: {
                    subject: true
                }
            }),
            db.gradingSystem.findFirst({
                where: {
                    schoolId: (session.user as any).schoolId,
                    isDefault: true
                },
                include: {
                    rules: true
                }
            }),
            db.studentReportStatus.findUnique({
                where: {
                    studentId_termId_sessionId: {
                        studentId,
                        termId,
                        sessionId
                    }
                }
            }),
            db.school.findUnique({
                where: { id: (session.user as any).schoolId }
            })
        ]);

        if (!student) return new NextResponse("Student not found", { status: 404 });

        return NextResponse.json({
            student,
            scores,
            gradingSystem,
            reportStatus,
            school,
            metadata: {
                term: await db.academicTerm.findUnique({ where: { id: termId } }),
                session: await db.academicSession.findUnique({ where: { id: sessionId } })
            }
        });
    } catch (error) {
        console.error("[REPORT_DETAILS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
