import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { BookOpen, Users, ArrowRight, GraduationCap, ShieldAlert, CheckCircle2, Loader2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function TeacherDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "TEACHER") redirect("/login");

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
        console.error(`[TEACHER-DASHBOARD] No profile found for UserID: ${user.id}`);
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
                    <Link href="/login">Return to Login</Link>
                </Button>
            </div>
        );
    }

    const assignments = teacherProfile.subjectAssignments;

    // Calculate Extended Statistics
    const uniqueSubjects = Array.from(new Set(assignments.map((a: any) => a.subject.name.toUpperCase())));
    const uniqueClassArmPairs = assignments.reduce((acc: any[], curr: any) => {
        const exists = acc.find(a => a.classId === curr.classId && a.classArmId === curr.classArmId);
        if (!exists) acc.push({ 
            classId: curr.classId, 
            classArmId: curr.classArmId,
            name: `${curr.class.name} ${curr.classArm?.name || ""}`.trim()
        });
        return acc;
    }, []);

    // Individual class breakdowns for the "Formula" style
    const classCountBreakdowns = await Promise.all(uniqueClassArmPairs.map(async (p: any) => {
        const count = await (prisma as any).studentProfile.count({
            where: {
                classId: p.classId,
                classArmId: p.classArmId || null,
                status: 'ACTIVE'
            }
        });
        return `${p.name}: ${count}`;
    }));

    const studentCountAcrossBoard = await (prisma as any).studentProfile.count({
        where: {
            OR: uniqueClassArmPairs.map((p: any) => ({
                classId: p.classId,
                classArmId: p.classArmId || null
            }))
        }
    });

    const [activeSession, activeTerm] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        })
    ]);

    const subjectsFormula = `[${uniqueSubjects.join(", ")}]`;
    const classesFormula = `[${uniqueClassArmPairs.map((p: any) => p.name).join(", ")}]`;
    const studentsFormula = `[${classCountBreakdowns.join(", ")}]`;

    // Fetch submission statuses
    const submissions = await (prisma as any).scoreSubmission.findMany({
        where: { 
            teacherId: teacherProfile.id,
            sessionId: activeSession?.id,
            termId: activeTerm?.id
        }
    });
    const pendingCount = submissions.filter((s: any) => s.status === "PENDING").length;
    const approvedCount = submissions.filter((s: any) => s.status === "APPROVED").length;

    return (
        <div className="space-y-5 animate-in fade-in duration-500 pb-10">
            {/* Hero Section - Refined */}
            <div className="relative overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-sm text-slate-900 p-5 md:p-6">
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none mb-1">
                            <GraduationCap className="h-3 w-3" /> Faculty Hub
                        </div>
                        <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-tight">
                            Welcome, {user.name}
                        </h1>
                        <p className="text-slate-400 font-medium max-w-xl italic text-[13px]">
                            Academic overview for <span className="text-slate-900 font-bold">{activeTerm?.name || "current"}</span> term.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button className="shadow-sm border-none font-semibold transition-all hover:-translate-y-0.5 px-6 rounded-lg h-9 uppercase tracking-wider text-[10px]" asChild>
                            <Link href="/teacher/classes">My Subjects</Link>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Triple Stats Overview - Refined Density */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden">
                    <div className="p-4">
                        <div className="flex items-center justify-between space-y-0 pb-2">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Subjects</p>
                            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-md">
                                <BookOpen className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-2xl font-black text-slate-900 tracking-tight">{assignments.length}</div>
                        <div className="mt-2 flex flex-col gap-0.5">
                            <div className="text-[9px] font-bold text-slate-400 uppercase">Formula:</div>
                            <div className="text-[10px] font-medium text-slate-500 truncate bg-slate-50 p-1 px-1.5 rounded-md border border-slate-100" title={subjectsFormula}>
                                {subjectsFormula}
                            </div>
                        </div>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden">
                    <div className="p-4">
                        <div className="flex items-center justify-between space-y-0 pb-2">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Class groups</p>
                            <div className="p-1.5 bg-purple-50 text-purple-600 rounded-md">
                                <GraduationCap className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-2xl font-black text-slate-900 tracking-tight">{uniqueClassArmPairs.length}</div>
                        <div className="mt-2 flex flex-col gap-0.5">
                            <div className="text-[9px] font-bold text-slate-400 uppercase">Class & Arm =</div>
                            <div className="text-[10px] font-medium text-slate-500 truncate bg-slate-50 p-1 px-1.5 rounded-md border border-slate-100" title={classesFormula}>
                                {classesFormula}
                            </div>
                        </div>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden">
                    <div className="p-4">
                        <div className="flex items-center justify-between space-y-0 pb-2">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Total Students</p>
                            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-md">
                                <Users className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-2xl font-black text-slate-900 tracking-tight">{studentCountAcrossBoard}</div>
                        <div className="mt-2 flex flex-col gap-0.5">
                            <div className="text-[9px] font-bold text-slate-400 uppercase tracking-tighter">Calculation =</div>
                            <div className="text-[10px] font-medium text-slate-500 truncate bg-slate-50 p-1 px-1.5 rounded-md border border-slate-100" title={studentsFormula}>
                                {studentsFormula}
                            </div>
                        </div>
                    </div>
                </Card>
            </div>

            {/* Submission Status Hub - New Refined Component */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6">
                <div className="p-4 bg-amber-50/50 border border-amber-100 rounded-xl flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest">Awaiting Review</p>
                        <h4 className="text-xl font-black text-amber-900">{pendingCount} <span className="text-sm font-medium">Submissions</span></h4>
                    </div>
                    <div className="h-10 w-10 bg-amber-100 rounded-lg flex items-center justify-center text-amber-600">
                        <Loader2 className="h-5 w-5 animate-spin" />
                    </div>
                </div>
                <div className="p-4 bg-emerald-50/50 border border-emerald-100 rounded-xl flex items-center justify-between">
                    <div>
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Finalized & Approved</p>
                        <h4 className="text-xl font-black text-emerald-900">{approvedCount} <span className="text-sm font-medium">Subjects</span></h4>
                    </div>
                    <div className="h-10 w-10 bg-emerald-100 rounded-lg flex items-center justify-center text-emerald-600">
                        <CheckCircle2 className="h-5 w-5" />
                    </div>
                </div>
            </div>
        </div>
    );
}
