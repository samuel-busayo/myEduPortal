import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ExamDetailClient } from "@/app/(portal)/admin/cbt/[examId]/exam-detail-client";
import { Monitor, ChevronRight } from "lucide-react";
import Link from "next/link";

export default async function TeacherExamDetailPage({ params }: { params: Promise<{ examId: string }> }) {
    const session = await getServerSession(authOptions);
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
            include: { subjectAssignments: true }
        }),
        (prisma as any).class.findMany({
            where: { schoolId: user.schoolId, status: "ACTIVE" },
            include: { arms: true },
            orderBy: { name: "asc" }
        })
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
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                <Monitor className="h-3 w-3 text-primary" />
                <Link href="/teacher/cbt" className="text-primary hover:underline">My CBT Exams</Link>
                <ChevronRight className="h-3 w-3" />
                <span className="text-slate-600 truncate max-w-[200px]">{exam.title}</span>
            </div>
            <ExamDetailClient exam={exam} role={user.role} classes={classes} />
        </div>
    );
}
