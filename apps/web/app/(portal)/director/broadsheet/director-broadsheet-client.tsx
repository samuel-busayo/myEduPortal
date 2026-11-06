"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
    TableProperties,
    Building2,
    Lock,
    BarChart3,
    Layers,
    Info,
    Award,
    AlertTriangle,
    CheckCircle2,
    Clock,
    TrendingUp,
    Loader2,
    Eye,
} from "lucide-react";
import { BroadsheetExportPdf } from "@/app/(portal)/class/scores/broadsheet/broadsheet-export-pdf";
import { BroadsheetExportAll } from "@/app/(portal)/admin/broadsheet/broadsheet-export-all";
import { cn, formatStudentListName, formatStudentFullName } from "@/lib/utils";

interface CampusConfig {
    id: string;
    campusName: string;
    status: string;
    promotionThreshold: number;
    sessions: {
        id: string;
        name: string;
        isActive: boolean;
        terms: {
            id: string;
            name: string;
            isActive: boolean;
        }[];
    }[];
    classes: {
        id: string;
        name: string;
        arms: { id: string; name: string }[];
    }[];
}

interface SelectedContext {
    campusId: string;
    campusName: string;
    sessionId: string;
    sessionName: string;
    termId: string;
    termName: string;
    classId: string;
    className: string;
    armId: string;
    includePending: boolean;
}

interface BroadsheetAnalytics {
    totalStudents: number;
    gradedStudents: number;
    subjectsCount: number;
    approvedSubjectsCount: number;
    pendingSubjectsCount: number;
    promotionThreshold: number;
    classMeanAvg: number;
    classMedianAvg: number;
    classStdDev: number;
    highestAvg: number;
    lowestAvg: number;
    passCount: number;
    failCount: number;
    passRate: number;
    performanceBands: {
        label: string;
        count: number;
        share: number;
        color: string;
    }[];
    subjectBreakdown: {
        id: string;
        name: string;
        isApproved: boolean;
        enrolledCount: number;
        recordedCount: number;
        meanScore: number;
        highestScore: number;
        lowestScore: number;
        passRate: number;
    }[];
    topPerformers: {
        id: string;
        name: string;
        admissionNumber: string;
        armName: string;
        total: number;
        count: number;
        avg: number;
    }[];
    needsSupport: {
        id: string;
        name: string;
        admissionNumber: string;
        armName: string;
        total: number;
        count: number;
        avg: number;
    }[];
}

interface Props {
    campuses: CampusConfig[];
    selected: SelectedContext | null;
    payloads: any[];
    analytics: BroadsheetAnalytics | null;
}

export function DirectorBroadsheetClient({
    campuses,
    selected,
    payloads,
    analytics,
}: Props) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [activeView, setActiveView] = useState<"both" | "matrix" | "stats">("both");

    const currentCampus = campuses.find((c) => c.id === selected?.campusId) ?? campuses[0];
    const currentSession =
        currentCampus?.sessions.find((s) => s.id === selected?.sessionId) ??
        currentCampus?.sessions[0];
    const currentTerms = currentSession?.terms ?? [];
    const currentClass =
        currentCampus?.classes.find((c) => c.id === selected?.classId) ??
        currentCampus?.classes[0];
    const currentArms = currentClass?.arms ?? [];

    const updateQuery = (updates: Partial<SelectedContext>) => {
        if (!selected) return;
        const nextCampusId = updates.campusId ?? selected.campusId;
        const nextCampus = campuses.find((c) => c.id === nextCampusId) ?? currentCampus;

        let nextSessionId = updates.sessionId ?? selected.sessionId;
        let nextTermId = updates.termId ?? selected.termId;
        let nextClassId = updates.classId ?? selected.classId;
        let nextArmId = updates.armId ?? selected.armId;
        const nextPending = updates.includePending ?? selected.includePending;

        // Reset child selectors cleanly if parent changed
        if (updates.campusId && updates.campusId !== selected.campusId && nextCampus) {
            const defSess = nextCampus.sessions.find((s) => s.isActive) ?? nextCampus.sessions[0];
            nextSessionId = defSess?.id || "";
            const defTerm = defSess?.terms.find((t) => t.isActive) ?? defSess?.terms[0];
            nextTermId = defTerm?.id || "";
            nextClassId = nextCampus.classes[0]?.id || "";
            nextArmId = "all";
        } else if (updates.sessionId && updates.sessionId !== selected.sessionId && nextCampus) {
            const sess = nextCampus.sessions.find((s) => s.id === updates.sessionId);
            const defTerm = sess?.terms.find((t) => t.isActive) ?? sess?.terms[0];
            nextTermId = defTerm?.id || "";
        } else if (updates.classId && updates.classId !== selected.classId) {
            nextArmId = "all";
        }

        const sp = new URLSearchParams();
        if (nextCampusId) sp.set("campusId", nextCampusId);
        if (nextSessionId) sp.set("sessionId", nextSessionId);
        if (nextTermId) sp.set("termId", nextTermId);
        if (nextClassId) sp.set("classId", nextClassId);
        if (nextArmId) sp.set("armId", nextArmId);
        if (nextPending) sp.set("includePending", "true");

        startTransition(() => {
            router.push(`/director/broadsheet?${sp.toString()}`);
        });
    };

    const bandBarColor = (color: string) => {
        if (color === "emerald") return "bg-emerald-500";
        if (color === "blue") return "bg-blue-500";
        if (color === "amber") return "bg-amber-500";
        return "bg-rose-500";
    };

    if (!selected || campuses.length === 0) {
        return (
            <div className="p-14 bg-white rounded-3xl border border-slate-200 text-center">
                <TableProperties className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                <p className="font-black text-slate-800">No campuses configured yet.</p>
            </div>
        );
    }

    const isMultipleArms = payloads.length > 1;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-14">
            {/* Executive Header */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold uppercase tracking-widest text-indigo-200 mb-3">
                            <TableProperties className="h-3.5 w-3.5" /> Multi-Campus Academic Oversight
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                            Master Broadsheets &amp; Statistical Analysis
                        </h1>
                        <p className="text-slate-300 text-sm mt-1 max-w-2xl">
                            Inspect full subject-by-subject score matrices, statistical class distributions, and download official broadsheet PDFs across every campus.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs font-bold">
                            <Lock className="h-3.5 w-3.5" /> Read-Only Audit
                        </span>
                        <div className="inline-flex rounded-xl bg-white/10 p-1 border border-white/15">
                            {(
                                [
                                    { key: "both", label: "Details + Stats" },
                                    { key: "stats", label: "Stats Only" },
                                    { key: "matrix", label: "Broadsheet Only" },
                                ] as const
                            ).map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveView(tab.key)}
                                    className={cn(
                                        "px-3 py-1.5 rounded-lg text-xs font-black transition-all",
                                        activeView === tab.key
                                            ? "bg-white text-slate-900 shadow-sm"
                                            : "text-slate-200 hover:text-white"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* Multi-Campus Selector Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Campus Branch
                        </label>
                        <select
                            value={selected.campusId}
                            onChange={(e) => updateQuery({ campusId: e.target.value })}
                            disabled={isPending}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-black text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            {campuses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.campusName}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Academic Session
                        </label>
                        <select
                            value={selected.sessionId}
                            onChange={(e) => updateQuery({ sessionId: e.target.value })}
                            disabled={isPending || !currentCampus?.sessions.length}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            {(currentCampus?.sessions ?? []).map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name} {s.isActive ? "(Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Academic Term
                        </label>
                        <select
                            value={selected.termId}
                            onChange={(e) => updateQuery({ termId: e.target.value })}
                            disabled={isPending || !currentTerms.length}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            {currentTerms.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} {t.isActive ? "(Current)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Class Level
                        </label>
                        <select
                            value={selected.classId}
                            onChange={(e) => updateQuery({ classId: e.target.value })}
                            disabled={isPending || !currentCampus?.classes.length}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            {(currentCampus?.classes ?? []).map((cls) => (
                                <option key={cls.id} value={cls.id}>
                                    {cls.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Class Arm
                        </label>
                        <select
                            value={selected.armId}
                            onChange={(e) => updateQuery({ armId: e.target.value })}
                            disabled={isPending || currentArms.length === 0}
                            className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            <option value="all">All Class Arms ({currentArms.length || 1})</option>
                            {currentArms.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.name}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={selected.includePending}
                            onChange={(e) => updateQuery({ includePending: e.target.checked })}
                            disabled={isPending}
                            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                        />
                        <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            <Eye className="h-3.5 w-3.5 text-amber-600" />
                            Preview Pending Unapproved Subject Scores
                        </span>
                        <span className="text-[11px] text-slate-400 hidden sm:inline">
                            (By default, only Admin-approved subject submissions populate the official broadsheet)
                        </span>
                    </label>

                    {isPending && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600">
                            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Refreshing campus broadsheet...
                        </span>
                    )}
                </div>
            </div>

            {/* STATISTICAL ANALYSIS SECTION */}
            {analytics && (activeView === "both" || activeView === "stats") && (
                <div className="space-y-6">
                    {/* KPI Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Class Enrollment</p>
                            <p className="text-2xl font-black text-slate-900 mt-1">{analytics.totalStudents}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{analytics.gradedStudents} with scores</p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Class Mean Avg</p>
                            <p className="text-2xl font-black text-indigo-700 mt-1">{analytics.classMeanAvg}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Median: {analytics.classMedianAvg}%</p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Spread (Std Dev)</p>
                            <p className="text-2xl font-black text-slate-900 mt-1">±{analytics.classStdDev}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {analytics.lowestAvg}% – {analytics.highestAvg}%
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Promotion / Pass Rate</p>
                            <p className="text-2xl font-black text-emerald-600 mt-1">{analytics.passRate}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {analytics.passCount} Pass / {analytics.failCount} Below {analytics.promotionThreshold}%
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-sky-600">Approved Subjects</p>
                            <p className="text-2xl font-black text-sky-700 mt-1">
                                {analytics.approvedSubjectsCount}/{analytics.subjectsCount}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {analytics.pendingSubjectsCount} pending approval
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Highest Average</p>
                            <p className="text-2xl font-black text-amber-600 mt-1">{analytics.highestAvg}%</p>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {analytics.topPerformers[0]?.name || "—"}
                            </p>
                        </div>
                    </div>

                    {/* Performance Band Distribution + Top Performers / At-Risk */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-4">
                                <TrendingUp className="h-4 w-4 text-indigo-600" /> Performance Band Distribution
                            </h3>
                            <div className="space-y-3.5">
                                {analytics.performanceBands.map((b) => (
                                    <div key={b.label}>
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className="font-bold text-slate-700">{b.label}</span>
                                            <span className="font-black text-slate-900">
                                                {b.count} ({b.share}%)
                                            </span>
                                        </div>
                                        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className={cn("h-full rounded-full", bandBarColor(b.color))}
                                                style={{ width: `${Math.min(100, b.share)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-4">
                                <Award className="h-4 w-4 text-emerald-600" /> Top 5 Scholars ({selected.className})
                            </h3>
                            {analytics.topPerformers.length === 0 ? (
                                <p className="text-xs text-slate-400 py-6 text-center">No graded students yet.</p>
                            ) : (
                                <div className="space-y-2.5">
                                    {analytics.topPerformers.map((st, i) => (
                                        <div
                                            key={st.id}
                                            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-black text-slate-900 truncate">
                                                    #{i + 1} {st.name}
                                                </p>
                                                <p className="text-[10px] text-slate-400">
                                                    {st.admissionNumber} • {st.armName} • {st.count} Subj
                                                </p>
                                            </div>
                                            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-black shrink-0">
                                                {st.avg}%
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-4">
                                <AlertTriangle className="h-4 w-4 text-rose-600" /> Academic Intervention Watch (&lt;{analytics.promotionThreshold}%)
                            </h3>
                            {analytics.needsSupport.length === 0 ? (
                                <div className="py-8 text-center">
                                    <CheckCircle2 className="h-8 w-8 text-emerald-400 mx-auto mb-2" />
                                    <p className="text-xs font-bold text-slate-600">
                                        Zero students below {analytics.promotionThreshold}% threshold!
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    {analytics.needsSupport.map((st) => (
                                        <div
                                            key={st.id}
                                            className="flex items-center justify-between p-2.5 rounded-xl bg-rose-50/50 border border-rose-100 text-xs"
                                        >
                                            <div className="min-w-0">
                                                <p className="font-black text-slate-900 truncate">{st.name}</p>
                                                <p className="text-[10px] text-slate-500">
                                                    {st.admissionNumber} • {st.armName}
                                                </p>
                                            </div>
                                            <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 font-black shrink-0">
                                                {st.avg}%
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Subject-by-Subject Statistical Breakdown Table */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4 text-indigo-600" /> Subject-by-Subject Statistical Performance
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Ranked by subject mean score across {selected.className} ({selected.campusName}).
                                </p>
                            </div>
                        </div>

                        {analytics.subjectBreakdown.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-6">
                                No subjects assigned to this class yet.
                            </p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                            <th className="py-2.5 pr-4">Subject</th>
                                            <th className="py-2.5 pr-4 text-center">Approval Status</th>
                                            <th className="py-2.5 pr-4 text-center">Recorded / Enrolled</th>
                                            <th className="py-2.5 pr-4 text-center">Mean Score</th>
                                            <th className="py-2.5 pr-4 text-center">Highest</th>
                                            <th className="py-2.5 pr-4 text-center">Lowest</th>
                                            <th className="py-2.5 text-right">Pass Rate (≥{analytics.promotionThreshold}%)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {analytics.subjectBreakdown.map((sub) => (
                                            <tr key={sub.id} className="hover:bg-slate-50/70">
                                                <td className="py-3 pr-4 font-black text-slate-900">{sub.name}</td>
                                                <td className="py-3 pr-4 text-center">
                                                    {sub.isApproved ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-black">
                                                            <CheckCircle2 className="h-3 w-3" /> Approved
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-black">
                                                            <Clock className="h-3 w-3" /> Pending
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="py-3 pr-4 text-center font-bold text-slate-600">
                                                    {sub.recordedCount} / {sub.enrolledCount}
                                                </td>
                                                <td className="py-3 pr-4 text-center font-black text-indigo-700">
                                                    {sub.recordedCount > 0 ? `${sub.meanScore}%` : "—"}
                                                </td>
                                                <td className="py-3 pr-4 text-center font-bold text-emerald-700">
                                                    {sub.recordedCount > 0 ? sub.highestScore : "—"}
                                                </td>
                                                <td className="py-3 pr-4 text-center font-bold text-rose-600">
                                                    {sub.recordedCount > 0 ? sub.lowestScore : "—"}
                                                </td>
                                                <td className="py-3 text-right">
                                                    {sub.recordedCount > 0 ? (
                                                        <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-800 font-black">
                                                            {sub.passRate}%
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">—</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* DETAILED BROADSHEET MATRICES */}
            {(activeView === "both" || activeView === "matrix") && (
                <div className="space-y-8">
                    {isMultipleArms && (
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-indigo-50/70 p-4 rounded-2xl border border-indigo-100 shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 bg-indigo-600/10 text-indigo-700 rounded-xl flex items-center justify-center">
                                    <Layers className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="font-black text-slate-900 uppercase text-sm tracking-tight">
                                        {payloads.length} Class Arms Loaded ({selected.campusName})
                                    </h3>
                                    <p className="text-indigo-700/80 text-xs font-semibold">
                                        Batch-export all {payloads.length} arm broadsheets as landscape PDFs in one click.
                                    </p>
                                </div>
                            </div>
                            <BroadsheetExportAll payloads={payloads} />
                        </div>
                    )}

                    {payloads.length === 0 ? (
                        <div className="p-14 bg-white rounded-3xl border border-slate-200 text-center text-slate-500 font-bold">
                            Select an active campus, session, term, and class to load its Master Broadsheet.
                        </div>
                    ) : (
                        payloads.map((payload: any, index: number) => {
                            // Precompute student totals & ranks per arm
                            const rowTotals = payload.students.map((st: any) => {
                                let sum = 0;
                                let cnt = 0;
                                payload.subjects.forEach((sub: any) => {
                                    const val = payload.scoreMap[st.id]?.[sub.id];
                                    if (val !== null && val !== undefined) {
                                        sum += val;
                                        cnt += 1;
                                    }
                                });
                                const avg = cnt > 0 ? sum / cnt : -1;
                                return { id: st.id, sum, cnt, avg };
                            });
                            const sortedRanks = [...rowTotals]
                                .filter((r) => r.cnt > 0)
                                .sort((a, b) => b.avg - a.avg);
                            const rankMap = new Map<string, number>();
                            sortedRanks.forEach((r, idx) => rankMap.set(r.id, idx + 1));

                            return (
                                <div key={index} className="space-y-3">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 bg-slate-100 text-indigo-600 rounded-xl flex items-center justify-center">
                                                <Info className="h-5 w-5" />
                                            </div>
                                            <div>
                                                <h3 className="font-black text-slate-900 uppercase text-sm tracking-tight">
                                                    {selected.campusName} • {payload.classTitle} Master Broadsheet
                                                </h3>
                                                <p className="text-slate-500 text-xs font-medium">
                                                    {payload.termTitle} • {payload.students.length} Students •{" "}
                                                    {selected.includePending
                                                        ? "Showing Approved + Pending Preview Scores"
                                                        : "Showing Finalized Approved Scores Only"}
                                                </p>
                                            </div>
                                        </div>

                                        <BroadsheetExportPdf
                                            students={payload.students}
                                            subjects={payload.subjects}
                                            scoreMap={payload.scoreMap}
                                            approvedSubjectIds={payload.approvedSubjectIds}
                                            classTitle={payload.classTitle}
                                            termTitle={payload.termTitle}
                                            schoolName={payload.schoolName}
                                            themePrimary={payload.themePrimary}
                                        />
                                    </div>

                                    <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-x-auto relative">
                                        <div className="w-max min-w-full">
                                            <div
                                                className="p-4 text-white flex justify-between items-center"
                                                style={{ backgroundColor: payload.themePrimary || "#3f51b5" }}
                                            >
                                                <div>
                                                    <h2 className="font-black text-base tracking-tight uppercase">
                                                        {payload.schoolName} — {payload.classTitle}
                                                    </h2>
                                                    <p className="text-[10px] font-bold text-white/80 tracking-widest uppercase mt-0.5">
                                                        {payload.termTitle}
                                                    </p>
                                                </div>
                                            </div>

                                            <table className="w-full text-xs text-left whitespace-nowrap">
                                                <thead className="text-[10px] uppercase tracking-widest text-slate-500 bg-slate-50 font-black border-y border-slate-200">
                                                    <tr>
                                                        <th className="px-4 py-3 border-r border-slate-200 sticky left-0 bg-slate-50 z-10 w-10 text-center">
                                                            #
                                                        </th>
                                                        <th className="px-4 py-3 border-r border-slate-200 sticky left-10 bg-slate-50 z-10 min-w-[210px]">
                                                            Student Name
                                                        </th>
                                                        {payload.subjects.map((sub: any) => {
                                                            const isTrulyApproved =
                                                                payload.realApprovedSubjectIds?.includes(sub.id) ??
                                                                payload.approvedSubjectIds.includes(sub.id);
                                                            return (
                                                                <th
                                                                    key={sub.id}
                                                                    className="px-3 py-3 border-r border-slate-200 text-center align-bottom h-32"
                                                                >
                                                                    <div
                                                                        className="whitespace-nowrap -rotate-180 text-slate-800 tracking-tighter mx-auto"
                                                                        style={{ writingMode: "vertical-rl" }}
                                                                    >
                                                                        {sub.name}
                                                                    </div>
                                                                    {!isTrulyApproved && (
                                                                        <div className="text-[8px] text-amber-600 mt-2 block w-full text-center tracking-tighter border border-amber-200 rounded bg-amber-50 mx-auto px-1 py-0.5">
                                                                            PENDING
                                                                        </div>
                                                                    )}
                                                                </th>
                                                            );
                                                        })}
                                                        <th className="px-4 py-3 text-center bg-slate-100 border-r border-slate-200">
                                                            Total
                                                        </th>
                                                        <th className="px-4 py-3 text-center bg-slate-100 border-r border-slate-200">
                                                            Avg %
                                                        </th>
                                                        <th className="px-4 py-3 text-center bg-slate-100">
                                                            Rank
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 font-medium">
                                                    {payload.students.length === 0 ? (
                                                        <tr>
                                                            <td
                                                                colSpan={payload.subjects.length + 5}
                                                                className="py-10 text-center text-slate-400 font-bold"
                                                            >
                                                                No active students enrolled in this arm.
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        payload.students.map((student: any, idx: number) => {
                                                            let studentTotal = 0;
                                                            let applicableCount = 0;

                                                            return (
                                                                <tr
                                                                    key={student.id}
                                                                    className="hover:bg-indigo-50/40 transition-colors group"
                                                                >
                                                                    <td className="px-4 py-2.5 border-r border-slate-100 text-center sticky left-0 bg-white group-hover:bg-indigo-50/40 text-slate-400 font-bold">
                                                                        {idx + 1}
                                                                    </td>
                                                                    <td className="px-4 py-2.5 border-r border-slate-100 sticky left-10 bg-white group-hover:bg-indigo-50/40">
                                                                        <p
                                                                            className="font-bold text-slate-900 text-sm"
                                                                            title={formatStudentFullName(student.lastName, student.firstName, student.middleName)}
                                                                        >
                                                                            {formatStudentListName(student.lastName, student.firstName, student.middleName)}
                                                                        </p>
                                                                        <p className="text-xs font-mono text-slate-600">
                                                                            {student.admissionNumber}
                                                                        </p>
                                                                    </td>
                                                                    {payload.subjects.map((sub: any) => {
                                                                        const score =
                                                                            payload.scoreMap[student.id]?.[sub.id];
                                                                        const hasScore =
                                                                            score !== null && score !== undefined;
                                                                        if (hasScore) {
                                                                            studentTotal += score;
                                                                            applicableCount += 1;
                                                                        }
                                                                        return (
                                                                            <td
                                                                                key={sub.id}
                                                                                className={cn(
                                                                                    "px-3 py-2.5 border-r border-slate-100 text-center font-bold",
                                                                                    !hasScore
                                                                                        ? "text-slate-300"
                                                                                        : score < (analytics?.promotionThreshold ?? 40)
                                                                                            ? "text-rose-600 bg-rose-50/30"
                                                                                            : score >= 70
                                                                                                ? "text-emerald-700"
                                                                                                : "text-slate-800"
                                                                                )}
                                                                            >
                                                                                {hasScore ? score : "—"}
                                                                            </td>
                                                                        );
                                                                    })}
                                                                    <td className="px-4 py-2.5 text-center font-black text-slate-900 bg-slate-50/80 border-r border-slate-100">
                                                                        {applicableCount > 0
                                                                            ? studentTotal.toFixed(1).replace(/\.0$/, "")
                                                                            : "—"}
                                                                    </td>
                                                                    <td className="px-4 py-2.5 text-center font-black text-indigo-700 bg-slate-50/80 border-r border-slate-100">
                                                                        {applicableCount > 0
                                                                            ? `${(studentTotal / applicableCount).toFixed(1)}%`
                                                                            : "—"}
                                                                    </td>
                                                                    <td className="px-4 py-2.5 text-center font-black text-slate-700 bg-slate-50/80">
                                                                        {rankMap.has(student.id)
                                                                            ? `#${rankMap.get(student.id)}`
                                                                            : "—"}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}
        </div>
    );
}

