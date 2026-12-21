"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    MonitorCheck,
    Building2,
    Search,
    FileQuestion,
    BarChart3,
    Clock,
    CheckCircle2,
    Award,
    Users,
    Eye,
    Sparkles,
    Lock,
    Download,
    Filter,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
    computeDirectorExamSummaries,
    filterDirectorExamsByPeriod,
    getAssessmentWindowState,
    type AcademicSessionWindow,
    type DirectorPeriodOption,
} from "@/lib/cbt-category";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import { TargetAudienceCell } from "@/components/cbt/target-audience-cell";

interface CampusOption {
    id: string;
    campusName: string;
    status: string;
    sessions?: AcademicSessionWindow[];
}

interface CampusExamSummary {
    campusId: string;
    campusName: string;
    totalExams: number;
    activeExams: number;
    totalQuestions: number;
    totalSubmissions: number;
    meanPercentage: number;
    passRate: number;
}

interface ExamRow {
    id: string;
    title: string;
    status: string;
    category: "CBT" | "CBP" | "CBE";
    assessmentType: string;
    allowFileUpload: boolean;
    shuffleItems: boolean;
    campusId: string;
    campusName: string;
    subjectName: string;
    className: string;
    targetArmsLabel: string;
    creatorName: string;
    creatorEmail: string;
    creatorRole: string;
    totalScore: number;
    passMark: number;
    duration: number;
    startAt: string | null;
    endAt: string | null;
    createdAt: string;
    questionCount: number;
    mcqCount: number;
    practicalCount: number;
    submissionsCount: number;
    gradedCount: number;
    ungradedCount: number;
    avgPercentage: number;
    passCount: number;
    failCount: number;
    passRate: number;
}

interface Props {
    institutionName: string;
    campuses: CampusOption[];
    periodOptions?: DirectorPeriodOption[];
    defaultPeriodKey?: string;
    campusSummaries: CampusExamSummary[];
    exams: ExamRow[];
    kpis: {
        totalExams: number;
        activeOrPublished: number;
        totalQuestions: number;
        totalSubmissions: number;
        overallMeanPct: number;
        overallPassRate: number;
    };
}

export function ExamsHubClient({
    institutionName,
    campuses,
    periodOptions = [],
    defaultPeriodKey = "ALL",
    campusSummaries: _initialCampusSummaries,
    exams,
    kpis: _initialKpis,
}: Props) {
    const [selectedPeriod, setSelectedPeriod] = useState<string>(defaultPeriodKey || "ALL");
    const [selectedCampus, setSelectedCampus] = useState<string>("ALL");
    const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
    const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
    const [searchQuery, setSearchQuery] = useState<string>("");

    const periodExams = useMemo(
        () => filterDirectorExamsByPeriod(exams, campuses, selectedPeriod),
        [exams, campuses, selectedPeriod]
    );

    const { campusSummaries, kpis } = useMemo(() => {
        if (periodOptions.length === 0 && campuses.every((c) => !c.sessions?.length)) {
            return { campusSummaries: _initialCampusSummaries, kpis: _initialKpis };
        }
        return computeDirectorExamSummaries(periodExams, campuses);
    }, [periodOptions.length, campuses, periodExams, _initialCampusSummaries, _initialKpis]);

    const filteredExams = useMemo(() => {
        const nowMs = Date.now();
        return periodExams.filter((ex) => {
            if (selectedCampus !== "ALL" && ex.campusId !== selectedCampus) return false;
            if (selectedCategory !== "ALL" && ex.category !== selectedCategory) return false;
            if (selectedStatus !== "ALL") {
                const win = getAssessmentWindowState(ex, nowMs);
                if (selectedStatus === "ACTIVE") {
                    if (!win.isLive) return false;
                } else if (ex.status !== selectedStatus) {
                    return false;
                }
            }
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase();
                const hay = `${ex.title} ${ex.subjectName} ${ex.className} ${ex.targetArmsLabel} ${ex.creatorName} ${ex.campusName}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [periodExams, selectedCampus, selectedCategory, selectedStatus, searchQuery]);

    const exportCsv = () => {
        const headers = [
            "Campus",
            "Exam Title",
            "Category",
            "Status",
            "Subject",
            "Class",
            "Target Arms",
            "Created By",
            "Duration (min)",
            "Total Score",
            "Pass Mark (%)",
            "Questions",
            "Submissions",
            "Mean (%)",
            "Pass Rate (%)",
            "Created Date",
        ];
        const rows = filteredExams.map((e) => [
            e.campusName,
            e.title,
            e.category,
            e.status,
            e.subjectName,
            e.className,
            e.targetArmsLabel,
            e.creatorName,
            String(e.duration),
            String(e.totalScore),
            String(e.passMark),
            String(e.questionCount),
            String(e.submissionsCount),
            `${e.avgPercentage}%`,
            `${e.passRate}%`,
            new Date(e.createdAt).toLocaleDateString(),
        ]);

        const csvContent = [headers, ...rows]
            .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
            .join("\n");

        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${institutionName.replace(/\s+/g, "_")}_Cross_Campus_Exams_Summary.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const statusBadge = (ex: ExamRow) => {
        const win = getAssessmentWindowState(ex);
        switch (win.phase) {
            case "LIVE":
                return { label: "ACTIVE NOW", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
            case "UPCOMING":
                return { label: "SCHEDULED", cls: "bg-blue-50 text-blue-700 border-blue-200" };
            case "CLOSED":
                return { label: "CLOSED", cls: "bg-slate-100 text-slate-600 border-slate-200" };
            default:
                return { label: "DRAFT", cls: "bg-amber-50 text-amber-700 border-amber-200" };
        }
    };

    const categoryBadge = (cat: string) => {
        if (cat === "CBP") return "bg-purple-50 text-purple-700 border-purple-200";
        if (cat === "CBE") return "bg-indigo-50 text-indigo-700 border-indigo-200";
        return "bg-sky-50 text-sky-700 border-sky-200";
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-12">
            {/* Executive Header */}
            <PortalHeroHeader
                badge="Executive Academic Oversight • Read-Only"
                badgeIcon={<MonitorCheck className="h-3.5 w-3.5" />}
                title="Cross-Campus Exams & CBT Analytics"
                subtitle={`Inspect every exam created across ${institutionName}'s campuses, audit complete question papers & answer keys, and review read-only statistical performance breakdowns.`}
                metaPills={
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                        <Lock className="h-3.5 w-3.5" /> Strict Read-Only Audit Mode
                    </span>
                }
                actions={
                    <Button
                        onClick={exportCsv}
                        variant="outline"
                        className="rounded-xl font-bold text-xs gap-2 bg-white hover:bg-slate-50 border-slate-200 h-10"
                    >
                        <Download className="h-4 w-4" /> Export Summary CSV
                    </Button>
                }
            >
                {/* Top KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Total Exams</p>
                        <p className="text-2xl font-black text-slate-900 mt-1">{kpis.totalExams}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{campuses.length} Campuses</p>
                    </div>
                    <div className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-700">Live / Published</p>
                        <p className="text-2xl font-black text-emerald-700 mt-1">{kpis.activeOrPublished}</p>
                        <p className="text-[11px] text-emerald-700/75 mt-0.5">Active windows</p>
                    </div>
                    <div className="bg-sky-50/60 border border-sky-200/80 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-sky-700">Question Bank</p>
                        <p className="text-2xl font-black text-sky-700 mt-1">{kpis.totalQuestions}</p>
                        <p className="text-[11px] text-sky-700/75 mt-0.5">Authored items</p>
                    </div>
                    <div className="bg-purple-50/60 border border-purple-200/80 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-purple-700">Scripts Submitted</p>
                        <p className="text-2xl font-black text-purple-700 mt-1">{kpis.totalSubmissions}</p>
                        <p className="text-[11px] text-purple-700/75 mt-0.5">Synced &amp; recorded</p>
                    </div>
                    <div className="bg-amber-50/60 border border-amber-200/80 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700">Group Mean Score</p>
                        <p className="text-2xl font-black text-amber-700 mt-1">{kpis.overallMeanPct}%</p>
                        <p className="text-[11px] text-amber-700/75 mt-0.5">Graded exams avg</p>
                    </div>
                    <div className="bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-700">Overall Pass Rate</p>
                        <p className="text-2xl font-black text-indigo-700 mt-1">{kpis.overallPassRate}%</p>
                        <p className="text-[11px] text-indigo-700/75 mt-0.5">Across graded scripts</p>
                    </div>
                </div>
            </PortalHeroHeader>

            {/* Campus Statistical Breakdown Cards */}
            <div>
                <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-indigo-600" /> Campus CBT Statistical Comparison
                    </h2>
                    {selectedCampus !== "ALL" && (
                        <button
                            onClick={() => setSelectedCampus("ALL")}
                            className="text-xs font-bold text-indigo-600 hover:underline"
                        >
                            Show All Campuses
                        </button>
                    )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {campusSummaries.map((c) => {
                        const isSelected = selectedCampus === c.campusId;
                        return (
                            <button
                                key={c.campusId}
                                type="button"
                                onClick={() => setSelectedCampus(isSelected ? "ALL" : c.campusId)}
                                className={cn(
                                    "text-left rounded-2xl border p-5 transition-all bg-white shadow-sm hover:shadow-md",
                                    isSelected
                                        ? "border-indigo-600 ring-2 ring-indigo-600/20"
                                        : "border-slate-200 hover:border-indigo-300"
                                )}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-indigo-600">
                                            Campus Branch
                                        </span>
                                        <h3 className="text-base font-black text-slate-900 mt-0.5">{c.campusName}</h3>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 text-slate-700">
                                        {c.totalExams} Exam{c.totalExams !== 1 ? "s" : ""}
                                    </span>
                                </div>

                                <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 text-center">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Questions</p>
                                        <p className="text-sm font-black text-slate-800">{c.totalQuestions}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Scripts</p>
                                        <p className="text-sm font-black text-slate-800">{c.totalSubmissions}</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Mean</p>
                                        <p className="text-sm font-black text-indigo-600">{c.meanPercentage}%</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Pass Rate</p>
                                        <p className="text-sm font-black text-emerald-600">{c.passRate}%</p>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Filter Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mr-1">
                        <Filter className="h-3.5 w-3.5" /> Filters:
                    </div>
                    {periodOptions.length > 0 && (
                        <select
                            value={selectedPeriod}
                            onChange={(e) => setSelectedPeriod(e.target.value)}
                            aria-label="Academic period filter"
                            className="h-9 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-bold text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                            {periodOptions.map((p) => (
                                <option key={p.key} value={p.key}>
                                    {p.label}
                                </option>
                            ))}
                        </select>
                    )}
                    <select
                        value={selectedCampus}
                        onChange={(e) => setSelectedCampus(e.target.value)}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="ALL">All Campuses ({campuses.length})</option>
                        {campuses.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.campusName}
                            </option>
                        ))}
                    </select>

                    <select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="ALL">All Assessment Types</option>
                        <option value="CBT">CBT (Objective / Auto-Graded)</option>
                        <option value="CBP">CBP (Practical / Theory)</option>
                        <option value="CBE">CBE (Hybrid CBT + Practical)</option>
                    </select>

                    <select
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="PUBLISHED">PUBLISHED</option>
                        <option value="CLOSED">CLOSED</option>
                        <option value="DRAFT">DRAFT</option>
                    </select>
                </div>

                <div className="relative w-full lg:w-80">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search exam title, subject, class, teacher..."
                        className="pl-9 h-9 rounded-xl text-xs"
                    />
                </div>
            </div>

            {/* Exams Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                            Campus Examination Papers &amp; Performance Ledger
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Showing {filteredExams.length} of {periodExams.length} examination{periodExams.length !== 1 ? "s" : ""} in selected period ({exams.length} total)
                        </p>
                    </div>
                </div>

                {filteredExams.length === 0 ? (
                    <div className="p-14 text-center">
                        <FileQuestion className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-700 font-bold">No examinations match your current filters</p>
                        <p className="text-xs text-slate-400 mt-1">
                            Try selecting &ldquo;All Campuses&rdquo; or clearing your search query.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-500">
                                    <th className="py-3.5 px-4">Campus &amp; Exam</th>
                                    <th className="py-3.5 px-4">Subject &amp; Class</th>
                                    <th className="py-3.5 px-4">Examiner / Creator</th>
                                    <th className="py-3.5 px-4 text-center">Paper Specs</th>
                                    <th className="py-3.5 px-4 text-center">Submissions</th>
                                    <th className="py-3.5 px-4 text-center">Performance</th>
                                    <th className="py-3.5 px-4 text-right">Read-Only Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-xs">
                                {filteredExams.map((ex) => (
                                    <tr key={ex.id} className="hover:bg-slate-50/70 transition-colors">
                                        <td className="py-4 px-4">
                                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[10px]">
                                                    <Building2 className="h-2.5 w-2.5 text-indigo-600" />
                                                    {ex.campusName}
                                                </span>
                                                <span
                                                    className={cn(
                                                        "px-2 py-0.5 rounded-md border font-black text-[10px]",
                                                        categoryBadge(ex.category)
                                                    )}
                                                >
                                                    {ex.category}
                                                </span>
                                                {(() => {
                                                    const st = statusBadge(ex);
                                                    return (
                                                        <span
                                                            className={cn(
                                                                "px-2 py-0.5 rounded-md border font-black text-[10px]",
                                                                st.cls
                                                            )}
                                                        >
                                                            {st.label}
                                                        </span>
                                                    );
                                                })()}
                                            </div>
                                            <p className="font-black text-slate-900 text-sm">{ex.title}</p>
                                            <p className="text-[11px] text-slate-400 mt-0.5">
                                                Created {new Date(ex.createdAt).toLocaleDateString()}
                                                {ex.startAt ? ` • Window: ${new Date(ex.startAt).toLocaleString()}` : ""}
                                            </p>
                                        </td>

                                        <td className="py-4 px-4">
                                            <TargetAudienceCell
                                                assessmentTitle={ex.title}
                                                subjectName={ex.subjectName}
                                                category={ex.category}
                                                classNameLabel={ex.className}
                                                explicitTargetArmsLabel={ex.targetArmsLabel}
                                                submissionsCount={ex.submissionsCount}
                                                manageHref={`/director/exams/${ex.id}?tab=questions`}
                                                resultsHref={`/director/exams/${ex.id}?tab=analytics`}
                                            />
                                        </td>

                                        <td className="py-4 px-4">
                                            <p className="font-bold text-slate-800">{ex.creatorName}</p>
                                            <p className="text-[11px] text-slate-400 truncate max-w-[180px]">{ex.creatorEmail}</p>
                                        </td>

                                        <td className="py-4 px-4 text-center">
                                            <div className="inline-flex flex-col items-center">
                                                <span className="font-black text-slate-900">
                                                    {ex.questionCount} Qs • {ex.totalScore} Marks
                                                </span>
                                                <span className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                                                    <Clock className="h-3 w-3" /> {ex.duration}m • Pass {ex.passMark}%
                                                </span>
                                                {(ex.mcqCount > 0 || ex.practicalCount > 0) && (
                                                    <span className="text-[10px] text-slate-400 mt-0.5">
                                                        {ex.mcqCount} MCQ / {ex.practicalCount} Theory
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        <td className="py-4 px-4 text-center">
                                            <span className="inline-flex items-center gap-1 font-black text-slate-900 text-sm">
                                                <Users className="h-3.5 w-3.5 text-slate-400" />
                                                {ex.submissionsCount}
                                            </span>
                                            <p className="text-[10px] text-slate-500 mt-0.5">
                                                {ex.gradedCount} graded
                                                {ex.ungradedCount > 0 ? ` • ${ex.ungradedCount} pending` : ""}
                                            </p>
                                        </td>

                                        <td className="py-4 px-4 text-center">
                                            {ex.gradedCount > 0 ? (
                                                <div className="inline-flex flex-col items-center">
                                                    <span className="font-black text-indigo-700 text-sm">
                                                        {ex.avgPercentage}% Mean
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            "text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5",
                                                            ex.passRate >= 60
                                                                ? "bg-emerald-50 text-emerald-700"
                                                                : ex.passRate >= 40
                                                                    ? "bg-amber-50 text-amber-700"
                                                                    : "bg-rose-50 text-rose-700"
                                                        )}
                                                    >
                                                        {ex.passRate}% Pass ({ex.passCount}/{ex.gradedCount})
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-[11px] font-semibold text-slate-400">
                                                    No graded scripts
                                                </span>
                                            )}
                                        </td>

                                        <td className="py-4 px-4 text-right">
                                            <div className="inline-flex items-center justify-end gap-2">
                                                <Link
                                                    href={`/director/exams/${ex.id}?tab=questions`}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors"
                                                >
                                                    <Eye className="h-3.5 w-3.5 text-indigo-600" />
                                                    Questions ({ex.questionCount})
                                                </Link>
                                                <Link
                                                    href={`/director/exams/${ex.id}?tab=analytics`}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-colors shadow-sm"
                                                >
                                                    <BarChart3 className="h-3.5 w-3.5" />
                                                    Results &amp; Stats
                                                </Link>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}

