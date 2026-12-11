import { useCallback, useEffect, useMemo, useState } from "react";
import {
    BarChart3,
    CheckCircle2,
    Clock,
    FileText,
    Loader2,
    Plus,
    RefreshCw,
    RotateCcw,
    Search,
} from "lucide-react";
import {
    computeAssessmentStats,
    extractCbeScores,
    filterAssessmentRecords,
    getAssessmentStatusBadge,
    isManualGradingRequired,
    resolveAssessmentCategory,
} from "../../lib/cbtUtils";
import type { PortalSessionState } from "../../lib/auth";
import { portalFetch } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { AssessmentFormModal, ExportExamPaperModal } from "./cbt/AssessmentModals";
import { AdminConfirmRemoveModal } from "../admin/personnel/AdminTeacherBulkModal";
import {
    AssessmentInsightsPanel,
    AssessmentResultsDetailView,
    UnifiedAssessmentResultsView,
} from "./cbt/AssessmentResultsDetailView";
import { ExamBuilderDetailView } from "./cbt/ExamBuilderDetailView";

interface InAppAssessmentHubProps {
    session: PortalSessionState;
    campusId?: string;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}

export function InAppAssessmentHub({
    session,
    campusId,
    onOpenDocument,
    onToast,
}: InAppAssessmentHubProps) {
    const [hub, setHub] = useState<"TEST_EXAM" | "ASSIGNMENT">("TEST_EXAM");
    const [subTab, setSubTab] = useState<"MANAGE" | "RESULTS">("MANAGE");
    const [viewMode, setViewMode] = useState<"HUB" | "DETAIL" | "EXAM_RESULTS" | "UNIFIED_RESULTS">(
        "HUB"
    );
    const [resultsReturnTo, setResultsReturnTo] = useState<"HUB" | "DETAIL" | "UNIFIED_RESULTS">(
        "HUB"
    );

    const [assignments, setAssignments] = useState<any[]>([]);
    const [testExams, setTestExams] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Multi-dimensional filters
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedClassId, setSelectedClassId] = useState("all");
    const [selectedSessionId, setSelectedSessionId] = useState("all");
    const [selectedTermId, setSelectedTermId] = useState("all");
    const [selectedType, setSelectedType] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");

    // Selected exam builder / results state
    const [activeExamId, setActiveExamId] = useState<string | null>(null);
    const [examDetail, setExamDetail] = useState<{
        exam: any;
        questions: any[];
        submissions: any[];
    } | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);

    // Create & PDF preview modals
    const [createModalHub, setCreateModalHub] = useState<"TEST_EXAM" | "ASSIGNMENT" | null>(null);
    const [pdfLoadingId, setPdfLoadingId] = useState<string | null>(null);
    const [pdfExam, setPdfExam] = useState<any | null>(null);
    const [bulkResetTarget, setBulkResetTarget] = useState<{
        id: string;
        title: string;
        count: number;
        cat: string;
        kind: string;
    } | null>(null);
    const [bulkResetBusy, setBulkResetBusy] = useState(false);

    const loadHub = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId }), {
                token: session.token,
                campusId,
            });
            setAssignments(res?.assignments || []);
            setTestExams(res?.testExams || []);
            setClasses(res?.classes || []);
            setSessions(res?.sessions || []);
        } catch (err: any) {
            setError(err?.message || "Failed to load assessments.");
        } finally {
            setLoading(false);
        }
    }, [campusId, session.token]);

    useEffect(() => {
        void loadHub();
    }, [loadHub]);

    const loadExamDetail = useCallback(
        async (
            examId: string,
            nextView: "DETAIL" | "EXAM_RESULTS" = "DETAIL",
            returnTo?: "HUB" | "DETAIL" | "UNIFIED_RESULTS"
        ) => {
            setLoadingDetail(true);
            try {
                const res = await portalFetch<any>(
                    PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId, examId }),
                    { token: session.token, campusId }
                );
                setExamDetail(res);
                setActiveExamId(examId);
                if (nextView === "EXAM_RESULTS" && returnTo) {
                    setResultsReturnTo(returnTo);
                }
                setViewMode(nextView);
            } catch (err: any) {
                onToast?.(err?.message || "Failed to load assessment.");
            } finally {
                setLoadingDetail(false);
            }
        },
        [campusId, onToast, session.token]
    );

    const postCbtAction = useCallback(
        (payload: Record<string, any>) =>
            portalFetch<any>(PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId }), {
                method: "POST",
                token: session.token,
                campusId,
                body: JSON.stringify({ campusId, ...payload }),
            }),
        [campusId, session.token]
    );

    const handleOpenExamPdf = async (examId: string) => {
        setPdfLoadingId(examId);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.CBT_PAPER(examId, campusId), {
                token: session.token,
                campusId,
            });
            if (!res?.exam) throw new Error("Missing exam paper payload.");
            setPdfExam(res.exam);
        } catch (err: any) {
            onToast?.(err?.message || "Failed to load examination paper for PDF export.");
        } finally {
            setPdfLoadingId(null);
        }
    };

    const allTerms = useMemo(
        () => sessions.flatMap((s) => (s.terms || []).map((t: any) => ({ ...t, sessionId: s.id }))),
        [sessions]
    );
    const availableTerms = useMemo(
        () =>
            selectedSessionId === "all"
                ? allTerms
                : allTerms.filter((t) => t.sessionId === selectedSessionId),
        [allTerms, selectedSessionId]
    );

    const assignmentStats = useMemo(() => computeAssessmentStats(assignments), [assignments]);
    const examStats = useMemo(() => computeAssessmentStats(testExams), [testExams]);
    const portalTotal = assignments.length + testExams.length;
    const portalLive = assignmentStats.activeCount + examStats.activeCount;
    const portalScripts = assignmentStats.totalSubmissions + examStats.totalSubmissions;
    const portalPending = assignmentStats.pendingManualGrading + examStats.pendingManualGrading;

    const activeDataset = hub === "ASSIGNMENT" ? assignments : testExams;
    const filteredItems = useMemo(
        () =>
            filterAssessmentRecords(activeDataset, {
                searchQuery,
                selectedClassId,
                selectedSessionId,
                selectedTermId,
                selectedStatus,
                selectedType,
                sessions,
                terms: allTerms,
            }),
        [
            activeDataset,
            searchQuery,
            selectedClassId,
            selectedSessionId,
            selectedTermId,
            selectedStatus,
            selectedType,
            sessions,
            allTerms,
        ]
    );
    const filteredStats = useMemo(() => computeAssessmentStats(filteredItems), [filteredItems]);

    const hasActiveFilters =
        searchQuery !== "" ||
        selectedClassId !== "all" ||
        selectedSessionId !== "all" ||
        selectedTermId !== "all" ||
        selectedStatus !== "all" ||
        selectedType !== "all";

    // Sub-views
    if (viewMode === "DETAIL" && activeExamId && examDetail) {
        return (
            <ExamBuilderDetailView
                session={session}
                campusId={campusId}
                exam={examDetail.exam}
                questions={examDetail.questions || []}
                classes={classes}
                submissionsCount={examDetail.submissions?.length || 0}
                postCbtAction={postCbtAction}
                onReloadExam={() => void loadExamDetail(activeExamId, "DETAIL")}
                onBack={() => {
                    setViewMode("HUB");
                    setActiveExamId(null);
                    setExamDetail(null);
                    void loadHub();
                }}
                onOpenResults={() => void loadExamDetail(activeExamId, "EXAM_RESULTS", "DETAIL")}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (viewMode === "EXAM_RESULTS" && activeExamId && examDetail) {
        return (
            <AssessmentResultsDetailView
                session={session}
                campusId={campusId}
                exam={examDetail.exam}
                questions={examDetail.questions || []}
                submissions={examDetail.submissions || []}
                postCbtAction={postCbtAction}
                onReloadExam={() => void loadExamDetail(activeExamId, "EXAM_RESULTS")}
                onBack={() => {
                    if (resultsReturnTo === "DETAIL") {
                        void loadExamDetail(activeExamId, "DETAIL");
                        return;
                    }
                    setActiveExamId(null);
                    setExamDetail(null);
                    if (resultsReturnTo === "UNIFIED_RESULTS") {
                        setViewMode("UNIFIED_RESULTS");
                        return;
                    }
                    setViewMode("HUB");
                    void loadHub();
                }}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (viewMode === "UNIFIED_RESULTS") {
        return (
            <UnifiedAssessmentResultsView
                assessments={[...testExams, ...assignments]}
                classes={classes}
                onOpenExamResults={(examId) =>
                    void loadExamDetail(examId, "EXAM_RESULTS", "UNIFIED_RESULTS")
                }
                onBack={() => setViewMode("HUB")}
            />
        );
    }

    return (
        <div className="space-y-5 text-xs">
            {/* Hero Command Header */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold uppercase tracking-wider">
                        Academics &amp; Assessment Command
                    </span>
                    <h2 className="text-lg font-black text-slate-900 dark:text-slate-100">
                        Assessment Hub &amp; Statistical Analytics
                    </h2>
                    <p className="text-slate-500 max-w-2xl">
                        Author rich assessments with equations &amp; images, bulk-import .txt/.docx papers, manage publishing schedules, and analyze CBT, CBP &amp; CBE results.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => void loadHub()}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                        title="Refresh Hub"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode("UNIFIED_RESULTS")}
                        className="px-3.5 py-2 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1.5"
                    >
                        <BarChart3 className="w-3.5 h-3.5" /> Unified Results →
                    </button>
                    <button
                        type="button"
                        onClick={() => setCreateModalHub("ASSIGNMENT")}
                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                    >
                        <Plus className="w-3.5 h-3.5" /> New Assignment
                    </button>
                    <button
                        type="button"
                        onClick={() => setCreateModalHub("TEST_EXAM")}
                        className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1"
                    >
                        <Plus className="w-3.5 h-3.5" /> New Test / Exam
                    </button>
                </div>
            </div>

            {/* 4 Executive Pulse KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                        Total Assessments
                    </span>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {portalTotal}
                    </p>
                    <p className="text-[11px] text-slate-500">
                        {assignments.length} assignments · {testExams.length} exams
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-emerald-600">
                        Live Windows Now
                    </span>
                    <p className="text-2xl font-black text-emerald-700">{portalLive}</p>
                    <p className="text-[11px] text-slate-500">Open for student submissions</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-indigo-600">
                        Total Scripts Recorded
                    </span>
                    <p className="text-2xl font-black text-indigo-700">{portalScripts}</p>
                    <p className="text-[11px] text-slate-500">Across CBT, CBP &amp; CBE engines</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-amber-600">
                        Pending Manual Review
                    </span>
                    <p
                        className={`text-2xl font-black ${portalPending > 0 ? "text-amber-700" : "text-slate-900 dark:text-slate-100"
                            }`}
                    >
                        {portalPending}
                    </p>
                    <p className="text-[11px] text-slate-500">
                        {portalPending > 0 ? "Awaiting teacher score" : "All scripts graded"}
                    </p>
                </div>
            </div>

            {/* Dual Sub-Hub Cards */}
            <div className="grid lg:grid-cols-2 gap-4">
                {(
                    [
                        {
                            id: "ASSIGNMENT" as const,
                            tag: "Section 01 · Coursework",
                            title: "Assignment Hub",
                            desc: "Take-home assignments, essays, lab projects, and coursework drills.",
                            stats: assignmentStats,
                            activeBorder: "border-emerald-600 ring-1 ring-emerald-500/20",
                            btnColor: "bg-emerald-600 text-white",
                        },
                        {
                            id: "TEST_EXAM" as const,
                            tag: "Section 02 · Timed Assessments",
                            title: "Test & Exam Hub",
                            desc: "Timed CBT objective papers, practical lab exams, and CBE finals.",
                            stats: examStats,
                            activeBorder: "border-primary ring-1 ring-primary/20",
                            btnColor: "bg-primary text-white",
                        },
                    ] as const
                ).map((card) => {
                    const selected = hub === card.id;
                    return (
                        <div
                            key={card.id}
                            onClick={() => setHub(card.id)}
                            className={`rounded-2xl border bg-white dark:bg-[#090f24] p-4 space-y-3 cursor-pointer transition ${selected
                                    ? card.activeBorder
                                    : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase text-slate-400">
                                    {card.tag}
                                </span>
                                {selected && (
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${card.btnColor}`}>
                                        Selected Hub
                                    </span>
                                )}
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                    {card.title}
                                </h3>
                                <p className="text-slate-500 mt-0.5">{card.desc}</p>
                            </div>
                            <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-center">
                                <div>
                                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                        Total
                                    </span>
                                    <strong className="text-sm">{card.stats.totalCount}</strong>
                                </div>
                                <div>
                                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                        Turnout
                                    </span>
                                    <strong className="text-sm">{card.stats.turnoutRate}%</strong>
                                </div>
                                <div>
                                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                        Mean
                                    </span>
                                    <strong className="text-sm">
                                        {card.stats.scoredCount ? `${card.stats.avgScore}%` : "—"}
                                    </strong>
                                </div>
                                <div>
                                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                        Unscored
                                    </span>
                                    <strong className="text-sm">{card.stats.pendingManualGrading}</strong>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setHub(card.id);
                                            setSubTab("MANAGE");
                                        }}
                                        className={`px-3 py-1 rounded-lg font-bold ${selected && subTab === "MANAGE"
                                                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                                                : "text-slate-500"
                                            }`}
                                    >
                                        Manage
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setHub(card.id);
                                            setSubTab("RESULTS");
                                        }}
                                        className={`px-3 py-1 rounded-lg font-bold ${selected && subTab === "RESULTS"
                                                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                                                : "text-slate-500"
                                            }`}
                                    >
                                        Statistical Insights
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setCreateModalHub(card.id);
                                    }}
                                    className={`px-3 py-1.5 rounded-xl font-bold ${card.btnColor}`}
                                >
                                    + Create {card.id === "ASSIGNMENT" ? "Assignment" : "Exam"}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Multi-Dimensional Filter Bar */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                    <div className="sm:col-span-2 relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search title, subject, or class..."
                            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                        />
                    </div>
                    <select
                        value={selectedSessionId}
                        onChange={(e) => {
                            setSelectedSessionId(e.target.value);
                            setSelectedTermId("all");
                        }}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        <option value="all">All Sessions</option>
                        {sessions.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={selectedTermId}
                        onChange={(e) => setSelectedTermId(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        <option value="all">All Terms</option>
                        {availableTerms.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={selectedClassId}
                        onChange={(e) => setSelectedClassId(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        <option value="all">All Classes</option>
                        {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                    <div className="grid grid-cols-2 gap-1.5">
                        <select
                            value={selectedType}
                            onChange={(e) => setSelectedType(e.target.value)}
                            className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            <option value="all">Format</option>
                            <option value="CBT">CBT</option>
                            <option value="CBP">CBP</option>
                            <option value="CBE">CBE</option>
                        </select>
                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            <option value="all">Status</option>
                            <option value="ACTIVE">Live</option>
                            <option value="PUBLISHED">Published</option>
                            <option value="DRAFT">Draft</option>
                            <option value="CLOSED">Closed</option>
                        </select>
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span>
                        Showing {filteredItems.length} of {activeDataset.length} record(s) ·{" "}
                        {filteredStats.activeCount} live · {filteredStats.draftCount} draft(s)
                    </span>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery("");
                                setSelectedClassId("all");
                                setSelectedSessionId("all");
                                setSelectedTermId("all");
                                setSelectedType("all");
                                setSelectedStatus("all");
                            }}
                            className="font-bold text-rose-600 inline-flex items-center gap-1"
                        >
                            <RotateCcw className="w-3 h-3" /> Reset all filters
                        </button>
                    )}
                </div>
            </div>

            {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-700 font-bold">
                    {error}
                </div>
            )}

            {loading || loadingDetail ? (
                <div className="py-12 flex justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                </div>
            ) : subTab === "RESULTS" ? (
                <AssessmentInsightsPanel
                    items={filteredItems}
                    hubLabel={hub === "ASSIGNMENT" ? "Assignment Hub" : "Test & Exam Hub"}
                    onOpenResults={(examId) => void loadExamDetail(examId, "EXAM_RESULTS", "HUB")}
                />
            ) : filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center space-y-2 text-slate-500">
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                        No {hub === "ASSIGNMENT" ? "assignments" : "tests or exams"} match this filter.
                    </p>
                </div>
            ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto shadow-sm">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[10px] font-extrabold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                                <th className="p-3.5">Assessment &amp; Format</th>
                                <th className="p-3.5">Class &amp; Subject</th>
                                <th className="p-3.5">Configuration</th>
                                <th className="p-3.5">Submissions</th>
                                <th className="p-3.5">Status</th>
                                <th className="p-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                            {filteredItems.map((item) => {
                                const cat = resolveAssessmentCategory(item);
                                const cbe = cat === "CBE" ? extractCbeScores(item) : null;
                                const stBadge = getAssessmentStatusBadge(item);
                                const enrolled = item.class?._count?.students || 0;
                                const subs = item._count?.submissions || 0;
                                const pct = enrolled > 0 ? Math.min(100, Math.round((subs / enrolled) * 100)) : 0;
                                const manual = isManualGradingRequired(item);
                                const pendingManual = manual
                                    ? (item.submissions || []).filter((s: any) => s.status === "SUBMITTED").length
                                    : 0;
                                const armNames =
                                    Array.isArray(item.targetArmIds) && item.targetArmIds.length > 0 && item.class?.arms
                                        ? item.class.arms
                                            .filter((a: any) => item.targetArmIds.includes(a.id))
                                            .map((a: any) => a.name)
                                            .join(", ") || "Selected Arms"
                                        : item.classArm?.name || "All Arms";

                                return (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                                        <td className="p-3.5">
                                            <button
                                                type="button"
                                                onClick={() => void loadExamDetail(item.id, "DETAIL")}
                                                className="font-black text-slate-900 dark:text-slate-100 hover:text-primary text-left"
                                            >
                                                {item.title}
                                            </button>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                <span
                                                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${cat === "CBP"
                                                            ? "bg-purple-100 text-purple-700"
                                                            : cat === "CBE"
                                                                ? "bg-indigo-100 text-indigo-700"
                                                                : "bg-blue-100 text-blue-700"
                                                        }`}
                                                >
                                                    {cat}
                                                </span>
                                                <span className="text-[10px] text-slate-400">
                                                    Closes{" "}
                                                    {new Date(item.endAt).toLocaleDateString("en-GB", {
                                                        day: "2-digit",
                                                        month: "short",
                                                    })}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-3.5">
                                            <p className="font-bold text-slate-800 dark:text-slate-200">
                                                {item.subject?.name}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {item.class?.name} ({armNames})
                                            </p>
                                        </td>
                                        <td className="p-3.5">
                                            <p className="font-bold">
                                                {item._count?.questions || 0}{" "}
                                                {cat === "CBP" ? "tasks" : "questions"} · {item.totalScore} pts
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {cbe
                                                    ? `MCQ ${cbe.cbtScore} / Prac ${cbe.practicalScore}`
                                                    : `${item.duration} mins`}
                                            </p>
                                        </td>
                                        <td className="p-3.5 min-w-[130px]">
                                            <div className="flex justify-between text-[11px] font-bold">
                                                <span>
                                                    {subs}
                                                    {enrolled > 0 ? ` / ${enrolled}` : " scripts"}
                                                </span>
                                                {enrolled > 0 && <span>{pct}%</span>}
                                            </div>
                                            {enrolled > 0 && (
                                                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-1">
                                                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                                                </div>
                                            )}
                                            {pendingManual > 0 && (
                                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                                    {pendingManual} ungraded
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-3.5">
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${stBadge.tone === "live"
                                                        ? "bg-emerald-100 text-emerald-700"
                                                        : stBadge.tone === "published"
                                                            ? "bg-blue-100 text-blue-700"
                                                            : stBadge.tone === "closed"
                                                                ? "bg-rose-100 text-rose-700"
                                                                : "bg-slate-100 text-slate-600"
                                                    }`}
                                            >
                                                {stBadge.tone === "live" ? (
                                                    <CheckCircle2 className="w-3 h-3" />
                                                ) : (
                                                    <Clock className="w-3 h-3" />
                                                )}
                                                {stBadge.label}
                                            </span>
                                        </td>
                                        <td className="p-3.5 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    disabled={
                                                        pdfLoadingId === item.id ||
                                                        (item._count?.questions || 0) === 0
                                                    }
                                                    onClick={() => void handleOpenExamPdf(item.id)}
                                                    className="px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 text-indigo-700 font-bold disabled:opacity-40 inline-flex items-center gap-1"
                                                >
                                                    {pdfLoadingId === item.id ? (
                                                        <Loader2 className="w-3 h-3 animate-spin" />
                                                    ) : (
                                                        <FileText className="w-3 h-3" />
                                                    )}
                                                    PDF
                                                </button>
                                                {subs > 0 && (
                                                    <button
                                                        type="button"
                                                        disabled={bulkResetBusy}
                                                        onClick={() =>
                                                            setBulkResetTarget({
                                                                id: item.id,
                                                                title: item.title,
                                                                count: subs,
                                                                cat,
                                                                kind: hub === "ASSIGNMENT" ? "Assignment" : "Exam",
                                                            })
                                                        }
                                                        title={`Reset all ${subs} attempt(s)`}
                                                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 font-bold inline-flex items-center gap-1"
                                                    >
                                                        <RotateCcw className="w-3 h-3" />
                                                        Reset All
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => void loadExamDetail(item.id, "EXAM_RESULTS", "HUB")}
                                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold"
                                                >
                                                    Results
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => void loadExamDetail(item.id, "DETAIL")}
                                                    className="px-3 py-1.5 rounded-lg bg-primary text-white font-bold"
                                                >
                                                    Manage
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <AssessmentFormModal
                open={Boolean(createModalHub)}
                mode="create"
                hubMode={createModalHub || "TEST_EXAM"}
                classes={classes}
                onClose={() => setCreateModalHub(null)}
                onToast={onToast}
                onSave={async (payload) => {
                    const res = await postCbtAction({ action: "CREATE_EXAM", ...payload });
                    onToast?.("Assessment created in Draft mode.");
                    await loadHub();
                    if (res?.exam?.id) void loadExamDetail(res.exam.id, "DETAIL");
                }}
            />

            <ExportExamPaperModal
                open={Boolean(pdfExam)}
                exam={pdfExam}
                onClose={() => setPdfExam(null)}
                onToast={onToast}
            />

            <AdminConfirmRemoveModal
                open={Boolean(bulkResetTarget)}
                title="Reset All Student Attempts"
                description={
                    bulkResetTarget
                        ? `Permanently erase all ${bulkResetTarget.count} student attempt(s) for "${bulkResetTarget.title}" (${bulkResetTarget.cat} ${bulkResetTarget.kind})? Candidates will have to retake from scratch.`
                        : ""
                }
                confirmLabel={bulkResetTarget ? `Reset All (${bulkResetTarget.count})` : "Reset All"}
                loading={bulkResetBusy}
                onCancel={() => setBulkResetTarget(null)}
                onConfirm={async () => {
                    if (!bulkResetTarget) return;
                    const target = bulkResetTarget;
                    setBulkResetBusy(true);
                    try {
                        const res = await postCbtAction({
                            action: "BULK_RESET_SUBMISSIONS",
                            examId: target.id,
                            mode: "ALL",
                        });
                        setBulkResetTarget(null);
                        onToast?.(
                            `${res?.resetCount ?? target.count} student attempt(s) reset for "${target.title}".`
                        );
                        await loadHub();
                    } catch (e: any) {
                        onToast?.(e?.message || "Failed to reset student attempts.");
                    } finally {
                        setBulkResetBusy(false);
                    }
                }}
            />
        </div>
    );
}
