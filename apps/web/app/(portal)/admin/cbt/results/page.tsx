import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Monitor, PlusCircle, BarChart3, Users, Clock, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { CBTFilters } from "../cbt-filters";

export default async function AdminCBTResultsPage({ searchParams }: { searchParams: Promise<{ classId?: string, startDate?: string, endDate?: string, sessionId?: string, termId?: string, type?: string }> }) {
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

    // Only get exams that have submissions
    const activeExams = exams.filter((e: any) => e._count.submissions > 0);

    const grouped = activeExams.reduce((acc: any, exam: any) => {
        const activeArmNames = exam.targetArmIds && exam.targetArmIds.length > 0
            ? exam.class.arms?.filter((a: any) => exam.targetArmIds.includes(a.id)).map((a: any) => a.name).join(", ")
            : (exam.classArm?.name || "All Arms");

        const key = `${exam.subject.name} - ${exam.class.name} (${activeArmNames})`;
        if (!acc[key]) acc[key] = [];
        acc[key].push(exam);
        return acc;
    }, {} as Record<string, any[]>);

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Page Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[11px] uppercase tracking-widest mb-0.5">
                        <Monitor className="h-3.5 w-3.5" /> CBT Management
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Results Analytics</h1>
                    <p className="text-slate-400 font-medium italic text-xs">View and manage student results for all active computer-based tests.</p>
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
                    <Link href="/admin/cbt" className="px-5 py-2 text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-slate-700 hover:bg-slate-50 rounded-full transition-all">
                        Manage Exams
                    </Link>
                    <Link href="/admin/cbt/results" className="px-5 py-2 text-xs font-black uppercase tracking-widest rounded-full transition-all bg-primary text-white shadow-sm border border-primary">
                        Results Analytics
                    </Link>
                </div>

                <CBTFilters classes={classesForFilter} sessions={sessions} terms={terms} baseUrl="/admin/cbt/results" />
            </div>

            {/* Results List */}
            <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-2 items-start">
                {Object.keys(grouped).length === 0 ? (
                    <div className="col-span-full bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-16 text-center">
                        <div className="h-16 w-16 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <BarChart3 className="h-8 w-8" />
                        </div>
                        <p className="text-slate-400 font-bold italic text-lg">No results yet.</p>
                        <p className="text-slate-400 text-sm mt-1">Exams will appear here once students submit their attempts.</p>
                    </div>
                ) : (
                    Object.entries(grouped).map(([groupKey, groupExams]: [string, any]) => (
                        <div key={groupKey} className="space-y-3">
                            <h2 className="text-[10px] font-black uppercase tracking-[0.1em] text-slate-400 flex items-center gap-2 mb-1">
                                <span className="h-1.5 w-1.5 rounded-full bg-primary/30 block" /> {groupKey}
                            </h2>
                            <div className="grid gap-4 sm:grid-cols-1">
                                {groupExams.map((exam: any) => (
                                    <Card key={exam.id} className="overflow-hidden border-slate-100 border hover:border-primary/50 transition-all group shadow-sm bg-white rounded-2xl flex flex-col h-full">
                                        <div className="p-4 flex-1 flex flex-col gap-3 border-b border-slate-50">
                                            <div className="flex items-start justify-between gap-4">
                                                                                                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded border leading-none tracking-wider text-slate-500 bg-slate-100">
                                                            {exam.assessmentType || "CBT"}
                                                        </span>
                                                    </div>
                                                <h3 className="text-[13px] font-black text-slate-900 group-hover:text-primary transition-colors uppercase leading-tight line-clamp-2">
                                                    {exam.title}
                                                </h3>
                                            </div>
                                            
                                            <div className="grid grid-cols-2 gap-2 mt-auto">
                                                <div className="bg-slate-50 rounded-xl p-2.5 flex flex-col gap-0.5">
                                                    <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Submissions</span>
                                                    <span className="text-sm font-bold text-slate-700 flex items-center gap-1.5 leading-none">
                                                        <Users className="h-3 w-3 text-slate-400" />
                                                        {exam._count.submissions}
                                                    </span>
                                                </div>
                                                <div className="bg-slate-50 rounded-xl p-2.5 flex flex-col gap-0.5">
                                                    <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">Total Pts</span>
                                                    <span className="text-sm font-bold text-slate-700 flex items-center gap-1.5 leading-none">
                                                        <BarChart3 className="h-3 w-3 text-slate-400" />
                                                        {exam.totalScore}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="p-2 bg-slate-50/50">
                                            <Button asChild variant="ghost" className="w-full text-[10px] uppercase font-black tracking-widest text-primary hover:text-primary hover:bg-primary/5 justify-between">
                                                <Link href={`/admin/cbt/${exam.id}/results`}>
                                                    View Analytics <History className="h-3.5 w-3.5" />
                                                </Link>
                                            </Button>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
