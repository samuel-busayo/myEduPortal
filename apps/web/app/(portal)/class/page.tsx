import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Users, GraduationCap, CheckCircle2, AlertCircle, FileText, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default async function ClassTeacherDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    
    // Auth Check: Must be a TEACHER role AND have a ClassTeacher assignment
    const classTeacherRole = await (prisma as any).classTeacher.findFirst({
        where: { teacher: { userId: user.id } },
        include: {
            class: { include: { subjects: true } },
            classArm: true
        }
    });

    if (!classTeacherRole) {
        redirect("/teacher"); // Fallback to standard teacher dashboard
    }

    const { class: assignedClass, classArm } = classTeacherRole;
    const totalSubjects = assignedClass.subjects.length;

    // Fetch Active Session & Term
    const [activeSession, activeTerm] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        })
    ]);

    // Fetch students with their scores for this specific term/session
    const students = await (prisma as any).studentProfile.findMany({
        where: {
            classId: assignedClass.id,
            classArmId: classArm?.id || undefined,
            status: 'ACTIVE'
        },
        include: {
            scores: {
                where: {
                    sessionId: activeSession?.id,
                    termId: activeTerm?.id
                }
            }
        },
        orderBy: { lastName: 'asc' }
    });

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Hero Section - Refined Density */}
            <div className="relative overflow-hidden rounded-2xl bg-white border border-slate-200 shadow-sm text-slate-900 p-5 md:p-6">
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none mb-1">
                            <GraduationCap className="h-3.5 w-3.5" /> Class Teacher Hub
                        </div>
                        <h1 className="text-2xl font-black tracking-tight text-slate-900 leading-tight uppercase">
                            {assignedClass.name} <span className="text-slate-400 font-medium whitespace-nowrap">— {classArm?.name || "Global"}</span>
                        </h1>
                        <p className="text-slate-400 font-medium italic text-[13px]">
                            Academic overview for <span className="text-slate-900 font-bold">{students.length} active students</span>.
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button className="shadow-sm border-none font-semibold transition-all hover:-translate-y-0.5 px-6 rounded-lg h-9 uppercase tracking-wider text-[10px]" asChild>
                            <Link href="/class/students">Manage Roster</Link>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Class Stats Summary - Refined Density */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden">
                    <div className="p-4">
                        <div className="flex items-center justify-between space-y-0 pb-2">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Enrollment</p>
                            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-md">
                                <Users className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-2xl font-black text-slate-900 tracking-tight">{students.length}</div>
                        <div className="flex items-center mt-2 text-[10px] font-bold text-emerald-500 uppercase">
                            Active Students
                        </div>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden">
                    <div className="p-4">
                        <div className="flex items-center justify-between space-y-0 pb-2">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Curriculum</p>
                            <div className="p-1.5 bg-indigo-50 text-indigo-600 rounded-md">
                                <FileText className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-2xl font-black text-slate-900 tracking-tight">{totalSubjects}</div>
                        <div className="flex items-center mt-2 text-[10px] font-bold text-indigo-500 uppercase tracking-tight">
                            Global Subjects
                        </div>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden">
                    <div className="p-4">
                        <div className="flex items-center justify-between space-y-0 pb-2">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Result Progress</p>
                            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-md">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-2xl font-black text-slate-900 tracking-tight">
                            {Math.round((students.reduce((acc: number, s: any) => acc + s.scores.length, 0) / (students.length * (totalSubjects || 1))) * 100) || 0}%
                        </div>
                        <div className="flex items-center mt-2 text-[10px] font-bold text-slate-400 uppercase">
                            Overall Completion
                        </div>
                    </div>
                </Card>
            </div>

            {/* Student Overview Table */}
            <div className="space-y-4">
                <h2 className="text-2xl font-black text-slate-800 flex items-center gap-2">
                    Student Academic Progress Overview
                </h2>

                <Card className="shadow-2xl border-slate-100 overflow-hidden rounded-3xl bg-white">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-100">
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Student Name</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Subjects Completed</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Result Status</th>
                                <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {students.map((student: any) => {
                                const completedCount = student.scores.length;
                                const isComplete = completedCount >= totalSubjects && totalSubjects > 0;

                                return (
                                    <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-slate-900 uppercase">
                                                {student.lastName}, {student.firstName}
                                            </div>
                                            <div className="text-[10px] text-slate-400 font-bold tracking-tighter uppercase">{student.admissionNumber}</div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <span className={cn(
                                                "px-3 py-1.5 rounded-xl font-black text-sm inline-flex items-center gap-2",
                                                isComplete ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"
                                            )}>
                                                {completedCount} / {totalSubjects}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex justify-center">
                                                {isComplete ? (
                                                    <div className="flex items-center gap-1.5 text-emerald-500 font-black text-[10px] uppercase">
                                                        <CheckCircle2 className="h-4 w-4" /> Ready for Report
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-1.5 text-amber-500 font-black text-[10px] uppercase">
                                                        <AlertCircle className="h-4 w-4" /> Scores Pending
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <Button variant="ghost" size="sm" asChild className="h-9 px-4 rounded-xl font-bold text-slate-400 hover:text-primary hover:bg-slate-100 transition-all">
                                                <Link href={`/class/reports/${student.id}`}>
                                                    View Details <ChevronRight className="ml-1 h-4 w-4" />
                                                </Link>
                                            </Button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </Card>
            </div>
        </div>
    );
}

function cn(...inputs: any[]) {
    return inputs.filter(Boolean).join(" ");
}
