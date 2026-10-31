import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { BookOpen, Users, ArrowRight, GraduationCap, ShieldAlert, CheckCircle2, Clock } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function TeacherDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "TEACHER") redirect("/login");

    // Parallelize teacher profile, school, and active academic period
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

    // Secondary queries in parallel: Submissions & Student counts
    const orCondition = uniqueClassArmPairs.length > 0 ? uniqueClassArmPairs.map((p: any) => ({
        classId: p.classId,
        classArmId: p.classArmId || null
    })) : undefined;

    const [submissions, studentCountAcrossBoard, groupedCounts] = await Promise.all([
        prisma.scoreSubmission.findMany({
            where: { 
                teacherId: teacherProfile.id,
                sessionId: activeSession?.id,
                termId: activeTerm?.id
            }
        }),
        orCondition ? prisma.studentProfile.count({
            where: {
                OR: orCondition,
                status: 'ACTIVE'
            }
        }) : Promise.resolve(0),
        orCondition ? prisma.studentProfile.groupBy({
            by: ['classId', 'classArmId'],
            where: {
                OR: orCondition,
                status: 'ACTIVE'
            },
            _count: { _all: true }
        }) : Promise.resolve([])
    ]);

    const countMap = new Map(groupedCounts.map((g: any) => [`${g.classId}-${g.classArmId ?? ''}`, g._count._all]));
    const classCountBreakdowns = uniqueClassArmPairs.map((p: any) => {
        const key = `${p.classId}-${p.classArmId ?? ''}`;
        const count = countMap.get(key) ?? 0;
        return `${p.name}: ${count}`;
    });

    const pendingCount = submissions.filter((s: any) => s.status === "PENDING").length;
    const approvedCount = submissions.filter((s: any) => s.status === "APPROVED").length;

    return (
        <div className="space-y-5 animate-in fade-in duration-500 pb-10">
            {/* Hero Section */}
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm text-slate-900 p-5 md:p-6"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none mb-1">
                            <GraduationCap className="h-3 w-3" /> Faculty Hub
                        </div>
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 leading-tight">
                            Welcome, {user.name}
                        </h1>
                        <p className="text-slate-600 font-medium max-w-xl text-[12px] sm:text-[13px]">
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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden flex flex-col">
                    <div className="p-4 sm:p-5 flex-1">
                        <div className="flex items-center justify-between space-y-0 pb-2 gap-2">
                            <p className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none truncate min-w-0">Subjects</p>
                            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-md shrink-0">
                                <BookOpen className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight truncate min-w-0">{assignments.length}</div>
                        <div className="mt-3 flex flex-wrap gap-1 pb-1">
                            {uniqueSubjects.map((sub: string, i: number) => (
                                <span key={i} className="inline-flex shrink-0 items-center px-1.5 py-0.5 rounded-md text-[8px] sm:text-[9px] font-bold bg-slate-100 text-slate-600 uppercase tracking-tight truncate max-w-full">
                                    {sub}
                                </span>
                            ))}
                        </div>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden flex flex-col">
                    <div className="p-4 sm:p-5 flex-1">
                        <div className="flex items-center justify-between space-y-0 pb-2 gap-2">
                            <p className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none truncate min-w-0">Class groups</p>
                            <div className="p-1.5 bg-purple-50 text-purple-600 rounded-md shrink-0">
                                <GraduationCap className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tight truncate min-w-0">{uniqueClassArmPairs.length}</div>
                        <div className="mt-3 flex flex-wrap gap-1.5 pb-1">
                            {uniqueClassArmPairs.map((p: any, i: number) => (
                                <span key={i} className="inline-flex shrink-0 items-center px-2 py-1 rounded-md text-[9px] font-bold bg-slate-100 text-slate-600 uppercase tracking-tight truncate max-w-full">
                                    {p.name}
                                </span>
                            ))}
                        </div>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden flex flex-col">
                    <div className="p-4 sm:p-5 flex-1">
                        <div className="flex items-center justify-between space-y-0 pb-2 gap-2">
                            <p className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none truncate min-w-0">Total Students</p>
                            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-md shrink-0">
                                <Users className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-2xl lg:text-3xl font-black text-slate-900 tracking-tight truncate min-w-0">{studentCountAcrossBoard}</div>
                        <div className="mt-3 flex flex-wrap gap-1.5 pb-1">
                            {classCountBreakdowns.map((bk: string, i: number) => (
                                <span key={i} className="inline-flex shrink-0 items-center px-2 py-1 rounded-md text-[9px] font-bold bg-slate-100 text-slate-600 tracking-tight truncate max-w-full">
                                    {bk}
                                </span>
                            ))}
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
                        <Clock className="h-5 w-5" />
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
