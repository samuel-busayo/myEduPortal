import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

// GET /api/cbt/exams/[id]/paper — Fetch exam + formatted school metadata + ordered questions/options for PDF export
export async function GET(
    _req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const user = session.user as any;
    const role = user.role as string;
    const allowedRoles = ["ADMIN", "SUPERADMIN", "TEACHER", "CLASS_TEACHER", "DIRECTOR"];
    if (!allowedRoles.includes(role)) {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const { id: examId } = await params;

    try {
        let whereClause: any = { id: examId };
        if (role === "DIRECTOR") {
            const directorProfile = await (prisma as any).directorProfile.findUnique({
                where: { userId: user.id },
                select: { groupId: true },
            });
            if (!directorProfile?.groupId) {
                return NextResponse.json({ error: "Forbidden." }, { status: 403 });
            }
            whereClause = {
                id: examId,
                school: { groupId: directorProfile.groupId },
            };
        } else if (role !== "SUPERADMIN") {
            whereClause = { id: examId, schoolId: user.schoolId };
        }

        const exam: any = await (prisma as any).exam.findFirst({
            where: whereClause,
            include: {
                school: {
                    select: {
                        id: true,
                        name: true,
                        campusName: true,
                        logoUrl: true,
                        email: true,
                        themePrimary: true,
                        themeSecondary: true,
                        reportSettings: {
                            select: {
                                reportSchoolName: true,
                                address: true,
                                slogan: true,
                                telephone: true,
                                email: true,
                            },
                        },
                    },
                },
                subject: { select: { name: true } },
                class: {
                    select: {
                        name: true,
                        arms: { select: { id: true, name: true } },
                    },
                },
                classArm: { select: { name: true } },
                creator: { select: { name: true, email: true } },
                questions: {
                    include: {
                        options: { orderBy: { label: "asc" } },
                    },
                    orderBy: { orderIndex: "asc" },
                },
            },
        });

        if (!exam) {
            return NextResponse.json({ error: "Exam not found." }, { status: 404 });
        }

        // Enforce subject assignment scope for Teachers / Class Teachers
        if (role === "TEACHER" || role === "CLASS_TEACHER") {
            const teacherProfile = await (prisma as any).teacherProfile.findUnique({
                where: { userId: user.id },
                include: { subjectAssignments: true },
            });
            if (!teacherProfile) {
                return NextResponse.json({ error: "Forbidden." }, { status: 403 });
            }

            const isAssigned = teacherProfile.subjectAssignments.some((a: any) => {
                if (a.subjectId !== exam.subjectId || a.classId !== exam.classId) return false;
                if (!a.classArmId) return true;
                if (exam.targetArmIds && exam.targetArmIds.length > 0) {
                    return exam.targetArmIds.includes(a.classArmId);
                }
                if (exam.classArmId) {
                    return exam.classArmId === a.classArmId;
                }
                return true;
            });

            if (!isAssigned) {
                return NextResponse.json({ error: "Forbidden." }, { status: 403 });
            }
        }

        return NextResponse.json({ exam });
    } catch (error) {
        console.error("[CBT Paper Export API] Error:", error);
        return NextResponse.json(
            { error: "Failed to load examination paper." },
            { status: 500 }
        );
    }
}

