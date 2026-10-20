import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { BookOpen, Users, ArrowRight, PlusCircle, Eye, FileText, Clock, CheckCircle2, XCircle, Monitor, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { CBTFilters } from "./cbt-filters";

export default async function AdminCBTPage({ searchParams }: { searchParams: Promise<{ classId?: string, startDate?: string, endDate?: string, sessionId?: string, termId?: string, type?: string }> }) {
    const { classId, startDate, endDate, sessionId, termId, type } = await searchParams;
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const whereClause: any = {};
    if (user.role !== "SUPERADMIN") {
        whereClause.schoolId = user.schoolId;
    }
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

    const classesForFilter = await (prisma as any).class.findMany({
        where: { schoolId: user.schoolId, status: "ACTIVE" },
        select: { id: true, name: true },
        orderBy: { name: "asc" }
    });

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

    const exams = await (prisma as any).exam.findMany({
        where: whereClause,
        include: {
            subject: { select: { name: true } },
            class: { select: { name: true, arms: { select: { id: true, name: true } } } },
            classArm: { select: { name: true } },
            _count: { select: { questions: true, submissions: true } },
        },
        orderBy: { createdAt: "desc" },
    });

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Page Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[11px] uppercase tracking-widest mb-0.5">
                        <Monitor className="h-3.5 w-3.5" /> Computer Based Assessment Management
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Manage Exams</h1>
                    <p className="text-slate-400 font-medium italic text-xs">Create and manage computer-based tests for your students.</p>
                </div>
                <Button asChild className="bg-slate-900 hover:bg-primary text-white rounded-xl h-10 px-6 font-bold transition-all uppercase tracking-widest text-[11px] shadow-sm w-fit">
                    <Link href="/admin/cbt/create">
                        <PlusCircle className="h-3.5 w-3.5 mr-2" /> New Exam
                    </Link>
                </Button>
            </div>

            {/* CBT Navigation Tabs */}
            <div className="flex flex-col gap-4 border-b border-slate-100 mb-6 pb-4">
                <div className="flex items-center gap-1">
                    <Link href="/admin/cbt" className="px-5 py-2 text-xs font-black uppercase tracking-widest rounded-full transition-all bg-primary text-white shadow-sm border border-primary">
                        Manage Exams
                    </Link>
                    <Link href="/admin/cbt/results" className="px-5 py-2 text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded-full transition-all">
                        Results Analytics
                    </Link>
                </div>

                <CBTFilters classes={classesForFilter} sessions={sessions} terms={terms} baseUrl="/admin/cbt" />
            </div>

            {/* Exam List */}
            <div className="space-y-4">
                {exams.map((exam: any) => {
                    const FALLBACK = { label: "Draft", className: "text-slate-400 bg-slate-50 border-slate-100" };
                    const statusMap: Record<string, { label: string; className: string }> = {
                        DRAFT:     { label: "Draft",     className: "text-slate-400 bg-slate-50 border-slate-100" },
                        PUBLISHED: { label: "Published", className: "text-blue-600 bg-blue-50 border-blue-100" },
                        ACTIVE:    { label: "Active",    className: "text-emerald-600 bg-emerald-50 border-emerald-100" },
                        CLOSED:    { label: "Closed",    className: "text-rose-500 bg-rose-50 border-rose-100" },
                    };
                    const s = statusMap[exam.status] ?? FALLBACK;
                    
                    const activeArmNames = exam.targetArmIds && exam.targetArmIds.length > 0
                        ? exam.class.arms.filter((a: any) => exam.targetArmIds.includes(a.id)).map((a: any) => a.name).join(", ")
                        : (exam.classArm?.name || "All Arms");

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
                                                <BookOpen className="h-3 w-3" />
                                                {exam.subject.name}
                                            </p>
                                            <div className="h-1 w-1 rounded-full bg-slate-200" />
                                            <p className="text-slate-400 font-bold text-[11px] uppercase flex items-center gap-1 tracking-tight">
                                                <Users className="h-3 w-3" />
                                                {exam.class.name} <span className="text-slate-300 mx-1">/</span> {activeArmNames}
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
                                    <Link href={`/admin/cbt/${exam.id}`}>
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
                        <p className="text-slate-400 font-bold italic text-lg">No exams created yet.</p>
                        <p className="text-slate-400 text-sm mt-1">Create your first CBT exam to get started.</p>
                        <Button asChild className="mt-6 bg-slate-900 hover:bg-primary text-white rounded-xl h-10 px-6 font-bold uppercase tracking-widest text-[11px]">
                            <Link href="/admin/cbt/create">
                                <PlusCircle className="h-3.5 w-3.5 mr-2" /> Create Exam
                            </Link>
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
