"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
    filterAssessmentsByAcademicWindow,
    getAssessmentWindowState,
    isManualGradingRequired,
    resolveAssessmentCategory,
    resolveDefaultAcademicWindow,
    type AcademicSessionWindow,
    type AcademicTermWindow,
} from "@/lib/cbt-category";

function renderWindowStatusBadge(item: UnifiedAssessmentItem, compact = false) {
    const win = getAssessmentWindowState(item);
    const meta = {
        LIVE: {
            label: "Active Now",
            cls: "text-emerald-700 bg-emerald-50 border-emerald-200",
        },
        UPCOMING: {
            label: "Scheduled",
            cls: "text-blue-700 bg-blue-50 border-blue-200",
        },
        CLOSED: {
            label: "Closed",
            cls: "text-slate-600 bg-slate-100 border-slate-200",
        },
        DRAFT: {
            label: "Draft",
            cls: "text-amber-700 bg-amber-50 border-amber-200",
        },
    }[win.phase];
    return (
        <span
            className={cn(
                compact ? "shrink-0 text-[10px]" : "text-xs",
                "font-bold uppercase px-2 py-0.5 rounded-md border",
                meta.cls
            )}
        >
            {meta.label}
        </span>
    );
}

export interface UnifiedAssessmentItem {
    id: string;
    title: string;
    assessmentType: string;
    allowFileUpload?: boolean;
    totalScore: number;
    passMark?: number | null;
    startAt: string | Date;
    endAt: string | Date;
    status: string;
    subject: { name: string };
    class: {
        name: string;
        _count?: { students: number };
    };
    classArm?: { name: string } | null;
    _count: { questions: number; submissions: number };
    submissions: {
        id?: string;
        score?: number | null;
        percentage: number | null;
        status: string;
        submittedAt?: string | Date | null;
        studentId?: string;
    }[];
}

interface UnifiedResultsClientProps {
    assessments: UnifiedAssessmentItem[];
    classes: { id: string; name: string }[];
    sessions?: AcademicSessionWindow[];
    terms?: AcademicTermWindow[];
    baseUrl?: string;
}

export function UnifiedResultsClient({
    assessments,
    classes,
    sessions = [],
    terms = [],
    baseUrl = "/admin/cbt",
}: UnifiedResultsClientProps) {
    const defaultWindow = useMemo(
        () => resolveDefaultAcademicWindow(sessions, terms),
        [sessions, terms]
    );
    const [searchQuery, setSearchQuery] = useState("");
    const [sessionFilter, setSessionFilter] = useState(() => defaultWindow.defaultSessionId);
    const [termFilter, setTermFilter] = useState(() => defaultWindow.defaultTermId);
    const [hubFilter, setHubFilter] = useState<"ALL" | "EXAM" | "ASSIGNMENT">("ALL");
    const [formatFilter, setFormatFilter] = useState<"ALL" | "CBT" | "CBP" | "CBE">("ALL");
    const [classFilter, setClassFilter] = useState("all");

    const availableTerms = useMemo(
        () =>
            sessionFilter === "all"
                ? defaultWindow.allTerms
                : defaultWindow.allTerms.filter((t) => t.sessionId === sessionFilter),
        [defaultWindow.allTerms, sessionFilter]
    );

    const termScopedAssessments = useMemo(
        () =>
            filterAssessmentsByAcademicWindow(assessments, {
                sessions,
                terms: defaultWindow.allTerms,
                selectedSessionId: sessionFilter,
                selectedTermId: termFilter,
                activeTermId: defaultWindow.activeTermId,
            }),
        [assessments, sessions, defaultWindow.allTerms, defaultWindow.activeTermId, sessionFilter, termFilter]
    );

    // Scoped Statistics Across Selected Academic Period
    const stats = useMemo(() => {
        let totalSubmissions = 0;
        let totalEligible = 0;
        let pendingReviewCount = 0;
        const allPercentages: number[] = [];
        let passedCount = 0;

        for (const item of termScopedAssessments) {
            const enrolled = item.class._count?.students || 0;
            totalEligible += enrolled;
            totalSubmissions += item._count.submissions || 0;
            const passMark = item.passMark ?? 50;
            const needsManual = isManualGradingRequired(item);

            for (const sub of item.submissions) {
                if (sub.status === "SUBMITTED" && needsManual) {
                    pendingReviewCount++;
                }
                if (typeof sub.percentage === "number" && !isNaN(sub.percentage)) {
                    allPercentages.push(sub.percentage);
                    if (sub.percentage >= passMark) passedCount++;
                }
            }
        }

        const avgScore = allPercentages.length > 0
            ? Math.round((allPercentages.reduce((a, b) => a + b, 0) / allPercentages.length) * 10) / 10
            : 0;

        const passRate = allPercentages.length > 0
            ? Math.round((passedCount / allPercentages.length) * 100)
            : 0;

        return {
            totalAssessments: termScopedAssessments.length,
            totalSubmissions,
            totalEligible,
            avgScore,
            passRate,
            pendingReviewCount,
            scoredCount: allPercentages.length,
        };
    }, [termScopedAssessments]);

    // Filtered Assessments
    const filteredAssessments = useMemo(() => {
        return termScopedAssessments.filter((item) => {
            const isAssignment = (item.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT");
            if (hubFilter === "EXAM" && isAssignment) return false;
            if (hubFilter === "ASSIGNMENT" && !isAssignment) return false;

            const cat = resolveAssessmentCategory(item);
            if (formatFilter !== "ALL" && cat !== formatFilter) return false;

            if (classFilter !== "all" && item.class.name !== classFilter) return false;

            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const match =
                    item.title.toLowerCase().includes(q) ||
                    item.subject.name.toLowerCase().includes(q) ||
                    item.class.name.toLowerCase().includes(q);
                if (!match) return false;
            }

            return true;
        });
    }, [termScopedAssessments, hubFilter, formatFilter, classFilter, searchQuery]);

    const getFormatBadge = (cat: "CBT" | "CBP" | "CBE") => {
        if (cat === "CBP") {
            return (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold uppercase bg-violet-50 text-violet-700 border border-violet-200">
                    CBP Practical
                </span>
            );
        }
        if (cat === "CBE") {
            return (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold uppercase bg-teal-50 text-teal-700 border border-teal-200">
                    CBE Combined
                </span>
            );
        }
        return (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200">
                CBT Objective
            </span>
        );
    };

    return (
        <div className="space-y-6 pb-16">
            {/* Breadcrumb */}
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <Link href={baseUrl} className="text-primary hover:underline">
                    Assessment Hub
                </Link>
                <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-slate-800 font-extrabold">Unified Result Analytics</span>
            </div>

            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Assessment Performance Register
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight">
                        Unified Assessment Result Analytics
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-2xl">
                        Comprehensive cohort scores, turn-in metrics, and performance evaluation across all scheduled examinations and coursework assignments.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                    <Button
                        asChild
                        variant="outline"
                        className="h-10 px-4 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                        <Link href={baseUrl}>
                            <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to Assessment Hub
                        </Link>
                    </Button>
                </div>
            </div>

            {/* Global Semantic KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Assessments</p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
                        {stats.totalAssessments}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Exams & assignments</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Total Scripts</p>
                    <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-1 tabular-nums">
                        {stats.totalSubmissions}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Recorded submissions</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Mean Score</p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-1 tabular-nums">
                        {stats.avgScore}%
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Cohort grade average</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-sky-600 shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700">Pass Rate</p>
                    <p className="text-2xl sm:text-3xl font-black text-sky-900 mt-1 tabular-nums">
                        {stats.passRate}%
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Scored scripts threshold</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Pending Review</p>
                    <p className={cn("text-2xl sm:text-3xl font-black mt-1 tabular-nums", stats.pendingReviewCount > 0 ? "text-amber-800" : "text-slate-900")}>
                        {stats.pendingReviewCount}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Awaiting manual grade</p>
                </div>
            </div>

            {/* Filter Toolbar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {/* Segmented Switcher for Hub Category */}
                        <div className="inline-flex p-1 bg-primary/[0.06] border border-primary/15 rounded-xl max-w-full overflow-x-auto">
                            {(
                                [
                                    { id: "ALL", label: "All Assessments" },
                                    { id: "EXAM", label: "Tests & Exams" },
                                    { id: "ASSIGNMENT", label: "Assignments" },
                                ] as const
                            ).map((tab) => (
                                <button
                                    key={tab.id}
                                    type="button"
                                    onClick={() => setHubFilter(tab.id)}
                                    className={cn(
                                        "shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap",
                                        hubFilter === tab.id
                                            ? "bg-primary text-white shadow-sm"
                                            : "text-slate-700 hover:text-primary hover:bg-white/80"
                                    )}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {/* Format Filter */}
                        <div className="inline-flex p-1 bg-slate-100 rounded-xl max-w-full overflow-x-auto">
                            {(
                                [
                                    { id: "ALL", label: "All Formats" },
                                    { id: "CBT", label: "CBT" },
                                    { id: "CBP", label: "CBP" },
                                    { id: "CBE", label: "CBE" },
                                ] as const
                            ).map((fmt) => (
                                <button
                                    key={fmt.id}
                                    type="button"
                                    onClick={() => setFormatFilter(fmt.id)}
                                    className={cn(
                                        "shrink-0 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap",
                                        formatFilter === fmt.id
                                            ? "bg-white text-slate-900 shadow-sm"
                                            : "text-slate-600 hover:text-slate-900"
                                    )}
                                >
                                    {fmt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto">
                        {sessions.length > 0 && (
                            <>
                                <select
                                    value={sessionFilter}
                                    onChange={(e) => {
                                        setSessionFilter(e.target.value);
                                        setTermFilter("all");
                                    }}
                                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shrink-0"
                                >
                                    <option value="all">All Sessions</option>
                                    {sessions.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}{s.isActive ? " (Active)" : ""}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={termFilter}
                                    onChange={(e) => setTermFilter(e.target.value)}
                                    className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shrink-0"
                                >
                                    <option value="all">All Terms</option>
                                    {availableTerms.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}{t.isActive ? " (Active)" : ""}
                                        </option>
                                    ))}
                                </select>
                            </>
                        )}
                        {classes.length > 0 && (
                            <select
                                value={classFilter}
                                onChange={(e) => setClassFilter(e.target.value)}
                                className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 shrink-0"
                            >
                                <option value="all">All Classes</option>
                                {classes.map((cls) => (
                                    <option key={cls.id} value={cls.name}>
                                        {cls.name}
                                    </option>
                                ))}
                            </select>
                        )}
                        <Input
                            placeholder="Search title, subject, or class..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="h-9 flex-1 rounded-xl border-slate-200 text-xs font-semibold"
                        />
                    </div>
                </div>
            </div>

            {/* Assessment Register Cards (Mobile) & Table (Desktop) */}
            <Card className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                {/* Mobile Cards View */}
                <div className="md:hidden divide-y divide-slate-100">
                    {filteredAssessments.length === 0 ? (
                        <div className="py-12 px-4 text-center text-slate-500 font-semibold text-sm">
                            No assessments match the current filter criteria.
                        </div>
                    ) : (
                        filteredAssessments.map((item) => {
                            const cat = resolveAssessmentCategory(item);
                            const isAssignment = (item.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT");
                            const enrolled = item.class._count?.students || 0;
                            const subs = item._count.submissions || 0;
                            const subPct = enrolled > 0 ? Math.min(100, Math.round((subs / enrolled) * 100)) : 0;
                            const passMark = item.passMark ?? 50;

                            const scoredSubmissions = item.submissions.filter(
                                (s) => typeof s.percentage === "number" && !isNaN(s.percentage)
                            );
                            const avgScore =
                                scoredSubmissions.length > 0
                                    ? Math.round(
                                        scoredSubmissions.reduce((a, b) => a + (b.percentage || 0), 0) /
                                        scoredSubmissions.length
                                    )
                                    : 0;
                            const passCount = scoredSubmissions.filter(
                                (s) => (s.percentage || 0) >= passMark
                            ).length;
                            const passRate =
                                scoredSubmissions.length > 0
                                    ? Math.round((passCount / scoredSubmissions.length) * 100)
                                    : 0;

                            const pendingManual = isManualGradingRequired(item)
                                ? item.submissions.filter((s) => s.status === "SUBMITTED").length
                                : 0;

                            return (
                                <div key={item.id} className="p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <Link
                                                href={`${baseUrl}/${item.id}/results`}
                                                className="font-bold text-slate-900 text-sm hover:text-primary transition-colors block leading-snug"
                                            >
                                                {item.title}
                                            </Link>
                                            <p className="text-xs font-semibold text-slate-600 mt-0.5">
                                                {item.subject.name} · {item.class.name}
                                                {item.classArm ? ` (${item.classArm.name})` : ""}
                                            </p>
                                        </div>
                                        {renderWindowStatusBadge(item, true)}
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap">
                                        {getFormatBadge(cat)}
                                        <span className="text-[11px] font-semibold text-slate-500">
                                            {isAssignment ? "Coursework" : "Examination"} · {item.totalScore} pts
                                        </span>
                                        {pendingManual > 0 && (
                                            <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                                                {pendingManual} ungraded
                                            </span>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                                        <div>
                                            <p className="text-[10px] font-bold uppercase text-slate-500">Scripts</p>
                                            <p className="text-xs font-black text-slate-900 tabular-nums mt-0.5">
                                                {subs}/{enrolled || "—"}
                                                {enrolled > 0 ? ` (${subPct}%)` : ""}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold uppercase text-slate-500">Mean</p>
                                            <p className="text-xs font-black text-slate-900 tabular-nums mt-0.5">
                                                {scoredSubmissions.length > 0 ? `${avgScore}%` : "—"}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold uppercase text-slate-500">Pass Rate</p>
                                            <p className="text-xs font-black text-slate-900 tabular-nums mt-0.5">
                                                {scoredSubmissions.length > 0 ? `${passRate}%` : "—"}
                                            </p>
                                        </div>
                                    </div>

                                    <Button
                                        asChild
                                        size="sm"
                                        className="w-full h-9 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm"
                                    >
                                        <Link href={`${baseUrl}/${item.id}/results`}>
                                            Results Register →
                                        </Link>
                                    </Button>
                                </div>
                            );
                        })
                    )}
                </div>

                {/* Desktop Table View */}
                <div className="hidden md:block overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <tr className="bg-primary/[0.05] border-b border-primary/15 text-xs font-bold uppercase tracking-wider text-primary">
                                <th className="text-left px-5 py-3.5">Assessment Title &amp; Category</th>
                                <th className="text-left px-4 py-3.5">Class &amp; Subject</th>
                                <th className="text-center px-4 py-3.5">Submissions</th>
                                <th className="text-center px-4 py-3.5">Mean Score</th>
                                <th className="text-center px-4 py-3.5">Pass Rate</th>
                                <th className="text-center px-4 py-3.5">Status</th>
                                <th className="text-right px-5 py-3.5">Detailed Results</th>
                            </tr>
                        </TableHeader>
                        <TableBody className="divide-y divide-slate-100">
                            {filteredAssessments.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={7} className="py-12 text-center text-slate-500 font-semibold text-sm">
                                        No assessments match the current filter criteria.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredAssessments.map((item) => {
                                    const cat = resolveAssessmentCategory(item);
                                    const isAssignment = (item.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT");
                                    const enrolled = item.class._count?.students || 0;
                                    const subs = item._count.submissions || 0;
                                    const subPct = enrolled > 0 ? Math.min(100, Math.round((subs / enrolled) * 100)) : 0;
                                    const passMark = item.passMark ?? 50;

                                    const scoredSubmissions = item.submissions.filter(
                                        (s) => typeof s.percentage === "number" && !isNaN(s.percentage)
                                    );
                                    const avgScore = scoredSubmissions.length > 0
                                        ? Math.round(
                                            scoredSubmissions.reduce((a, b) => a + (b.percentage || 0), 0) /
                                            scoredSubmissions.length
                                        )
                                        : 0;
                                    const passCount = scoredSubmissions.filter(
                                        (s) => (s.percentage || 0) >= passMark
                                    ).length;
                                    const passRate = scoredSubmissions.length > 0
                                        ? Math.round((passCount / scoredSubmissions.length) * 100)
                                        : 0;

                                    const pendingManual = isManualGradingRequired(item)
                                        ? item.submissions.filter((s) => s.status === "SUBMITTED").length
                                        : 0;

                                    return (
                                        <TableRow key={item.id} className="hover:bg-primary/[0.02] transition-colors">
                                            <TableCell className="px-5 py-3.5">
                                                <Link
                                                    href={`${baseUrl}/${item.id}/results`}
                                                    className="font-bold text-slate-900 text-sm hover:text-primary transition-colors block"
                                                >
                                                    {item.title}
                                                </Link>
                                                <div className="flex items-center gap-1.5 mt-1">
                                                    {getFormatBadge(cat)}
                                                    <span className="text-[11px] font-semibold text-slate-500">
                                                        {isAssignment ? "Coursework" : "Examination"} · {item.totalScore} pts
                                                    </span>
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5">
                                                <p className="font-bold text-slate-800 text-sm">{item.subject.name}</p>
                                                <p className="text-xs text-slate-500 font-medium">
                                                    {item.class.name}{item.classArm ? ` (${item.classArm.name})` : ""}
                                                </p>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5 text-center">
                                                <div className="inline-flex flex-col items-center">
                                                    <span className="font-bold text-slate-900 text-sm tabular-nums">
                                                        {subs} <span className="text-xs text-slate-500 font-normal">/ {enrolled || "—"}</span>
                                                    </span>
                                                    {enrolled > 0 && (
                                                        <span className="text-[11px] text-slate-500 font-semibold">{subPct}% turnout</span>
                                                    )}
                                                    {pendingManual > 0 && (
                                                        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200 mt-0.5">
                                                            {pendingManual} ungraded
                                                        </span>
                                                    )}
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5 text-center">
                                                <span className="font-bold text-slate-900 text-sm tabular-nums">
                                                    {scoredSubmissions.length > 0 ? `${avgScore}%` : "—"}
                                                </span>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5 text-center">
                                                <span className={cn(
                                                    "text-xs font-bold px-2 py-0.5 rounded-md border",
                                                    scoredSubmissions.length === 0
                                                        ? "text-slate-500 bg-slate-50 border-slate-200"
                                                        : passRate >= 60
                                                            ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                                            : passRate >= 45
                                                                ? "text-amber-700 bg-amber-50 border-amber-200"
                                                                : "text-rose-700 bg-rose-50 border-rose-200"
                                                )}>
                                                    {scoredSubmissions.length > 0 ? `${passRate}%` : "No submissions"}
                                                </span>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5 text-center">
                                                {renderWindowStatusBadge(item)}
                                            </TableCell>

                                            <TableCell className="px-5 py-3.5 text-right">
                                                <Button
                                                    asChild
                                                    size="sm"
                                                    className="h-8 px-3 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm"
                                                >
                                                    <Link href={`${baseUrl}/${item.id}/results`}>
                                                        Results Register →
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })
                            )}
                        </TableBody>
                    </Table>
                </div>
            </Card>
        </div>
    );
}

