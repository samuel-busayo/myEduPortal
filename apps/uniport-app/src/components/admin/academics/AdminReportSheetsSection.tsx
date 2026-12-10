import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Award,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Download,
    Eye,
    EyeOff,
    FileText,
    GraduationCap,
    Loader2,
    RefreshCw,
    Search,
    Users,
    X,
    ZoomIn,
    ZoomOut,
} from "lucide-react";
import {
    computeCohortReportStats,
    formatOrdinal,
} from "../../../lib/academicsUtils";
import type { PortalSessionState } from "../../../lib/auth";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../../lib/config";
import { portalFetch, portalFetchBlob } from "../../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import { formatDateDdMmmYyyy, getInitials } from "../../../lib/staffUtils";
import type { DocumentViewerItem } from "../../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../../RichFilePreviewCanvas";

interface AdminReportSheetsSectionProps {
    session: PortalSessionState;
    data: any;
    campusId?: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onNavigateSection?: (tabId: string) => void;
    onToast: (msg: string) => void;
}

const PSYCHOMOTOR_LABELS = [
    { key: "psyNeatness", label: "Neatness" },
    { key: "psyHandwriting", label: "Handwriting" },
    { key: "psySports", label: "Sports & Games" },
    { key: "psyCreativity", label: "Creativity" },
    { key: "psyPoliteness", label: "Politeness" },
    { key: "psyPunctuality", label: "Punctuality" },
    { key: "psyVerbalFluency", label: "Speech Fluency" },
];

const AFFECTIVE_LABELS = [
    { key: "affAttentiveness", label: "Attentiveness" },
    { key: "affHonesty", label: "Honesty" },
    { key: "affCooperation", label: "Cooperation" },
    { key: "affPerseverance", label: "Perseverance" },
];

function getGradeBadgeClasses(grade?: string | null): string {
    const g = String(grade || "").trim().toUpperCase();
    if (g.startsWith("A")) {
        return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800";
    }
    if (g.startsWith("B")) {
        return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800";
    }
    if (g.startsWith("C")) {
        return "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/30 dark:text-violet-300 dark:border-violet-800";
    }
    if (g.startsWith("D") || g.startsWith("E")) {
        return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-800";
    }
    if (g.startsWith("F")) {
        return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-800";
    }
    return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
}

function getRankBadgeClasses(pos?: number | null): string {
    if (pos === 1) return "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700";
    if (pos === 2) return "bg-slate-200 text-slate-800 border-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:border-slate-600";
    if (pos === 3) return "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-700";
    return "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700";
}

function buildCompiledExportRecord(sr: any, payload: any) {
    return {
        ...sr,
        school: payload?.school,
        term: payload?.term,
        session: payload?.session,
        gradingRules: payload?.gradingRules || [],
        promotionThreshold: payload?.promotionThreshold ?? 40,
    };
}

export function AdminReportSheetsSection({
    session,
    data,
    campusId,
    postAdmin,
    onOpenDocument,
    onNavigateSection,
    onToast,
}: AdminReportSheetsSectionProps) {
    const sessions: any[] = data?.sessions || [];
    const allClasses: any[] = data?.classes || [];
    const activeClasses = useMemo(
        () => allClasses.filter((c) => c.status !== "INACTIVE"),
        [allClasses]
    );
    const displayClasses = activeClasses.length > 0 ? activeClasses : allClasses;

    const [sessionId, setSessionId] = useState<string>(
        data?.selectedSessionId || sessions[0]?.id || ""
    );
    const selectedSession = useMemo(
        () => sessions.find((s) => s.id === sessionId) || sessions[0] || null,
        [sessions, sessionId]
    );
    const termsForSession: any[] = selectedSession?.terms || [];

    const [termId, setTermId] = useState<string>(
        data?.selectedTermId || termsForSession[0]?.id || ""
    );
    const [classId, setClassId] = useState<string>(displayClasses[0]?.id || "");
    const [armId, setArmId] = useState<string>("ALL");

    const selectedClass = useMemo(
        () => allClasses.find((c) => c.id === classId) || null,
        [allClasses, classId]
    );
    const armsForClass: any[] = selectedClass?.arms || [];

    // Keep term & class coherent when session or bootstrap data changes
    useEffect(() => {
        if (!sessionId && sessions[0]?.id) {
            setSessionId(sessions[0].id);
        }
    }, [sessionId, sessions]);

    useEffect(() => {
        if (termsForSession.length > 0 && !termsForSession.some((t) => t.id === termId)) {
            setTermId(termsForSession[0].id);
        }
    }, [termsForSession, termId]);

    useEffect(() => {
        if (!classId && displayClasses[0]?.id) {
            setClassId(displayClasses[0].id);
        }
    }, [classId, displayClasses]);

    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [sheetPayload, setSheetPayload] = useState<any | null>(null);
    const [publishMap, setPublishMap] = useState<Record<string, boolean>>({});
    const [toggleStudentId, setToggleStudentId] = useState<string | null>(null);
    const [bulkBusy, setBulkBusy] = useState(false);

    // Filtering & sorting
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "PUBLISHED" | "WITHHELD">("ALL");
    const [sortMode, setSortMode] = useState<"POSITION" | "NAME">("POSITION");

    // Interactive Preview Modal
    const [previewIndex, setPreviewIndex] = useState<number | null>(null);
    const [previewZoom, setPreviewZoom] = useState<number>(1);

    const loadReportSheets = useCallback(
        async (
            targetSessionId = sessionId,
            targetTermId = termId,
            targetClassId = classId,
            targetArmId = armId
        ) => {
            if (!targetSessionId || !targetTermId || !targetClassId) return;
            setLoading(true);
            setLoadError(null);
            try {
                const res = await portalFetch<any>(
                    ENDPOINTS.ADMIN_REPORT_SHEETS_STUDENTS(
                        targetClassId,
                        targetArmId === "ALL" ? null : targetArmId,
                        targetTermId,
                        targetSessionId,
                        campusId
                    ),
                    { token: session.token, campusId }
                );
                setSheetPayload(res);
                const nextMap: Record<string, boolean> = {};
                for (const sr of res?.students || []) {
                    if (sr?.student?.id) {
                        nextMap[sr.student.id] = Boolean(sr.isPublished);
                    }
                }
                setPublishMap(nextMap);
                setPreviewIndex(null);
            } catch (e: any) {
                setLoadError(e?.message || "Failed to compile report sheets.");
                onToast(e?.message || "Failed to load report sheets.");
            } finally {
                setLoading(false);
            }
        },
        [sessionId, termId, classId, armId, campusId, session.token, onToast]
    );

    // Initial load when defaults become available
    useEffect(() => {
        if (!sheetPayload && !loading && sessionId && termId && classId) {
            void loadReportSheets(sessionId, termId, classId, armId);
        }
    }, [sheetPayload, loading, sessionId, termId, classId, armId, loadReportSheets]);

    const compiledStudents: any[] = sheetPayload?.students || [];
    const isThirdTerm = Boolean(sheetPayload?.term?.isThirdTerm);
    const showRanking = data?.reportSettings?.showRanking !== false;
    const stats = useMemo(
        () => computeCohortReportStats(compiledStudents, publishMap),
        [compiledStudents, publishMap]
    );

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const filtered = compiledStudents.filter((sr) => {
            const stId = sr.student?.id;
            const isPub = Boolean(publishMap[stId]);
            if (statusFilter === "PUBLISHED" && !isPub) return false;
            if (statusFilter === "WITHHELD" && isPub) return false;
            if (q) {
                const hay = [
                    sr.student?.firstName,
                    sr.student?.lastName,
                    sr.student?.middleName,
                    sr.student?.admissionNumber,
                    sr.student?.classArmName,
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        return [...filtered].sort((a, b) => {
            if (sortMode === "POSITION") {
                const pa = a.summary?.classPosition ?? Number.MAX_SAFE_INTEGER;
                const pb = b.summary?.classPosition ?? Number.MAX_SAFE_INTEGER;
                if (pa !== pb) return pa - pb;
            }
            const nameA = `${a.student?.lastName || ""} ${a.student?.firstName || ""}`.trim();
            const nameB = `${b.student?.lastName || ""} ${b.student?.firstName || ""}`.trim();
            return nameA.localeCompare(nameB);
        });
    }, [compiledStudents, publishMap, statusFilter, searchQuery, sortMode]);

    // Keyboard navigation in preview modal
    useEffect(() => {
        if (previewIndex === null) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setPreviewIndex(null);
            } else if (e.key === "ArrowLeft") {
                setPreviewIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev));
            } else if (e.key === "ArrowRight") {
                setPreviewIndex((prev) =>
                    prev !== null && prev < filteredStudents.length - 1 ? prev + 1 : prev
                );
            }
        };
        window.addEventListener("keydown", handleKey);
        return () => window.removeEventListener("keydown", handleKey);
    }, [previewIndex, filteredStudents.length]);

    const handleToggleStudentPublish = async (studentId: string, nextPublished: boolean) => {
        if (!termId || !sessionId) return;
        setToggleStudentId(studentId);
        const prevVal = Boolean(publishMap[studentId]);
        setPublishMap((m) => ({ ...m, [studentId]: nextPublished }));
        try {
            await portalFetch(PORTAL_ENDPOINTS.REPORT_STUDENT_TOGGLE(), {
                method: "POST",
                token: session.token,
                campusId,
                body: JSON.stringify({
                    studentId,
                    termId,
                    sessionId,
                    isPublished: nextPublished,
                    campusId,
                }),
            });
            onToast(
                nextPublished
                    ? "Report card published to student & parent portal."
                    : "Report card withheld from portal."
            );
        } catch (e: any) {
            setPublishMap((m) => ({ ...m, [studentId]: prevVal }));
            onToast(e?.message || "Failed to update publish status.");
        } finally {
            setToggleStudentId(null);
        }
    };

    const handleBulkPublish = async (nextPublished: boolean) => {
        const targets = (filteredStudents.length > 0 ? filteredStudents : compiledStudents)
            .map((sr) => sr.student?.id)
            .filter(Boolean);
        if (targets.length === 0 || !termId || !sessionId) return;

        setBulkBusy(true);
        try {
            await postAdmin({
                action: "BULK_TOGGLE_STUDENT_REPORTS",
                studentIds: targets,
                termId,
                sessionId,
                isPublished: nextPublished,
            });
            setPublishMap((prev) => {
                const next = { ...prev };
                for (const id of targets) next[id] = nextPublished;
                return next;
            });
            onToast(
                nextPublished
                    ? `Published ${targets.length} report card${targets.length === 1 ? "" : "s"}.`
                    : `Withheld ${targets.length} report card${targets.length === 1 ? "" : "s"}.`
            );
        } catch (e: any) {
            onToast(e?.message || "Failed to run bulk publish update.");
        } finally {
            setBulkBusy(false);
        }
    };

    const handleExportBatchPdf = (records: any[], title: string, filename: string) => {
        if (!sheetPayload || records.length === 0) {
            onToast("No report cards available to export.");
            return;
        }
        const compiled = records.map((sr) => buildCompiledExportRecord(sr, sheetPayload));
        armNextPreviewAutoSave();
        onOpenDocument(
            {
                title,
                filename,
                mimeType: "application/pdf",
            },
            async () =>
                portalFetchBlob(ENDPOINTS.EXPORT_REPORT_PDF(), {
                    method: "POST",
                    token: session.token,
                    body: JSON.stringify({ reports: compiled, filename }),
                })
        );
    };

    const previewRecord =
        previewIndex !== null && filteredStudents[previewIndex]
            ? filteredStudents[previewIndex]
            : null;
    const previewStudentId = previewRecord?.student?.id;
    const previewIsPublished = Boolean(previewStudentId && publishMap[previewStudentId]);
    const previewSchool = sheetPayload?.school || data?.school || {};
    const previewLogoUrl = resolvePortalAssetUrl(previewSchool?.logoUrl);

    return (
        <div className="space-y-5 text-xs">
            {/* Hero Banner */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-extrabold uppercase tracking-wider">
                        <FileText className="w-3 h-3" /> Academic Result Engine
                    </div>
                    <h2 className="text-lg font-black text-slate-900 dark:text-slate-100">
                        Student Report Cards
                    </h2>
                    <p className="text-slate-500 max-w-2xl">
                        Compile termly and 3rd-term cumulative report sheets, inspect cohort metrics, toggle student &amp; parent portal visibility, and batch-export A4 PDF booklets.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {onNavigateSection && (
                        <button
                            type="button"
                            onClick={() => onNavigateSection("reports_grading")}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            Grading &amp; Masthead →
                        </button>
                    )}
                    <button
                        type="button"
                        disabled={loading || !sessionId || !termId || !classId}
                        onClick={() => void loadReportSheets()}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                        Refresh Cohort
                    </button>
                    <button
                        type="button"
                        disabled={loading || compiledStudents.length === 0}
                        onClick={() =>
                            handleExportBatchPdf(
                                filteredStudents.length > 0 ? filteredStudents : compiledStudents,
                                `Batch Report Cards — ${selectedClass?.name || "Cohort"}`,
                                `${(selectedClass?.name || "Class").replace(/\s+/g, "_")}_${(sheetPayload?.term?.name || "Term").replace(/\s+/g, "_")}_Reports.pdf`
                            )
                        }
                        className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                        <Download className="w-3.5 h-3.5" />
                        Export Cohort PDF ({filteredStudents.length || compiledStudents.length})
                    </button>
                </div>
            </div>

            {/* Cohort Selectors & Quick Class Pills */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <label className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Session</span>
                        <select
                            value={sessionId}
                            onChange={(e) => setSessionId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            {sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name} {s.isActive ? "(Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Term</span>
                        <select
                            value={termId}
                            onChange={(e) => setTermId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            {termsForSession.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} {t.isActive ? "(Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Class</span>
                        <select
                            value={classId}
                            onChange={(e) => {
                                setClassId(e.target.value);
                                setArmId("ALL");
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            {allClasses.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Arm</span>
                        <select
                            value={armId}
                            onChange={(e) => setArmId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            <option value="ALL">All Arms</option>
                            {armsForClass.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <div className="flex items-end">
                        <button
                            type="button"
                            disabled={loading || !sessionId || !termId || !classId}
                            onClick={() => void loadReportSheets()}
                            className="w-full px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            Load Report Cards
                        </button>
                    </div>
                </div>

                {displayClasses.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-[10px] font-bold uppercase text-slate-400 mr-1">
                            Quick Class Jump:
                        </span>
                        {displayClasses.map((c) => {
                            const active = c.id === classId;
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => {
                                        setClassId(c.id);
                                        setArmId("ALL");
                                        void loadReportSheets(sessionId, termId, c.id, "ALL");
                                    }}
                                    className={`px-2.5 py-1 rounded-lg font-bold transition ${
                                        active
                                            ? "bg-primary text-white"
                                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                                    }`}
                                >
                                    {c.name}
                                    {typeof c._count?.students === "number" ? ` (${c._count.students})` : ""}
                                </button>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* 4 Cohort KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-bold uppercase">Cohort Headcount</span>
                        <Users className="w-4 h-4 text-primary" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">{stats.total}</p>
                    <p className="text-[11px] text-slate-500">
                        {stats.publishedCount} published · {stats.unpublishedCount} withheld
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-bold uppercase">Cohort Mean Avg</span>
                        <Award className="w-4 h-4 text-secondary" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {stats.mean.toFixed(1)}%
                    </p>
                    <p className="text-[11px] text-slate-500">
                        Range: {stats.minPct.toFixed(1)}% – {stats.maxPct.toFixed(1)}%
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-bold uppercase">Pass Rate (&ge;50%)</span>
                        <GraduationCap className="w-4 h-4 text-emerald-500" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {stats.passRate}%
                    </p>
                    <p className="text-[11px] text-slate-500">
                        {stats.passCount} of {stats.total} passed
                        {isThirdTerm ? ` · ${stats.promotedCount} promoted` : ""}
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                        <span className="text-[10px] font-bold uppercase">Portal Status</span>
                        <CheckCircle2 className="w-4 h-4 text-primary" />
                    </div>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {stats.publishedCount}/{stats.total}
                    </p>
                    <p className="text-[11px] text-slate-500">
                        {stats.allPublished
                            ? "All cohort cards visible to families"
                            : "Some results withheld"}
                    </p>
                </div>
            </div>

            {/* Filter, Sort & Bulk Toolbar */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                    <div className="relative flex-1 min-w-[200px] max-w-xs">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search student, admission no, arm..."
                            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                        />
                    </div>
                    <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
                        {(
                            [
                                { id: "ALL", label: `All (${stats.total})` },
                                { id: "PUBLISHED", label: `Published (${stats.publishedCount})` },
                                { id: "WITHHELD", label: `Withheld (${stats.unpublishedCount})` },
                            ] as const
                        ).map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setStatusFilter(tab.id)}
                                className={`px-2.5 py-1 rounded-lg font-bold transition ${
                                    statusFilter === tab.id
                                        ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                                        : "text-slate-500"
                                }`}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                    <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
                        <button
                            type="button"
                            onClick={() => setSortMode("POSITION")}
                            className={`px-2.5 py-1 rounded-lg font-bold ${
                                sortMode === "POSITION"
                                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                                    : "text-slate-500"
                            }`}
                        >
                            By Position
                        </button>
                        <button
                            type="button"
                            onClick={() => setSortMode("NAME")}
                            className={`px-2.5 py-1 rounded-lg font-bold ${
                                sortMode === "NAME"
                                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                                    : "text-slate-500"
                            }`}
                        >
                            A–Z
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={bulkBusy || compiledStudents.length === 0}
                        onClick={() => void handleBulkPublish(true)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                        {bulkBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Eye className="w-3.5 h-3.5" />}
                        Publish All Shown
                    </button>
                    <button
                        type="button"
                        disabled={bulkBusy || compiledStudents.length === 0}
                        onClick={() => void handleBulkPublish(false)}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                    >
                        <EyeOff className="w-3.5 h-3.5" /> Withhold All Shown
                    </button>
                </div>
            </div>

            {/* Cohort Table */}
            {loading ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] py-16 flex flex-col items-center justify-center gap-2 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span>Compiling student report sheets...</span>
                </div>
            ) : loadError ? (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 p-6 text-center space-y-2">
                    <p className="font-bold text-rose-700 dark:text-rose-300">{loadError}</p>
                    <button
                        type="button"
                        onClick={() => void loadReportSheets()}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white font-bold"
                    >
                        Retry Compilation
                    </button>
                </div>
            ) : filteredStudents.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center space-y-2 text-slate-500">
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                        No compiled student report sheets match this view.
                    </p>
                    <p>Select a class &amp; term above and click &ldquo;Load Report Cards&rdquo; or clear search filters.</p>
                </div>
            ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto shadow-sm">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[10px] font-extrabold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                                <th className="p-3">Pos</th>
                                <th className="p-3">Student</th>
                                <th className="p-3">Subjects</th>
                                <th className="p-3">Avg / Total</th>
                                <th className="p-3">Grade</th>
                                {isThirdTerm && <th className="p-3">Standing</th>}
                                <th className="p-3">Portal Status</th>
                                <th className="p-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                            {filteredStudents.map((sr, idx) => {
                                const st = sr.student || {};
                                const fullName = [st.lastName, st.firstName, st.middleName]
                                    .filter(Boolean)
                                    .join(" ");
                                const photoUrl = resolvePortalAssetUrl(st.passportPhoto);
                                const isPub = Boolean(publishMap[st.id]);
                                const pos = sr.summary?.classPosition;
                                const grade = isThirdTerm
                                    ? sr.summary?.annualGrade || sr.summary?.grade
                                    : sr.summary?.grade;

                                return (
                                    <tr
                                        key={st.id || idx}
                                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition"
                                    >
                                        <td className="p-3">
                                            <span
                                                className={`inline-flex px-2 py-0.5 rounded-lg border font-black ${getRankBadgeClasses(pos)}`}
                                            >
                                                {showRanking ? formatOrdinal(pos) : "—"}
                                            </span>
                                        </td>
                                        <td className="p-3">
                                            <div className="flex items-center gap-2.5">
                                                {photoUrl ? (
                                                    <img
                                                        src={photoUrl}
                                                        alt={fullName}
                                                        className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                                                    />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-black flex items-center justify-center shrink-0">
                                                        {getInitials(fullName || "ST")}
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="font-bold text-slate-900 dark:text-slate-100">
                                                        {fullName}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500">
                                                        {st.admissionNumber}
                                                        {st.classArmName ? ` · Arm ${st.classArmName}` : ""}
                                                        {st.gender ? ` · ${st.gender}` : ""}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-3 font-semibold text-slate-700 dark:text-slate-300">
                                            {(sr.subjectScores || []).length} subjects
                                        </td>
                                        <td className="p-3">
                                            <p className="font-black text-slate-900 dark:text-slate-100">
                                                {Number(sr.summary?.percentage ?? 0).toFixed(1)}%
                                            </p>
                                            <p className="text-[10px] text-slate-500">
                                                {isThirdTerm && sr.summary?.annualAverage !== undefined
                                                    ? `Annual: ${Number(sr.summary.annualAverage).toFixed(1)}%`
                                                    : `${sr.summary?.totalObtained ?? 0} / ${sr.summary?.totalObtainable ?? 0}`}
                                            </p>
                                        </td>
                                        <td className="p-3">
                                            <span
                                                className={`inline-flex px-2 py-0.5 rounded-lg border font-black ${getGradeBadgeClasses(grade)}`}
                                            >
                                                {grade || "—"}
                                            </span>
                                        </td>
                                        {isThirdTerm && (
                                            <td className="p-3">
                                                {sr.summary?.isPromoted ? (
                                                    <span className="inline-flex px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 font-extrabold text-[10px]">
                                                        PROMOTED
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex px-2 py-0.5 rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300 font-extrabold text-[10px]">
                                                        RETAINED
                                                    </span>
                                                )}
                                            </td>
                                        )}
                                        <td className="p-3">
                                            <button
                                                type="button"
                                                disabled={toggleStudentId === st.id}
                                                onClick={() => void handleToggleStudentPublish(st.id, !isPub)}
                                                className={`px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1 transition ${
                                                    isPub
                                                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                                                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                                }`}
                                            >
                                                {toggleStudentId === st.id ? (
                                                    <Loader2 className="w-3 h-3 animate-spin" />
                                                ) : isPub ? (
                                                    <Eye className="w-3 h-3" />
                                                ) : (
                                                    <EyeOff className="w-3 h-3" />
                                                )}
                                                {isPub ? "Published" : "Withheld"}
                                            </button>
                                        </td>
                                        <td className="p-3">
                                            <div className="flex items-center justify-end gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewIndex(idx)}
                                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                                                >
                                                    <Eye className="w-3.5 h-3.5" /> Preview
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleExportBatchPdf(
                                                            [sr],
                                                            `Report Card — ${fullName}`,
                                                            `${(fullName || "Student").replace(/\s+/g, "_")}_Report_Card.pdf`
                                                        )
                                                    }
                                                    className="px-2.5 py-1.5 rounded-lg bg-primary text-white font-bold inline-flex items-center gap-1"
                                                >
                                                    <Download className="w-3.5 h-3.5" /> PDF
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

            {/* Interactive Nigerian Report Sheet Preview Modal */}
            {previewRecord && (
                <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col p-3 sm:p-5">
                    {/* Top Action Header */}
                    <div className="max-w-5xl w-full mx-auto rounded-t-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-lg">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                disabled={previewIndex === null || previewIndex <= 0}
                                onClick={() => setPreviewIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                                title="Previous Student (Left Arrow)"
                            >
                                <ChevronLeft className="w-4 h-4" />
                            </button>
                            <span className="font-bold text-slate-700 dark:text-slate-200">
                                Student {(previewIndex ?? 0) + 1} of {filteredStudents.length}
                            </span>
                            <button
                                type="button"
                                disabled={
                                    previewIndex === null || previewIndex >= filteredStudents.length - 1
                                }
                                onClick={() =>
                                    setPreviewIndex((i) =>
                                        i !== null && i < filteredStudents.length - 1 ? i + 1 : i
                                    )
                                }
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                                title="Next Student (Right Arrow)"
                            >
                                <ChevronRight className="w-4 h-4" />
                            </button>
                            <div className="hidden sm:flex items-center gap-1 ml-2 pl-2 border-l border-slate-200 dark:border-slate-700">
                                <button
                                    type="button"
                                    onClick={() => setPreviewZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(1))))}
                                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                                    title="Zoom Out"
                                >
                                    <ZoomOut className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-[11px] font-bold w-11 text-center">
                                    {Math.round(previewZoom * 100)}%
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setPreviewZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(1))))}
                                    className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                                    title="Zoom In"
                                >
                                    <ZoomIn className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {previewStudentId && (
                                <button
                                    type="button"
                                    disabled={toggleStudentId === previewStudentId}
                                    onClick={() =>
                                        void handleToggleStudentPublish(previewStudentId, !previewIsPublished)
                                    }
                                    className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 ${
                                        previewIsPublished
                                            ? "bg-emerald-600 text-white"
                                            : "bg-amber-500 text-white"
                                    }`}
                                >
                                    {previewIsPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                                    {previewIsPublished ? "Published" : "Publish Now"}
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    const fullName = [
                                        previewRecord.student?.lastName,
                                        previewRecord.student?.firstName,
                                    ]
                                        .filter(Boolean)
                                        .join(" ");
                                    handleExportBatchPdf(
                                        [previewRecord],
                                        `Report Card — ${fullName}`,
                                        `${(fullName || "Student").replace(/\s+/g, "_")}_Report_Card.pdf`
                                    );
                                }}
                                className="px-3.5 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                            >
                                <Download className="w-3.5 h-3.5" /> Export PDF
                            </button>
                            <button
                                type="button"
                                onClick={() => setPreviewIndex(null)}
                                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>

                    {/* Printable A4 Sheet Canvas */}
                    <div className="max-w-5xl w-full mx-auto flex-1 overflow-auto bg-slate-200 dark:bg-slate-950 p-4 rounded-b-2xl border-x border-b border-slate-200 dark:border-slate-700">
                        <div
                            style={{
                                transform: `scale(${previewZoom})`,
                                transformOrigin: "top center",
                            }}
                            className="mx-auto max-w-[820px] bg-white text-slate-900 rounded-xl shadow-xl border border-slate-200 p-6 space-y-4"
                        >
                            {/* Masthead */}
                            <div
                                className="flex items-center justify-between gap-4 pb-4 border-b-2"
                                style={{ borderColor: previewSchool.themePrimary || "#1e3a5f" }}
                            >
                                <div className="flex items-center gap-3.5">
                                    {previewLogoUrl ? (
                                        <img
                                            src={previewLogoUrl}
                                            alt={previewSchool.name || "School Logo"}
                                            className="w-16 h-16 object-contain rounded-lg border border-slate-200 p-1 bg-white shrink-0"
                                        />
                                    ) : (
                                        <div
                                            className="w-16 h-16 rounded-lg flex items-center justify-center text-white font-black text-lg shrink-0"
                                            style={{ backgroundColor: previewSchool.themePrimary || "#1e3a5f" }}
                                        >
                                            {getInitials(previewSchool.name || "SCH")}
                                        </div>
                                    )}
                                    <div className="space-y-0.5">
                                        <h3
                                            className="text-lg font-black uppercase tracking-tight"
                                            style={{ color: previewSchool.themePrimary || "#1e3a5f" }}
                                        >
                                            {previewSchool.name || "School Report Sheet"}
                                        </h3>
                                        {previewSchool.slogan && (
                                            <p
                                                className="text-[11px] font-bold italic"
                                                style={{ color: previewSchool.themeSecondary || "#8b6914" }}
                                            >
                                                &ldquo;{previewSchool.slogan}&rdquo;
                                            </p>
                                        )}
                                        <p className="text-[11px] text-slate-600">
                                            {[previewSchool.address, previewSchool.telephone, previewSchool.email]
                                                .filter(Boolean)
                                                .join(" · ")}
                                        </p>
                                    </div>
                                </div>
                                <div className="text-right shrink-0 space-y-1">
                                    <span
                                        className="inline-block px-3 py-1 rounded-md text-white font-black text-[10px] uppercase tracking-wider"
                                        style={{ backgroundColor: previewSchool.themePrimary || "#1e3a5f" }}
                                    >
                                        {sheetPayload?.term?.name || "Term"} Report
                                    </span>
                                    <p className="text-[11px] font-bold text-slate-700">
                                        {sheetPayload?.session?.name || ""} Session
                                    </p>
                                    {previewSchool.nextTermDate && (
                                        <p className="text-[10px] text-slate-500">
                                            Next Term: <strong>{previewSchool.nextTermDate}</strong>
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Student Biodata & Attendance (Strictly Times Present/Absent/School Open) */}
                            <div className="grid sm:grid-cols-3 gap-3 bg-slate-50 rounded-xl p-3 border border-slate-200">
                                <div className="sm:col-span-2 flex items-center gap-3">
                                    {resolvePortalAssetUrl(previewRecord.student?.passportPhoto) ? (
                                        <img
                                            src={resolvePortalAssetUrl(previewRecord.student?.passportPhoto)!}
                                            alt="Passport"
                                            className="w-14 h-14 rounded-lg object-cover border border-slate-300 shrink-0"
                                        />
                                    ) : (
                                        <div className="w-14 h-14 rounded-lg bg-slate-200 text-slate-600 font-black flex items-center justify-center shrink-0">
                                            {getInitials(
                                                `${previewRecord.student?.firstName || ""} ${previewRecord.student?.lastName || ""}`
                                            )}
                                        </div>
                                    )}
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[11px]">
                                        <p className="col-span-2 font-black text-sm text-slate-900">
                                            {[
                                                previewRecord.student?.lastName,
                                                previewRecord.student?.firstName,
                                                previewRecord.student?.middleName,
                                            ]
                                                .filter(Boolean)
                                                .join(" ")}
                                        </p>
                                        <p>
                                            <span className="text-slate-500">Adm No:</span>{" "}
                                            <strong>{previewRecord.student?.admissionNumber}</strong>
                                        </p>
                                        <p>
                                            <span className="text-slate-500">Class:</span>{" "}
                                            <strong>
                                                {previewRecord.student?.className}{" "}
                                                {previewRecord.student?.classArmName || ""}
                                            </strong>
                                        </p>
                                        <p>
                                            <span className="text-slate-500">Gender:</span>{" "}
                                            <strong>{previewRecord.student?.gender || "—"}</strong>
                                        </p>
                                        <p>
                                            <span className="text-slate-500">DOB:</span>{" "}
                                            <strong>
                                                {previewRecord.student?.dateOfBirth
                                                    ? formatDateDdMmmYyyy(previewRecord.student.dateOfBirth)
                                                    : "—"}
                                            </strong>
                                        </p>
                                    </div>
                                </div>

                                <div className="bg-white rounded-lg border border-slate-200 p-2.5 flex flex-col justify-center space-y-1 text-[11px]">
                                    <p className="text-[10px] font-extrabold uppercase text-slate-400">
                                        Attendance Record
                                    </p>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">School Opened:</span>
                                        <strong>{previewRecord.attendance?.daysOpened ?? 0}</strong>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Times Present:</span>
                                        <strong className="text-emerald-700">
                                            {previewRecord.attendance?.daysPresent ?? "—"}
                                        </strong>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">Times Absent:</span>
                                        <strong className="text-rose-700">
                                            {previewRecord.attendance?.daysAbsent ?? "—"}
                                        </strong>
                                    </div>
                                </div>
                            </div>

                            {/* Term / Annual Performance Summary Strip */}
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                                    <span className="text-[10px] font-bold uppercase text-slate-500">Score Total</span>
                                    <p className="font-black text-sm text-slate-900">
                                        {previewRecord.summary?.totalObtained ?? 0} /{" "}
                                        {previewRecord.summary?.totalObtainable ?? 0}
                                    </p>
                                </div>
                                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                                    <span className="text-[10px] font-bold uppercase text-slate-500">Term Average</span>
                                    <p className="font-black text-sm text-slate-900">
                                        {Number(previewRecord.summary?.percentage ?? 0).toFixed(1)}%
                                    </p>
                                </div>
                                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                                    <span className="text-[10px] font-bold uppercase text-slate-500">Overall Grade</span>
                                    <p className="font-black text-sm text-slate-900">
                                        {isThirdTerm
                                            ? previewRecord.summary?.annualGrade || previewRecord.summary?.grade
                                            : previewRecord.summary?.grade}
                                    </p>
                                </div>
                                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                                    <span className="text-[10px] font-bold uppercase text-slate-500">Class Position</span>
                                    <p className="font-black text-sm text-slate-900">
                                        {showRanking
                                            ? `${formatOrdinal(previewRecord.summary?.classPosition)} of ${previewRecord.summary?.classSize ?? 0}`
                                            : "Hidden"}
                                    </p>
                                </div>
                                {isThirdTerm ? (
                                    <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                                        <span className="text-[10px] font-bold uppercase text-slate-500">
                                            Annual Avg / Status
                                        </span>
                                        <p className="font-black text-sm text-slate-900">
                                            {Number(previewRecord.summary?.annualAverage ?? 0).toFixed(1)}% ·{" "}
                                            <span
                                                className={
                                                    previewRecord.summary?.isPromoted
                                                        ? "text-emerald-700"
                                                        : "text-rose-700"
                                                }
                                            >
                                                {previewRecord.summary?.isPromoted ? "PROMOTED" : "RETAINED"}
                                            </span>
                                        </p>
                                    </div>
                                ) : (
                                    <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                                        <span className="text-[10px] font-bold uppercase text-slate-500">Subjects</span>
                                        <p className="font-black text-sm text-slate-900">
                                            {(previewRecord.subjectScores || []).length}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {isThirdTerm && (
                                <div className="rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 flex flex-wrap gap-4 text-[11px] font-semibold text-blue-900">
                                    <span>
                                        1st Term Avg:{" "}
                                        <strong>
                                            {previewRecord.summary?.firstTermAverage !== null &&
                                            previewRecord.summary?.firstTermAverage !== undefined
                                                ? `${Number(previewRecord.summary.firstTermAverage).toFixed(1)}%`
                                                : "—"}
                                        </strong>
                                    </span>
                                    <span>
                                        2nd Term Avg:{" "}
                                        <strong>
                                            {previewRecord.summary?.secondTermAverage !== null &&
                                            previewRecord.summary?.secondTermAverage !== undefined
                                                ? `${Number(previewRecord.summary.secondTermAverage).toFixed(1)}%`
                                                : "—"}
                                        </strong>
                                    </span>
                                    <span>
                                        3rd Term Avg:{" "}
                                        <strong>
                                            {Number(previewRecord.summary?.thirdTermAverage ?? previewRecord.summary?.percentage ?? 0).toFixed(1)}%
                                        </strong>
                                    </span>
                                    <span>
                                        Cumulative Annual:{" "}
                                        <strong>
                                            {Number(previewRecord.summary?.annualAverage ?? 0).toFixed(1)}%
                                        </strong>
                                    </span>
                                </div>
                            )}

                            {/* Subject Scores Table */}
                            <div className="border border-slate-200 rounded-lg overflow-x-auto">
                                <table className="w-full text-[11px] text-left">
                                    <thead
                                        className="text-white uppercase text-[9px] font-bold"
                                        style={{ backgroundColor: previewSchool.themePrimary || "#1e3a5f" }}
                                    >
                                        <tr>
                                            <th className="p-2">Subject</th>
                                            <th className="p-2 text-center">CA</th>
                                            <th className="p-2 text-center">Exam</th>
                                            <th className="p-2 text-center">Total</th>
                                            {isThirdTerm && (
                                                <>
                                                    <th className="p-2 text-center">1st</th>
                                                    <th className="p-2 text-center">2nd</th>
                                                    <th className="p-2 text-center">Cum Avg</th>
                                                </>
                                            )}
                                            <th className="p-2 text-center">Cls Avg</th>
                                            <th className="p-2 text-center">Grade</th>
                                            <th className="p-2">Remark</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200">
                                        {(previewRecord.subjectScores || []).map((sc: any) => (
                                            <tr key={sc.subjectId} className="even:bg-slate-50/70">
                                                <td className="p-1.5 font-bold text-slate-900">
                                                    {sc.subjectName}
                                                </td>
                                                <td className="p-1.5 text-center">{sc.ca ?? "—"}</td>
                                                <td className="p-1.5 text-center">{sc.exam ?? "—"}</td>
                                                <td className="p-1.5 text-center font-black">{sc.total ?? "—"}</td>
                                                {isThirdTerm && (
                                                    <>
                                                        <td className="p-1.5 text-center">
                                                            {sc.firstTermTotal ?? "—"}
                                                        </td>
                                                        <td className="p-1.5 text-center">
                                                            {sc.secondTermTotal ?? "—"}
                                                        </td>
                                                        <td className="p-1.5 text-center font-bold">
                                                            {sc.cumulativeAverage !== null &&
                                                            sc.cumulativeAverage !== undefined
                                                                ? Number(sc.cumulativeAverage).toFixed(1)
                                                                : "—"}
                                                        </td>
                                                    </>
                                                )}
                                                <td className="p-1.5 text-center text-slate-600">
                                                    {sc.classAvg !== null && sc.classAvg !== undefined
                                                        ? Number(sc.classAvg).toFixed(1)
                                                        : "—"}
                                                </td>
                                                <td className="p-1.5 text-center font-black">
                                                    {isThirdTerm ? sc.cumulativeGrade || sc.grade : sc.grade}
                                                </td>
                                                <td className="p-1.5 text-slate-700">
                                                    {isThirdTerm ? sc.cumulativeRemark || sc.remark : sc.remark}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Behavioural Traits */}
                            <div className="grid sm:grid-cols-2 gap-3 text-[11px]">
                                <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                                    <p className="text-[10px] font-black uppercase text-slate-500">
                                        Affective Domain
                                    </p>
                                    {AFFECTIVE_LABELS.map((item) => (
                                        <div key={item.key} className="flex justify-between">
                                            <span className="text-slate-600">{item.label}</span>
                                            <strong>{previewRecord.affective?.[item.key] ?? "—"} / 5</strong>
                                        </div>
                                    ))}
                                </div>
                                <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                                    <p className="text-[10px] font-black uppercase text-slate-500">
                                        Psychomotor Skills
                                    </p>
                                    <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                                        {PSYCHOMOTOR_LABELS.map((item) => (
                                            <div key={item.key} className="flex justify-between">
                                                <span className="text-slate-600">{item.label}</span>
                                                <strong>{previewRecord.psychomotor?.[item.key] ?? "—"}</strong>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {/* Comments & Grading Key */}
                            <div className="rounded-lg border border-slate-200 p-3 space-y-2 text-[11px]">
                                <p>
                                    <span className="font-bold text-slate-600">Class Teacher&apos;s Remark:</span>{" "}
                                    {previewRecord.teacherComment || "No teacher comment entered yet."}
                                </p>
                                {(previewRecord.managementComments || []).map((mc: any, i: number) => (
                                    <div key={i} className="flex items-center justify-between gap-3 pt-1 border-t border-slate-100">
                                        <p>
                                            <span className="font-bold text-slate-600">{mc.name}:</span>{" "}
                                            {mc.content || "—"}
                                        </p>
                                        {mc.signatureUrl && (
                                            <img
                                                src={resolvePortalAssetUrl(mc.signatureUrl)!}
                                                alt={mc.commenterName || mc.name}
                                                className="h-7 object-contain shrink-0"
                                            />
                                        )}
                                    </div>
                                ))}
                                {(sheetPayload?.gradingRules || []).length > 0 && (
                                    <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1.5">
                                        <span className="font-bold text-slate-500 mr-1">Grading Key:</span>
                                        {sheetPayload.gradingRules.map((r: any, idx: number) => (
                                            <span
                                                key={idx}
                                                className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold"
                                            >
                                                {r.grade}: {r.minScore}–{r.maxScore}% ({r.remark})
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

