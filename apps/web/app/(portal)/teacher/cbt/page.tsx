import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { BookOpen, Users, ArrowRight, Monitor, FileText, FlaskConical, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const STATUS_FALLBACK = { label: "Draft", className: "text-slate-400 bg-slate-50 border-slate-100" };
const STATUS_MAP: Record<string, { label: string; className: string }> = {
    DRAFT:     { label: "Draft",     className: "text-slate-400 bg-slate-50 border-slate-100" },
    PUBLISHED: { label: "Published", className: "text-blue-600 bg-blue-50 border-blue-100" },
    ACTIVE:    { label: "Active",    className: "text-emerald-600 bg-emerald-50 border-emerald-100" },
    CLOSED:    { label: "Closed",    className: "text-rose-500 bg-rose-50 border-rose-100" },
};

import { CBTFilters } from "@/app/(portal)/admin/cbt/cbt-filters";

export default async function TeacherCBTPage({ searchParams }: { searchParams: Promise<{ classId?: string, startDate?: string, endDate?: string, sessionId?: string, termId?: string, type?: string }> }) {
    const { classId, startDate, endDate, sessionId, termId, type } = await searchParams;
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    const teacherProfile = await (prisma as any).teacherProfile.findUnique({
        where: { userId: user.id },
        include: { subjectAssignments: { include: { subject: true, class: true, classArm: true } } },
    });

    if (!teacherProfile) redirect("/teacher");

    // Get exams created by this teacher (or for subjects they teach)
    const subjectIds = teacherProfile.subjectAssignments.map((a: any) => a.subjectId);
    const classIds = teacherProfile.subjectAssignments.map((a: any) => a.classId);

    // Build unique classes for filter from assignments
    const classesForFilter = Array.from(new Map<string, { id: string, name: string }>(
        teacherProfile.subjectAssignments.map((a: any) => [a.class.id, { id: a.class.id, name: a.class.name }])
    ).values()).sort((a, b) => a.name.localeCompare(b.name));

    const whereClause: any = {
        schoolId: user.schoolId,
        subjectId: { in: subjectIds },
        classId: { in: classIds },
    };
    if (classId) {
        whereClause.classId = classId;
    }
    if (type && type !== "all") {
        whereClause.assessmentType = type.toUpperCase();
    }
    if (startDate || endDate) {
        whereClause.startAt = {};
        if (startDate) whereClause.startAt.gte = new Date(startDate);
        if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            whereClause.startAt.lte = end;
        }
    }

    const sessions = await (prisma as any).academicSession.findMany({
        where: { schoolId: user.schoolId },
        select: { id: true, name: true, startDate: true, endDate: true },
        orderBy: { startDate: "desc" }
    });

    const terms = await (prisma as any).academicTerm.findMany({
        where: { schoolId: user.schoolId },
        select: { id: true, name: true, sessionId: true, startDate: true, endDate: true },
        orderBy: { startDate: "desc" }
    });

    const allExams = await (prisma as any).exam.findMany({
        where: whereClause,
        include: {
            subject: { select: { name: true } },
            class: { select: { name: true, arms: { select: { id: true, name: true } } } },
            classArm: { select: { name: true } },
            _count: { select: { questions: true, submissions: true } },
        },
        orderBy: { createdAt: "desc" },
    });

    const exams = allExams.filter((exam: any) => {
        return teacherProfile.subjectAssignments.some((a: any) => {
            if (a.subjectId !== exam.subjectId || a.classId !== exam.classId) return false;
            if (!a.classArmId) return true; // Assigned to whole class
            
            if (exam.targetArmIds && exam.targetArmIds.length > 0) {
                return exam.targetArmIds.includes(a.classArmId);
            }
            if (exam.classArmId) {
                return exam.classArmId === a.classArmId;
            }
            return true;
        });
    });

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[11px] uppercase tracking-widest mb-0.5">
                        <Monitor className="h-3.5 w-3.5" /> Computer Based Assessment Management
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">My Assessments</h1>
                    <p className="text-slate-400 font-medium italic text-xs">Manage exams for your assigned subjects.</p>
                </div>
                <Button asChild className="bg-slate-900 hover:bg-primary text-white rounded-xl h-10 px-6 font-bold transition-all uppercase tracking-widest text-[11px] shadow-sm w-fit">
                    <Link href="/teacher/cbt/create">
                        Create Exam
                    </Link>
                </Button>
            </div>

            {/* CBT Navigation Tabs */}
            <div className="flex flex-col gap-4 border-b border-slate-100 mb-6 pb-4">
                <div className="flex items-center gap-1">
                    <Link href="/teacher/cbt" className="px-5 py-2 text-xs font-black uppercase tracking-widest rounded-full transition-all bg-primary text-white shadow-sm border border-primary">
                        Manage Exams
                    </Link>
                    <Link href="/teacher/cbt/results" className="px-5 py-2 text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded-full transition-all">
                        Results Analytics
                    </Link>
                </div>

                <CBTFilters classes={classesForFilter} sessions={sessions} terms={terms} baseUrl="/teacher/cbt" />
            </div>

            <div className="space-y-4">
                {exams.map((exam: any) => {
                    const s = STATUS_MAP[exam.status] ?? STATUS_FALLBACK;
                    return (
                        <Card key={exam.id} className="overflow-hidden border-slate-100 border hover:border-primary transition-all group shadow-sm hover:shadow-md bg-white rounded-2xl">
                            <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    <div className="h-12 w-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-white transition-all">
                                        <FileText className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 mb-0.5 mt-1 flex-wrap">
                                            <h3 className="text-base font-black text-slate-900 group-hover:text-primary transition-colors uppercase leading-tight">
                                                {exam.title}
                                            </h3>
                                                                                        {/* Exam Type Badge */}
                                            {(() => {
                                                const examType = (exam.assessmentType || "CBT").toUpperCase();
                                                if (examType === "CBP") {
                                                    return (
                                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-purple-700 bg-purple-50 border-purple-200 flex items-center gap-1">
                                                            <FlaskConical className="h-2.5 w-2.5 text-purple-600" /> CBP Practical
                                                        </span>
                                                    );
                                                }
                                                if (examType === "CBE") {
                                                    return (
                                                        <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-indigo-700 bg-indigo-50 border-indigo-200 flex items-center gap-1">
                                                            <Monitor className="h-2.5 w-2.5 text-indigo-600" /> CBE Combined
                                                        </span>
                                                    );
                                                }
                                                return (
                                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-blue-700 bg-blue-50 border-blue-200 flex items-center gap-1">
                                                        <CheckCircle2 className="h-2.5 w-2.5 text-blue-600" /> CBT
                                                    </span>
                                                );
                                            })()}
                                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${s.className}`}>
                                                {s.label}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2.5 flex-wrap">
                                            <p className="text-slate-400 font-bold text-[11px] uppercase flex items-center gap-1 tracking-tight">
                                                <BookOpen className="h-3 w-3" /> {exam.subject.name}
                                            </p>
                                            <div className="h-1 w-1 rounded-full bg-slate-200" />
                                            <p className="text-slate-400 font-bold text-[11px] uppercase flex items-center gap-1 tracking-tight">
                                                <Users className="h-3 w-3" />
                                                {exam.class.name} <span className="text-slate-300 mx-1">/</span> {
                                                    exam.targetArmIds && exam.targetArmIds.length > 0
                                                        ? exam.class.arms.filter((a: any) => exam.targetArmIds.includes(a.id)).map((a: any) => a.name).join(", ")
                                                        : (exam.classArm?.name || "All Arms")
                                                }
                                            </p>
                                            <div className="h-1 w-1 rounded-full bg-slate-200" />
                                            <span className="text-[10px] font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                                                {exam._count.questions} Qs -- {exam.duration} mins -- {exam.totalScore} pts
                                            </span>
                                            {exam._count.submissions > 0 && (
                                                <>
                                                    <div className="h-1 w-1 rounded-full bg-slate-200" />
                                                    <span className="text-[10px] font-black uppercase text-slate-500">
                                                        {exam._count.submissions} submitted
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <Button asChild className="bg-slate-900 hover:bg-primary text-white rounded-xl h-10 px-6 font-bold transition-all uppercase tracking-widest text-[11px] shadow-sm shrink-0">
                                    <Link href={`/teacher/cbt/${exam.id}`}>
                                        Manage <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                                    </Link>
                                </Button>
                            </div>
                        </Card>
                    );
                })}

                {exams.length === 0 && (
                    <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-16 text-center">
                        <div className="h-16 w-16 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <Monitor className="h-8 w-8" />
                        </div>
                        <p className="text-slate-400 font-bold italic text-lg">No exams yet.</p>
                        <p className="text-slate-400 text-sm mt-1">Create an exam for your assigned subjects.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
