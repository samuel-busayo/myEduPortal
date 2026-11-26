import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";
import { ExamDetailClient } from "@/app/(portal)/admin/cbt/[examId]/exam-detail-client";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

export default async function TeacherExamDetailPage({
    params,
}: {
    params: Promise<{ examId: string }>;
}) {
    const session = await getCachedSession();
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    const { examId } = await params;

    // Parallelize exam, teacher profile, and classes queries
    const [exam, teacherProfile, classes] = await Promise.all([
        (prisma as any).exam.findFirst({
            where: { id: examId, schoolId: user.schoolId },
            include: {
                school: {
                    select: {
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
                class: { select: { name: true, arms: { select: { id: true, name: true } } } },
                classArm: { select: { name: true } },
                questions: {
                    include: { options: { orderBy: { label: "asc" } } },
                    orderBy: { orderIndex: "asc" },
                },
                _count: { select: { submissions: true } },
            },
        }),
        (prisma as any).teacherProfile.findUnique({
            where: { userId: user.id },
            select: {
                id: true,
                subjectAssignments: {
                    select: { subjectId: true, classId: true, classArmId: true },
                },
            },
        }),
        (prisma as any).class.findMany({
            where: { schoolId: user.schoolId, status: "ACTIVE" },
            select: {
                id: true,
                name: true,
                arms: { select: { id: true, name: true }, orderBy: { name: "asc" } },
            },
            orderBy: { name: "asc" },
        }),
    ]);

    if (!exam) notFound();
    if (!teacherProfile) redirect("/teacher/cbt");

    const isAssigned = teacherProfile.subjectAssignments.some((a: any) => {
        if (a.subjectId !== exam.subjectId || a.classId !== exam.classId) return false;
        if (!a.classArmId) return true; // Assigned to whole class

        if (exam.targetArmIds && exam.targetArmIds.length > 0) {
            return exam.targetArmIds.includes(a.classArmId);
        }
        if (exam.classArmId) {
            return exam.classArmId === a.classArmId;
        }
        return true; // Exam is for whole class, teacher is assigned to an arm
    });

    if (!isAssigned) redirect("/teacher/cbt");

    return (
        <div className="space-y-5 pb-12">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <Link href="/teacher/cbt" className="text-primary hover:underline">
                    Assessments Hub
                </Link>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="text-slate-800 truncate max-w-[260px] sm:max-w-md">{exam.title}</span>
            </div>
            <ExamDetailClient exam={exam} role={user.role} classes={classes} />
        </div>
    );
}
