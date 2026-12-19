import { useCallback, useEffect, useMemo, useState } from "react";
import {
    BarChart3,
    BookMarked,
    Building2,
    Download,
    Eye,
    FileSpreadsheet,
    Globe,
    GlobeLock,
    Loader2,
    Lock,
    RefreshCw,
    Search,
    TrendingUp,
} from "lucide-react";
import {
    buildCompiledExportRecord,
    formatOrdinal,
    getGradeBadgeClasses,
    getRankBadgeClasses,
} from "../../lib/academicsUtils";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { computeDirectorReportCohortStats } from "../../lib/directorUtils";
import { portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { subscribeVaultReconcile } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { ReportSheetPreviewModal } from "../shared/ReportSheetPreviewModal";
import { OfflineColdNotice, SectionSkeleton } from "../shared/SectionSkeleton";
import { DirectorSectionHero } from "./DirectorSectionHero";

interface CampusOverview {
    campusId: string;
    campusName: string;
    status: string;
    activeSessionId: string | null;
    activeSessionName: string;
    activeTermId: string | null;
    activeTermName: string;
    promotionThreshold: number;
    totalStudents: number;
    totalClasses: number;
    publishedCount: number;
    unpublishedCount: number;
    publishRate: number;
    scoresRecorded: number;
    campusMeanScore: number;
    approvedClassReports: number;
}

interface CampusContextNode {
    id: string;
    campusName: string;
    status: string;
    promotionThreshold: number;
    activeSessionId: string | null;
    activeTermId: string | null;
    sessions: {
        id: string;
        name: string;
        isActive: boolean;
        terms: { id: string; name: string; isActive: boolean }[];
    }[];
    classes: {
        id: string;
        name: string;
        arms: { id: string; name: string }[];
    }[];
}

interface DirectorReportCardsSectionProps {
    session: PortalSessionState;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast: (msg: string) => void;
}

/**
 * Executive multi-campus Report Card Deep Analysis console mirroring Web `/director/report-cards`
 * with campus readiness overview cards, cohort KPIs, grade & subject analytics, A4 preview, and PDF export.
 */
export function DirectorReportCardsSection({
    session,
    onOpenDocument,
    onToast,
}: DirectorReportCardsSectionProps) {
    const [contextLoading, setContextLoading] = useState(true);
    const [contextError, setContextError] = useState<string | null>(null);
    const [institutionName, setInstitutionName] = useState("Institution");
    const [campusOverviews, setCampusOverviews] = useState<CampusOverview[]>([]);
    const [campuses, setCampuses] = useState<CampusContextNode[]>([]);

    const [selectedCampusId, setSelectedCampusId] = useState("");
    const [selectedSessionId, setSelectedSessionId] = useState("");
    const [selectedTermId, setSelectedTermId] = useState("");
    const [selectedClassId, setSelectedClassId] = useState("");
    const [selectedArmId, setSelectedArmId] = useState("");

    const [reportLoading, setReportLoading] = useState(false);
    const [reportData, setReportData] = useState<any | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [previewIndex, setPreviewIndex] = useState<number | null>(null);

    const directorScope = `director:${session.user.id}`;

    const applyContextPayload = useCallback(
        (res: any) => {
            if (!res) return;
            const list: CampusContextNode[] = res?.campuses || [];
            setInstitutionName(
                res?.institutionName || session.school?.groupName || session.school?.schoolName || "Institution"
            );
            setCampusOverviews(res?.campusOverviews || []);
            setCampuses(list);

            if (list.length > 0 && !selectedCampusId) {
                const first = list[0];
                const sessId = first.activeSessionId || first.sessions[0]?.id || "";
                const sess = first.sessions.find((s) => s.id === sessId);
                const termId = first.activeTermId || sess?.terms[0]?.id || "";
                const clsId = first.classes[0]?.id || "";
                setSelectedCampusId(first.id);
                setSelectedSessionId(sessId);
                setSelectedTermId(termId);
                setSelectedClassId(clsId);
                setSelectedArmId("");
            }
        },
        [selectedCampusId, session.school?.groupName, session.school?.schoolName]
    );

    const loadContext = useCallback(async () => {
        if (campuses.length === 0) setContextLoading(true);
        setContextError(null);
        try {
            const res = await portalFetchWithVault<any>(
                directorScope,
                "report_cards",
                PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "report_cards" }),
                { token: session.token },
                (fresh) => applyContextPayload(fresh)
            );
            applyContextPayload(res.data);
        } catch (err: any) {
            if (campuses.length === 0) {
                const msg = err?.message || "Failed to load report card context.";
                setContextError(msg);
                if (typeof navigator === "undefined" || navigator.onLine !== false) {
                    onToast(msg);
                }
            }
        } finally {
            setContextLoading(false);
        }
    }, [applyContextPayload, campuses.length, directorScope, onToast, session.token]);

    useEffect(() => {
        void loadContext();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const activeCampus = useMemo(
        () => campuses.find((c) => c.id === selectedCampusId) || campuses[0] || null,
        [campuses, selectedCampusId]
    );
    const activeSession = useMemo(
        () => activeCampus?.sessions.find((s) => s.id === selectedSessionId) || null,
        [activeCampus, selectedSessionId]
    );
    const availableTerms = activeSession?.terms || [];
    const activeClass = useMemo(
        () => activeCampus?.classes.find((c) => c.id === selectedClassId) || null,
        [activeCampus, selectedClassId]
    );
    const availableArms = activeClass?.arms || [];

    const fetchClassReports = useCallback(
        async (
            campusId = selectedCampusId,
            classId = selectedClassId,
            armId = selectedArmId,
            sessId = selectedSessionId,
            termId = selectedTermId
        ) => {
            if (!campusId || !classId || !sessId || !termId) return;
            setReportLoading(true);
            try {
                const cacheKey = `report_cards_students:${campusId}:${classId}:${armId || "ALL"}:${sessId}:${termId}`;
                const res = await portalFetchWithVault<any>(
                    directorScope,
                    cacheKey,
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({
                        view: "report_cards_students",
                        campusId,
                        classId,
                        classArmId: armId || null,
                        sessionId: sessId,
                        termId,
                    }),
                    { token: session.token },
                    (fresh) => setReportData(fresh)
                );
                setReportData(res.data);
                setPreviewIndex(null);
            } catch (err: any) {
                setReportData(null);
                if (typeof navigator === "undefined" || navigator.onLine !== false) {
                    onToast(err?.message || "Failed to compile campus report cards.");
                }
            } finally {
                setReportLoading(false);
            }
        },
        [
            directorScope,
            selectedCampusId,
            selectedClassId,
            selectedArmId,
            selectedSessionId,
            selectedTermId,
            session.token,
            onToast,
        ]
    );

    useEffect(() => {
        return subscribeVaultReconcile(() => {
            void loadContext();
            if (selectedCampusId && selectedClassId && selectedSessionId && selectedTermId) {
                void fetchClassReports();
            }
        });
    }, [fetchClassReports, loadContext, selectedCampusId, selectedClassId, selectedSessionId, selectedTermId]);

    useEffect(() => {
        if (selectedCampusId && selectedClassId && selectedSessionId && selectedTermId) {
            void fetchClassReports(
                selectedCampusId,
                selectedClassId,
                selectedArmId,
                selectedSessionId,
                selectedTermId
            );
        } else {
            setReportData(null);
        }
    }, [
        selectedCampusId,
        selectedClassId,
        selectedArmId,
        selectedSessionId,
        selectedTermId,
        fetchClassReports,
    ]);

    const handleSelectCampus = (campusId: string) => {
        const nextCampus = campuses.find((c) => c.id === campusId);
        if (!nextCampus) return;
        const sessId = nextCampus.activeSessionId || nextCampus.sessions[0]?.id || "";
        const sess = nextCampus.sessions.find((s) => s.id === sessId);
        const termId = nextCampus.activeTermId || sess?.terms[0]?.id || "";
        const clsId = nextCampus.classes[0]?.id || "";
        setSelectedCampusId(campusId);
        setSelectedSessionId(sessId);
        setSelectedTermId(termId);
        setSelectedClassId(clsId);
        setSelectedArmId("");
    };

    const handleSelectSession = (sessId: string) => {
        setSelectedSessionId(sessId);
        const sess = activeCampus?.sessions.find((s) => s.id === sessId);
        const defTerm = sess?.terms.find((t) => t.isActive) || sess?.terms[0];
        setSelectedTermId(defTerm?.id || "");
    };

    const handleSelectClass = (clsId: string) => {
        setSelectedClassId(clsId);
        setSelectedArmId("");
    };

    const filteredStudents = useMemo(() => {
        const list: any[] = reportData?.students || [];
        const q = searchQuery.trim().toLowerCase();
        if (!q) return list;
        return list.filter((sr) => {
            const hay = `${sr.student?.lastName || ""} ${sr.student?.firstName || ""} ${sr.student?.middleName || ""
                } ${sr.student?.admissionNumber || ""} ${sr.student?.classArmName || ""}`.toLowerCase();
            return hay.includes(q);
        });
    }, [reportData, searchQuery]);

    const classStats = useMemo(() => {
        if (!reportData?.students) return null;
        const threshold =
            reportData?.promotionThreshold ?? activeCampus?.promotionThreshold ?? 40;
        return computeDirectorReportCohortStats(reportData.students, threshold);
    }, [reportData, activeCampus]);

    const handleExportBatchPdf = (records: any[], title: string, filename: string) => {
        if (!reportData || records.length === 0) {
            onToast("No report cards available to export.");
            return;
        }
        const compiled = records.map((sr) => buildCompiledExportRecord(sr, reportData));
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

    if (contextLoading && campuses.length === 0) {
        return <SectionSkeleton variant="directory" label="Loading cross-campus report cards" />;
    }

    if (contextError && campuses.length === 0) {
        if (typeof navigator !== "undefined" && !navigator.onLine) {
            return (
                <OfflineColdNotice
                    title="Report Cards Context Not Cached Offline Yet"
                    onRetry={() => void loadContext()}
                    isOnline={false}
                />
            );
        }
        return (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 p-8 text-center space-y-3 text-xs">
                <p className="font-bold text-rose-700 dark:text-rose-300">{contextError}</p>
                <button
                    type="button"
                    onClick={() => void loadContext()}
                    className="px-4 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                >
                    <RefreshCw className="w-3.5 h-3.5" /> Retry
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-6 text-xs pb-12">
            {/* Executive Header */}
            <DirectorSectionHero
                badge="Multi-Campus Report Card Inspector"
                badgeIcon={<BookMarked className="w-3.5 h-3.5" />}
                title="Student Report Cards & Statistical Analysis"
                subtitle={`Audit individual student report cards, psychomotor & affective ratings, attendance, teacher/management remarks, and statistical class distributions across ${institutionName}.`}
                actions={
                    <>
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/40 text-amber-800 dark:text-amber-300 text-xs font-bold">
                            <Lock className="w-3.5 h-3.5" /> Read-Only Audit &amp; PDF Export
                        </span>
                        <button
                            type="button"
                            onClick={() => void loadContext()}
                            className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${contextLoading ? "animate-spin" : ""}`} />
                            Sync Campuses
                        </button>
                    </>
                }
            />

            {/* Cross-Campus Report Card Readiness Cards */}
            <div className="space-y-3">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-primary" /> Campus Report Card Publishing &amp; Mean Overview
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {campusOverviews.map((co) => {
                        const isSelected = co.campusId === selectedCampusId;
                        return (
                            <button
                                key={co.campusId}
                                type="button"
                                onClick={() => handleSelectCampus(co.campusId)}
                                className={`text-left rounded-2xl border p-5 transition-all bg-white dark:bg-[#090f24] shadow-sm hover:shadow-md ${isSelected
                                        ? "border-primary ring-2 ring-primary/20"
                                        : "border-slate-200 dark:border-slate-800 hover:border-primary/40"
                                    }`}
                            >
                                <div className="flex items-start justify-between gap-2">
                                    <div>
                                        <span className="text-[10px] font-black uppercase tracking-widest text-primary">
                                            {co.activeSessionName} • {co.activeTermName}
                                        </span>
                                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100 mt-0.5">
                                            {co.campusName}
                                        </h4>
                                    </div>
                                    <span
                                        className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${co.publishRate >= 80
                                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                : co.publishRate > 0
                                                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300"
                                                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                                            }`}
                                    >
                                        {co.publishRate}% Published
                                    </span>
                                </div>

                                <div className="grid grid-cols-4 gap-2 mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Students</p>
                                        <p className="text-sm font-black text-slate-800 dark:text-slate-100">
                                            {co.totalStudents}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Published</p>
                                        <p className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                                            {co.publishedCount}/{co.totalStudents}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Scores</p>
                                        <p className="text-sm font-black text-slate-800 dark:text-slate-100">
                                            {co.scoresRecorded}
                                        </p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Campus Mean</p>
                                        <p className="text-sm font-black text-primary">
                                            {co.campusMeanScore}%
                                        </p>
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Cohort Selector Bar */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Campus Branch
                        </label>
                        <select
                            value={selectedCampusId}
                            onChange={(e) => handleSelectCampus(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold text-slate-800 dark:text-slate-100"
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
                            Session
                        </label>
                        <select
                            value={selectedSessionId}
                            onChange={(e) => handleSelectSession(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold text-slate-800 dark:text-slate-100"
                        >
                            {(activeCampus?.sessions || []).map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name}
                                    {s.isActive ? " (Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Term
                        </label>
                        <select
                            value={selectedTermId}
                            onChange={(e) => setSelectedTermId(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold text-slate-800 dark:text-slate-100"
                        >
                            {availableTerms.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                    {t.isActive ? " (Active)" : ""}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">
                            Class
                        </label>
                        <select
                            value={selectedClassId}
                            onChange={(e) => handleSelectClass(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold text-slate-800 dark:text-slate-100"
                        >
                            {(activeCampus?.classes || []).map((cls) => (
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
                            value={selectedArmId}
                            onChange={(e) => setSelectedArmId(e.target.value)}
                            className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 text-xs font-bold text-slate-800 dark:text-slate-100"
                        >
                            <option value="">All Arms</option>
                            {availableArms.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <button
                        type="button"
                        disabled={
                            reportLoading ||
                            !selectedCampusId ||
                            !selectedClassId ||
                            !selectedSessionId ||
                            !selectedTermId
                        }
                        onClick={() => void fetchClassReports()}
                        className="h-10 rounded-xl font-black text-xs uppercase tracking-wider bg-primary text-white hover:opacity-90 disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
                    >
                        {reportLoading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" /> Loading...
                            </>
                        ) : (
                            "Load Reports"
                        )}
                    </button>
                </div>
            </div>

            {reportLoading && !reportData && (
                <SectionSkeleton variant="matrix" label="Compiling Report Cards" />
            )}

            {!reportLoading && !reportData && (
                <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-12 text-center space-y-2">
                    <FileSpreadsheet className="w-9 h-9 text-slate-300 mx-auto" />
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                        Select Campus, Session, Term &amp; Class
                    </p>
                    <p className="text-slate-500">
                        Choose an active cohort above to audit report sheets and cohort performance distribution.
                    </p>
                </div>
            )}

            {/* Deep Cohort Statistics & Report Cards Table */}
            {!reportLoading && reportData && classStats && (
                <div className="space-y-6">
                    {/* 6 Statistical KPIs */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                                Class Size
                            </p>
                            <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
                                {classStats.totalStudents}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {classStats.gradedCount} graded
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-primary">
                                Class Mean %
                            </p>
                            <p className="text-2xl font-black text-primary mt-1">
                                {classStats.meanPct}%
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Median {classStats.medianPct}% • σ ±{classStats.stdDevPct}%
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                                Pass / Promotion
                            </p>
                            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                                {classStats.passRate}%
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {classStats.passCount} Pass / {classStats.failCount} (&lt;{classStats.threshold}%)
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-amber-600 dark:text-amber-400">
                                Score Spread
                            </p>
                            <p className="text-xl font-black text-slate-900 dark:text-slate-100 mt-1">
                                {classStats.lowestPct}% – {classStats.highestPct}%
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Lowest to Highest
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-sky-600 dark:text-sky-400">
                                Published Status
                            </p>
                            <p className="text-2xl font-black text-sky-600 dark:text-sky-400 mt-1">
                                {classStats.publishRate}%
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {classStats.publishedCount}/{classStats.totalStudents} live to parents
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-purple-400">
                                Mean Attendance
                            </p>
                            <p className="text-2xl font-black text-purple-600 dark:text-purple-400 mt-1">
                                {classStats.avgAttendanceRate !== null
                                    ? `${classStats.avgAttendanceRate}%`
                                    : "—"}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Days present ratio
                            </p>
                        </div>
                    </div>

                    {/* Grade Breakdown & Report Card Subject Averages */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
                                <TrendingUp className="w-4 h-4 text-primary" /> Overall Report Card Grade Distribution
                            </h3>
                            {classStats.gradeBreakdown.length === 0 ? (
                                <p className="text-xs text-slate-400 py-8 text-center">
                                    No graded student summaries recorded yet.
                                </p>
                            ) : (
                                <div className="space-y-3">
                                    {classStats.gradeBreakdown.map((gb) => (
                                        <div key={gb.grade}>
                                            <div className="flex items-center justify-between text-xs mb-1">
                                                <span className="font-black text-slate-800 dark:text-slate-100">
                                                    Grade {gb.grade}
                                                </span>
                                                <span className="font-bold text-slate-600 dark:text-slate-400">
                                                    {gb.count} student{gb.count !== 1 ? "s" : ""} ({gb.share}%)
                                                </span>
                                            </div>
                                            <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-primary rounded-full transition-all"
                                                    style={{ width: `${Math.min(100, gb.share)}%` }}
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2 mb-4">
                                <BarChart3 className="w-4 h-4 text-primary" /> Report Card Subject Averages
                            </h3>
                            {classStats.subjectSummaries.length === 0 ? (
                                <p className="text-xs text-slate-400 py-8 text-center">
                                    No subject scores recorded for this term yet.
                                </p>
                            ) : (
                                <div className="max-h-60 overflow-y-auto pr-1">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                <th className="py-2">Subject</th>
                                                <th className="py-2 text-center">Graded</th>
                                                <th className="py-2 text-center">Mean</th>
                                                <th className="py-2 text-center">Range</th>
                                                <th className="py-2 text-right">Pass %</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {classStats.subjectSummaries.map((sub) => (
                                                <tr key={sub.id}>
                                                    <td className="py-2.5 font-bold text-slate-800 dark:text-slate-100">
                                                        {sub.name}
                                                    </td>
                                                    <td className="py-2.5 text-center text-slate-500 font-semibold">
                                                        {sub.count}
                                                    </td>
                                                    <td className="py-2.5 text-center font-black text-primary">
                                                        {sub.avg}%
                                                    </td>
                                                    <td className="py-2.5 text-center text-slate-500">
                                                        {sub.lowest}–{sub.highest}
                                                    </td>
                                                    <td className="py-2.5 text-right font-black text-emerald-600 dark:text-emerald-400">
                                                        {sub.passRate}%
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Individual Student Report Cards Table */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] shadow-sm overflow-hidden">
                        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-slate-100">
                                    Individual Student Report Cards ({filteredStudents.length})
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {activeCampus?.campusName} • {activeClass?.name} •{" "}
                                    {reportData.term?.name} ({reportData.session?.name})
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <div className="relative w-60">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search student or admission #..."
                                        className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                                    />
                                </div>
                                <button
                                    type="button"
                                    disabled={filteredStudents.length === 0}
                                    onClick={() => {
                                        const campusLabel = (activeCampus?.campusName || "Campus").replace(/\s+/g, "_");
                                        const classLabel = (activeClass?.name || "Class").replace(/\s+/g, "_");
                                        const termLabel = (reportData.term?.name || "Term").replace(/\s+/g, "_");
                                        handleExportBatchPdf(
                                            filteredStudents,
                                            `Batch Report Cards — ${activeClass?.name || "Cohort"}`,
                                            `${campusLabel}_${classLabel}_${termLabel}_Report_Cards.pdf`
                                        );
                                    }}
                                    className="h-9 px-3.5 rounded-xl text-xs font-black gap-1.5 bg-slate-900 dark:bg-primary text-white hover:opacity-90 disabled:opacity-50 inline-flex items-center"
                                >
                                    <Download className="w-3.5 h-3.5" /> Export All Class PDFs
                                </button>
                            </div>
                        </div>

                        {filteredStudents.length === 0 ? (
                            <div className="p-12 text-center text-xs text-slate-400 font-semibold">
                                No student report cards found for this selection.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-widest text-slate-500">
                                            <th className="py-3 px-4">Pos</th>
                                            <th className="py-3 px-4">Student</th>
                                            <th className="py-3 px-4 text-center">Subjects</th>
                                            <th className="py-3 px-4 text-center">Total Marks</th>
                                            <th className="py-3 px-4 text-center">Average %</th>
                                            <th className="py-3 px-4 text-center">Grade</th>
                                            <th className="py-3 px-4 text-center">Attendance</th>
                                            <th className="py-3 px-4 text-center">Portal Status</th>
                                            <th className="py-3 px-4 text-right">Report Sheet</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {filteredStudents.map((sr: any, idx: number) => {
                                            const gradedSubCount = (sr.subjectScores || []).filter(
                                                (s: any) => s.total !== null
                                            ).length;
                                            const totalSubCount = (sr.subjectScores || []).length;
                                            const fullName = [
                                                sr.student?.lastName,
                                                sr.student?.firstName,
                                                sr.student?.middleName,
                                            ]
                                                .filter(Boolean)
                                                .join(" ");
                                            const pct = Number(sr.summary?.percentage ?? 0);
                                            return (
                                                <tr
                                                    key={sr.student?.id || idx}
                                                    className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                                                >
                                                    <td className="py-3.5 px-4">
                                                        <span
                                                            className={`inline-flex px-2 py-0.5 rounded-full border font-black text-[11px] ${getRankBadgeClasses(
                                                                sr.summary?.classPosition
                                                            )}`}
                                                        >
                                                            {formatOrdinal(sr.summary?.classPosition)}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4">
                                                        <p className="font-black text-slate-900 dark:text-slate-100 text-sm">
                                                            {fullName}
                                                        </p>
                                                        <p className="text-[11px] font-mono text-slate-500">
                                                            {sr.student?.admissionNumber} •{" "}
                                                            {sr.student?.gender || "—"}
                                                            {sr.student?.classArmName
                                                                ? ` • ${sr.student.classArmName}`
                                                                : ""}
                                                        </p>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-bold text-slate-700 dark:text-slate-300">
                                                        {gradedSubCount}/{totalSubCount}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-bold text-slate-800 dark:text-slate-200">
                                                        {sr.summary?.totalObtained ?? 0} /{" "}
                                                        {sr.summary?.totalObtainable ?? 0}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        <span
                                                            className={`px-2.5 py-0.5 rounded-full font-black text-[11px] ${pct >= (classStats.threshold ?? 40)
                                                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                                                    : "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
                                                                }`}
                                                        >
                                                            {pct.toFixed(1)}%
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        <span
                                                            className={`inline-flex px-2 py-0.5 rounded-md border font-black text-[11px] ${getGradeBadgeClasses(
                                                                sr.summary?.grade
                                                            )}`}
                                                        >
                                                            {sr.summary?.grade || "—"}
                                                        </span>
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-semibold text-slate-600 dark:text-slate-400">
                                                        {sr.attendance?.daysPresent !== null &&
                                                            sr.attendance?.daysPresent !== undefined &&
                                                            sr.attendance?.daysOpened > 0
                                                            ? `${sr.attendance.daysPresent}/${sr.attendance.daysOpened}`
                                                            : "—"}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        {sr.isPublished ? (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-300 text-[10px] font-black">
                                                                <Globe className="w-3 h-3" /> Published
                                                            </span>
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-600 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300 text-[10px] font-black">
                                                                <GlobeLock className="w-3 h-3" /> Draft
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right">
                                                        <div className="inline-flex items-center gap-1.5">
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
                                                                className="px-2.5 py-1.5 rounded-lg bg-primary text-white font-bold inline-flex items-center gap-1 hover:opacity-90"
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
                    </div>
                </div>
            )}

            {/* Interactive Read-Only Report Sheet Preview Modal */}
            <ReportSheetPreviewModal
                records={filteredStudents}
                currentIndex={previewIndex}
                onIndexChange={setPreviewIndex}
                sheetPayload={reportData}
                showRanking={true}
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
