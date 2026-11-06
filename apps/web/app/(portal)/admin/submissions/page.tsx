import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SubmissionList, SubmissionRecord } from "./submission-list";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Link from "next/link";

export default async function AdminSubmissionsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const [
        termSubmissionsPending,
        termSubmissionsApproved,
        mockSubmissionsPendingRaw,
        mockSubmissionsApprovedRaw,
        activeSession,
        activeTerm,
    ] = await Promise.all([
        prisma.scoreSubmission
            .findMany({
                where: { schoolId: user.schoolId, status: "PENDING" },
                include: {
                    subject: { select: { id: true, name: true } },
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                    session: { select: { id: true, name: true, isActive: true } },
                    term: { select: { id: true, name: true, isActive: true } },
                    teacher: { include: { user: { select: { name: true, email: true } } } },
                },
                orderBy: { submittedAt: "desc" },
            })
            .catch(() => []),
        prisma.scoreSubmission
            .findMany({
                where: { schoolId: user.schoolId, status: "APPROVED" },
                include: {
                    subject: { select: { id: true, name: true } },
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                    session: { select: { id: true, name: true, isActive: true } },
                    term: { select: { id: true, name: true, isActive: true } },
                    teacher: { include: { user: { select: { name: true, email: true } } } },
                },
                orderBy: { updatedAt: "desc" },
            })
            .catch(() => []),
        prisma.mockSubmission
            .findMany({
                where: { schoolId: user.schoolId, status: "PENDING" },
                include: {
                    subject: { select: { id: true, name: true } },
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                    mock: { select: { id: true, name: true } },
                    session: { select: { id: true, name: true, isActive: true } },
                    term: { select: { id: true, name: true, isActive: true } },
                    teacher: { include: { user: { select: { name: true, email: true } } } },
                },
                orderBy: { submittedAt: "desc" },
            })
            .catch(() => []),
        prisma.mockSubmission
            .findMany({
                where: { schoolId: user.schoolId, status: "APPROVED" },
                include: {
                    subject: { select: { id: true, name: true } },
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                    mock: { select: { id: true, name: true } },
                    session: { select: { id: true, name: true, isActive: true } },
                    term: { select: { id: true, name: true, isActive: true } },
                    teacher: { include: { user: { select: { name: true, email: true } } } },
                },
                orderBy: { updatedAt: "desc" },
            })
            .catch(() => []),
        prisma.academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
            select: { id: true, name: true },
        }),
        prisma.academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
            select: { id: true, name: true },
        }),
    ]);

    const mapSubmission = (s: any, isMock: boolean): SubmissionRecord => ({
        id: s.id,
        isMock,
        typeLabel: isMock ? s.mock?.name || "Mock Exam" : "Term Results",
        status: s.status,
        submittedAt: s.submittedAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
        subject: { id: s.subject.id, name: s.subject.name },
        class: { id: s.class.id, name: s.class.name },
        classArm: s.classArm ? { id: s.classArm.id, name: s.classArm.name } : null,
        session: s.session ? { id: s.session.id, name: s.session.name } : null,
        term: s.term ? { id: s.term.id, name: s.term.name } : null,
        teacherName: s.teacher?.user?.name || "Assigned Teacher",
        teacherEmail: s.teacher?.user?.email || null,
    });

    const pendingSubmissions: SubmissionRecord[] = [
        ...termSubmissionsPending.map((s) => mapSubmission(s, false)),
        ...mockSubmissionsPendingRaw.map((s: any) => mapSubmission(s, true)),
    ].sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());

    const approvedSubmissions: SubmissionRecord[] = [
        ...termSubmissionsApproved.map((s) => mapSubmission(s, false)),
        ...mockSubmissionsApprovedRaw.map((s: any) => mapSubmission(s, true)),
    ].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    const totalTermCount = termSubmissionsPending.length + termSubmissionsApproved.length;
    const totalMockCount = mockSubmissionsPendingRaw.length + mockSubmissionsApprovedRaw.length;
    const totalAll = pendingSubmissions.length + approvedSubmissions.length;
    const approvalRate = totalAll > 0 ? Math.round((approvedSubmissions.length / totalAll) * 100) : 100;

    return (
        <div className="space-y-6 pb-12">
            {/* Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-6 md:p-8 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Results Governance
                        </span>
                        {activeSession && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                Session: {activeSession.name}
                            </span>
                        )}
                        {activeTerm && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200">
                                Active Term: {activeTerm.name}
                            </span>
                        )}
                    </div>
                    <h1 className="text-2xl md:text-3xl lg:text-4xl font-black tracking-tight text-slate-900">
                        Score Submissions &amp; Approvals
                    </h1>
                    <p className="text-sm md:text-base text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Review, verify, and approve subject score sheets submitted by teaching staff before publishing to class broadsheets and student report cards.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <Link
                        href="/admin/broadsheet"
                        className="inline-flex items-center justify-center bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 font-bold text-sm px-4 h-11 rounded-xl transition-colors"
                    >
                        Master Broadsheet →
                    </Link>
                    <Link
                        href="/admin/report-sheets"
                        className="inline-flex items-center justify-center bg-primary hover:bg-primary/90 text-white font-bold text-sm px-5 h-11 rounded-xl shadow-sm transition-colors"
                    >
                        Report Cards →
                    </Link>
                </div>
            </div>

            {/* 4-Card KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-700">
                            Pending Review
                        </p>
                        <span
                            className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                                pendingSubmissions.length > 0
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-emerald-50 text-emerald-800 border-emerald-200"
                            }`}
                        >
                            {pendingSubmissions.length > 0 ? "Action Required" : "All Clear"}
                        </span>
                    </div>
                    <p className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2 tabular-nums">
                        {pendingSubmissions.length}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5">
                        {termSubmissionsPending.length} termly · {mockSubmissionsPendingRaw.length} mock sheets
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-700">
                            Approved &amp; Locked
                        </p>
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {approvalRate}% Cleared
                        </span>
                    </div>
                    <p className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2 tabular-nums">
                        {approvedSubmissions.length}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5">
                        {termSubmissionsApproved.length} termly · {mockSubmissionsApprovedRaw.length} mock sheets
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary">
                        Termly Result Sheets
                    </p>
                    <p className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2 tabular-nums">
                        {totalTermCount}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5">
                        Feeds directly into Master Broadsheet
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-5">
                    <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-violet-700">
                        Mock Exam Sheets
                    </p>
                    <p className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2 tabular-nums">
                        {totalMockCount}
                    </p>
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5">
                        Dedicated mock assessment registers
                    </p>
                </div>
            </div>

            {/* Sub-Sections Tabs */}
            <Tabs defaultValue="pending" className="w-full space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <TabsList className="bg-primary/[0.06] border border-primary/15 p-1 rounded-xl inline-flex h-auto self-start flex-wrap">
                        <TabsTrigger
                            value="pending"
                            className="rounded-lg px-4 h-10 text-sm font-semibold text-slate-700 hover:text-primary hover:bg-white/80 data-[state=active]:bg-primary data-[state=active]:text-white data-[state=active]:font-bold data-[state=active]:shadow-sm transition-all gap-2"
                        >
                            Pending Review Queue
                            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                {pendingSubmissions.length}
                            </span>
                        </TabsTrigger>
                        <TabsTrigger
                            value="approved"
                            className="rounded-lg px-4 h-10 text-sm font-semibold text-slate-700 hover:text-primary hover:bg-white/80 data-[state=active]:bg-primary data-[state=active]:text-white data-[state=active]:font-bold data-[state=active]:shadow-sm transition-all gap-2"
                        >
                            Approved Register
                            <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {approvedSubmissions.length}
                            </span>
                        </TabsTrigger>
                    </TabsList>

                    <p className="text-sm font-medium text-slate-700">
                        Reopening an approved or pending sheet returns it to <strong className="font-bold text-slate-900">Draft</strong> so the subject teacher can revise scores.
                    </p>
                </div>

                <TabsContent value="pending" className="outline-none mt-0">
                    <SubmissionList submissions={pendingSubmissions} isApproved={false} />
                </TabsContent>

                <TabsContent value="approved" className="outline-none mt-0">
                    <SubmissionList submissions={approvedSubmissions} isApproved={true} />
                </TabsContent>
            </Tabs>
        </div>
    );
}
