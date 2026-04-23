import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";

export async function GET(req: Request) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "ADMIN") {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const classId = searchParams.get("classId");
    const classArmId = searchParams.get("classArmId");
    const termId = searchParams.get("termId");
    const sessionId = searchParams.get("sessionId");
    const schoolId = (session.user as any).schoolId;

    if (!classId) return new NextResponse("Missing classId", { status: 400 });

    try {
        const students = await db.studentProfile.findMany({
            where: {
                classId,
                classArmId: classArmId === "null" || !classArmId ? null : classArmId,
                schoolId
            },
            include: {
                user: {
                    select: { name: true }
                },
                reportStatuses: {
                    where: {
                        termId: termId || undefined,
                        sessionId: sessionId || undefined
                    },
                    select: { isPublished: true }
                }
            },
            orderBy: {
                user: { name: 'asc' }
            }
        });

        // Flatten for easy use in UI
        const flattened = students.map((s: any) => ({
            ...s,
            isPublished: s.reportStatuses?.[0]?.isPublished ?? false
        }));

        return NextResponse.json(flattened);
    } catch (error) {
        console.error("[BATCH_STUDENTS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
