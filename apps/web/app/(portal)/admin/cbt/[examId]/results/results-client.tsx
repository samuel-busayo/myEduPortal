"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Download, Trophy, Target, Users, CheckCircle2, XCircle,
    BarChart3, ArrowLeft, ChevronDown, ChevronUp, RotateCcw
} from "lucide-react";
import { toast } from "sonner";
import { resetStudentAttempt } from "@/app/actions/cbt";
import { ConfirmModal } from "@/components/modals/confirm-modal";

/* ... existing interfaces & constants ... */
interface Student {
    id: string; admissionNumber: string; firstName: string; lastName: string;
    classArm?: { id: string; name: string } | null;
}
interface Submission {
    id: string; score: number; percentage: number; grade: string;
    submittedAt: string; status: string;
    student: Student;
}
interface Stats {
    total: number; passed: number; failed: number;
    avgScore: number; highestScore: number; lowestScore: number;
}
interface Exam {
    id: string; title: string; totalScore: number; passMark?: number | null;
    duration: number; subject: { name: string }; class: { name: string };
    classArm?: { name: string } | null; _count: { questions: number };
}

const GRADE_COLORS: Record<string, string> = {
    A: "text-emerald-600 bg-emerald-50 border-emerald-100",
    B: "text-blue-600 bg-blue-50 border-blue-100",
    C: "text-amber-600 bg-amber-50 border-amber-100",
    D: "text-orange-600 bg-orange-50 border-orange-100",
    E: "text-rose-500 bg-rose-50 border-rose-100",
    F: "text-slate-500 bg-slate-50 border-slate-100",
};

export function ResultsClient({
    exam, submissions, stats, role, examIdForBack,
}: {
    exam: Exam; submissions: Submission[]; stats: Stats; role: string; examIdForBack?: string;
}) {
    const router = useRouter();
    const [sortBy, setSortBy] = useState<"score" | "name" | "grade">("score");
    const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
    const [isExporting, setIsExporting] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        title: string;
        description: string;
        onConfirm: () => void;
        variant: "default" | "destructive";
        confirmText: string;
    }>({
        isOpen: false,
        title: "",
        description: "",
        onConfirm: () => { },
        variant: "default",
        confirmText: "Confirm"
    });

    const backHref = role === "TEACHER" ? `/teacher/cbt/${exam.id}` : `/admin/cbt/${exam.id}`;

    const uniqueArms = Array.from(new Set(submissions.map(s => s.student.classArm?.name || "Unassigned"))).sort();
    const [selectedArm, setSelectedArm] = useState<string>("All Arms");

    const filteredSubmissions = selectedArm === "All Arms" 
        ? submissions 
        : submissions.filter(s => (s.student.classArm?.name || "Unassigned") === selectedArm);

    const sorted = [...filteredSubmissions].sort((a, b) => {
        let cmp = 0;
        if (sortBy === "score") cmp = a.score - b.score;
        else if (sortBy === "name") cmp = `${a.student.lastName}${a.student.firstName}`.localeCompare(`${b.student.lastName}${b.student.firstName}`);
        else if (sortBy === "grade") cmp = a.grade.localeCompare(b.grade);
        return sortDir === "desc" ? -cmp : cmp;
    });

    const handleSort = (col: "score" | "name" | "grade") => {
        if (sortBy === col) setSortDir(d => d === "asc" ? "desc" : "asc");
        else { setSortBy(col); setSortDir("desc"); }
    };

    const SortIcon = ({ col }: { col: string }) => {
        if (sortBy !== col) return null;
        return sortDir === "desc" ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />;
    };

    const handleExportCSV = async () => {
        setIsExporting(true);
        try {
            let query = `?examId=${exam.id}`;
            if (selectedArm !== "All Arms" && selectedArm !== "Unassigned") {
                const armId = submissions.find(s => s.student.classArm?.name === selectedArm)?.student.classArm?.id;
                if (armId) query += `&classArmId=${armId}`;
            }

            const res = await fetch(`/api/cbt/export${query}`, { method: "GET" });
            if (!res.ok) throw new Error("Export failed");
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            const armSuffix = selectedArm === "All Arms" ? "" : `_${selectedArm.replace(/\s+/g, "")}`;
            a.download = `${exam.title.replace(/\s+/g, "_")}${armSuffix}_results.csv`;
            a.click();
            URL.revokeObjectURL(url);
            toast.success("Results exported.");
        } catch {
            toast.error("Failed to export results.");
        } finally {
            setIsExporting(false);
        }
    };

    const handleReset = (submissionId: string) => {
        setConfirmModal({
            isOpen: true,
            title: "Reset Exam Take",
            description: "Are you sure you want to completely erase this student's submission? They will have to retake the exam from scratch.",
            variant: "destructive",
            confirmText: "Reset",
            onConfirm: () => {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                startTransition(async () => {
                    const res = await resetStudentAttempt(submissionId);
                    if (res.success) {
                        toast.success("Student attempt wiped successfully!");
                    } else {
                        toast.error(res.error || "Failed to reset attempt.");
                    }
                });
            }
        });
    };

    const passMark = exam.passMark ?? 50;

    const scores = filteredSubmissions.map((s: any) => s.score ?? 0);
    const localStats = {
        total: filteredSubmissions.length,
        passed: filteredSubmissions.filter((s: any) => s.percentage >= passMark).length,
        failed: filteredSubmissions.filter((s: any) => s.percentage < passMark).length,
        avgScore: scores.length
            ? parseFloat((scores.reduce((a: number, b: number) => a + b, 0) / scores.length).toFixed(2))
            : 0,
        highestScore: scores.length ? Math.max(...scores) : 0,
        lowestScore: scores.length ? Math.min(...scores) : 0,
    };

    return (
        <div className="space-y-5">
            <button 
                onClick={() => router.back()}
                className="inline-flex items-center gap-2 text-[11px] font-black text-slate-400 hover:text-primary uppercase tracking-[0.2em] transition-colors group"
            >
                <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                Back to Exam
            </button>
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">{exam.title}</h1>
                    <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest">
                        {exam.subject.name} · {exam.class.name}{exam.classArm ? ` / ${exam.classArm.name}` : ""} ·{" "}
                        {exam._count.questions} Qs · {exam.totalScore} pts · Pass: {passMark}%
                    </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">

                    {submissions.length > 0 && (
                        <Button onClick={handleExportCSV} disabled={isExporting}
                            className="bg-slate-900 hover:bg-primary text-white rounded-xl h-9 px-5 font-bold uppercase tracking-widest text-[11px] shadow-sm">
                            <Download className="h-3.5 w-3.5 mr-1.5" />
                            {isExporting ? "Exporting..." : "Export CSV"}
                        </Button>
                    )}
                </div>
            </div>

            {/* Tabs for Class Arms */}
            {uniqueArms.length > 0 && (
                <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 hide-scrollbar">
                    <button
                        onClick={() => setSelectedArm("All Arms")}
                        className={`shrink-0 px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-widest transition-all ${
                            selectedArm === "All Arms"
                                ? "bg-slate-900 text-white shadow-sm"
                                : "bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border border-slate-200"
                        }`}
                    >
                        All Arms
                    </button>
                    {uniqueArms.map(arm => (
                        <button
                            key={arm}
                            onClick={() => setSelectedArm(arm)}
                            className={`shrink-0 px-4 py-2 rounded-full text-[11px] font-black uppercase tracking-widest transition-all ${
                                selectedArm === arm
                                    ? "bg-primary text-white shadow-sm"
                                    : "bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-900 border border-slate-200"
                            }`}
                        >
                            {arm}
                        </button>
                    ))}
                </div>
            )}

            {/* Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                    { label: "Submitted", value: localStats.total, icon: Users, color: "bg-primary/10 text-primary" },
                    { label: "Passed", value: localStats.passed, icon: CheckCircle2, color: "bg-emerald-50 text-emerald-600" },
                    { label: "Failed", value: localStats.failed, icon: XCircle, color: "bg-rose-50 text-rose-500" },
                    { label: "Avg Score", value: `${localStats.avgScore.toFixed(1)}`, icon: BarChart3, color: "bg-blue-50 text-blue-600" },
                    { label: "Highest", value: `${localStats.highestScore.toFixed(1)}`, icon: Trophy, color: "bg-amber-50 text-amber-600" },
                    { label: "Lowest", value: `${localStats.lowestScore.toFixed(1)}`, icon: Target, color: "bg-slate-50 text-slate-500" },
                ].map(({ label, value, icon: Icon, color }) => (
                    <Card key={label} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3 flex items-center gap-3">
                        <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
                            <Icon className="h-4 w-4" />
                        </div>
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">{label}</p>
                            <p className="text-lg font-black text-slate-900 leading-tight">{value}</p>
                        </div>
                    </Card>
                ))}
            </div>

            {/* Results Table */}
            {filteredSubmissions.length === 0 ? (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                    <div className="h-14 w-14 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-3">
                        <Users className="h-7 w-7" />
                    </div>
                    <p className="text-slate-400 font-bold italic">No synced submissions yet.</p>
                    <p className="text-slate-400 text-xs mt-1">Results appear here after students complete the exam on the CBT app and sync.</p>
                </div>
            ) : (
                <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="border-b border-slate-100 bg-slate-50/70">
                                    <th className="text-left px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 w-8">#</th>
                                    <th
                                        className="text-left px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 cursor-pointer hover:text-primary transition-colors"
                                        onClick={() => handleSort("name")}>
                                        <span className="flex items-center gap-1">Student <SortIcon col="name" /></span>
                                    </th>
                                    <th className="text-left px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400">Adm. No.</th>
                                    <th className="text-center px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400">Arm</th>
                                    <th
                                        className="text-center px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400 cursor-pointer hover:text-primary transition-colors"
                                        onClick={() => handleSort("score")}>
                                        <span className="flex items-center justify-center gap-1">Score <SortIcon col="score" /></span>
                                    </th>
                                    <th className="text-center px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400">%</th>

                                    <th className="text-center px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400">Status</th>
                                    <th className="text-right px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400">Submitted</th>
                                    <th className="text-center px-4 py-3 text-[11px] font-black uppercase tracking-widest text-slate-400">Reset Exam Take</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {sorted.map((sub, idx) => {
                                    const passed = sub.percentage >= passMark;
                                    const gradeColor = GRADE_COLORS[sub.grade] ?? GRADE_COLORS.F;
                                    return (
                                        <tr key={sub.id} className="hover:bg-slate-50/50 transition-colors group">
                                            <td className="px-4 py-3 text-[11px] font-black text-slate-300">{idx + 1}</td>
                                            <td className="px-4 py-3">
                                                <p className="font-black text-slate-900 text-sm uppercase leading-tight group-hover:text-primary transition-colors">
                                                    {sub.student.lastName}, {sub.student.firstName}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                                                {sub.student.admissionNumber || "—"}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="text-[10px] font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                                                    {sub.student.classArm?.name || "—"}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="font-black text-slate-900">{(sub.score ?? 0).toFixed(1)}</span>
                                                <span className="text-[11px] text-slate-400 font-bold">/{exam.totalScore}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center font-black text-slate-700">
                                                {(sub.percentage ?? 0).toFixed(1)}%
                                            </td>

                                            <td className="px-4 py-3 text-center">
                                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${passed ? "text-emerald-600 bg-emerald-50 border-emerald-100" : "text-rose-500 bg-rose-50 border-rose-100"}`}>
                                                    {passed ? "Pass" : "Fail"}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right text-[10px] text-slate-400 font-bold">
                                                {new Date(sub.submittedAt).toLocaleString("en-GB", {
                                                    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
                                                })}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <Button 
                                                    onClick={() => handleReset(sub.id)} 
                                                    disabled={isPending}
                                                    variant="ghost" 
                                                    className="h-7 w-7 p-0 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg">
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}
            <ConfirmModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={confirmModal.onConfirm}
                title={confirmModal.title}
                description={confirmModal.description}
                variant={confirmModal.variant}
                confirmText={confirmModal.confirmText}
                loading={isPending}
            />
        </div>
    );
}
