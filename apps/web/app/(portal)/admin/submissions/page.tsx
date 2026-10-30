import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SubmissionList } from "./submission-list";
import { UploadCloud, ShieldAlert, BadgeCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default async function AdminSubmissionsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    // Parallel fetch for all termly & mock submissions with fault tolerance
    const [
        termSubmissionsPending,
        termSubmissionsApproved,
        mockSubmissionsPendingRaw,
        mockSubmissionsApprovedRaw
    ] = await Promise.all([
        prisma.scoreSubmission.findMany({
            where: { schoolId: user.schoolId, status: "PENDING" },
            include: {
                subject: true, class: true, classArm: true,
                teacher: { include: { user: { select: { name: true } } } }
            },
            orderBy: { submittedAt: 'desc' }
        }).catch(() => []),
        prisma.scoreSubmission.findMany({
            where: { schoolId: user.schoolId, status: "APPROVED" },
            include: {
                subject: true, class: true, classArm: true,
                teacher: { include: { user: { select: { name: true } } } }
            },
            orderBy: { updatedAt: 'desc' }
        }).catch(() => []),
        (prisma as any).mockSubmission.findMany({
            where: { schoolId: user.schoolId, status: "PENDING" },
            include: {
                subject: true, class: true, classArm: true, mock: true,
                teacher: { include: { user: { select: { name: true } } } }
            },
            orderBy: { submittedAt: 'desc' }
        }).catch(() => []),
        (prisma as any).mockSubmission.findMany({
            where: { schoolId: user.schoolId, status: "APPROVED" },
            include: {
                subject: true, class: true, classArm: true, mock: true,
                teacher: { include: { user: { select: { name: true } } } }
            },
            orderBy: { updatedAt: 'desc' }
        }).catch(() => [])
    ]);

    const pendingSubmissions = [
        ...termSubmissionsPending.map(s => ({ ...s, isMock: false, typeLabel: "Term Results" })),
        ...mockSubmissionsPendingRaw.map((s: any) => ({ ...s, isMock: true, typeLabel: s.mock.name }))
    ].sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());

    const approvedSubmissions = [
        ...termSubmissionsApproved.map(s => ({ ...s, isMock: false, typeLabel: "Term Results" })),
        ...mockSubmissionsApprovedRaw.map((s: any) => ({ ...s, isMock: true, typeLabel: s.mock.name }))
    ].sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                    <UploadCloud className="h-3.5 w-3.5" /> Academic Integrity
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Score Submission</h1>
                <p className="text-slate-400 font-medium italic text-xs">Review and manage academic results submitted by subject teachers.</p>
            </div>

            <Tabs defaultValue="pending" className="w-full space-y-6">
                <TabsList className="bg-slate-100/50 p-1 rounded-2xl border border-slate-200/60 inline-flex">
                    <TabsTrigger value="pending" className="rounded-xl px-6 py-2 text-[10px] font-black uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-primary transition-all">
                        Pending ({pendingSubmissions.length})
                    </TabsTrigger>
                    <TabsTrigger value="approved" className="rounded-xl px-6 py-2 text-[10px] font-black uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-emerald-600 transition-all">
                        Approved ({approvedSubmissions.length})
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="pending" className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 outline-none">
                    <div className="flex items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                        <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center">
                            <ShieldAlert className="h-6 w-6" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 uppercase text-sm tracking-tight">{pendingSubmissions.length} Pending Actions</h3>
                            <p className="text-slate-500 text-xs font-medium italic">Confirmation is required before results can be finalized.</p>
                        </div>
                        <div className="ml-auto">
                            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg font-black text-[9px] uppercase tracking-widest border border-emerald-100">
                                <BadgeCheck className="h-3.5 w-3.5" /> Institutional Review Mode
                            </div>
                        </div>
                    </div>
                    <SubmissionList submissions={pendingSubmissions} />
                </TabsContent>

                <TabsContent value="approved" className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300 outline-none">
                    <div className="flex items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                        <div className="h-12 w-12 bg-emerald-50 text-emerald-600 rounded-lg flex items-center justify-center">
                            <BadgeCheck className="h-6 w-6" />
                        </div>
                        <div>
                            <h3 className="font-bold text-slate-900 uppercase text-sm tracking-tight">{approvedSubmissions.length} Finalized Scores</h3>
                            <p className="text-slate-500 text-xs font-medium italic">These scores have been reviewed and approved for broadsheets.</p>
                        </div>
                    </div>
                    <SubmissionList submissions={approvedSubmissions} isApproved />
                </TabsContent>
            </Tabs>
        </div>
    );
}
