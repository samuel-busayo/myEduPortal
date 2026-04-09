import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { SubmissionList } from "./submission-list";
import { UploadCloud, ShieldAlert, BadgeCheck } from "lucide-react";

export default async function AdminSubmissionsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    // Fetch All Pending Submissions
    const submissions = await (prisma as any).scoreSubmission.findMany({
        where: { 
            schoolId: user.schoolId,
            status: "PENDING" 
        },
        include: {
            subject: true,
            class: true,
            classArm: true,
            teacher: {
                include: {
                    user: {
                        select: { name: true }
                    }
                }
            }
        },
        orderBy: { submittedAt: 'desc' }
    });

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-indigo-600 font-bold text-[10px] uppercase tracking-widest mb-0.5">
                    <UploadCloud className="h-3.5 w-3.5" /> Academic Integrity
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Result Submissions</h1>
                <p className="text-slate-400 font-medium italic text-xs">Review and approve academic results submitted by subject teachers.</p>
            </div>

            <div className="flex items-center gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                <div className="h-12 w-12 bg-amber-50 text-amber-600 rounded-lg flex items-center justify-center">
                    <ShieldAlert className="h-6 w-6" />
                </div>
                <div>
                    <h3 className="font-bold text-slate-900 uppercase text-sm tracking-tight">{submissions.length} Pending Actions</h3>
                    <p className="text-slate-500 text-xs font-medium italic">Final approval is required before results can be exported to broadsheets.</p>
                </div>
                <div className="ml-auto">
                    <div className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg font-black text-[9px] uppercase tracking-widest border border-emerald-100">
                        <BadgeCheck className="h-3.5 w-3.5" /> Institutional Review Mode
                    </div>
                </div>
            </div>

            <SubmissionList submissions={submissions} />
        </div>
    );
}
