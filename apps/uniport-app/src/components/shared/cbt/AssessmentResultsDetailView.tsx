import { useMemo, useState } from "react";
import {
    ArrowLeft,
    BarChart3,
    CheckCircle2,
    Download,
    Eye,
    FileSpreadsheet,
    FileText,
    Presentation,
    RotateCcw,
    X,
} from "lucide-react";
import {
    computeAssessmentStats,
    computeLetterGrade,
    filterAssessmentsByAcademicWindow,
    isAssignmentType,
    isManualGradingRequired,
    isPracticalAnswerItem,
    parsePracticalOpenAnswer,
    resolveAssessmentCategory,
    resolveDefaultAcademicWindow,
} from "../../../lib/cbtUtils";
import { buildCsvBlob } from "../../../lib/csvExport";
import type { PortalSessionState } from "../../../lib/auth";
import { portalFetch, portalFetchBlob } from "../../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../../InAppDocumentViewer";
import { RichContent } from "../../RichContent";
import { armNextPreviewAutoSave } from "../../RichFilePreviewCanvas";
import { AdminConfirmRemoveModal } from "../../admin/personnel/AdminTeacherBulkModal";

// ── 1. Statistical Insights & Unified Analytics View ──────────────────────────

export function AssessmentInsightsPanel({
    items,
    hubLabel,
    onOpenResults,
}: {
    items: any[];
    hubLabel: string;
    onOpenResults: (examId: string) => void;
}) {
    const [sortMode, setSortMode] = useState<"RECENT" | "HIGH_MEAN" | "LOW_MEAN" | "SUBMISSIONS">(
        "RECENT"
    );
    const stats = useMemo(() => computeAssessmentStats(items), [items]);

    const resultRows = useMemo(() => {
        const mapped = items
            .filter((it) => (it._count?.submissions || 0) > 0)
            .map((it) => {
                const cat = resolveAssessmentCategory(it);
                const manual = isManualGradingRequired(it);
                const pcts = (it.submissions || [])
                    .map((s: any) => s.percentage)
                    .filter((p: any): p is number => typeof p === "number" && !Number.isNaN(p));
                const mean = pcts.length
                    ? Math.round(pcts.reduce((a: number, b: number) => a + b, 0) / pcts.length)
                    : 0;
                const passMark = it.passMark ?? 50;
                const passRate = pcts.length
                    ? Math.round((pcts.filter((p: number) => p >= passMark).length / pcts.length) * 100)
                    : 0;
                const pendingReview = manual
                    ? (it.submissions || []).filter((s: any) => s.status === "SUBMITTED").length
                    : 0;
                return { item: it, cat, mean, passRate, pendingReview, scoredCount: pcts.length };
            });

        if (sortMode === "HIGH_MEAN") return [...mapped].sort((a, b) => b.mean - a.mean);
        if (sortMode === "LOW_MEAN") return [...mapped].sort((a, b) => a.mean - b.mean);
        if (sortMode === "SUBMISSIONS")
            return [...mapped].sort(
                (a, b) => (b.item._count?.submissions || 0) - (a.item._count?.submissions || 0)
            );
        return mapped;
    }, [items, sortMode]);

    const bands = [
        { label: "Distinction (75–100%)", count: stats.bands.distinction, color: "bg-emerald-600" },
        { label: "Credit (60–74%)", count: stats.bands.credit, color: "bg-blue-600" },
        { label: "Pass (50–59%)", count: stats.bands.pass, color: "bg-slate-600" },
        { label: "Weak Pass (40–49%)", count: stats.bands.weakPass, color: "bg-amber-500" },
        { label: "Fail (0–39%)", count: stats.bands.fail, color: "bg-rose-600" },
    ];

    return (
        <div className="space-y-5 text-xs">
            {/* 6-Metric Core Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                    {
                        label: "Evaluated",
                        value: resultRows.length,
                        sub: `of ${items.length} assessments`,
                    },
                    {
                        label: "Turnout",
                        value: `${stats.turnoutRate}%`,
                        sub: `${stats.totalSubmissions} scripts · ${stats.uniqueStudentsCount} learners`,
                    },
                    {
                        label: "Mean & Median",
                        value: stats.scoredCount ? `${stats.avgScore}%` : "—",
                        sub: `Median: ${stats.scoredCount ? `${stats.medianScore}%` : "—"}`,
                    },
                    {
                        label: "Spread (Std Dev)",
                        value: stats.scoredCount ? `±${stats.stdDev}%` : "—",
                        sub: stats.scoredCount ? `${stats.lowScore}% – ${stats.highScore}%` : "No scores",
                    },
                    {
                        label: "Overall Pass Rate",
                        value: stats.scoredCount ? `${stats.passRate}%` : "—",
                        sub: `${stats.passedScripts} of ${stats.scoredCount} passed`,
                    },
                    {
                        label: "Pending Grading",
                        value: stats.pendingManualGrading,
                        sub: `${stats.inProgressCount} in progress`,
                    },
                ].map((c) => (
                    <div
                        key={c.label}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1"
                    >
                        <p className="text-[10px] font-bold uppercase text-slate-400">{c.label}</p>
                        <p className="text-xl font-black text-slate-900 dark:text-slate-100">{c.value}</p>
                        <p className="text-[11px] text-slate-500">{c.sub}</p>
                    </div>
                ))}
            </div>

            {/* Grade Band Distribution + Modality Comparison */}
            <div className="grid lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                    <div>
                        <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                            Score Band Distribution ({hubLabel})
                        </h4>
                        <p className="text-slate-500">Across {stats.scoredCount} scored script(s).</p>
                    </div>
                    <div className="space-y-2.5">
                        {bands.map((b) => {
                            const pct = stats.scoredCount ? Math.round((b.count / stats.scoredCount) * 100) : 0;
                            return (
                                <div key={b.label} className="space-y-1">
                                    <div className="flex justify-between font-semibold">
                                        <span>{b.label}</span>
                                        <span>
                                            {b.count} ({pct}%)
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                        <div className={`h-full rounded-full ${b.color}`} style={{ width: `${pct}%` }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                    <div>
                        <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                            Engine Format &amp; Integrity Breakdown
                        </h4>
                        <p className="text-slate-500">CBT Objective, CBP Practical, and CBE Combined comparison.</p>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5">
                        {stats.formatBreakdown.map((f) => (
                            <div
                                key={f.format}
                                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3 space-y-1"
                            >
                                <div className="flex justify-between font-black">
                                    <span>{f.format}</span>
                                    <span className="text-slate-400">{f.count}</span>
                                </div>
                                <p className="text-[11px] text-slate-500">Scripts: {f.submissions}</p>
                                <p className="text-[11px] font-bold text-primary">Mean: {f.meanScore}%</p>
                                <p className="text-[11px] text-emerald-600 font-bold">Pass: {f.passRate}%</p>
                            </div>
                        ))}
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex flex-wrap gap-4 text-[11px] font-bold">
                        <span>Normal Submit: {stats.normalSubmitCount}</span>
                        <span>Timeout Auto-Submit: {stats.timeoutSubmitCount}</span>
                        <span className="text-amber-600">App Exit Triggered: {stats.appExitSubmitCount}</span>
                    </div>
                </div>
            </div>

            {/* Ranked Assessment Ledger */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-black">Assessment Results Breakdown</h4>
                    <select
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value as any)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        <option value="RECENT">Sort: Most Recent</option>
                        <option value="HIGH_MEAN">Sort: Highest Mean %</option>
                        <option value="LOW_MEAN">Sort: Lowest Mean %</option>
                        <option value="SUBMISSIONS">Sort: Most Submissions</option>
                    </select>
                </div>
                {resultRows.length === 0 ? (
                    <div className="p-8 text-center text-slate-500">
                        No assessments in this filter have recorded student submissions yet.
                    </div>
                ) : (
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[10px] font-extrabold text-slate-500">
                            <tr>
                                <th className="p-3">Assessment</th>
                                <th className="p-3">Class &amp; Subject</th>
                                <th className="p-3">Scripts</th>
                                <th className="p-3">Mean %</th>
                                <th className="p-3">Pass Rate</th>
                                <th className="p-3 text-right">Inspect</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {resultRows.map(({ item, cat, mean, passRate, pendingReview, scoredCount }) => (
                                <tr key={item.id}>
                                    <td className="p-3">
                                        <p className="font-bold text-slate-900 dark:text-slate-100">{item.title}</p>
                                        <span className="text-[10px] font-bold text-primary">{cat}</span>
                                    </td>
                                    <td className="p-3">
                                        {item.subject?.name} · {item.class?.name}
                                    </td>
                                    <td className="p-3 font-bold">
                                        {item._count?.submissions || 0}
                                        {pendingReview > 0 && (
                                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px]">
                                                {pendingReview} ungraded
                                            </span>
                                        )}
                                    </td>
                                    <td className="p-3 font-black">{scoredCount ? `${mean}%` : "—"}</td>
                                    <td className="p-3 font-bold text-emerald-600">
                                        {scoredCount ? `${passRate}%` : "—"}
                                    </td>
                                    <td className="p-3 text-right">
                                        <button
                                            type="button"
                                            onClick={() => onOpenResults(item.id)}
                                            className="px-3 py-1.5 rounded-lg bg-primary text-white font-bold inline-flex items-center gap-1"
                                        >
                                            <BarChart3 className="w-3.5 h-3.5" /> View Results
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}

// ── 2. Per-Exam Results & Script Grading Inspector ────────────────────────────

export function AssessmentResultsDetailView({
    session,
    campusId,
    exam,
    questions,
    submissions,
    postCbtAction,
    onReloadExam,
    onBack,
    onOpenDocument,
    onToast,
}: {
    session: PortalSessionState;
    campusId?: string;
    exam: any;
    questions: any[];
    submissions: any[];
    postCbtAction: (payload: Record<string, any>) => Promise<any>;
    onReloadExam: () => void;
    onBack: () => void;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}) {
    const examCat = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
        questions,
    });
    const isCbe = examCat === "CBE";
    const isCbp = examCat === "CBP";
    const hasManualGrading = isCbe || isCbp;
    const passMark = exam.passMark ?? 50;

    const uniqueArms = useMemo(
        () =>
            Array.from(
                new Set(submissions.map((s) => s.student?.classArm?.name || "Unassigned"))
            ).sort(),
        [submissions]
    );
    const [selectedArm, setSelectedArm] = useState("All Arms");
    const [sortBy, setSortBy] = useState<"status" | "score" | "name">(
        hasManualGrading ? "status" : "score"
    );

    const [scriptModal, setScriptModal] = useState<any | null>(null);
    const [loadingScript, setLoadingScript] = useState(false);
    const [practicalPartScore, setPracticalPartScore] = useState("");
    const [totalScoreDraft, setTotalScoreDraft] = useState("");
    const [overrideCbeTotal, setOverrideCbeTotal] = useState(false);
    const [rejectReason, setRejectReason] = useState("");
    const [gradingBusy, setGradingBusy] = useState(false);
    const [resetConfirmId, setResetConfirmId] = useState<string | null>(null);
    const [resetBusy, setResetBusy] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
    const [bulkResetModal, setBulkResetModal] = useState<{
        mode: "SELECTED" | "ARM" | "ALL";
        count: number;
        title: string;
        description: string;
        confirmLabel: string;
        submissionIds?: string[];
        classArmId?: string | null;
    } | null>(null);

    const configuredMcqTotal = useMemo(
        () =>
            questions
                .filter((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL")
                .reduce((acc, q) => acc + Number(q.scoreValue || 0), 0),
        [questions]
    );

    const getObjMetrics = (sub: any) => {
        const objAns = (sub.answers || []).filter((a: any) => !isPracticalAnswerItem(a));
        let objScore = 0;
        let answeredObjTotal = 0;
        for (const a of objAns) {
            const val = a.question?.scoreValue ?? exam.totalScore / ((sub.answers || []).length || 1);
            answeredObjTotal += val;
            if (a.isCorrect) objScore += val;
        }
        return {
            objScore: parseFloat(objScore.toFixed(2)),
            objTotal: parseFloat((configuredMcqTotal > 0 ? configuredMcqTotal : answeredObjTotal).toFixed(2)),
        };
    };

    const filteredSubs = useMemo(
        () =>
            selectedArm === "All Arms"
                ? submissions
                : submissions.filter(
                      (s) => (s.student?.classArm?.name || "Unassigned") === selectedArm
                  ),
        [submissions, selectedArm]
    );

    const selectedArmId =
        selectedArm === "All Arms"
            ? null
            : selectedArm === "Unassigned"
              ? "__UNASSIGNED__"
              : submissions.find((s) => s.student?.classArm?.name === selectedArm)?.student?.classArm?.id || null;

    const filteredIdSet = useMemo(() => new Set(filteredSubs.map((s) => s.id)), [filteredSubs]);
    const selectedInView = useMemo(
        () => Array.from(selectedIds).filter((id) => filteredIdSet.has(id)),
        [selectedIds, filteredIdSet]
    );
    const allFilteredSelected =
        filteredSubs.length > 0 && selectedInView.length === filteredSubs.length;

    const toggleSelectAllFiltered = () => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (allFilteredSelected) {
                filteredSubs.forEach((s) => next.delete(s.id));
            } else {
                filteredSubs.forEach((s) => next.add(s.id));
            }
            return next;
        });
    };

    const toggleSelectOne = (id: string) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const kindLabel = isAssignmentType(exam.assessmentType) ? "Assignment" : "Exam";

    const openBulkResetAllModal = (scope: "ARM" | "ALL") => {
        const count = scope === "ARM" ? filteredSubs.length : submissions.length;
        if (count === 0) return;
        setBulkResetModal({
            mode: scope,
            count,
            classArmId: scope === "ARM" ? selectedArmId : null,
            title:
                scope === "ARM"
                    ? `Reset All Attempts in ${selectedArm}`
                    : "Reset All Student Attempts",
            description:
                scope === "ARM"
                    ? `Erase all ${count} submission(s) in ${selectedArm} for "${exam.title}" (${examCat} ${kindLabel})? Every affected candidate will retake from scratch.`
                    : `Erase all ${count} student attempt(s) for "${exam.title}" (${examCat} ${kindLabel})? Every candidate's script and score will be deleted so they can retake from scratch.`,
            confirmLabel:
                scope === "ARM" ? `Reset ${selectedArm} (${count})` : `Reset All (${count})`,
        });
    };

    const openBulkResetSelectedModal = () => {
        if (selectedInView.length === 0) return;
        setBulkResetModal({
            mode: "SELECTED",
            count: selectedInView.length,
            submissionIds: selectedInView,
            title: `Reset ${selectedInView.length} Selected Attempt(s)`,
            description: `Erase ${selectedInView.length} selected candidate attempt(s) for "${exam.title}" (${examCat} ${kindLabel}) so they can retake from scratch?`,
            confirmLabel: `Reset Selected (${selectedInView.length})`,
        });
    };

    const sortedSubs = useMemo(() => {
        const list = [...filteredSubs];
        return list.sort((a, b) => {
            if (sortBy === "name") {
                return `${a.student?.lastName || ""} ${a.student?.firstName || ""}`.localeCompare(
                    `${b.student?.lastName || ""} ${b.student?.firstName || ""}`
                );
            }
            if (sortBy === "status" && hasManualGrading) {
                const aPend = a.status !== "GRADED" || a.score === null;
                const bPend = b.status !== "GRADED" || b.score === null;
                if (aPend !== bPend) return aPend ? -1 : 1;
            }
            return (b.score ?? 0) - (a.score ?? 0);
        });
    }, [filteredSubs, sortBy, hasManualGrading]);

    const gradedSubs = filteredSubs.filter(
        (s) => s.status === "GRADED" && s.score !== null && (!isCbe || s.percentage !== null)
    );
    const ungradedCount = hasManualGrading ? filteredSubs.length - gradedSubs.length : 0;
    const passedCount = gradedSubs.filter((s) => (s.percentage ?? 0) >= passMark).length;
    const scoresList = (hasManualGrading ? gradedSubs : filteredSubs)
        .map((s) => s.score ?? 0)
        .filter((n) => typeof n === "number");
    const avgScore = scoresList.length
        ? (scoresList.reduce((a, b) => a + b, 0) / scoresList.length).toFixed(1)
        : "0.0";

    const openScriptModal = async (sub: any) => {
        setLoadingScript(true);
        setRejectReason("");
        setOverrideCbeTotal(false);
        try {
            const res = await portalFetch<any>(
                PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId, submissionId: sub.id }),
                { token: session.token, campusId }
            );
            const fullSub = res?.submission || sub;
            setScriptModal(fullSub);
            if (isCbe) {
                const { objScore } = getObjMetrics(fullSub);
                const existingPrac =
                    fullSub.status === "GRADED" && fullSub.score !== null
                        ? Math.max(0, parseFloat((fullSub.score - objScore).toFixed(2)))
                        : "";
                setPracticalPartScore(String(existingPrac));
                setTotalScoreDraft(
                    fullSub.score !== null && fullSub.score !== undefined
                        ? String(fullSub.score)
                        : String(objScore)
                );
            } else {
                setTotalScoreDraft(
                    fullSub.score !== null && fullSub.score !== undefined ? String(fullSub.score) : ""
                );
            }
        } catch (err: any) {
            onToast?.(err?.message || "Failed to load candidate script.");
        } finally {
            setLoadingScript(false);
        }
    };

    const handleExportResultsCsv = () => {
        const armObj = submissions.find((s) => s.student?.classArm?.name === selectedArm);
        const classArmId =
            selectedArm !== "All Arms" && selectedArm !== "Unassigned"
                ? armObj?.student?.classArm?.id
                : undefined;
        const filename = `${(exam.title || "Assessment").replace(/\s+/g, "_")}_results.csv`;

        armNextPreviewAutoSave();
        onOpenDocument(
            { title: `${exam.title} Results CSV`, filename, mimeType: "text/csv" },
            async () => {
                try {
                    return await portalFetchBlob(
                        PORTAL_ENDPOINTS.CBT_EXPORT(exam.id, classArmId, campusId),
                        { token: session.token, campusId }
                    );
                } catch {
                    const headers = [
                        "Last Name",
                        "First Name",
                        "Admission No.",
                        "Arm",
                        "Score",
                        "Total",
                        "Percentage",
                        "Grade",
                        "Status",
                    ];
                    const rows = sortedSubs.map((s) => [
                        s.student?.lastName || "",
                        s.student?.firstName || "",
                        s.student?.admissionNumber || "",
                        s.student?.classArm?.name || "-",
                        s.score ?? "",
                        exam.totalScore,
                        s.percentage ?? "",
                        s.grade ?? "",
                        s.status,
                    ]);
                    return buildCsvBlob(headers, rows);
                }
            }
        );
    };

    const activeObj = scriptModal ? getObjMetrics(scriptModal) : { objScore: 0, objTotal: 0 };
    const pracObtainable = Math.max(
        0,
        parseFloat((Number(exam.totalScore || 0) - activeObj.objTotal).toFixed(2))
    );
    const computedFinalScore = isCbe
        ? overrideCbeTotal
            ? Number(totalScoreDraft || 0)
            : parseFloat((activeObj.objScore + Number(practicalPartScore || 0)).toFixed(2))
        : Number(totalScoreDraft || 0);
    const clampedScore = Math.max(0, Math.min(Number(exam.totalScore || 0), computedFinalScore));
    const livePct = exam.totalScore
        ? parseFloat(((clampedScore / exam.totalScore) * 100).toFixed(1))
        : 0;

    return (
        <div className="space-y-5 text-xs">
            {/* Hero */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onBack}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50"
                        >
                            <ArrowLeft className="w-4 h-4" />
                        </button>
                        <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-black uppercase">
                            {examCat} {isAssignmentType(exam.assessmentType) ? "Assignment" : "Exam"} · Results
                        </span>
                    </div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">{exam.title}</h3>
                    <p className="text-slate-500">
                        {exam.subject?.name} · {exam.class?.name} · {exam.totalScore} marks · Pass mark: {passMark}%
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {submissions.length > 0 && (
                        <>
                            {selectedArm !== "All Arms" && filteredSubs.length > 0 && (
                                <button
                                    type="button"
                                    disabled={resetBusy}
                                    onClick={() => openBulkResetAllModal("ARM")}
                                    className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 font-bold inline-flex items-center gap-1.5"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" /> Reset {selectedArm} ({filteredSubs.length})
                                </button>
                            )}
                            <button
                                type="button"
                                disabled={resetBusy}
                                onClick={() => openBulkResetAllModal("ALL")}
                                className="px-3.5 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold inline-flex items-center gap-1.5"
                            >
                                <RotateCcw className="w-3.5 h-3.5" /> Reset All ({submissions.length})
                            </button>
                            <button
                                type="button"
                                onClick={handleExportResultsCsv}
                                className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                            >
                                <Download className="w-3.5 h-3.5" /> Export Results CSV
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Arm Tabs */}
            {uniqueArms.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                    <button
                        type="button"
                        onClick={() => setSelectedArm("All Arms")}
                        className={`px-3 py-1.5 rounded-xl font-bold border ${
                            selectedArm === "All Arms"
                                ? "bg-primary text-white border-primary"
                                : "bg-white dark:bg-[#090f24] border-slate-200 dark:border-slate-800"
                        }`}
                    >
                        All Arms ({submissions.length})
                    </button>
                    {uniqueArms.map((arm) => (
                        <button
                            key={arm}
                            type="button"
                            onClick={() => setSelectedArm(arm)}
                            className={`px-3 py-1.5 rounded-xl font-bold border ${
                                selectedArm === arm
                                    ? "bg-primary text-white border-primary"
                                    : "bg-white dark:bg-[#090f24] border-slate-200 dark:border-slate-800"
                            }`}
                        >
                            {arm} (
                            {
                                submissions.filter(
                                    (s) => (s.student?.classArm?.name || "Unassigned") === arm
                                ).length
                            }
                            )
                        </button>
                    ))}
                </div>
            )}

            {/* 6 Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                    { label: "Submitted", value: filteredSubs.length },
                    ...(hasManualGrading ? [{ label: "Ungraded", value: ungradedCount }] : []),
                    { label: "Graded", value: hasManualGrading ? gradedSubs.length : filteredSubs.length },
                    { label: "Passed", value: passedCount },
                    { label: "Failed", value: (hasManualGrading ? gradedSubs.length : filteredSubs.length) - passedCount },
                    { label: "Avg Raw Score", value: avgScore },
                ].map((c) => (
                    <div
                        key={c.label}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5"
                    >
                        <p className="text-[10px] font-bold uppercase text-slate-400">{c.label}</p>
                        <p className="text-xl font-black text-slate-900 dark:text-slate-100 mt-1">
                            {c.value}
                        </p>
                    </div>
                ))}
            </div>

            {/* Submissions Table */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="font-black text-sm">Candidate Scripts ({sortedSubs.length})</span>
                        {selectedInView.length > 0 && (
                            <div className="inline-flex items-center gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 px-2.5 py-1">
                                <span className="text-[11px] font-black text-rose-700 dark:text-rose-300">
                                    {selectedInView.length} selected
                                </span>
                                <button
                                    type="button"
                                    disabled={resetBusy}
                                    onClick={openBulkResetSelectedModal}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold text-[11px] inline-flex items-center gap-1"
                                >
                                    <RotateCcw className="w-3 h-3" /> Reset Selected
                                </button>
                                <button
                                    type="button"
                                    disabled={resetBusy}
                                    onClick={() => setSelectedIds(new Set())}
                                    className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                                >
                                    Clear
                                </button>
                            </div>
                        )}
                    </div>
                    <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as any)}
                        className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        {hasManualGrading && <option value="status">Sort: Ungraded First</option>}
                        <option value="score">Sort: Highest Score</option>
                        <option value="name">Sort: Name A–Z</option>
                    </select>
                </div>

                {sortedSubs.length === 0 ? (
                    <div className="p-10 text-center text-slate-500">
                        No synced candidate submissions found for this view.
                    </div>
                ) : (
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[10px] font-extrabold text-slate-500">
                            <tr>
                                <th className="p-3 w-9 text-center">
                                    <input
                                        type="checkbox"
                                        checked={allFilteredSelected}
                                        onChange={toggleSelectAllFiltered}
                                        aria-label="Select all visible candidates"
                                        className="h-3.5 w-3.5 rounded accent-primary cursor-pointer"
                                    />
                                </th>
                                <th className="p-3">#</th>
                                <th className="p-3">Student</th>
                                <th className="p-3">Arm</th>
                                <th className="p-3">Status</th>
                                <th className="p-3">Score</th>
                                <th className="p-3">%</th>
                                <th className="p-3">Outcome</th>
                                <th className="p-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {sortedSubs.map((sub, idx) => {
                                const isRejected = hasManualGrading && Boolean(sub.rejectionReason) && !sub.submittedAt;
                                const isGraded = hasManualGrading
                                    ? !isRejected &&
                                      sub.status === "GRADED" &&
                                      sub.score !== null &&
                                      (!isCbe || sub.percentage !== null)
                                    : sub.score !== null || Boolean(sub.submittedAt);
                                const obj = isCbe ? getObjMetrics(sub) : null;
                                const pct = Number(sub.percentage ?? 0);
                                const passed = isGraded && pct >= passMark;
                                const isSelected = selectedIds.has(sub.id);

                                return (
                                    <tr key={sub.id} className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/30 ${isSelected ? "bg-rose-50/40 dark:bg-rose-950/20" : ""}`}>
                                        <td className="p-3 text-center">
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleSelectOne(sub.id)}
                                                aria-label={`Select ${sub.student?.lastName || ""} ${sub.student?.firstName || ""}`}
                                                className="h-3.5 w-3.5 rounded accent-primary cursor-pointer"
                                            />
                                        </td>
                                        <td className="p-3 font-bold text-slate-400">{idx + 1}</td>
                                        <td className="p-3">
                                            <p className="font-bold text-slate-900 dark:text-slate-100">
                                                {sub.student?.lastName} {sub.student?.firstName}
                                            </p>
                                            <p className="text-[10px] text-slate-500 font-mono">
                                                {sub.student?.admissionNumber}
                                            </p>
                                        </td>
                                        <td className="p-3">{sub.student?.classArm?.name || "—"}</td>
                                        <td className="p-3">
                                            {isRejected ? (
                                                <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-bold text-[10px]">
                                                    Rejected · Retake
                                                </span>
                                            ) : isGraded ? (
                                                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                                                    Graded
                                                </span>
                                            ) : (
                                                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                                                    {isCbe ? "Practical Pending" : "Ungraded"}
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-3 font-black">
                                            {isGraded ? (
                                                `${Number(sub.score ?? 0).toFixed(1)} / ${exam.totalScore}`
                                            ) : isCbe && obj ? (
                                                <span className="text-blue-700">
                                                    {obj.objScore}/{obj.objTotal} Obj
                                                </span>
                                            ) : (
                                                "—"
                                            )}
                                        </td>
                                        <td className="p-3 font-bold">
                                            {isGraded ? `${pct.toFixed(1)}%` : "—"}
                                        </td>
                                        <td className="p-3">
                                            {isGraded ? (
                                                <span
                                                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                                        passed
                                                            ? "bg-emerald-100 text-emerald-700"
                                                            : "bg-rose-100 text-rose-700"
                                                    }`}
                                                >
                                                    {passed ? "PASS" : "FAIL"} ({sub.grade || computeLetterGrade(pct)})
                                                </span>
                                            ) : (
                                                "—"
                                            )}
                                        </td>
                                        <td className="p-3 text-right space-x-1.5">
                                            <button
                                                type="button"
                                                disabled={loadingScript}
                                                onClick={() => void openScriptModal(sub)}
                                                className="px-2.5 py-1.5 rounded-lg bg-primary text-white font-bold inline-flex items-center gap-1"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                                {hasManualGrading && !isGraded ? "Grade Script" : "Review"}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setResetConfirmId(sub.id)}
                                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600"
                                                title="Reset Student Attempt"
                                            >
                                                <RotateCcw className="w-3.5 h-3.5" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {/* Script Review & CBE/CBP Grading Modal */}
            {scriptModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="max-w-3xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl text-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                            <div>
                                <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                    {scriptModal.student?.lastName} {scriptModal.student?.firstName} — Script Review
                                </h4>
                                <p className="text-slate-500">
                                    {scriptModal.student?.admissionNumber} · {examCat} Evaluation
                                </p>
                            </div>
                            <button type="button" onClick={() => setScriptModal(null)} className="p-1.5 rounded-lg">
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {/* CBE Dual Summary */}
                        {isCbe && (
                            <div className="grid grid-cols-3 gap-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 p-3">
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-blue-700">
                                        Part 1 Objective
                                    </span>
                                    <p className="text-base font-black text-blue-900 dark:text-blue-200">
                                        {activeObj.objScore} / {activeObj.objTotal}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-purple-700">
                                        Part 2 Practical Cap
                                    </span>
                                    <p className="text-base font-black text-purple-900 dark:text-purple-200">
                                        {pracObtainable} pts
                                    </p>
                                </div>
                                <div>
                                    <span className="text-[10px] font-bold uppercase text-slate-500">
                                        Combined Live Total
                                    </span>
                                    <p className="text-base font-black text-emerald-700">
                                        {clampedScore.toFixed(1)} / {exam.totalScore} ({livePct}%)
                                    </p>
                                </div>
                            </div>
                        )}

                        {/* Answers */}
                        <div className="space-y-3">
                            {(scriptModal.answers || []).map((ans: any, i: number) => {
                                const isPrac = isPracticalAnswerItem(ans);
                                const parsed = isPrac ? parsePracticalOpenAnswer(ans.openAnswer) : {};
                                return (
                                    <div
                                        key={ans.id || i}
                                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="font-bold text-slate-900 dark:text-slate-100">
                                                <span>{isPrac ? `Task ${i + 1}. ` : `Q${i + 1}. `}</span>
                                                <RichContent html={ans.question?.body || ""} />
                                            </div>
                                            <span className="text-[10px] font-bold text-slate-400 shrink-0">
                                                {Number(ans.question?.scoreValue || 0).toFixed(1)} pts
                                            </span>
                                        </div>

                                        {ans.selectedOption && (
                                            <p
                                                className={`font-bold ${
                                                    ans.isCorrect ? "text-emerald-600" : "text-rose-600"
                                                }`}
                                            >
                                                Candidate chose ({ans.selectedOption.label}):{" "}
                                                {ans.selectedOption.body.replace(/<[^>]*>?/gm, "")}{" "}
                                                {ans.isCorrect ? "✓" : "✕"}
                                            </p>
                                        )}

                                        {parsed.word && (
                                            <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5">
                                                <p className="text-[10px] font-bold uppercase text-slate-400 inline-flex items-center gap-1 mb-1">
                                                    <FileText className="w-3 h-3" /> Written Response
                                                </p>
                                                <RichContent html={parsed.word} />
                                            </div>
                                        )}

                                        {parsed.spreadsheetSheets && (
                                            <div className="rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 p-2.5 space-y-1">
                                                <p className="text-[10px] font-bold uppercase text-emerald-700 inline-flex items-center gap-1">
                                                    <FileSpreadsheet className="w-3 h-3" /> Spreadsheet Workbook (
                                                    {parsed.spreadsheetSheets.length} sheet)
                                                </p>
                                                {parsed.spreadsheetSheets.map((sh, sIdx) => (
                                                    <div key={sIdx} className="text-[11px] font-mono bg-white dark:bg-slate-950 p-2 rounded border overflow-x-auto">
                                                        <strong>{sh.name}:</strong>{" "}
                                                        {Object.entries(sh.cells)
                                                            .slice(0, 12)
                                                            .map(([k, v]) => `${k}=${v}`)
                                                            .join(" | ")}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {parsed.slides && (
                                            <div className="rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 p-2.5 space-y-1">
                                                <p className="text-[10px] font-bold uppercase text-amber-700 inline-flex items-center gap-1">
                                                    <Presentation className="w-3 h-3" /> Slides ({parsed.slides.length})
                                                </p>
                                                {parsed.slides.map((sl, slIdx) => (
                                                    <div key={slIdx} className="text-[11px] bg-white dark:bg-slate-950 p-2 rounded border">
                                                        <strong>{sl.title}:</strong> {sl.content}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {ans.hasFileUpload && (
                                            <div className="flex items-center gap-2 pt-1">
                                                <span className="font-bold text-primary">
                                                    Attachment: {ans.fileUploadName || "File"}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        onOpenDocument(
                                                            {
                                                                title: ans.fileUploadName || "Practical Upload",
                                                                filename: ans.fileUploadName || "attachment",
                                                                mimeType: "application/octet-stream",
                                                            },
                                                            () =>
                                                                portalFetchBlob(
                                                                    PORTAL_ENDPOINTS.CBT_ANSWER_DOWNLOAD(ans.id, true),
                                                                    { token: session.token }
                                                                )
                                                        )
                                                    }
                                                    className="px-2.5 py-1 rounded bg-primary text-white font-bold"
                                                >
                                                    Preview
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        armNextPreviewAutoSave();
                                                        onOpenDocument(
                                                            {
                                                                title: ans.fileUploadName || "Practical Upload",
                                                                filename: ans.fileUploadName || "attachment",
                                                                mimeType: "application/octet-stream",
                                                            },
                                                            () =>
                                                                portalFetchBlob(
                                                                    PORTAL_ENDPOINTS.CBT_ANSWER_DOWNLOAD(ans.id, false),
                                                                    { token: session.token }
                                                                )
                                                        );
                                                    }}
                                                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-bold"
                                                >
                                                    Save
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>

                        {/* Award Grade & Reject Controls */}
                        <div className="grid sm:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                            <div className="space-y-2">
                                {isCbe ? (
                                    <>
                                        <div className="flex items-center justify-between">
                                            <span className="font-bold">
                                                {overrideCbeTotal
                                                    ? `Override Combined Total (Max ${exam.totalScore})`
                                                    : `Practical Part 2 Score (Max ${pracObtainable})`}
                                            </span>
                                            <label className="text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    checked={overrideCbeTotal}
                                                    onChange={(e) => setOverrideCbeTotal(e.target.checked)}
                                                />
                                                Manual Total
                                            </label>
                                        </div>
                                        <div className="flex gap-2">
                                            <input
                                                type="number"
                                                step="0.5"
                                                min={0}
                                                max={overrideCbeTotal ? exam.totalScore : pracObtainable}
                                                value={overrideCbeTotal ? totalScoreDraft : practicalPartScore}
                                                onChange={(e) =>
                                                    overrideCbeTotal
                                                        ? setTotalScoreDraft(e.target.value)
                                                        : setPracticalPartScore(e.target.value)
                                                }
                                                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                            />
                                            <button
                                                type="button"
                                                disabled={gradingBusy}
                                                onClick={async () => {
                                                    setGradingBusy(true);
                                                    try {
                                                        await postCbtAction({
                                                            action: "GRADE_SUBMISSION",
                                                            submissionId: scriptModal.id,
                                                            score: clampedScore,
                                                        });
                                                        setScriptModal(null);
                                                        onToast?.("Combined grade recorded.");
                                                        onReloadExam();
                                                    } catch (e: any) {
                                                        onToast?.(e?.message || "Grading failed.");
                                                    } finally {
                                                        setGradingBusy(false);
                                                    }
                                                }}
                                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Save ({clampedScore.toFixed(1)})
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <span className="font-bold block">
                                            Award Overall Score (Max {exam.totalScore})
                                        </span>
                                        <div className="flex gap-2">
                                            <input
                                                type="number"
                                                step="0.5"
                                                min={0}
                                                max={exam.totalScore}
                                                value={totalScoreDraft}
                                                onChange={(e) => setTotalScoreDraft(e.target.value)}
                                                className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                            />
                                            <button
                                                type="button"
                                                disabled={gradingBusy}
                                                onClick={async () => {
                                                    setGradingBusy(true);
                                                    try {
                                                        await postCbtAction({
                                                            action: "GRADE_SUBMISSION",
                                                            submissionId: scriptModal.id,
                                                            score: clampedScore,
                                                        });
                                                        setScriptModal(null);
                                                        onToast?.("Score recorded.");
                                                        onReloadExam();
                                                    } catch (e: any) {
                                                        onToast?.(e?.message || "Grading failed.");
                                                    } finally {
                                                        setGradingBusy(false);
                                                    }
                                                }}
                                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" /> Save Grade
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>

                            {hasManualGrading && (
                                <div className="space-y-2">
                                    <span className="font-bold block">
                                        Or Reject &amp; Return for Student Retake
                                    </span>
                                    <div className="flex gap-2">
                                        <input
                                            value={rejectReason}
                                            onChange={(e) => setRejectReason(e.target.value)}
                                            placeholder="Feedback explaining required fixes..."
                                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                        />
                                        <button
                                            type="button"
                                            disabled={!rejectReason.trim() || gradingBusy}
                                            onClick={async () => {
                                                setGradingBusy(true);
                                                try {
                                                    await postCbtAction({
                                                        action: "REJECT_SUBMISSION",
                                                        submissionId: scriptModal.id,
                                                        reason: rejectReason.trim(),
                                                    });
                                                    setScriptModal(null);
                                                    onToast?.("Script returned for student retake.");
                                                    onReloadExam();
                                                } catch (e: any) {
                                                    onToast?.(e?.message || "Failed to return script.");
                                                } finally {
                                                    setGradingBusy(false);
                                                }
                                            }}
                                            className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white font-bold disabled:opacity-50"
                                        >
                                            Return
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            <AdminConfirmRemoveModal
                open={Boolean(resetConfirmId)}
                title="Reset Candidate Attempt"
                description="Erase this student's submission so they can retake the assessment from scratch? This cannot be undone."
                confirmLabel="Reset Attempt"
                loading={resetBusy}
                onCancel={() => setResetConfirmId(null)}
                onConfirm={async () => {
                    if (!resetConfirmId) return;
                    setResetBusy(true);
                    try {
                        await postCbtAction({ action: "RESET_SUBMISSION", submissionId: resetConfirmId });
                        setResetConfirmId(null);
                        onToast?.("Attempt reset.");
                        onReloadExam();
                    } finally {
                        setResetBusy(false);
                    }
                }}
            />

            <AdminConfirmRemoveModal
                open={Boolean(bulkResetModal)}
                title={bulkResetModal?.title || "Reset Student Attempts"}
                description={bulkResetModal?.description || ""}
                confirmLabel={bulkResetModal?.confirmLabel || "Reset All"}
                loading={resetBusy}
                onCancel={() => setBulkResetModal(null)}
                onConfirm={async () => {
                    if (!bulkResetModal) return;
                    setResetBusy(true);
                    try {
                        const res = await postCbtAction({
                            action: "BULK_RESET_SUBMISSIONS",
                            examId: exam.id,
                            mode: bulkResetModal.mode,
                            classArmId: bulkResetModal.classArmId,
                            submissionIds: bulkResetModal.submissionIds,
                        });
                        setBulkResetModal(null);
                        setSelectedIds(new Set());
                        onToast?.(
                            `${res?.resetCount ?? bulkResetModal.count} candidate attempt(s) reset successfully!`
                        );
                        onReloadExam();
                    } catch (e: any) {
                        onToast?.(e?.message || "Failed to reset candidate attempts.");
                    } finally {
                        setResetBusy(false);
                    }
                }}
            />
        </div>
    );
}

// ── 3. Unified Cross-Hub Results View ─────────────────────────────────────────

export function UnifiedAssessmentResultsView({
    assessments,
    classes,
    sessions = [],
    onOpenExamResults,
    onBack,
}: {
    assessments: any[];
    classes: any[];
    sessions?: any[];
    onOpenExamResults: (examId: string) => void;
    onBack: () => void;
}) {
    const defaultWindow = useMemo(() => resolveDefaultAcademicWindow(sessions), [sessions]);
    const [search, setSearch] = useState("");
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

    const filtered = useMemo(() => {
        const windowed = filterAssessmentsByAcademicWindow(assessments, {
            sessions,
            terms: defaultWindow.allTerms,
            selectedSessionId: sessionFilter,
            selectedTermId: termFilter,
            activeTermId: defaultWindow.activeTermId,
        });
        return windowed.filter((it) => {
            const isAsg = isAssignmentType(it.assessmentType);
            if (hubFilter === "EXAM" && isAsg) return false;
            if (hubFilter === "ASSIGNMENT" && !isAsg) return false;
            if (formatFilter !== "ALL" && resolveAssessmentCategory(it) !== formatFilter)
                return false;
            if (classFilter !== "all" && it.classId !== classFilter) return false;
            if (search.trim()) {
                const q = search.trim().toLowerCase();
                const hay = `${it.title} ${it.subject?.name || ""} ${it.class?.name || ""}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [
        assessments,
        sessions,
        defaultWindow.allTerms,
        defaultWindow.activeTermId,
        sessionFilter,
        termFilter,
        hubFilter,
        formatFilter,
        classFilter,
        search,
    ]);

    return (
        <div className="space-y-5 text-xs">
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                    <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center gap-1.5 font-bold text-primary hover:underline"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Assessment Hub
                    </button>
                    <h3 className="text-lg font-black text-slate-900 dark:text-slate-100">
                        Unified Result Analytics
                    </h3>
                    <p className="text-slate-500">
                        Combined performance ledger across Tests, Examinations, and Assignments.
                    </p>
                </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5 grid sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, subject, class..."
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                />
                {sessions.length > 0 && (
                    <>
                        <select
                            value={sessionFilter}
                            onChange={(e) => {
                                setSessionFilter(e.target.value);
                                setTermFilter("all");
                            }}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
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
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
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
                <select
                    value={hubFilter}
                    onChange={(e) => setHubFilter(e.target.value as any)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                >
                    <option value="ALL">All Hubs (Exams + Assignments)</option>
                    <option value="EXAM">Tests &amp; Exams Only</option>
                    <option value="ASSIGNMENT">Assignments Only</option>
                </select>
                <select
                    value={formatFilter}
                    onChange={(e) => setFormatFilter(e.target.value as any)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                >
                    <option value="ALL">All Formats</option>
                    <option value="CBT">CBT Objective</option>
                    <option value="CBP">CBP Practical</option>
                    <option value="CBE">CBE Combined</option>
                </select>
                <select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                >
                    <option value="all">All Classes</option>
                    {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                            {c.name}
                        </option>
                    ))}
                </select>
            </div>

            <AssessmentInsightsPanel
                items={filtered}
                hubLabel="Unified Portal Cohort"
                onOpenResults={onOpenExamResults}
            />
        </div>
    );
}
