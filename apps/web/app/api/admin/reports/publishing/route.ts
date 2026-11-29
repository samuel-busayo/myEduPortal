import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";

export async function GET() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const schoolId = (session.user as any).schoolId;

    // Fetch all termly submissions for the school
    const submissions = await db.termlyReportSubmission.findMany({
        where: { schoolId },
        include: {
            class: true,
            classArm: true,
            term: true,
            session: true
        },
        orderBy: { updatedAt: 'desc' } as any
    });

    return NextResponse.json(submissions);
}

export async function POST(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const { submissionId, status } = await req.json();
    const schoolId = (session.user as any).schoolId;

    const submission = await db.termlyReportSubmission.findUnique({
        where: { id: submissionId },
        include: { class: true, classArm: true }
    });

    if (!submission || submission.schoolId !== schoolId) {
        return new NextResponse("Not Found", { status: 404 });
    }

    // Update the submission status
    const updated = await db.termlyReportSubmission.update({
        where: { id: submissionId },
        data: { status }
    });

    // If PUBLISHED, update all students' individual status in this class/arm
    if (status === "PUBLISHED") {
        const students = await db.studentProfile.findMany({
            where: {
                classId: submission.classId,
                ...(submission.classArmId ? { classArmId: submission.classArmId } : {}),
                schoolId
            }
        });

        // Upsert individual report status for each student
        const tasks = students.map(student => 
            db.studentReportStatus.upsert({
                where: {
                    studentId_termId_sessionId: {
                        studentId: student.id,
                        termId: submission.termId,
                        sessionId: submission.sessionId
                    }
                },
                create: {
                    studentId: student.id,
                    termId: submission.termId,
                    sessionId: submission.sessionId,
                    isPublished: true
                },
                update: {
                    isPublished: true
                }
            })
        );

        await Promise.all(tasks);
    }

    return NextResponse.json(updated);
}
