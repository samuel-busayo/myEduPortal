import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Users,
    GraduationCap,
    Phone,
    Mail,
    UserCircle2,
    ArrowLeft,
    Search,
    CheckCircle2,
    AlertCircle,
    BookOpen,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";

export default async function ClassManagementPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    // Fetch class teacher assignment
    const classTeacherRole = await (prisma as any).classTeacher.findFirst({
        where: { teacher: { userId: user.id } },
        include: {
            class: {
                include: {
                    subjects: { include: { classArm: true } },
                    arms: true,
                },
            },
            classArm: true,
        },
    });

    if (!classTeacherRole) redirect("/class");

    const { class: assignedClass, classArm } = classTeacherRole;

    // Fetch session & term
    const [activeSession, activeTerm] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
    ]);

    // Fetch students with their scores for progress tracking
    const students = await (prisma as any).studentProfile.findMany({
        where: {
            classId: assignedClass.id,
            classArmId: classArm?.id ?? undefined,
            status: "ACTIVE",
        },
        include: {
            user: { select: { email: true } },
            classArm: true,
            scores: {
                where: {
                    sessionId: activeSession?.id,
                    termId: activeTerm?.id,
                },
            },
        },
        orderBy: { lastName: "asc" },
    });

    const totalSubjects = assignedClass.subjects.length;

    // Gender breakdown
    const maleCount = students.filter((s: any) => s.gender === "MALE" || s.gender === "Male").length;
    const femaleCount = students.filter((s: any) => s.gender === "FEMALE" || s.gender === "Female").length;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Page Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" asChild className="h-8 px-2 rounded-lg text-slate-500 hover:text-slate-900 -ml-2">
                            <Link href="/class">
                                <ArrowLeft className="h-4 w-4 mr-1" /> Dashboard
                            </Link>
                        </Button>
                    </div>
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none">
                        <Users className="h-3.5 w-3.5" /> Class Management
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                        {assignedClass.name}{" "}
                        <span className="text-slate-400 font-medium">— {classArm?.name ?? "All Arms"}</span>
                    </h1>
                </div>
            </div>

            {/* Stats Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { label: "Total Students", value: students.length, icon: Users, color: "blue", bg: "bg-blue-50", text: "text-blue-600" },
                    { label: "Male", value: maleCount, icon: UserCircle2, color: "indigo", bg: "bg-indigo-50", text: "text-indigo-600" },
                    { label: "Female", value: femaleCount, icon: UserCircle2, color: "rose", bg: "bg-rose-50", text: "text-rose-500" },
                    { label: "Subjects", value: totalSubjects, icon: BookOpen, color: "primary", bg: "bg-primary/10", text: "text-primary" },
                ].map((stat) => {
                    const Icon = stat.icon;
                    return (
                        <Card key={stat.label} className="shadow-sm border-slate-100 bg-white rounded-2xl overflow-hidden">
                            <CardContent className="p-4">
                                <div className="flex items-start justify-between">
                                    <div>
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-2">{stat.label}</p>
                                        <p className="text-2xl font-black text-slate-900">{stat.value}</p>
                                    </div>
                                    <div className={`p-2 ${stat.bg} ${stat.text} rounded-xl`}>
                                        <Icon className="h-5 w-5" />
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    );
                })}
            </div>

            {/* Context bar */}
            <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
                    <div className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    {activeSession?.name ?? "No Active Session"} &mdash; {activeTerm?.name ?? "No Active Term"}
                </div>
            </div>

            {/* Student Roster Table */}
            <Card className="border-slate-100 shadow-sm rounded-3xl overflow-hidden bg-white">
                {/* Table Header */}
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                    <p className="font-black text-slate-900 uppercase text-sm tracking-tight flex items-center gap-2">
                        <GraduationCap className="h-4 w-4 text-slate-400" />
                        Student Roster
                    </p>
                    <Badge variant="secondary" className="font-black text-xs bg-slate-100 text-slate-600 rounded-lg px-3 py-1">
                        {students.length} Students
                    </Badge>
                </div>

                {students.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="h-16 w-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
                            <Users className="h-8 w-8 text-slate-300" />
                        </div>
                        <p className="font-black text-slate-400 uppercase tracking-widest text-sm">No students enrolled</p>
                        <p className="text-slate-400 text-xs mt-1 font-medium">Students will appear here once enrolled by the admin.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-slate-100">
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">#</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Student</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Gender</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Parent Contact</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Score Progress</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {students.map((student: any, i: number) => {
                                    const completedCount = student.scores.length;
                                    const isComplete = totalSubjects > 0 && completedCount >= totalSubjects;
                                    const progressPct = totalSubjects > 0 ? Math.round((completedCount / totalSubjects) * 100) : 0;

                                    return (
                                        <tr key={student.id} className="hover:bg-slate-50/70 transition-colors group">
                                            {/* S/N */}
                                            <td className="px-6 py-4">
                                                <span className="text-xs font-black text-slate-300">{i + 1}</span>
                                            </td>

                                            {/* Student Info */}
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    {student.passportPhoto ? (
                                                        <div className="relative h-9 w-9 rounded-xl overflow-hidden shrink-0 border border-slate-100">
                                                            <Image src={student.passportPhoto} alt={student.firstName} fill className="object-cover" sizes="36px" />
                                                        </div>
                                                    ) : (
                                                        <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-sm shrink-0">
                                                            {student.firstName?.[0]}{student.lastName?.[0]}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-black text-slate-900 text-sm uppercase leading-tight">
                                                            {student.lastName}, {student.firstName}
                                                            {student.middleName ? ` ${student.middleName.charAt(0)}.` : ""}
                                                        </p>
                                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">{student.admissionNumber}</p>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Gender */}
                                            <td className="px-6 py-4 text-center">
                                                <Badge
                                                    variant="outline"
                                                    className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${
                                                        student.gender === "MALE" || student.gender === "Male"
                                                            ? "bg-indigo-50 text-indigo-600 border-indigo-100"
                                                            : "bg-rose-50 text-rose-500 border-rose-100"
                                                    }`}
                                                >
                                                    {(student.gender ?? "—")[0]}
                                                </Badge>
                                            </td>

                                            {/* Parent Contact */}
                                            <td className="px-6 py-4">
                                                <div className="space-y-1">
                                                    <p className="text-xs font-bold text-slate-700 truncate max-w-[180px]">{student.parentName}</p>
                                                    <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold">
                                                        <Phone className="h-3 w-3" /> {student.parentPhone}
                                                    </div>
                                                    {student.parentEmail && (
                                                        <div className="flex items-center gap-1 text-[10px] text-slate-400 font-bold">
                                                            <Mail className="h-3 w-3" />
                                                            <span className="truncate max-w-[150px]">{student.parentEmail}</span>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Score Progress */}
                                            <td className="px-6 py-4">
                                                <div className="flex flex-col items-center gap-1.5">
                                                    <span className={`text-sm font-black ${isComplete ? "text-emerald-600" : "text-amber-500"}`}>
                                                        {completedCount}/{totalSubjects}
                                                    </span>
                                                    <div className="w-24 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full transition-all duration-700 ${isComplete ? "bg-emerald-400" : "bg-amber-400"}`}
                                                            style={{ width: `${progressPct}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">{progressPct}%</span>
                                                </div>
                                            </td>

                                            {/* Status */}
                                            <td className="px-6 py-4">
                                                <div className="flex justify-center">
                                                    {isComplete ? (
                                                        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 text-emerald-600 rounded-xl font-black text-[9px] uppercase tracking-widest">
                                                            <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                                                        </div>
                                                    ) : (
                                                        <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-amber-50 text-amber-600 rounded-xl font-black text-[9px] uppercase tracking-widest">
                                                            <AlertCircle className="h-3.5 w-3.5" /> Pending
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>
        </div>
    );
}
