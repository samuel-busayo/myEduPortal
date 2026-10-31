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

    const [teacherProfile, school, activeSession, activeTerm] = await Promise.all([
        prisma.teacherProfile.findUnique({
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
        }),
        user.schoolId ? prisma.school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }) : Promise.resolve(null),
        prisma.academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        prisma.academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        })
    ]);

    const schoolThemeColor = school?.themePrimary || "#0284c7";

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

    // Fetch submission status for these assignments
    const submissions = await prisma.scoreSubmission.findMany({
        where: {
            teacherId: teacherProfile.id,
            sessionId: activeSession?.id,
            termId: activeTerm?.id
        }
    });

    const assignments = teacherProfile.subjectAssignments;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                        <UploadCloud className="h-3.5 w-3.5" /> Score Management
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">Upload Scores</h1>
                    <p className="text-slate-500 font-medium text-xs">Record continuous assessments and exam marks for your assigned subjects.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" asChild className="rounded-xl font-bold h-9 text-xs">
                        <Link href="/teacher/classes">Manage Classes</Link>
                    </Button>
                </div>
            </div>

            <div className="space-y-4">
                {assignments.map((assignment: any) => {
                    const submission = submissions.find((s: any) => 
                        s.subjectId === assignment.subjectId && 
                        s.classId === assignment.classId && 
                        s.classArmId === assignment.classArmId
                    );
                    const status = submission?.status || "DRAFT";

                    return (
                        <Card key={assignment.id} className="overflow-hidden border-slate-100 border hover:border-primary transition-all group shadow-sm hover:shadow-md bg-white rounded-2xl">
                            <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    <div className="h-12 w-12 bg-primary/10 text-primary rounded-xl flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-white transition-all">
                                        <BookOpen className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 mb-0.5 mt-1">
                                            <h3 className="text-base font-black text-slate-900 group-hover:text-primary transition-colors uppercase leading-tight">
                                                {assignment.subject.name}
                                            </h3>
                                            <span className="text-[9px] font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                                                {assignment.class.name}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-2.5">
                                            <p className="text-slate-400 font-bold text-[10px] uppercase flex items-center gap-1 tracking-tight">
                                                <Users className="h-3 w-3" /> 
                                                Arm: <span className="text-slate-900 font-black">{assignment.classArm?.name || "Global"}</span>
                                            </p>
                                            <div className="h-1 w-1 rounded-full bg-slate-200" />
                                            <div className="flex items-center gap-2">
                                                {status === "PENDING" && (
                                                    <span className="flex items-center gap-1 text-[9px] font-black uppercase text-amber-600 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-100">
                                                        Pending
                                                    </span>
                                                )}
                                                {status === "APPROVED" && (
                                                    <span className="flex items-center gap-1 text-[9px] font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-100">
                                                        <CheckCircle2 className="h-2.5 w-2.5" /> Approved
                                                    </span>
                                                )}
                                                {status === "DRAFT" && (
                                                    <span className="text-[9px] font-black uppercase text-slate-400 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                                                        Draft
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-3">
                                    <Button asChild className="bg-slate-900 hover:bg-primary text-white rounded-xl h-10 px-6 font-bold transition-all uppercase tracking-widest text-[10px] shadow-sm shadow-slate-200">
                                        <Link href={`/teacher/scores/${assignment.id}`}>
                                            Manage Results <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        </Card>
                    );
                })}

                {assignments.length === 0 && (
                    <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-16 text-center">
                        <div className="h-16 w-16 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-4">
                            <BookOpen className="h-8 w-8" />
                        </div>
                        <p className="text-slate-400 font-bold italic text-lg">No assignments found for result entry.</p>
                        <p className="text-slate-400 text-sm mt-1">Check back later or contact the administrator.</p>
                    </div>
                )}
            </div>
        </div>
    );
}
