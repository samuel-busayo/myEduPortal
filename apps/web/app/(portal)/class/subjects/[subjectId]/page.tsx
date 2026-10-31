import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    BarChart3,
    BookOpen,
    ArrowLeft,
    CheckCircle2,
    Clock,
    XCircle,
    FileText,
    TrendingUp,
    TrendingDown,
    Minus,
    Users,
    AlertCircle,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { resolveActiveClassTeacher } from "@/lib/active-class";

function ScoreBadge({ score, max = 100 }: { score: number | null; max?: number }) {
    if (score === null || score === undefined) {
        return <span className="text-slate-300 font-bold text-sm">—</span>;
    }
    const pct = (score / max) * 100;
    const color =
        pct >= 70
            ? "text-emerald-700 bg-emerald-50"
            : pct >= 50
            ? "text-amber-700 bg-amber-50"
            : "text-rose-600 bg-rose-50";
    return (
        <span className={`inline-block px-2 py-0.5 rounded-lg font-black text-sm ${color}`}>
            {score.toFixed(1)}
        </span>
    );
}

export default async function SubjectScoresPage({ params }: { params: Promise<{ subjectId: string }> | { subjectId: string } }) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { subjectId } = await Promise.resolve(params);

    // Verify class teacher assignment (respects switcher cookie)
    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

    const { classId, classArmId, class: assignedClass, classArm } = classTeacherRole;

    // Parallelize school, subject, session, and term in parallel
    const [school, subject, activeSession, activeTerm] = await Promise.all([
        (prisma as any).school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }).catch(() => null),
        (prisma as any).subject.findFirst({
            where: {
                id: subjectId,
                classId,
                ...(classArmId
                    ? { OR: [{ classArmId: null }, { classArmId }] }
                    : {}),
            },
        }),
        (prisma as any).academicSession.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
        (prisma as any).academicTerm.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
    ]);

    if (!subject) redirect("/class/subjects");

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";

    // Submission status
    const submission = await (prisma as any).scoreSubmission.findFirst({
        where: {
            subjectId: subject.id,
            classId,
            classArmId: classArmId ?? null,
            sessionId: activeSession?.id,
            termId: activeTerm?.id,
        },
    });
    const status = submission?.status ?? "DRAFT";
    const isApproved = status === "APPROVED";

    // Fetch all active students & their scores for this subject
    const allStudents = await (prisma as any).studentProfile.findMany({
        where: {
            classId,
            ...(classArmId ? { classArmId } : {}),
            status: "ACTIVE",
        },
        orderBy: { lastName: "asc" },
    });

    const exclusions = await (prisma as any).studentSubjectExclusion.findMany({
        where: { subjectId: subject.id }
    });
    const excludedStudentIds = new Set(exclusions.map((e: any) => e.studentId));

    const students = allStudents.filter((s: any) => !excludedStudentIds.has(s.id));

    const scores = await (prisma as any).score.findMany({
        where: {
            subjectId: subject.id,
            sessionId: activeSession?.id,
            termId: activeTerm?.id,
            student: {
                classId,
                ...(classArmId ? { classArmId } : {}),
            },
        },
    });

    // Map studentId → score
    const scoreMap: Record<string, any> = {};
    scores.forEach((sc: any) => {
        scoreMap[sc.studentId] = sc;
    });

    // Stats
    const scoredStudents = students.filter((s: any) => scoreMap[s.id]);
    const totalStudents = students.length;
    const avgTotal =
        scoredStudents.length > 0
            ? scoredStudents.reduce((sum: number, s: any) => sum + (scoreMap[s.id]?.totalScore ?? 0), 0) /
              scoredStudents.length
            : null;
    const highest = scoredStudents.length > 0
        ? Math.max(...scoredStudents.map((s: any) => scoreMap[s.id]?.totalScore ?? 0))
        : null;
    const lowest = scoredStudents.length > 0
        ? Math.min(...scoredStudents.map((s: any) => scoreMap[s.id]?.totalScore ?? 0))
        : null;

    const statusConfig = {
        APPROVED: { label: "Approved", color: "bg-emerald-50 text-emerald-700 border-emerald-100", icon: CheckCircle2 },
        PENDING: { label: "Pending Review", color: "bg-amber-50 text-amber-700 border-amber-100", icon: Clock },
        REJECTED: { label: "Rejected", color: "bg-rose-50 text-rose-600 border-rose-100", icon: XCircle },
        DRAFT: { label: "Not Submitted", color: "bg-slate-50 text-slate-500 border-slate-200", icon: FileText },
    } as const;
    const cfg = (statusConfig as any)[status] ?? statusConfig.DRAFT;
    const StatusIcon = cfg.icon;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Header */}
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: "2px"
                }}
            >
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none">
                        <BarChart3 className="h-3.5 w-3.5" /> Subject Scores
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                            {subject.name}
                        </h1>
                        <Badge
                            variant="outline"
                            className={`text-[9px] font-black uppercase tracking-wider px-2.5 py-1 flex items-center gap-1 ${cfg.color}`}
                        >
                            <StatusIcon className="h-3 w-3" />
                            {cfg.label}
                        </Badge>
                    </div>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
                        {assignedClass.name} {classArm?.name ?? "All Arms"} &bull; {activeSession?.name ?? "—"} &bull; {activeTerm?.name ?? "—"}
                    </p>
                </div>

                <Button variant="outline" size="sm" asChild className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-9 gap-2 border-slate-200 self-start sm:self-center shadow-sm shrink-0">
                    <Link href="/class/subjects">
                        <ArrowLeft className="h-4 w-4" /> Back to Subjects
                    </Link>
                </Button>
            </div>

            {/* Access notice if not approved */}
            {!isApproved && status !== "DRAFT" && (
                <div className={`flex items-center gap-3 p-4 rounded-2xl border-2 text-sm font-bold ${
                    status === "PENDING"
                        ? "bg-amber-50 border-amber-100 text-amber-700"
                        : "bg-rose-50 border-rose-100 text-rose-600"
                }`}>
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    {status === "PENDING"
                        ? "Scores are under admin review. You can preview them here but they are not yet published to students."
                        : "This submission was rejected. Please re-upload corrected scores via Score Manager."}
                </div>
            )}

            {!isApproved && status === "DRAFT" && scores.length > 0 && (
                <div className="flex items-center gap-3 p-4 rounded-2xl border-2 border-slate-100 bg-slate-50 text-sm font-bold text-slate-500">
                    <AlertCircle className="h-5 w-5 shrink-0" />
                    Scores have been entered but not yet submitted for approval. Go to <Link href="/teacher/scores" className="underline text-primary font-black">Upload Scores</Link> to submit.
                </div>
            )}

            {/* Stats row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { label: "Total Students", value: totalStudents, icon: Users, color: "text-slate-900", bg: "bg-slate-50 border-slate-100" },
                    { label: "Scores Uploaded", value: scoredStudents.length, icon: CheckCircle2, color: "text-primary", bg: "bg-primary/5 border-primary/10" },
                    { label: "Class Average", value: avgTotal !== null ? avgTotal.toFixed(1) : "—", icon: TrendingUp, color: "text-indigo-700", bg: "bg-indigo-50 border-indigo-100" },
                    { label: "Highest Score", value: highest !== null ? highest.toFixed(1) : "—", icon: TrendingUp, color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-100" },
                ].map((s) => {
                    const Icon = s.icon;
                    return (
                        <div key={s.label} className={`rounded-2xl border p-4 ${s.bg}`}>
                            <div className="flex items-center justify-between mb-1">
                                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">{s.label}</p>
                                <Icon className={`h-4 w-4 ${s.color} opacity-60`} />
                            </div>
                            <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
                        </div>
                    );
                })}
            </div>

            {/* Scores Table */}
            <Card className="border-slate-100 shadow-sm rounded-3xl overflow-hidden bg-white">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                    <p className="font-black text-slate-900 uppercase text-sm tracking-tight flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-slate-400" />
                        Score Sheet
                    </p>
                    <Badge variant="secondary" className="font-black text-xs bg-slate-100 text-slate-600 rounded-lg px-3 py-1">
                        {scoredStudents.length}/{totalStudents} scored
                    </Badge>
                </div>

                {students.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                        <Users className="h-10 w-10 text-slate-200 mb-3" />
                        <p className="font-black text-slate-400 uppercase tracking-wider text-sm">No students enrolled</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-slate-100">
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">#</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400">Student</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">CA Score</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Exam Score</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Total</th>
                                    <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-slate-400 text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {students.map((student: any, i: number) => {
                                    const sc = scoreMap[student.id];
                                    const hasScore = !!sc;
                                    return (
                                        <tr key={student.id} className="hover:bg-slate-50/60 transition-colors">
                                            <td className="px-6 py-4">
                                                <span className="text-xs font-black text-slate-300">{i + 1}</span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-3">
                                                    {student.passportPhoto ? (
                                                        <div className="relative h-9 w-9 rounded-xl overflow-hidden shrink-0 border border-slate-100">
                                                            <Image
                                                                src={student.passportPhoto}
                                                                alt={student.firstName}
                                                                fill
                                                                className="object-cover"
                                                                sizes="36px"
                                                                unoptimized={student.passportPhoto.startsWith("data:")}
                                                            />
                                                        </div>
                                                    ) : (
                                                        <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-black text-sm shrink-0">
                                                            {student.firstName?.[0]}{student.lastName?.[0]}
                                                        </div>
                                                    )}
                                                    <div>
                                                        <p className="font-black text-slate-900 text-sm uppercase leading-tight">
                                                            {student.lastName}, {student.firstName}
                                                        </p>
                                                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">
                                                            {student.admissionNumber}
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <ScoreBadge score={sc?.caScore ?? null} max={40} />
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <ScoreBadge score={sc?.examScore ?? null} max={60} />
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                <ScoreBadge score={sc?.totalScore ?? null} max={100} />
                                            </td>
                                            <td className="px-6 py-4 text-center">
                                                {hasScore ? (
                                                    <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700">
                                                        <CheckCircle2 className="h-3 w-3" /> Scored
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-lg bg-slate-50 text-slate-400">
                                                        <Minus className="h-3 w-3" /> Pending
                                                    </span>
                                                )}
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
