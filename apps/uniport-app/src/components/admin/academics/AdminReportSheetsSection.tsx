import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Award,
    CheckCircle2,
    Download,
    Eye,
    EyeOff,
    FileText,
    GraduationCap,
    Loader2,
    RefreshCw,
    Search,
    Users,
} from "lucide-react";
import {
    buildCompiledExportRecord,
    computeCohortReportStats,
    formatOrdinal,
    getGradeBadgeClasses,
    getRankBadgeClasses,
} from "../../../lib/academicsUtils";
import type { PortalSessionState } from "../../../lib/auth";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../../lib/config";
import { uniportSyncEngine } from "../../../lib/offlineSync";
import {
    persistPortalSnapshot,
    portalFetch,
    portalFetchBlob,
    portalFetchWithVault,
} from "../../../lib/portalApi";
import { subscribeVaultReconcile } from "../../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import { getInitials } from "../../../lib/staffUtils";
import type { DocumentViewerItem } from "../../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../../RichFilePreviewCanvas";
import { ReportSheetPreviewModal } from "../../shared/ReportSheetPreviewModal";
import { OfflineColdNotice, SectionSkeleton } from "../../shared/SectionSkeleton";

interface AdminReportSheetsSectionProps {
    session: PortalSessionState;
    data: any;
    campusId?: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onNavigateSection?: (tabId: string) => void;
    onToast: (msg: string) => void;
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

    const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;

    const applySheetPayload = useCallback((res: any) => {
        setSheetPayload(res);
        const nextMap: Record<string, boolean> = {};
        for (const sr of res?.students || []) {
            if (sr?.student?.id) {
                nextMap[sr.student.id] = Boolean(sr.isPublished);
            }
        }
        setPublishMap(nextMap);
    }, []);

    const loadReportSheets = useCallback(
        async (
            targetSessionId = sessionId,
            targetTermId = termId,
            targetClassId = classId,
            targetArmId = armId
        ) => {
            if (!targetSessionId || !targetTermId || !targetClassId) return;
            const cacheKey = `report_sheets:${targetSessionId}:${targetTermId}:${targetClassId}:${targetArmId || "ALL"}`;
            setLoading(true);
            setLoadError(null);
            try {
                const res = await portalFetchWithVault<any>(
                    adminScope,
                    cacheKey,
                    ENDPOINTS.ADMIN_REPORT_SHEETS_STUDENTS(
                        targetClassId,
                        targetArmId === "ALL" ? null : targetArmId,
                        targetTermId,
                        targetSessionId,
                        campusId
                    ),
                    { token: session.token, campusId },
                    (fresh) => applySheetPayload(fresh)
                );
                applySheetPayload(res.data);
                setPreviewIndex(null);
            } catch (e: any) {
                setLoadError(e?.message || "Failed to compile report sheets.");
                if (typeof navigator === "undefined" || navigator.onLine !== false) {
                    onToast(e?.message || "Failed to load report sheets.");
                }
            } finally {
                setLoading(false);
            }
        },
        [adminScope, applySheetPayload, sessionId, termId, classId, armId, campusId, session.token, onToast]
    );

    // Initial load when defaults become available
    useEffect(() => {
        if (!sheetPayload && !loading && sessionId && termId && classId) {
            void loadReportSheets(sessionId, termId, classId, armId);
        }
    }, [sheetPayload, loading, sessionId, termId, classId, armId, loadReportSheets]);

    useEffect(() => {
        return subscribeVaultReconcile(() => {
            if (sessionId && termId && classId) {
                void loadReportSheets(sessionId, termId, classId, armId);
            }
        });
    }, [armId, classId, loadReportSheets, sessionId, termId]);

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

    const handleToggleStudentPublish = async (studentId: string, nextPublished: boolean) => {
        if (!termId || !sessionId) return;
        setToggleStudentId(studentId);
        const prevVal = Boolean(publishMap[studentId]);
        setPublishMap((m) => ({ ...m, [studentId]: nextPublished }));
        const cacheKey = `report_sheets:${sessionId}:${termId}:${classId}:${armId || "ALL"}`;
        if (sheetPayload) {
            const updatedPayload = {
                ...sheetPayload,
                students: (sheetPayload.students || []).map((sr: any) =>
                    sr?.student?.id === studentId ? { ...sr, isPublished: nextPublished } : sr
                ),
            };
            setSheetPayload(updatedPayload);
            void persistPortalSnapshot(adminScope, cacheKey, updatedPayload);
        }

        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        try {
            if (offlineNow) {
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || null,
                    action: "REPORT_PUBLISH_TOGGLE",
                    label: nextPublished ? "Publish report card" : "Withhold report card",
                    payload: { studentId, termId, sessionId, isPublished: nextPublished },
                    token: session.token,
                    snapshotPatches: [{ scope: adminScope, key: cacheKey }],
                });
                onToast(
                    nextPublished
                        ? "Report card published offline & queued for sync."
                        : "Report card withheld offline & queued for sync."
                );
            } else {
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
            }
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
        const targetSet = new Set(targets);
        const cacheKey = `report_sheets:${sessionId}:${termId}:${classId}:${armId || "ALL"}`;
        if (sheetPayload) {
            const updatedPayload = {
                ...sheetPayload,
                students: (sheetPayload.students || []).map((sr: any) =>
                    targetSet.has(sr?.student?.id) ? { ...sr, isPublished: nextPublished } : sr
                ),
            };
            setSheetPayload(updatedPayload);
            void persistPortalSnapshot(adminScope, cacheKey, updatedPayload);
        }
        setPublishMap((prev) => {
            const next = { ...prev };
            for (const id of targets) next[id] = nextPublished;
            return next;
        });

        const offlineNow = typeof navigator !== "undefined" && navigator.onLine === false;
        try {
            if (offlineNow) {
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || null,
                    action: "REPORT_BULK_PUBLISH_TOGGLE",
                    label: `${nextPublished ? "Publish" : "Withhold"} ${targets.length} report(s)`,
                    payload: { studentIds: targets, termId, sessionId, isPublished: nextPublished },
                    token: session.token,
                    snapshotPatches: [{ scope: adminScope, key: cacheKey }],
                });
                onToast(
                    nextPublished
                        ? `Published ${targets.length} report(s) offline & queued for sync.`
                        : `Withheld ${targets.length} report(s) offline & queued for sync.`
                );
            } else {
                await postAdmin({
                    action: "BULK_TOGGLE_STUDENT_REPORTS",
                    studentIds: targets,
                    termId,
                    sessionId,
                    isPublished: nextPublished,
                });
                onToast(
                    nextPublished
                        ? `Published ${targets.length} report card${targets.length === 1 ? "" : "s"}.`
                        : `Withheld ${targets.length} report card${targets.length === 1 ? "" : "s"}.`
                );
            }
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
            {loading && !sheetPayload ? (
                <SectionSkeleton variant="matrix" label="Compiling student report sheets" />
            ) : loadError && !sheetPayload ? (
                typeof navigator !== "undefined" && !navigator.onLine ? (
                    <OfflineColdNotice
                        title="Report Cards Cohort Not Cached Offline Yet"
                        onRetry={() => void loadReportSheets()}
                        isOnline={false}
                    />
                ) : (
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
                )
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
            <ReportSheetPreviewModal
                records={filteredStudents}
                currentIndex={previewIndex}
                onIndexChange={setPreviewIndex}
                sheetPayload={sheetPayload}
                fallbackSchool={data?.school}
                showRanking={showRanking}
                publishAction={{
                    isPublished: previewIsPublished,
                    busy: Boolean(previewStudentId && toggleStudentId === previewStudentId),
                    onTogglePublish: (studentId, nextPublished) =>
                        void handleToggleStudentPublish(studentId, nextPublished),
                }}
                onExportPdf={(record) => {
                    const fullName = [record.student?.lastName, record.student?.firstName]
                        .filter(Boolean)
                        .join(" ");
                    handleExportBatchPdf(
                        [record],
                        `Report Card — ${fullName}`,
                        `${(fullName || "Student").replace(/\s+/g, "_")}_Report_Card.pdf`
                    );
                }}
            />
        </div>
    );
}

