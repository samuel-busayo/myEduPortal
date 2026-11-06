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
        (prisma as any).mockSubmission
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
        (prisma as any).mockSubmission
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
            {/* Header Card */}
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider bg-slate-900 text-white">
                            Results Governance
                        </span>
                        {activeSession && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                Session: {activeSession.name}
                            </span>
                        )}
                        {activeTerm && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Active Term: {activeTerm.name}
                            </span>
                        )}
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                        Score Submissions &amp; Approvals
                    </h1>
                    <p className="text-sm text-slate-500 max-w-2xl">
                        Review, verify, and approve subject score sheets submitted by teaching staff before publishing to class broadsheets and student report cards.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Link
                        href="/admin/broadsheet"
                        className="inline-flex items-center justify-center h-9 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
                    >
                        Master Broadsheet →
                    </Link>
                    <Link
                        href="/admin/report-sheets"
                        className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white transition-colors"
                    >
                        Report Cards →
                    </Link>
                </div>
            </div>

            {/* 4-Card Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Pending Review
                        </p>
                        <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold border ${pendingSubmissions.length > 0
                                    ? "bg-amber-50 text-amber-800 border-amber-200"
                                    : "bg-slate-50 text-slate-600 border-slate-200"
                                }`}
                        >
                            {pendingSubmissions.length > 0 ? "Action Required" : "Clear"}
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                        {pendingSubmissions.length}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        {termSubmissionsPending.length} termly · {mockSubmissionsPendingRaw.length} mock sheets
                    </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Approved &amp; Locked
                        </p>
                        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            {approvalRate}% Cleared
                        </span>
                    </div>
                    <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                        {approvedSubmissions.length}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        {termSubmissionsApproved.length} termly · {mockSubmissionsApprovedRaw.length} mock sheets
                    </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Termly Result Sheets
                    </p>
                    <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                        {totalTermCount}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        Feeds directly into Master Broadsheet
                    </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                        Mock Exam Sheets
                    </p>
                    <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">
                        {totalMockCount}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                        Dedicated mock assessment registers
                    </p>
                </div>
            </div>

            {/* Sub-Sections Tabs */}
            <Tabs defaultValue="pending" className="w-full space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <TabsList className="bg-slate-100 p-1 rounded-lg border border-slate-200 inline-flex h-auto self-start">
                        <TabsTrigger
                            value="pending"
                            className="rounded-md px-4 py-2 text-xs font-semibold text-slate-600 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-xs transition-all gap-2"
                        >
                            Pending Review Queue
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                {pendingSubmissions.length}
                            </span>
                        </TabsTrigger>
                        <TabsTrigger
                            value="approved"
                            className="rounded-md px-4 py-2 text-xs font-semibold text-slate-600 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-xs transition-all gap-2"
                        >
                            Approved Register
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                {approvedSubmissions.length}
                            </span>
                        </TabsTrigger>
                    </TabsList>

                    <p className="text-xs text-slate-500">
                        Reopening an approved or pending sheet returns it to <strong>Draft</strong> so the subject teacher can revise scores.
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
