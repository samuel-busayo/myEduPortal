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
    const schoolId = (session.user as any).schoolId;

    if (!classId) return new NextResponse("Missing classId", { status: 400 });

    try {
        const students = await db.studentProfile.findMany({
            where: {
                classId,
                classArmId: classArmId || null,
                schoolId
            },
            include: {
                user: {
                    select: { name: true }
                }
            },
            orderBy: {
                user: { name: 'asc' }
            }
        });

        return NextResponse.json(students);
    } catch (error) {
        console.error("[BATCH_STUDENTS_GET]", error);
        return new NextResponse("Internal Error", { status: 500 });
    }
}
