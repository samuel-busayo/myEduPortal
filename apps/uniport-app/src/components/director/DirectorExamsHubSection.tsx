import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ArrowLeft,
    BarChart3,
    Building2,
    CheckCircle2,
    Clock,
    Download,
    Eye,
    FileQuestion,
    FileSpreadsheet,
    FileText,
    Filter,
    Layers,
    Loader2,
    Lock,
    MonitorCheck,
    Presentation,
    RefreshCw,
    Search,
    TrendingUp,
    Users,
    X,
    XCircle,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import {
    computeDirectorExamSummaries,
    filterDirectorExamsByPeriod,
    getAssessmentWindowState,
    isPracticalAnswerItem,
    parsePracticalOpenAnswer,
    stripCbeConfig,
    type DirectorPeriodOption,
} from "../../lib/cbtUtils";
import { resolvePortalAssetUrl } from "../../lib/config";
import { triggerCsvDownload } from "../../lib/directorUtils";
import { portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { subscribeVaultKey, subscribeVaultReconcile } from "../../lib/portalQueryStore";
import { DirectorSectionHero } from "./DirectorSectionHero";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { RichContent } from "../RichContent";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { ExportExamPaperModal } from "../shared/cbt/AssessmentModals";
import { UniPortTargetAudienceCell } from "../shared/cbt/TargetAudienceCell";
import { OfflineColdNotice, SectionSkeleton } from "../shared/SectionSkeleton";

interface DirectorExamsHubSectionProps {
    session: PortalSessionState;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
}

function resolveDirectorExamStatusBadge(ex: any): { label: string; cls: string } {
    const win = getAssessmentWindowState(ex);
    switch (win.phase) {
        case "LIVE":
            return {
                label: "ACTIVE NOW",
                cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
            };
        case "UPCOMING":
            return {
                label: "SCHEDULED",
                cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
            };
        case "CLOSED":
            return {
                label: "CLOSED",
                cls: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
            };
        default:
            return {
                label: "DRAFT",
                cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
            };
    }
}

function categoryBadgeClasses(cat: string): string {
    if (cat === "CBP") {
        return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800";
    }
    if (cat === "CBE") {
        return "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800";
    }
    return "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800";
}

function difficultyBadgeClasses(diff: string): string {
    if (diff === "Easy") {
        return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800";
    }
    if (diff === "Moderate") {
        return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800";
    }
    if (diff === "Challenging") {
        return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800";
    }
    return "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800";
}

function bandBarColorClass(color: string): string {
    switch (color) {
        case "emerald":
            return "bg-emerald-500";
        case "blue":
            return "bg-blue-500";
        case "indigo":
            return "bg-indigo-500";
        case "amber":
            return "bg-amber-500";
        case "orange":
            return "bg-orange-500";
        default:
            return "bg-rose-500";
    }
}

/**
 * Multi-campus Exam & CBT Hub + Deep Read-Only Inspector mirroring Web `/director/exams`
 * and `/director/exams/[examId]` with full question paper preview, item facility/distractor analysis,
 * A–F grade bands, arm breakdowns, submission script viewer, CSV exports, and A4 PDF printing.
 */
export function DirectorExamsHubSection({
    session,
    onOpenDocument,
    onToast,
}: DirectorExamsHubSectionProps) {
    // Hub state
    const [loading, setLoading] = useState(true);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [institutionName, setInstitutionName] = useState("Institution");
    const [campuses, setCampuses] = useState<any[]>([]);
    const [periodOptions, setPeriodOptions] = useState<DirectorPeriodOption[]>([]);
    const [selectedPeriod, setSelectedPeriod] = useState("ALL");
    const initializedPeriodRef = useRef(false);
    const [rawCampusSummaries, setRawCampusSummaries] = useState<any[]>([]);
    const [exams, setExams] = useState<any[]>([]);
    const [rawKpis, setRawKpis] = useState<any>({
        totalExams: 0,
        activeOrPublished: 0,
        totalQuestions: 0,
        totalSubmissions: 0,
        overallMeanPct: 0,
        overallPassRate: 0,
    });

    // Filters
    const [selectedCampus, setSelectedCampus] = useState("ALL");
    const [selectedCategory, setSelectedCategory] = useState("ALL");
    const [selectedStatus, setSelectedStatus] = useState("ALL");
    const [searchQuery, setSearchQuery] = useState("");

    // Inspector state
    const [inspectingExamId, setInspectingExamId] = useState<string | null>(null);
    const [inspectorTab, setInspectorTab] = useState<"questions" | "analytics">("analytics");
    const [detailLoading, setDetailLoading] = useState(false);
    const [examDetail, setExamDetail] = useState<any | null>(null);
    const [armFilter, setArmFilter] = useState("ALL");
    const [studentSearch, setStudentSearch] = useState("");
    const [showExportPaperModal, setShowExportPaperModal] = useState(false);

    // Student Script Modal state
    const [inspectingSub, setInspectingSub] = useState<any | null>(null);
    const [scriptLoading, setScriptLoading] = useState(false);
    const [scriptCache, setScriptCache] = useState<Record<string, any[]>>({});

    const directorScope = `director:${session.user.id}`;

    const applyHubPayload = useCallback(
        (res: any) => {
            if (!res) return;
            setInstitutionName(
                res?.institutionName || session.school?.groupName || session.school?.schoolName || "Institution"
            );
            setCampuses(res?.campuses || []);
            if (Array.isArray(res?.periodOptions)) {
                setPeriodOptions(res.periodOptions);
                if (!initializedPeriodRef.current) {
                    setSelectedPeriod(res.defaultPeriodKey || "ALL");
                    initializedPeriodRef.current = true;
                }
            }
            setRawCampusSummaries(res?.campusSummaries || []);
            setExams(res?.exams || []);
            setRawKpis(
                res?.kpis || {
                    totalExams: (res?.exams || []).length,
                    activeOrPublished: 0,
                    totalQuestions: 0,
                    totalSubmissions: 0,
                    overallMeanPct: 0,
                    overallPassRate: 0,
                }
            );
        },
        [session.school?.groupName, session.school?.schoolName]
    );

    const loadHub = useCallback(async () => {
        if (exams.length === 0) setLoading(true);
        setErrorMsg(null);
        try {
            const res = await portalFetchWithVault<any>(
                directorScope,
                "exams",
                PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "exams" }),
                { token: session.token },
                (fresh) => applyHubPayload(fresh)
            );
            applyHubPayload(res.data);
        } catch (err: any) {
            if (exams.length === 0) {
                const msg = err?.message || "Failed to load cross-campus examinations.";
                setErrorMsg(msg);
                if (typeof navigator === "undefined" || navigator.onLine !== false) {
                    onToast(msg);
                }
            }
        } finally {
            setLoading(false);
        }
    }, [applyHubPayload, directorScope, exams.length, onToast, session.token]);

    useEffect(() => {
        void loadHub();
    }, [loadHub]);

    useEffect(() => {
        const unsubKey = subscribeVaultKey<any>(directorScope, "exams", (entry) => {
            if (entry?.data) applyHubPayload(entry.data);
        });
        const unsubRec = subscribeVaultReconcile(() => {
            void loadHub();
        });
        return () => {
            unsubKey();
            unsubRec();
        };
    }, [applyHubPayload, directorScope, loadHub]);

    const openInspector = useCallback(
        async (examId: string, defaultTab: "questions" | "analytics") => {
            setInspectingExamId(examId);
            setInspectorTab(defaultTab);
            setArmFilter("ALL");
            setStudentSearch("");
            setDetailLoading(true);
            setExamDetail(null);
            try {
                const res = await portalFetchWithVault<any>(
                    directorScope,
                    `exam_detail:${examId}`,
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "exam_detail", examId }),
                    { token: session.token },
                    (fresh) => setExamDetail(fresh)
                );
                setExamDetail(res.data);
            } catch (err: any) {
                onToast(err?.message || "Failed to load examination details.");
            } finally {
                setDetailLoading(false);
            }
        },
        [directorScope, session.token, onToast]
    );

    const openStudentScript = useCallback(
        async (sub: any) => {
            setInspectingSub(sub);
            if (scriptCache[sub.id]) return;
            const needsFullFetch = (sub.answers || []).some((a: any) => isPracticalAnswerItem(a));
            if (!needsFullFetch) return;

            setScriptLoading(true);
            try {
                const res = await portalFetchWithVault<any>(
                    directorScope,
                    `exam_script:${sub.id}`,
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "exam_script", submissionId: sub.id }),
                    { token: session.token }
                );
                if (Array.isArray(res?.data?.answers)) {
                    const mapped = res.data.answers.map((a: any) => ({
                        id: a.id,
                        questionId: a.questionId,
                        orderIndex: a.question?.orderIndex ?? 0,
                        questionBody: a.question?.body || "",
                        questionType: a.question?.questionType || "MCQ",
                        scoreValue: a.question?.scoreValue ?? 0,
                        filePrompt: a.question?.filePrompt || null,
                        selectedOptionId: a.selectedOptionId || null,
                        selectedOptionLabel: a.selectedOption?.label || null,
                        selectedOptionBody: a.selectedOption?.body || null,
                        isCorrect: a.isCorrect,
                        openAnswer: a.openAnswer || null,
                        fileUploadUrl: a.fileUploadUrl || null,
                        fileUploadName: a.fileUploadName || null,
                        hasOpenAnswer: Boolean(a.hasOpenAnswer),
                        hasFileUpload: Boolean(a.hasFileUpload),
                    }));
                    setScriptCache((prev) => ({ ...prev, [sub.id]: mapped }));
                }
            } catch (err: any) {
                onToast(err?.message || "Failed to load full practical script.");
            } finally {
                setScriptLoading(false);
            }
        },
        [scriptCache, session.token, onToast]
    );

    const periodExams = useMemo(
        () => filterDirectorExamsByPeriod(exams, campuses, selectedPeriod),
        [exams, campuses, selectedPeriod]
    );

    const { campusSummaries, kpis } = useMemo(() => {
        if (periodOptions.length === 0 && campuses.every((c) => !c.sessions?.length)) {
            return { campusSummaries: rawCampusSummaries, kpis: rawKpis };
        }
        return computeDirectorExamSummaries(periodExams, campuses);
    }, [periodOptions.length, campuses, periodExams, rawCampusSummaries, rawKpis]);

    const filteredExams = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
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
            if (q) {
                const hay = `${ex.title} ${ex.subjectName} ${ex.className} ${ex.targetArmsLabel} ${ex.creatorName} ${ex.campusName}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [periodExams, selectedCampus, selectedCategory, selectedStatus, searchQuery]);

    const exportSummaryCsv = () => {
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
            e.duration,
            e.totalScore,
            e.passMark,
            e.questionCount,
            e.submissionsCount,
            `${e.avgPercentage}%`,
            `${e.passRate}%`,
            new Date(e.createdAt).toLocaleDateString(),
        ]);
        triggerCsvDownload(
            `${institutionName.replace(/\s+/g, "_")}_Cross_Campus_Exams_Summary.csv`,
            headers,
            rows
        );
    };

    const armOptions = useMemo(() => {
        const set = new Set<string>();
        (examDetail?.submissions || []).forEach((s: any) =>
            set.add(s.student?.armName || "General")
        );
        return Array.from(set);
    }, [examDetail]);

    const filteredSubmissions = useMemo(() => {
        const list: any[] = examDetail?.submissions || [];
        const q = studentSearch.trim().toLowerCase();
        return list.filter((s) => {
            if (armFilter !== "ALL" && (s.student?.armName || "General") !== armFilter) {
                return false;
            }
            if (q) {
                const hay = `${s.student?.firstName || ""} ${s.student?.lastName || ""} ${s.student?.admissionNumber || ""
                    } ${s.student?.armName || ""}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [examDetail, armFilter, studentSearch]);

    const exportExamResultsCsv = () => {
        if (!examDetail?.exam) return;
        const ex = examDetail.exam;
        const headers = [
            "Rank",
            "Admission No",
            "Last Name",
            "First Name",
            "Class Arm",
            "Score",
            "Max Score",
            "Percentage (%)",
            "Grade",
            "Status",
            "Submission Method",
            "Submitted At",
        ];
        const rows = filteredSubmissions.map((s, idx) => [
            idx + 1,
            s.student?.admissionNumber || "",
            s.student?.lastName || "",
            s.student?.firstName || "",
            s.student?.armName || "",
            s.score ?? "Pending",
            ex.totalScore,
            s.percentage !== null ? `${s.percentage}%` : "Pending",
            s.grade,
            s.status,
            s.submissionMethod,
            s.submittedAt ? new Date(s.submittedAt).toLocaleString() : "—",
        ]);
        triggerCsvDownload(
            `${ex.campusName.replace(/\s+/g, "_")}_${ex.title.replace(/\s+/g, "_")}_Results.csv`,
            headers,
            rows
        );
    };

    // ── INSPECTOR VIEW ───────────────────────────────────────────────────────
    if (inspectingExamId) {
        const ex = examDetail?.exam;
        const questions: any[] = examDetail?.questions || [];
        const stats = examDetail?.stats;
        const cleanInstructions = ex?.instructions ? stripCbeConfig(ex.instructions) : "";

        return (
            <div className="space-y-6 text-xs pb-14">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => {
                            setInspectingExamId(null);
                            setExamDetail(null);
                            setInspectingSub(null);
                        }}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090f24] font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-900"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Back to Exams &amp; CBT Hub
                    </button>

                    {ex && (
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setShowExportPaperModal(true)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#090f24] font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-900"
                            >
                                <FileText className="w-3.5 h-3.5 text-primary" /> Export Exam PDF
                            </button>
                            <button
                                type="button"
                                onClick={exportExamResultsCsv}
                                className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-primary text-white font-bold inline-flex items-center gap-1.5 hover:opacity-90"
                            >
                                <Download className="w-3.5 h-3.5" /> Export Results CSV
                            </button>
                        </div>
                    )}
                </div>

                {detailLoading && !examDetail && (
                    <SectionSkeleton variant="analytics" label="Compiling Examination Telemetry" />
                )}

                {!detailLoading && ex && stats && (
                    <>
                        {/* Inspector Masthead */}
                        <DirectorSectionHero
                            badge="Read-Only Audit Inspector"
                            badgeIcon={<Lock className="w-3.5 h-3.5" />}
                            extraBadges={
                                <>
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[10px] font-bold">
                                        <Building2 className="w-3 h-3 text-primary" /> {ex.campusName}
                                    </span>
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${categoryBadgeClasses(
                                            ex.category
                                        )}`}
                                    >
                                        {ex.category}
                                    </span>
                                    {(() => {
                                        const st = resolveDirectorExamStatusBadge(ex);
                                        return (
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${st.cls}`}
                                            >
                                                {st.label}
                                            </span>
                                        );
                                    })()}
                                </>
                            }
                            title={ex.title}
                            subtitle={`${ex.subjectName} • ${ex.className} (${ex.targetArmsLabel}) • Examiner: ${ex.creatorName}`}
                            metaPills={
                                <>
                                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                                        {questions.length} Items • {ex.totalScore} Marks
                                    </span>
                                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                                        {ex.duration} Mins
                                    </span>
                                    <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                                        Pass Mark: {ex.passMark}%
                                    </span>
                                </>
                            }
                        >
                            {cleanInstructions && cleanInstructions.trim() && (
                                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 p-3.5 text-slate-700 dark:text-slate-200">
                                    <span className="text-[10px] font-black uppercase tracking-widest text-primary dark:text-sky-300 block mb-1">
                                        Candidate Instructions
                                    </span>
                                    <RichContent html={cleanInstructions} />
                                </div>
                            )}
                        </DirectorSectionHero>

                        {/* Sub-Tabs */}
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setInspectorTab("analytics")}
                                className={`px-4 py-2 rounded-xl font-black inline-flex items-center gap-1.5 border transition-colors ${inspectorTab === "analytics"
                                    ? "bg-primary text-white border-primary"
                                    : "bg-white dark:bg-[#090f24] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                                    }`}
                            >
                                <BarChart3 className="w-3.5 h-3.5" /> Results Analytics &amp; Statistical Breakdown (
                                {stats.totalSubmissions})
                            </button>
                            <button
                                type="button"
                                onClick={() => setInspectorTab("questions")}
                                className={`px-4 py-2 rounded-xl font-black inline-flex items-center gap-1.5 border transition-colors ${inspectorTab === "questions"
                                    ? "bg-primary text-white border-primary"
                                    : "bg-white dark:bg-[#090f24] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                                    }`}
                            >
                                <Eye className="w-3.5 h-3.5" /> Question Paper &amp; Answer Key ({questions.length})
                            </button>
                        </div>

                        {/* TAB 1: QUESTION PAPER & ANSWER KEY */}
                        {inspectorTab === "questions" && (
                            <div className="space-y-4">
                                {questions.length === 0 ? (
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-14 text-center">
                                        <FileQuestion className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                                        <p className="font-bold text-slate-600 dark:text-slate-300">
                                            No questions have been added to this examination yet.
                                        </p>
                                    </div>
                                ) : (
                                    questions.map((q) => (
                                        <div
                                            key={q.id}
                                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm space-y-4"
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="h-7 px-3 rounded-lg bg-slate-900 dark:bg-primary text-white text-xs font-black inline-flex items-center">
                                                        Question {q.number}
                                                    </span>
                                                    <span
                                                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border ${q.questionType === "PRACTICAL"
                                                            ? "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800"
                                                            : "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800"
                                                            }`}
                                                    >
                                                        {q.questionType === "PRACTICAL"
                                                            ? "Practical / Theory"
                                                            : "Multiple Choice (MCQ)"}
                                                    </span>
                                                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold">
                                                        {q.scoreValue} Mark{q.scoreValue !== 1 ? "s" : ""}
                                                    </span>
                                                </div>

                                                {stats.totalSubmissions > 0 && (
                                                    <div className="flex items-center gap-2">
                                                        {q.facilityRate !== null && (
                                                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                                                Facility Index:{" "}
                                                                <strong className="text-primary">
                                                                    {q.facilityRate}%
                                                                </strong>{" "}
                                                                ({q.correctCount}/{stats.totalSubmissions} correct)
                                                            </span>
                                                        )}
                                                        <span
                                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${difficultyBadgeClasses(
                                                                q.difficulty
                                                            )}`}
                                                        >
                                                            {q.difficulty}
                                                        </span>
                                                    </div>
                                                )}
                                            </div>

                                            <div className="text-slate-900 dark:text-slate-100 text-sm leading-relaxed">
                                                <RichContent html={q.body} />
                                            </div>

                                            {q.imageUrl && (
                                                <img
                                                    src={resolvePortalAssetUrl(q.imageUrl)!}
                                                    alt={`Question ${q.number} diagram`}
                                                    className="max-h-72 rounded-xl border border-slate-200 dark:border-slate-700 object-contain"
                                                />
                                            )}

                                            {q.filePrompt && (
                                                <div className="rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 p-3 text-purple-900 dark:text-purple-200">
                                                    <span className="text-[10px] font-black uppercase tracking-wider block mb-1">
                                                        Submission Deliverable / File Prompt:
                                                    </span>
                                                    {q.filePrompt}
                                                </div>
                                            )}

                                            {(q.options || []).length > 0 && (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                                                    {q.options.map((opt: any) => (
                                                        <div
                                                            key={opt.id}
                                                            className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${opt.isCorrect
                                                                ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800"
                                                                : "bg-slate-50/60 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800"
                                                                }`}
                                                        >
                                                            <div className="flex items-start gap-2.5 min-w-0">
                                                                <span
                                                                    className={`h-6 w-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 ${opt.isCorrect
                                                                        ? "bg-emerald-600 text-white"
                                                                        : "bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                                                                        }`}
                                                                >
                                                                    {opt.label}
                                                                </span>
                                                                <div className="min-w-0 text-slate-800 dark:text-slate-100">
                                                                    <RichContent html={opt.body} />
                                                                    {opt.imageUrl && (
                                                                        <img
                                                                            src={resolvePortalAssetUrl(opt.imageUrl)!}
                                                                            alt={`Option ${opt.label}`}
                                                                            className="mt-2 max-h-36 rounded-lg border border-slate-200 dark:border-slate-700"
                                                                        />
                                                                    )}
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-col items-end shrink-0 gap-1">
                                                                {opt.isCorrect && (
                                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                                                                        <CheckCircle2 className="w-3 h-3" /> Answer Key
                                                                    </span>
                                                                )}
                                                                {stats.totalSubmissions > 0 && (
                                                                    <span className="text-[10px] font-bold text-slate-500">
                                                                        {opt.selectedCount} picked ({opt.selectedPct}%)
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {/* TAB 2: RESULTS ANALYTICS & STATISTICAL BREAKDOWN */}
                        {inspectorTab === "analytics" && (
                            <div className="space-y-6">
                                {/* 6 Descriptive Statistics Cards */}
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                            Scripts Submitted
                                        </p>
                                        <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
                                            {stats.totalSubmissions}
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {stats.gradedCount} graded • {stats.ungradedCount} pending
                                        </p>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-primary">
                                            Mean Score
                                        </p>
                                        <p className="text-2xl font-black text-primary mt-1">
                                            {stats.meanPercentage}%
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {stats.meanScore} / {ex.totalScore} marks
                                        </p>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                                            Median &amp; Std Dev
                                        </p>
                                        <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
                                            {stats.medianPercentage}%
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            σ = ±{stats.stdDevPercentage}% spread
                                        </p>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                                            Pass Rate
                                        </p>
                                        <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                                            {stats.passRate}%
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {stats.passCount} Pass / {stats.failCount} Fail (≥{stats.passMark}%)
                                        </p>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">
                                            Score Range
                                        </p>
                                        <p className="text-xl font-black text-slate-900 dark:text-slate-100 mt-1">
                                            {stats.lowestPercentage}% – {stats.highestPercentage}%
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            Raw: {stats.lowestScore} to {stats.highestScore}
                                        </p>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-purple-400">
                                            Submission Mode
                                        </p>
                                        <p className="font-bold text-slate-800 dark:text-slate-100 mt-1.5">
                                            Normal: {stats.normalCount} • Timeout: {stats.timeoutCount}
                                        </p>
                                        <p className="text-[11px] text-slate-500 mt-1">
                                            App Exit: {stats.appExitCount} • Rejected: {stats.rejectedCount}
                                        </p>
                                    </div>
                                </div>

                                {/* Grade Distribution + Per-Arm Comparison */}
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 shadow-sm">
                                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
                                            <TrendingUp className="w-4 h-4 text-primary" /> Grade Distribution Breakdown
                                        </h3>
                                        <div className="space-y-3.5">
                                            {(stats.gradeBands || []).map((b: any) => (
                                                <div key={b.band}>
                                                    <div className="flex items-center justify-between text-xs mb-1">
                                                        <span className="font-bold text-slate-800 dark:text-slate-100">
                                                            {b.band}{" "}
                                                            <span className="text-slate-400 font-medium">
                                                                ({b.remark})
                                                            </span>
                                                        </span>
                                                        <span className="font-black text-slate-900 dark:text-slate-100">
                                                            {b.count} student{b.count !== 1 ? "s" : ""} ({b.share}%)
                                                        </span>
                                                    </div>
                                                    <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                        <div
                                                            className={`h-full rounded-full transition-all ${bandBarColorClass(
                                                                b.color
                                                            )}`}
                                                            style={{ width: `${Math.min(100, b.share)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 shadow-sm">
                                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
                                            <Layers className="w-4 h-4 text-primary" /> Performance by Class Arm
                                        </h3>
                                        {(stats.armBreakdown || []).length === 0 ? (
                                            <p className="text-xs text-slate-400 py-8 text-center">
                                                No graded scripts available yet to compare arms.
                                            </p>
                                        ) : (
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-left text-xs">
                                                    <thead>
                                                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                            <th className="py-2.5">Arm</th>
                                                            <th className="py-2.5 text-center">Graded</th>
                                                            <th className="py-2.5 text-center">Mean %</th>
                                                            <th className="py-2.5 text-center">Pass Rate</th>
                                                            <th className="py-2.5 text-right">Range</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                        {stats.armBreakdown.map((arm: any) => (
                                                            <tr key={arm.armName}>
                                                                <td className="py-3 font-black text-slate-800 dark:text-slate-100">
                                                                    {arm.armName}
                                                                </td>
                                                                <td className="py-3 text-center font-bold text-slate-600 dark:text-slate-300">
                                                                    {arm.count}
                                                                </td>
                                                                <td className="py-3 text-center font-black text-primary">
                                                                    {arm.meanPercentage}%
                                                                </td>
                                                                <td className="py-3 text-center">
                                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 font-bold text-[11px]">
                                                                        {arm.passRate}%
                                                                    </span>
                                                                </td>
                                                                <td className="py-3 text-right font-semibold text-slate-500">
                                                                    {arm.lowestPercentage}% – {arm.highestPercentage}%
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Item-by-Item Question Facility & Distractor Analysis */}
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 shadow-sm">
                                    <div className="mb-4">
                                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
                                            Item-by-Item Question Facility &amp; Distractor Analysis
                                        </h3>
                                        <p className="text-xs text-slate-500 mt-0.5">
                                            Identifies which questions students mastered vs struggled with across submitted scripts.
                                        </p>
                                    </div>
                                    {questions.length === 0 ? (
                                        <p className="text-xs text-slate-400 text-center py-6">
                                            No questions authored.
                                        </p>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs">
                                                <thead>
                                                    <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                        <th className="py-2.5 pr-3">Q#</th>
                                                        <th className="py-2.5 pr-3">Type</th>
                                                        <th className="py-2.5 pr-3 text-center">Marks</th>
                                                        <th className="py-2.5 pr-3 text-center">Attempted</th>
                                                        <th className="py-2.5 pr-3 text-center">Correct</th>
                                                        <th className="py-2.5 pr-3 text-center">Wrong / Skipped</th>
                                                        <th className="py-2.5 pr-3 text-center">Facility %</th>
                                                        <th className="py-2.5 pr-3 text-center">Difficulty</th>
                                                        <th className="py-2.5">Option Distractor Split</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                    {questions.map((q) => (
                                                        <tr
                                                            key={q.id}
                                                            className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40"
                                                        >
                                                            <td className="py-3 pr-3 font-black text-slate-900 dark:text-slate-100">
                                                                Q{q.number}
                                                            </td>
                                                            <td className="py-3 pr-3 font-bold text-slate-600 dark:text-slate-300">
                                                                {q.questionType}
                                                            </td>
                                                            <td className="py-3 pr-3 text-center font-semibold">
                                                                {q.scoreValue}
                                                            </td>
                                                            <td className="py-3 pr-3 text-center font-bold">
                                                                {q.attemptsCount}
                                                            </td>
                                                            <td className="py-3 pr-3 text-center font-bold text-emerald-600 dark:text-emerald-400">
                                                                {q.questionType === "PRACTICAL" ? "—" : q.correctCount}
                                                            </td>
                                                            <td className="py-3 pr-3 text-center text-slate-500">
                                                                {q.questionType === "PRACTICAL"
                                                                    ? `${q.unansweredCount} skipped`
                                                                    : `${q.incorrectCount} / ${q.unansweredCount}`}
                                                            </td>
                                                            <td className="py-3 pr-3 text-center font-black text-primary">
                                                                {q.facilityRate !== null ? `${q.facilityRate}%` : "—"}
                                                            </td>
                                                            <td className="py-3 pr-3 text-center">
                                                                <span
                                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${difficultyBadgeClasses(
                                                                        q.difficulty
                                                                    )}`}
                                                                >
                                                                    {q.difficulty}
                                                                </span>
                                                            </td>
                                                            <td className="py-3">
                                                                <div className="flex flex-wrap gap-1">
                                                                    {(q.options || []).map((opt: any) => (
                                                                        <span
                                                                            key={opt.id}
                                                                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${opt.isCorrect
                                                                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                                                                                : "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700"
                                                                                }`}
                                                                        >
                                                                            {opt.label}: {opt.selectedPct}%
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>

                                {/* Candidate Results Ledger */}
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] shadow-sm overflow-hidden">
                                    <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
                                                Candidate Scripts &amp; Results ({filteredSubmissions.length})
                                            </h3>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                Inspect full candidate responses, objective accuracy, practical answers, and uploaded deliverables.
                                            </p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {armOptions.length > 1 && (
                                                <select
                                                    value={armFilter}
                                                    onChange={(e) => setArmFilter(e.target.value)}
                                                    className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold"
                                                >
                                                    <option value="ALL">All Class Arms</option>
                                                    {armOptions.map((a) => (
                                                        <option key={a} value={a}>
                                                            {a}
                                                        </option>
                                                    ))}
                                                </select>
                                            )}
                                            <div className="relative w-56">
                                                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                                <input
                                                    value={studentSearch}
                                                    onChange={(e) => setStudentSearch(e.target.value)}
                                                    placeholder="Search student or adm no..."
                                                    className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {filteredSubmissions.length === 0 ? (
                                        <p className="p-10 text-center text-slate-400 font-semibold">
                                            No candidate submissions match this filter.
                                        </p>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs">
                                                <thead>
                                                    <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-500">
                                                        <th className="py-3 px-4">#</th>
                                                        <th className="py-3 px-4">Candidate</th>
                                                        <th className="py-3 px-4">Arm</th>
                                                        <th className="py-3 px-4 text-center">Score</th>
                                                        <th className="py-3 px-4 text-center">%</th>
                                                        <th className="py-3 px-4 text-center">Grade</th>
                                                        <th className="py-3 px-4">Mode / Status</th>
                                                        <th className="py-3 px-4 text-right">Script</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                    {filteredSubmissions.map((sub, idx) => (
                                                        <tr
                                                            key={sub.id}
                                                            className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                                                        >
                                                            <td className="py-3 px-4 font-bold text-slate-500">
                                                                {idx + 1}
                                                            </td>
                                                            <td className="py-3 px-4">
                                                                <p className="font-black text-slate-900 dark:text-slate-100">
                                                                    {sub.student?.lastName}, {sub.student?.firstName}
                                                                </p>
                                                                <p className="text-[10px] font-mono text-slate-500">
                                                                    {sub.student?.admissionNumber}
                                                                </p>
                                                            </td>
                                                            <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-300">
                                                                {sub.student?.armName}
                                                            </td>
                                                            <td className="py-3 px-4 text-center font-bold">
                                                                {sub.score !== null ? `${sub.score} / ${ex.totalScore}` : "Pending"}
                                                            </td>
                                                            <td className="py-3 px-4 text-center">
                                                                {sub.percentage !== null ? (
                                                                    <span
                                                                        className={`px-2 py-0.5 rounded-full font-black text-[11px] ${sub.percentage >= stats.passMark
                                                                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                                            : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                                                            }`}
                                                                    >
                                                                        {sub.percentage}%
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-slate-400">Pending</span>
                                                                )}
                                                            </td>
                                                            <td className="py-3 px-4 text-center font-black">
                                                                {sub.grade}
                                                            </td>
                                                            <td className="py-3 px-4">
                                                                <div className="flex flex-wrap items-center gap-1">
                                                                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold">
                                                                        {sub.submissionMethod}
                                                                    </span>
                                                                    {sub.rejectionReason && (
                                                                        <span
                                                                            title={sub.rejectionReason}
                                                                            className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 text-[10px] font-bold"
                                                                        >
                                                                            Rejected: {sub.rejectionReason}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="py-3 px-4 text-right">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => void openStudentScript(sub)}
                                                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5 text-primary" /> Script
                                                                </button>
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
                    </>
                )}

                {/* Export Exam Paper Modal (True Printable/PDF Examination Paper w/ KaTeX & Images) */}
                {ex && (
                    <ExportExamPaperModal
                        open={showExportPaperModal}
                        exam={{
                            ...ex,
                            subject: { name: ex.subjectName },
                            class: { name: ex.className },
                        }}
                        questionsOverride={questions}
                        onClose={() => setShowExportPaperModal(false)}
                        onToast={onToast}
                    />
                )}

                {/* Read-Only Student Script Modal */}
                {inspectingSub && (
                    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
                        <div className="bg-white dark:bg-[#090f24] rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
                            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-amber-300">
                                        <Lock className="w-3 h-3" /> Read-Only Candidate Script
                                    </div>
                                    <h3 className="text-base font-black mt-0.5">
                                        {inspectingSub.student?.lastName}, {inspectingSub.student?.firstName} (
                                        {inspectingSub.student?.admissionNumber})
                                    </h3>
                                    <p className="text-xs text-slate-300">
                                        Score: {inspectingSub.score ?? "Pending"} / {ex?.totalScore ?? 100} •{" "}
                                        {inspectingSub.percentage !== null
                                            ? `${inspectingSub.percentage}%`
                                            : "Awaiting Grading"}{" "}
                                        • Grade {inspectingSub.grade}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setInspectingSub(null)}
                                    className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
                                {scriptLoading ? (
                                    <div className="py-16 flex flex-col items-center justify-center gap-3">
                                        <Loader2 className="w-7 h-7 animate-spin text-primary" />
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                            Loading candidate practical script &amp; attachments...
                                        </p>
                                    </div>
                                ) : (scriptCache[inspectingSub.id] || inspectingSub.answers || []).length ===
                                    0 ? (
                                    <p className="text-center text-sm text-slate-400 py-10">
                                        No individual item responses recorded on this submission.
                                    </p>
                                ) : (
                                    (scriptCache[inspectingSub.id] || inspectingSub.answers).map(
                                        (ans: any, i: number) => {
                                            const isPractical = isPracticalAnswerItem(ans);
                                            const parsed = isPractical
                                                ? parsePracticalOpenAnswer(ans.openAnswer)
                                                : null;

                                            return (
                                                <div
                                                    key={ans.id || i}
                                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-white dark:bg-slate-900/50"
                                                >
                                                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                className={`h-6 w-6 rounded-md flex items-center justify-center font-black text-xs ${isPractical
                                                                    ? "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300"
                                                                    : "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                                                                    }`}
                                                            >
                                                                {i + 1}
                                                            </span>
                                                            <span className="text-xs font-black uppercase bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md">
                                                                {isPractical ? `Task ${i + 1}` : `Question ${i + 1}`}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="text-[11px] font-bold text-slate-500 px-2.5 py-0.5 rounded-md border border-slate-200 dark:border-slate-700">
                                                                {ans.scoreValue} Marks
                                                            </span>
                                                            {!isPractical && (
                                                                <span
                                                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black ${ans.isCorrect
                                                                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                                                        : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                                                        }`}
                                                                >
                                                                    {ans.isCorrect ? (
                                                                        <>
                                                                            <CheckCircle2 className="w-3 h-3" /> Correct
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <XCircle className="w-3 h-3" /> Incorrect
                                                                        </>
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="text-slate-800 dark:text-slate-100">
                                                        <RichContent html={ans.questionBody} />
                                                    </div>

                                                    {isPractical ? (
                                                        <div className="space-y-2.5">
                                                            {ans.filePrompt && (
                                                                <p className="text-[11px] font-bold text-purple-600 dark:text-purple-400">
                                                                    Deliverable: {ans.filePrompt}
                                                                </p>
                                                            )}
                                                            {parsed?.word && (
                                                                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3">
                                                                    <RichContent html={parsed.word} />
                                                                </div>
                                                            )}
                                                            {parsed?.spreadsheetSheets && (
                                                                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 space-y-1">
                                                                    <p className="text-[10px] font-bold uppercase text-emerald-700 inline-flex items-center gap-1">
                                                                        <FileSpreadsheet className="w-3 h-3" /> Spreadsheet Workbook
                                                                    </p>
                                                                    {parsed.spreadsheetSheets.map((sh, sIdx) => (
                                                                        <div key={sIdx} className="text-[11px] font-mono">
                                                                            <strong>{sh.name}:</strong>{" "}
                                                                            {Object.entries(sh.cells || {})
                                                                                .slice(0, 12)
                                                                                .map(([k, v]) => `${k}=${v}`)
                                                                                .join(" | ")}
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            )}
                                                            {parsed?.slides && (
                                                                <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 p-3 space-y-1">
                                                                    <p className="text-[10px] font-bold uppercase text-amber-700 inline-flex items-center gap-1">
                                                                        <Presentation className="w-3 h-3" /> Slides ({parsed.slides.length})
                                                                    </p>
                                                                    {parsed.slides.map((sl, slIdx) => (
                                                                        <div
                                                                            key={slIdx}
                                                                            className="text-[11px] bg-white dark:bg-slate-950 p-2 rounded border"
                                                                        >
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
                                                                                    title:
                                                                                        ans.fileUploadName ||
                                                                                        "Practical Upload",
                                                                                    filename:
                                                                                        ans.fileUploadName ||
                                                                                        "attachment",
                                                                                    mimeType:
                                                                                        "application/octet-stream",
                                                                                },
                                                                                () =>
                                                                                    portalFetchBlob(
                                                                                        PORTAL_ENDPOINTS.CBT_ANSWER_DOWNLOAD(
                                                                                            ans.id,
                                                                                            true
                                                                                        ),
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
                                                                                    title:
                                                                                        ans.fileUploadName ||
                                                                                        "Practical Upload",
                                                                                    filename:
                                                                                        ans.fileUploadName ||
                                                                                        "attachment",
                                                                                    mimeType:
                                                                                        "application/octet-stream",
                                                                                },
                                                                                () =>
                                                                                    portalFetchBlob(
                                                                                        PORTAL_ENDPOINTS.CBT_ANSWER_DOWNLOAD(
                                                                                            ans.id,
                                                                                            false
                                                                                        ),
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
                                                    ) : (
                                                        <div
                                                            className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${ans.isCorrect
                                                                ? "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900"
                                                                : "bg-rose-50/40 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900"
                                                                }`}
                                                        >
                                                            <div>
                                                                <span className="font-black text-primary mr-2">
                                                                    {ans.selectedOptionLabel
                                                                        ? `Selected Option ${ans.selectedOptionLabel}:`
                                                                        : "No Option Selected"}
                                                                </span>
                                                                {ans.selectedOptionBody && (
                                                                    <RichContent
                                                                        html={ans.selectedOptionBody}
                                                                        className="inline"
                                                                    />
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        }
                                    )
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // ── HUB LIST VIEW ────────────────────────────────────────────────────────
    if (loading && exams.length === 0) {
        return <SectionSkeleton variant="cards" label="Loading Cross-Campus Exams & CBT Analytics" />;
    }

    if (errorMsg && exams.length === 0) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
            return (
                <OfflineColdNotice
                    title="Cross-Campus Exams Not Cached Offline Yet"
                    onRetry={() => void loadHub()}
                    isOnline={false}
                />
            );
        }
        return (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 p-8 text-center space-y-3 text-xs">
                <p className="font-bold text-rose-700 dark:text-rose-300">{errorMsg}</p>
                <button
                    type="button"
                    onClick={() => void loadHub()}
                    className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                >
                    <RefreshCw className="w-3.5 h-3.5" /> Retry
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 text-xs pb-12">
            {/* Executive Header + 6 KPIs */}
            <DirectorSectionHero
                badge="Executive Academic Oversight • Read-Only"
                badgeIcon={<MonitorCheck className="w-3.5 h-3.5" />}
                title="Cross-Campus Exams & CBT Analytics"
                subtitle={`Inspect every exam created across ${institutionName}'s campuses, audit complete question papers & answer keys, and review read-only statistical performance breakdowns.`}
                actions={
                    <>
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 text-xs font-bold">
                            <Lock className="w-3.5 h-3.5" /> Strict Read-Only Audit Mode
                        </span>
                        <button
                            type="button"
                            onClick={exportSummaryCsv}
                            className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm transition-colors"
                        >
                            <Download className="w-3.5 h-3.5" /> Export Summary CSV
                        </button>
                    </>
                }
            >
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                            Total Exams
                        </p>
                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">{kpis.totalExams}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{campuses.length} Campuses</p>
                    </div>
                    <div className="bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-800/40 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
                            Live / Published
                        </p>
                        <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
                            {kpis.activeOrPublished}
                        </p>
                        <p className="text-[11px] text-emerald-700/75 dark:text-slate-400 mt-0.5">Active windows</p>
                    </div>
                    <div className="bg-sky-50/60 dark:bg-sky-950/25 border border-sky-200/80 dark:border-sky-800/40 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-sky-700 dark:text-sky-300">
                            Question Bank
                        </p>
                        <p className="text-2xl font-black text-sky-700 dark:text-sky-300 mt-1">{kpis.totalQuestions}</p>
                        <p className="text-[11px] text-sky-700/75 dark:text-slate-400 mt-0.5">Authored items</p>
                    </div>
                    <div className="bg-purple-50/60 dark:bg-purple-950/25 border border-purple-200/80 dark:border-purple-800/40 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-purple-700 dark:text-purple-300">
                            Scripts Submitted
                        </p>
                        <p className="text-2xl font-black text-purple-700 dark:text-purple-300 mt-1">
                            {kpis.totalSubmissions}
                        </p>
                        <p className="text-[11px] text-purple-700/75 dark:text-slate-400 mt-0.5">Synced &amp; recorded</p>
                    </div>
                    <div className="bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/40 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-amber-700 dark:text-amber-300">
                            Group Mean Score
                        </p>
                        <p className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-1">{kpis.overallMeanPct}%</p>
                        <p className="text-[11px] text-amber-700/75 dark:text-slate-400 mt-0.5">Graded exams avg</p>
                    </div>
                    <div className="bg-indigo-50/60 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-800/40 rounded-2xl p-3.5">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-700 dark:text-indigo-300">
                            Overall Pass Rate
                        </p>
                        <p className="text-2xl font-black text-indigo-700 dark:text-indigo-200 mt-1">
                            {kpis.overallPassRate}%
                        </p>
                        <p className="text-[11px] text-indigo-700/75 dark:text-slate-400 mt-0.5">Across graded scripts</p>
                    </div>
                </div>
            </DirectorSectionHero>

            {/* Campus Statistical Comparison Cards */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-primary" /> Campus CBT Statistical Comparison
                    </h3>
                    {selectedCampus !== "ALL" && (
                        <button
                            type="button"
                            onClick={() => setSelectedCampus("ALL")}
                            className="text-xs font-bold text-primary hover:underline"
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
                                className={`text-left rounded-2xl border p-5 transition-all bg-white dark:bg-[#090f24] shadow-sm hover:shadow-md ${isSelected
                                    ? "border-primary ring-2 ring-primary/20"
                                    : "border-slate-200 dark:border-slate-800 hover:border-primary/40"
                                    }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-primary">
                                            Campus Branch
                                        </span>
                                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100 mt-0.5">
                                            {c.campusName}
                                        </h4>
                                    </div>
                                    <span className="px-2.5 py-1 rounded-full text-[11px] font-black bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                        {c.totalExams} Exam{c.totalExams !== 1 ? "s" : ""}
                                    </span>
                                </div>
                                <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                                            Questions
                                        </p>
                                        <p className="text-sm font-black text-slate-800 dark:text-slate-100">
                                            {c.totalQuestions}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                                            Scripts
                                        </p>
                                        <p className="text-sm font-black text-slate-800 dark:text-slate-100">
                                            {c.totalSubmissions}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Mean</p>
                                        <p className="text-sm font-black text-primary">
                                            {c.meanPercentage}%
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">
                                            Pass Rate
                                        </p>
                                        <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                                            {c.passRate}%
                                        </p>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Filter Bar */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 mr-1">
                        <Filter className="w-3.5 h-3.5" /> Filters:
                    </div>
                    {periodOptions.length > 0 && (
                        <select
                            value={selectedPeriod}
                            onChange={(e) => setSelectedPeriod(e.target.value)}
                            aria-label="Academic period filter"
                            className="h-9 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-indigo-50/70 dark:bg-indigo-950/50 text-indigo-900 dark:text-indigo-200 px-3 text-xs font-bold"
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
                        className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold"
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
                        className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold"
                    >
                        <option value="ALL">All Assessment Types</option>
                        <option value="CBT">CBT (Objective / Auto-Graded)</option>
                        <option value="CBP">CBP (Practical / Theory)</option>
                        <option value="CBE">CBE (Hybrid CBT + Practical)</option>
                    </select>

                    <select
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold"
                    >
                        <option value="ALL">All Statuses</option>
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="PUBLISHED">PUBLISHED</option>
                        <option value="CLOSED">CLOSED</option>
                        <option value="DRAFT">DRAFT</option>
                    </select>
                </div>

                <div className="relative w-full lg:w-80">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search exam title, subject, class, teacher..."
                        className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                    />
                </div>
            </div>

            {/* Examination Ledger Table */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                    <h3 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                        Campus Examination Papers &amp; Performance Ledger
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                        Showing {filteredExams.length} of {exams.length} examination{exams.length !== 1 ? "s" : ""}
                    </p>
                </div>

                {filteredExams.length === 0 ? (
                    <div className="p-14 text-center">
                        <FileQuestion className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                        <p className="text-slate-700 dark:text-slate-200 font-bold">
                            No examinations match your current filters
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                            Try selecting &ldquo;All Campuses&rdquo; or clearing your search query.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-500">
                                    <th className="py-3.5 px-4">Campus &amp; Exam</th>
                                    <th className="py-3.5 px-4">Subject &amp; Class</th>
                                    <th className="py-3.5 px-4">Examiner / Creator</th>
                                    <th className="py-3.5 px-4 text-center">Paper Specs</th>
                                    <th className="py-3.5 px-4 text-center">Submissions</th>
                                    <th className="py-3.5 px-4 text-center">Performance</th>
                                    <th className="py-3.5 px-4 text-right">Read-Only Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                {filteredExams.map((ex) => (
                                    <tr
                                        key={ex.id}
                                        className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                                    >
                                        <td className="py-4 px-4">
                                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-[10px]">
                                                    <Building2 className="w-2.5 h-2.5 text-primary" />
                                                    {ex.campusName}
                                                </span>
                                                <span
                                                    className={`px-2 py-0.5 rounded-md border font-black text-[10px] ${categoryBadgeClasses(
                                                        ex.category
                                                    )}`}
                                                >
                                                    {ex.category}
                                                </span>
                                                {(() => {
                                                    const st = resolveDirectorExamStatusBadge(ex);
                                                    return (
                                                        <span
                                                            className={`px-2 py-0.5 rounded-md border font-black text-[10px] ${st.cls}`}
                                                        >
                                                            {st.label}
                                                        </span>
                                                    );
                                                })()}
                                            </div>
                                            <p className="font-black text-slate-900 dark:text-slate-100 text-sm">
                                                {ex.title}
                                            </p>
                                            <p className="text-[11px] text-slate-400 mt-0.5">
                                                Created {new Date(ex.createdAt).toLocaleDateString()}
                                                {ex.startAt
                                                    ? ` • Window: ${new Date(ex.startAt).toLocaleString()}`
                                                    : ""}
                                            </p>
                                        </td>

                                        <td className="py-4 px-4">
                                            <UniPortTargetAudienceCell
                                                assessmentTitle={ex.title}
                                                subjectName={ex.subjectName}
                                                category={ex.category}
                                                classNameLabel={ex.className}
                                                explicitTargetArmsLabel={ex.targetArmsLabel}
                                                submissionsCount={ex.submissionsCount}
                                                onManage={() => void openInspector(ex.id, "questions")}
                                                onViewResults={() => void openInspector(ex.id, "analytics")}
                                            />
                                        </td>

                                        <td className="py-4 px-4">
                                            <p className="font-bold text-slate-800 dark:text-slate-100">
                                                {ex.creatorName}
                                            </p>
                                            <p className="text-[11px] text-slate-400 truncate max-w-[180px]">
                                                {ex.creatorEmail}
                                            </p>
                                        </td>

                                        <td className="py-4 px-4 text-center">
                                            <div className="inline-flex flex-col items-center">
                                                <span className="font-black text-slate-900 dark:text-slate-100">
                                                    {ex.questionCount} Qs • {ex.totalScore} Marks
                                                </span>
                                                <span className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                                                    <Clock className="w-3 h-3" /> {ex.duration}m • Pass {ex.passMark}%
                                                </span>
                                                {(ex.mcqCount > 0 || ex.practicalCount > 0) && (
                                                    <span className="text-[10px] text-slate-400 mt-0.5">
                                                        {ex.mcqCount} MCQ / {ex.practicalCount} Theory
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        <td className="py-4 px-4 text-center">
                                            <span className="inline-flex items-center gap-1 font-black text-slate-900 dark:text-slate-100 text-sm">
                                                <Users className="w-3.5 h-3.5 text-slate-400" />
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
                                                    <span className="font-black text-primary text-sm">
                                                        {ex.avgPercentage}% Mean
                                                    </span>
                                                    <span
                                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 ${ex.passRate >= 60
                                                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                            : ex.passRate >= 40
                                                                ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                                                                : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                                            }`}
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
                                                <button
                                                    type="button"
                                                    onClick={() => void openInspector(ex.id, "questions")}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition-colors"
                                                >
                                                    <Eye className="w-3.5 h-3.5 text-primary" />
                                                    Questions ({ex.questionCount})
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => void openInspector(ex.id, "analytics")}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:opacity-90 text-white font-bold text-xs transition-colors shadow-sm"
                                                >
                                                    <BarChart3 className="w-3.5 h-3.5" />
                                                    Results &amp; Stats
                                                </button>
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
