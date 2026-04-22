import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";

export async function POST(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const { studentId, termId, sessionId, isPublished } = await req.json();

        if (!studentId || !termId || !sessionId) {
            return new NextResponse("Missing required fields", { status: 400 });
        }

        const reportStatus = await db.studentReportStatus.upsert({
            where: {
                studentId_termId_sessionId: {
                    studentId,
                    termId,
                    sessionId
                }
            },
            update: {
                isPublished
            },
            create: {
                studentId,
                termId,
                sessionId,
                isPublished
            }
        });

        return NextResponse.json(reportStatus);
    } catch (error) {
        console.error("[STUDENT_REPORT_TOGGLE_POST]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
