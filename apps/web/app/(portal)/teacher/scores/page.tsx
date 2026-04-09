import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { BookOpen, Users, ArrowRight, ShieldAlert, UploadCloud, Loader2, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function TeacherScoresSelectionPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    
    if (user.role !== "TEACHER") {
        if (user.role === "ADMIN" || user.role === "SUPERADMIN") redirect("/admin");
    }

    const teacherProfile = await (prisma as any).teacherProfile.findUnique({
        where: { userId: user.id },
        include: {
            subjectAssignments: {
                include: {
                    subject: true,
                    class: true,
                    classArm: true
                }
            }
        }
    });

    if (!teacherProfile) {
        return (
            <div className="p-10 text-center flex flex-col items-center gap-4 bg-white rounded-3xl shadow-xl mt-10">
                <div className="h-16 w-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center">
                    <ShieldAlert className="h-8 w-8" />
                </div>
                <div>
                    <h2 className="text-2xl font-black text-slate-800 uppercase tracking-tight">No Teacher Profile Found</h2>
                    <p className="text-slate-500 font-medium mt-1">Please contact your administrator to set up your profile.</p>
                </div>
                <Button asChild variant="outline" className="mt-4 rounded-xl font-bold">
                    <Link href="/teacher">Back to Dashboard</Link>
                </Button>
            </div>
        );
    }

    const [activeSession, activeTerm] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        })
    ]);

    // Fetch submission status for these assignments
    const submissions = await (prisma as any).scoreSubmission.findMany({
        where: {
            teacherId: teacherProfile.id,
            sessionId: activeSession?.id,
            termId: activeTerm?.id
        }
    });

    const assignments = teacherProfile.subjectAssignments;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-indigo-600 font-bold text-[10px] uppercase tracking-widest mb-0.5">
                    <UploadCloud className="h-3.5 w-3.5" /> Score Management
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Upload Scores</h1>
                <p className="text-slate-400 font-medium italic text-xs">Record continuous assessments and exam marks for your assigned subjects.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {assignments.map((assignment: any) => {
                    const submission = submissions.find((s: any) => 
                        s.subjectId === assignment.subjectId && 
                        s.classId === assignment.classId && 
                        s.classArmId === assignment.classArmId
                    );
                    const status = submission?.status || "DRAFT";

                    return (
                        <Card key={assignment.id} className="overflow-hidden border-slate-100 border hover:border-primary transition-all group shadow-sm hover:shadow-md bg-white rounded-xl">
                            <div className="p-5 space-y-3">
                                <div className="flex items-start justify-between">
                                    <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg group-hover:bg-indigo-600 group-hover:text-white transition-all">
                                        <BookOpen className="h-4 w-4" />
                                    </div>
                                    <div className="flex flex-col items-end gap-1.5">
                                        <span className="text-[9px] font-black uppercase text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                                            {assignment.class.name}
                                        </span>
                                        {status === "PENDING" && (
                                            <span className="flex items-center gap-1 text-[8px] font-black uppercase text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md animate-pulse">
                                                <Loader2 className="h-2.5 w-2.5 animate-spin" /> Pending Review
                                            </span>
                                        )}
                                        {status === "APPROVED" && (
                                            <span className="flex items-center gap-1 text-[8px] font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                                                <CheckCircle2 className="h-2.5 w-2.5" /> Approved
                                            </span>
                                        )}
                                        {status === "DRAFT" && (
                                            <span className="text-[8px] font-black uppercase text-slate-400 bg-slate-50 px-2 py-0.5 rounded-md">
                                                Draft
                                            </span>
                                        )}
                                    </div>
                                </div>
                                
                                <div>
                                    <h3 className="text-lg font-black text-slate-900 group-hover:text-indigo-600 transition-colors uppercase leading-tight truncate">
                                        {assignment.subject.name}
                                    </h3>
                                    <p className="text-slate-400 font-medium text-[11px] mt-0.5 flex items-center gap-1.5">
                                        <Users className="h-3 w-3" /> 
                                        Arm: <span className="text-slate-900 font-bold uppercase">{assignment.classArm?.name || "Global"}</span>
                                    </p>
                                </div>

                                <Button asChild className="w-full bg-slate-900 hover:bg-primary text-white rounded-lg h-9 font-bold transition-all mt-1 uppercase tracking-widest text-[9px]">
                                    <Link href={`/teacher/scores/${assignment.id}`}>
                                        Manage Results <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                                    </Link>
                                </Button>
                            </div>
                        </Card>
                    );
                })}

                {assignments.length === 0 && (
                    <div className="col-span-full bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-10 text-center">
                        <p className="text-slate-400 font-bold italic text-sm">No assignments found for result entry.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
