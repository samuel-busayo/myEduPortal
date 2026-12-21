"use client";

import { useMemo, useState } from "react";
import {
    AlertTriangle,
    Award,
    BarChart3,
    CheckCircle2,
    Clock,
    Info,
    Search,
    Sparkles,
    TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
    filterAssessmentsByAcademicWindow,
    resolveDefaultAcademicWindow,
} from "@/lib/cbt-category";
import { summarizeParentAssessments } from "@/lib/parent-analytics-utils";
import type { ParentAssessmentAnalytics, ParentAssessmentItem } from "@/lib/parent-workspace";

function renderStatusBadge(item: ParentAssessmentItem) {
    switch (item.attemptStatus) {
        case "GRADED":
            return (
                <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 font-bold text-[10px] uppercase">
                    Graded
                </Badge>
            );
        case "PENDING_GRADING":
            return (
                <Badge className="bg-amber-50 text-amber-800 border-amber-200 font-bold text-[10px] uppercase">
                    Pending Grading
                </Badge>
            );
        case "IN_PROGRESS":
            return (
                <Badge className="bg-sky-50 text-sky-700 border-sky-200 font-bold text-[10px] uppercase">
                    In Progress
                </Badge>
            );
        case "REJECTED":
            return (
                <Badge className="bg-rose-50 text-rose-700 border-rose-200 font-bold text-[10px] uppercase">
                    Retake Required
                </Badge>
            );
        case "MISSED":
            return (
                <Badge className="bg-slate-100 text-slate-600 border-slate-200 font-bold text-[10px] uppercase">
                    Missed Window
                </Badge>
            );
        default:
            return (
                <Badge className="bg-indigo-50 text-indigo-700 border-indigo-200 font-bold text-[10px] uppercase">
                    Scheduled / Open
                </Badge>
            );
    }
}

export function ParentAssessmentAnalyticsClient({
    studentFirstName,
    analytics,
}: {
    studentFirstName: string;
    analytics: ParentAssessmentAnalytics;
}) {
    const sessions = analytics.sessions || [];
    const defaultWindow = useMemo(() => resolveDefaultAcademicWindow(sessions), [sessions]);
    const [sessionFilter, setSessionFilter] = useState<string>(() => defaultWindow.defaultSessionId);
    const [termFilter, setTermFilter] = useState<string>(() => defaultWindow.defaultTermId);
    const [kindFilter, setKindFilter] = useState<"ALL" | "TEST_EXAM" | "ASSIGNMENT">("ALL");
    const [searchQuery, setSearchQuery] = useState("");

    const availableTerms = useMemo(
        () =>
            sessionFilter === "all"
                ? defaultWindow.allTerms
                : defaultWindow.allTerms.filter((t) => t.sessionId === sessionFilter),
        [defaultWindow.allTerms, sessionFilter]
    );

    const { assessments } = analytics;

    const termScopedAssessments = useMemo(
        () =>
            filterAssessmentsByAcademicWindow(
                assessments.map((a) => ({ ...a, status: a.examStatus })),
                {
                    sessions,
                    terms: defaultWindow.allTerms,
                    selectedSessionId: sessionFilter,
                    selectedTermId: termFilter,
                    activeTermId: defaultWindow.activeTermId,
                }
            ),
        [assessments, sessions, defaultWindow.allTerms, defaultWindow.activeTermId, sessionFilter, termFilter]
    );

    const { summary, insights, subjectBreakdown } = useMemo(
        () => summarizeParentAssessments(termScopedAssessments),
        [termScopedAssessments]
    );

    const filteredAssessments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return termScopedAssessments.filter((item) => {
            if (kindFilter === "TEST_EXAM" && item.isAssignment) return false;
            if (kindFilter === "ASSIGNMENT" && !item.isAssignment) return false;
            if (!q) return true;
            const hay = `${item.title} ${item.subjectName} ${item.category} ${item.assessmentType}`.toLowerCase();
            return hay.includes(q);
        });
    }, [termScopedAssessments, kindFilter, searchQuery]);

    const avgDelta =
        summary.overallWardAvgPct !== null && summary.overallClassAvgPct !== null
            ? parseFloat((summary.overallWardAvgPct - summary.overallClassAvgPct).toFixed(1))
            : null;

    return (
        <div className="space-y-6">
            {/* Section Title */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-black text-slate-800 tracking-tight flex items-center gap-2">
                        <TrendingUp className="h-5 w-5 text-primary" /> Tests, Exams &amp; Assignments Analytics for{" "}
                        {studentFirstName}
                    </h2>
                    <p className="text-xs text-slate-500 font-medium">
                        Real-time assessment scores, cohort benchmarks, subject mastery, and learning insights.
                    </p>
                </div>

                {sessions.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                        <select
                            value={sessionFilter}
                            onChange={(e) => {
                                setSessionFilter(e.target.value);
                                setTermFilter("all");
                            }}
                            aria-label="Assessment academic session"
                            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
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
                            aria-label="Assessment academic term"
                            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
                        >
                            <option value="all">All Terms</option>
                            {availableTerms.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}{t.isActive ? " (Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            {summary.totalAssessments === 0 ? (
                <div className="text-center py-14 text-slate-400 font-semibold bg-white border border-slate-100 rounded-3xl shadow-sm space-y-1">
                    <BarChart3 className="h-10 w-10 mx-auto opacity-30 text-slate-500 mb-2" />
                    <p>
                        {assessments.length > 0
                            ? `No assessments recorded in the selected academic term for ${studentFirstName}. Select "All Terms" to view previous records.`
                            : `No published tests, exams, or assignments recorded for ${studentFirstName}'s class yet.`}
                    </p>
                </div>
            ) : (
                <>
                    {/* 4-Card KPI Strip */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Assessments Average
                            </p>
                            <p className="text-2xl sm:text-3xl font-black text-primary mt-1 tabular-nums">
                                {summary.overallWardAvgPct !== null ? `${summary.overallWardAvgPct}%` : "—"}
                            </p>
                            <p className="text-xs font-medium text-slate-500 mt-0.5">
                                {avgDelta !== null
                                    ? `${avgDelta >= 0 ? "+" : ""}${avgDelta}% vs class average`
                                    : `${summary.gradedCount} graded assessment${summary.gradedCount === 1 ? "" : "s"}`}
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                                Class Benchmark
                            </p>
                            <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-1 tabular-nums">
                                {summary.overallClassAvgPct !== null ? `${summary.overallClassAvgPct}%` : "—"}
                            </p>
                            <p className="text-xs font-medium text-slate-500 mt-0.5">
                                Tests Avg:{" "}
                                {summary.testsExamsAvgPct !== null ? `${summary.testsExamsAvgPct}%` : "—"} · Assign:{" "}
                                {summary.assignmentsAvgPct !== null ? `${summary.assignmentsAvgPct}%` : "—"}
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                                Participation Rate
                            </p>
                            <p className="text-2xl sm:text-3xl font-black text-emerald-800 mt-1 tabular-nums">
                                {summary.attemptedCount} / {summary.totalAssessments}
                            </p>
                            <p className="text-xs font-medium text-slate-500 mt-0.5">
                                {summary.aboveAverageCount} paper{summary.aboveAverageCount === 1 ? "" : "s"} at or above class mean
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                                Pending / Missed
                            </p>
                            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
                                {summary.pendingGradingCount}{" "}
                                <span className="text-xs font-bold text-slate-400">
                                    ({summary.missedCount} missed)
                                </span>
                            </p>
                            <p className="text-xs font-medium text-slate-500 mt-0.5">
                                Awaiting manual grading
                            </p>
                        </div>
                    </div>

                    {/* Insights + Subject Mastery Comparison */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {/* Key Insights */}
                        <Card className="rounded-2xl border-slate-200 shadow-sm bg-white">
                            <CardHeader className="pb-3 border-b border-slate-100">
                                <CardTitle className="text-sm font-black flex items-center gap-2 text-slate-900 uppercase tracking-wide">
                                    <Sparkles className="h-4 w-4 text-amber-500" /> Performance Insights
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Highlights based on {studentFirstName}&apos;s submitted CBT, CBP, CBE, and assignment records.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-4 space-y-2.5">
                                {insights.length === 0 ? (
                                    <p className="text-xs text-slate-500 py-4 text-center">
                                        Insights will appear once assessments are graded.
                                    </p>
                                ) : (
                                    insights.map((ins, idx) => {
                                        const style =
                                            ins.tone === "positive"
                                                ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                                                : ins.tone === "warning"
                                                  ? "bg-amber-50/80 border-amber-200 text-amber-900"
                                                  : "bg-slate-50 border-slate-200 text-slate-800";
                                        const Icon =
                                            ins.tone === "positive"
                                                ? CheckCircle2
                                                : ins.tone === "warning"
                                                  ? AlertTriangle
                                                  : Info;
                                        return (
                                            <div
                                                key={idx}
                                                className={`rounded-xl border p-3 flex items-start gap-2.5 ${style}`}
                                            >
                                                <Icon className="h-4 w-4 shrink-0 mt-0.5" />
                                                <div className="text-xs">
                                                    <p className="font-black">{ins.title}</p>
                                                    <p className="opacity-90 mt-0.5 leading-relaxed">{ins.detail}</p>
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </CardContent>
                        </Card>

                        {/* Subject Breakdown Bars */}
                        <Card className="rounded-2xl border-slate-200 shadow-sm bg-white">
                            <CardHeader className="pb-3 border-b border-slate-100">
                                <CardTitle className="text-sm font-black flex items-center gap-2 text-slate-900 uppercase tracking-wide">
                                    <Award className="h-4 w-4 text-primary" /> Subject Assessment Mastery
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Ward average compared against class benchmark per subject.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="p-4 space-y-3">
                                {subjectBreakdown.map((sub) => (
                                    <div key={sub.subjectId} className="space-y-1 text-xs">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold text-slate-800 truncate">
                                                {sub.subjectName}
                                            </span>
                                            <span className="font-bold text-slate-600 tabular-nums shrink-0">
                                                {sub.wardAveragePct !== null ? `${sub.wardAveragePct}%` : "Pending"}
                                                {sub.classAveragePct !== null && (
                                                    <span className="text-slate-400 font-medium">
                                                        {" "}
                                                        · Class {sub.classAveragePct}%
                                                    </span>
                                                )}
                                            </span>
                                        </div>
                                        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden relative">
                                            <div
                                                className="h-full rounded-full bg-primary transition-all"
                                                style={{
                                                    width: `${Math.min(100, Math.max(0, sub.wardAveragePct ?? 0))}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Per-Assessment Table */}
                    <Card className="rounded-2xl border-slate-200 shadow-sm bg-white overflow-hidden">
                        <CardHeader className="border-b border-slate-100 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                            <div>
                                <CardTitle className="text-base font-black text-slate-900">
                                    Individual Assessment Statistics ({filteredAssessments.length})
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Every CBT, CBP, CBE, and assignment score with class comparisons.
                                </CardDescription>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative">
                                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search subject or title..."
                                        className="pl-8 h-9 w-48 sm:w-56 text-xs rounded-xl"
                                    />
                                </div>
                                <div className="inline-flex p-1 bg-slate-100 rounded-xl gap-1 text-xs">
                                    {(
                                        [
                                            { id: "ALL", label: "All" },
                                            { id: "TEST_EXAM", label: "Tests & Exams" },
                                            { id: "ASSIGNMENT", label: "Assignments" },
                                        ] as const
                                    ).map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setKindFilter(tab.id)}
                                            className={`px-3 py-1 rounded-lg font-bold transition ${
                                                kindFilter === tab.id
                                                    ? "bg-primary text-white shadow-xs"
                                                    : "text-slate-600 hover:text-slate-900"
                                            }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </CardHeader>

                        <CardContent className="p-0">
                            {/* Desktop View */}
                            <div className="hidden md:block overflow-x-auto">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="bg-slate-50/70">
                                            <TableHead className="font-bold text-slate-600 pl-6">Assessment</TableHead>
                                            <TableHead className="font-bold text-slate-600 text-center">Format</TableHead>
                                            <TableHead className="font-bold text-slate-600 text-center">Status</TableHead>
                                            <TableHead className="font-bold text-slate-600 text-center">Ward Score</TableHead>
                                            <TableHead className="font-bold text-slate-600 text-center">Class Benchmark</TableHead>
                                            <TableHead className="font-bold text-slate-600 pr-6 text-right">Rank &amp; Pace</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredAssessments.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center py-8 text-xs text-slate-400">
                                                    No assessments match the active filter.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredAssessments.map((item) => (
                                                <TableRow key={item.examId} className="hover:bg-slate-50/50">
                                                    <TableCell className="pl-6 py-3.5">
                                                        <p className="font-bold text-slate-900 text-sm">{item.title}</p>
                                                        <p className="text-xs text-slate-500 font-medium">{item.subjectName}</p>
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[10px] font-bold uppercase text-slate-700">
                                                            {item.isAssignment ? `Assign · ${item.category}` : item.category}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-center">{renderStatusBadge(item)}</TableCell>
                                                    <TableCell className="text-center">
                                                        {item.attemptStatus === "GRADED" && item.wardScore !== null ? (
                                                            <div>
                                                                <span className="font-black text-slate-900 text-sm">
                                                                    {item.wardScore} / {item.totalScore}
                                                                </span>
                                                                <span className="block text-[11px] font-bold text-primary">
                                                                    {item.wardPercentage}% ({item.wardGrade})
                                                                </span>
                                                            </div>
                                                        ) : item.attemptStatus === "PENDING_GRADING" ? (
                                                            <span className="text-xs font-bold text-amber-700">
                                                                Awaiting Grading
                                                            </span>
                                                        ) : (
                                                            <span className="text-xs text-slate-400">—</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-center text-xs">
                                                        {item.cohortSize > 0 ? (
                                                            <div>
                                                                <span className="font-bold text-slate-800">
                                                                    Avg: {item.classAveragePct}%
                                                                </span>
                                                                <span className="block text-[11px] text-slate-500">
                                                                    High: {item.classHighestPct}% ({item.cohortSize} graded)
                                                                </span>
                                                            </div>
                                                        ) : (
                                                            <span className="text-slate-400">No peer data yet</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="pr-6 text-right text-xs">
                                                        <div className="space-y-0.5">
                                                            <p className="font-bold text-slate-800">
                                                                {item.wardRank ? `#${item.wardRank} / ${item.cohortSize}` : "—"}
                                                            </p>
                                                            <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 justify-end">
                                                                {item.durationMinutes ? (
                                                                    <>
                                                                        <Clock className="h-3 w-3" /> {item.durationMinutes}m
                                                                    </>
                                                                ) : (
                                                                    ""
                                                                )}
                                                                {item.correctQuestionsCount !== null &&
                                                                item.objectiveQuestionsCount > 0
                                                                    ? `${item.durationMinutes ? " · " : ""}${item.correctQuestionsCount}/${item.objectiveQuestionsCount} obj`
                                                                    : ""}
                                                            </p>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Mobile Cards */}
                            <div className="md:hidden divide-y divide-slate-100">
                                {filteredAssessments.map((item) => (
                                    <div key={item.examId} className="p-4 space-y-2.5 text-xs">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="font-black text-slate-900 text-sm">{item.title}</p>
                                                <p className="text-slate-500 font-semibold">
                                                    {item.subjectName} ·{" "}
                                                    {item.isAssignment ? `Assign (${item.category})` : item.category}
                                                </p>
                                            </div>
                                            {renderStatusBadge(item)}
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 border border-slate-200/80 p-2.5">
                                            <div>
                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                                    Ward
                                                </span>
                                                <strong className="text-slate-900">
                                                    {item.attemptStatus === "GRADED" && item.wardScore !== null
                                                        ? `${item.wardScore}/${item.totalScore} (${item.wardPercentage}%)`
                                                        : item.attemptStatus === "PENDING_GRADING"
                                                          ? "Pending"
                                                          : "—"}
                                                </strong>
                                            </div>
                                            <div>
                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                                    Class Avg
                                                </span>
                                                <strong className="text-slate-800">
                                                    {item.classAveragePct !== null ? `${item.classAveragePct}%` : "—"}
                                                </strong>
                                            </div>
                                            <div>
                                                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                                    Rank
                                                </span>
                                                <strong className="text-slate-800">
                                                    {item.wardRank ? `#${item.wardRank}/${item.cohortSize}` : "—"}
                                                </strong>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    );
}

