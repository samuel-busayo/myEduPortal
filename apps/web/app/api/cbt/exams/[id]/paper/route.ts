import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

// GET /api/cbt/exams/[id]/paper — Fetch exam + formatted school metadata + ordered questions/options for PDF export
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { searchParams } = new URL(req.url);
    const auth = await requireCampusPortalAuth(
        req,
        ["ADMIN", "TEACHER", "DIRECTOR", "SUPERADMIN"],
        searchParams.get("campusId") || undefined
    );
    if (!auth.ok) return auth.response;

    const user = auth.context.user;
    const role = user.role;
    const schoolId = auth.schoolId;
    const { id: examId } = await params;

    try {
        const whereClause: any =
            role === "SUPERADMIN" ? { id: examId } : { id: examId, schoolId };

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
            return portalJson({ error: "Exam not found." }, { status: 404 });
        }

        // Enforce subject assignment scope for Teachers
        if (role === "TEACHER" && exam.createdBy !== user.id) {
            const teacherProfile = await (prisma as any).teacherProfile.findUnique({
                where: { userId: user.id },
                include: { subjectAssignments: true },
            });
            if (!teacherProfile) {
                return portalJson({ error: "Forbidden." }, { status: 403 });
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
                return portalJson({ error: "Forbidden." }, { status: 403 });
            }
        }

        return portalJson({ exam });
    } catch (error) {
        console.error("[CBT Paper Export API] Error:", error);
        return portalJson(
            { error: "Failed to load examination paper." },
            { status: 500 }
        );
    }
}
