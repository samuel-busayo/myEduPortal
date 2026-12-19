import { useCallback, useEffect, useState } from "react";
import {
    BarChart3,
    BookMarked,
    Building2,
    Calendar,
    Clock,
    Eye,
    KeyRound,
    Mail,
    Phone,
    RefreshCw,
    Shield,
    TableProperties,
    UserCheck,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { portalFetch, portalFetchWithVault } from "../../lib/portalApi";
import { subscribeVaultReconcile } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { OfflineColdNotice, SectionSkeleton } from "../shared/SectionSkeleton";
import { DirectorSectionHero } from "./DirectorSectionHero";

type AnalyticsTabId = "students" | "academics" | "cbt" | "reports" | "staff";

const ANALYTICS_TABS: { id: AnalyticsTabId; label: string; subtitle: string }[] = [
    {
        id: "students",
        label: "Students & Enrollment",
        subtitle: "Comparative student enrollment, gender metrics, and class distributions across all campuses.",
    },
    {
        id: "academics",
        label: "Academic Progress",
        subtitle: "Academic calendar alignment, active terms, classes, subjects, and term score performance.",
    },
    {
        id: "cbt",
        label: "CBT & Exams",
        subtitle: "Exams, CBT/CBP/CBE distributions, submissions, and cross-campus exam engagement.",
    },
    {
        id: "reports",
        label: "Report Cards",
        subtitle: "Grading activity, assessment score entry metrics, and term report card operations across campuses.",
    },
    {
        id: "staff",
        label: "Staff & Admins",
        subtitle: "Appointed campus administrators and certified faculty rosters across all operational campuses.",
    },
];

interface DirectorAnalyticsSectionProps {
    session: PortalSessionState;
    activeSubTab: AnalyticsTabId;
    onSelectSubTab: (tab: AnalyticsTabId) => void;
    onNavigateSection: (sectionTabId: string) => void;
    onToast: (msg: string) => void;
}

/**
 * Multi-tab Institutional Analytics suite mirroring Web `/director/analytics/*`
 * across Students, Academic Progress, CBT & Exams, Report Cards, and Staff & Admins.
 */
export function DirectorAnalyticsSection({
    session,
    activeSubTab,
    onSelectSubTab,
    onNavigateSection,
    onToast,
}: DirectorAnalyticsSectionProps) {
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [tabDataCache, setTabDataCache] = useState<Record<string, any>>({});

    const directorScope = `director:${session.user.id}`;

    const fetchTab = useCallback(
        async (tab: AnalyticsTabId, force = false) => {
            if (!force && tabDataCache[tab]) return;
            setLoading(true);
            setErrorMsg(null);
            try {
                if (force && (typeof navigator === "undefined" || navigator.onLine !== false)) {
                    const fresh = await portalFetch<any>(
                        PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "analytics", tab }),
                        { token: session.token }
                    );
                    setTabDataCache((prev) => ({ ...prev, [tab]: fresh }));
                } else {
                    const res = await portalFetchWithVault<any>(
                        directorScope,
                        `analytics:${tab}`,
                        PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "analytics", tab }),
                        { token: session.token },
                        (fresh) => setTabDataCache((prev) => ({ ...prev, [tab]: fresh }))
                    );
                    setTabDataCache((prev) => ({ ...prev, [tab]: res.data }));
                }
            } catch (err: any) {
                const msg = err?.message || `Unable to load ${tab} analytics.`;
                setErrorMsg(msg);
                if (typeof navigator === "undefined" || navigator.onLine !== false) {
                    onToast(msg);
                }
            } finally {
                setLoading(false);
            }
        },
        [directorScope, session.token, tabDataCache, onToast]
    );

    useEffect(() => {
        void fetchTab(activeSubTab);
    }, [activeSubTab, fetchTab]);

    useEffect(() => {
        return subscribeVaultReconcile(() => {
            void fetchTab(activeSubTab, true);
        });
    }, [activeSubTab, fetchTab]);

    const currentData = tabDataCache[activeSubTab];
    const campuses: any[] = currentData?.campuses || [];
    const tabMeta = ANALYTICS_TABS.find((t) => t.id === activeSubTab) || ANALYTICS_TABS[0];

    return (
        <div className="space-y-6 text-xs pb-12">
            {/* Header & Analytics Sub-Nav */}
            <DirectorSectionHero
                badge="Cross-Campus Intelligence"
                badgeIcon={<BarChart3 className="w-3.5 h-3.5" />}
                title="Institutional Analytics"
                subtitle={tabMeta.subtitle}
                actions={
                    <button
                        type="button"
                        onClick={() => void fetchTab(activeSubTab, true)}
                        className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm transition-colors"
                    >
                        <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} /> Sync Data
                    </button>
                }
            >
                <div className="flex flex-wrap gap-2">
                    {ANALYTICS_TABS.map((t) => {
                        const active = t.id === activeSubTab;
                        return (
                            <button
                                key={t.id}
                                type="button"
                                onClick={() => onSelectSubTab(t.id)}
                                className={`px-3.5 py-2 rounded-xl font-bold text-xs transition-colors ${active
                                    ? "bg-primary text-white shadow-sm"
                                    : "bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                    }`}
                            >
                                {t.label}
                            </button>
                        );
                    })}
                </div>
            </DirectorSectionHero>

            {loading && !currentData && (
                <SectionSkeleton variant="analytics" label="Aggregating cross-campus telemetry" />
            )}

            {errorMsg && !currentData && (
                typeof navigator !== "undefined" && !navigator.onLine ? (
                    <OfflineColdNotice
                        title="Analytics Telemetry Not Cached Offline Yet"
                        onRetry={() => void fetchTab(activeSubTab, true)}
                        isOnline={false}
                    />
                ) : (
                    <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/30 p-8 text-center space-y-3">
                        <p className="font-bold text-rose-700 dark:text-rose-300">{errorMsg}</p>
                        <button
                            type="button"
                            onClick={() => void fetchTab(activeSubTab, true)}
                            className="px-4 py-2 rounded-xl bg-primary text-white font-bold"
                        >
                            Retry
                        </button>
                    </div>
                )
            )}

            {/* ── TAB 1: STUDENTS & ENROLLMENT ──────────────────────────────────── */}
            {currentData && activeSubTab === "students" && (() => {
                const totalStudents = campuses.reduce((acc, c) => acc + (c.total ?? 0), 0);
                const totalMale = campuses.reduce((acc, c) => acc + (c.maleCount ?? c.male ?? 0), 0);
                const totalFemale = campuses.reduce(
                    (acc, c) => acc + (c.femaleCount ?? c.female ?? 0),
                    0
                );
                const maleShare = totalStudents > 0 ? Math.round((totalMale / totalStudents) * 100) : 0;
                const femaleShare =
                    totalStudents > 0 ? Math.round((totalFemale / totalStudents) * 100) : 0;

                return (
                    <div className="space-y-6">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Total Enrolled Students
                                </p>
                                <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
                                    {totalStudents.toLocaleString()}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">
                                    Across {campuses.length} operational campuses
                                </p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Male Students
                                </p>
                                <p className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
                                    {totalMale.toLocaleString()}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">{maleShare}% of student body</p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Female Students
                                </p>
                                <p className="text-2xl font-black text-pink-600 dark:text-pink-400 mt-1">
                                    {totalFemale.toLocaleString()}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">{femaleShare}% of student body</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                                Campus Enrollment Breakdown
                            </h3>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                                {campuses.map((campus) => {
                                    const m = campus.maleCount ?? campus.male ?? 0;
                                    const f = campus.femaleCount ?? campus.female ?? 0;
                                    const classEntries = Object.entries(campus.classes || {});
                                    return (
                                        <div
                                            key={campus.campusId}
                                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm space-y-4"
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div>
                                                    <div className="flex items-center gap-2">
                                                        <Building2 className="w-4 h-4 text-primary" />
                                                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                                            {campus.campusName}
                                                        </h4>
                                                    </div>
                                                    <p className="text-xs text-slate-500 mt-0.5">
                                                        Gender balance: {m} Boys • {f} Girls (
                                                        {campus.active ?? campus.total} Active / {campus.inactive ?? 0}{" "}
                                                        Inactive)
                                                    </p>
                                                </div>
                                                <span className="px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 font-black text-xs shrink-0">
                                                    {Number(campus.total ?? 0).toLocaleString()} Students
                                                </span>
                                            </div>

                                            <div className="space-y-2">
                                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                                    Enrollment by Class
                                                </p>
                                                {classEntries.length === 0 ? (
                                                    <p className="text-xs text-slate-400 italic">
                                                        No classes populated yet.
                                                    </p>
                                                ) : (
                                                    <div className="flex flex-wrap gap-2">
                                                        {classEntries.map(([clsName, count]) => (
                                                            <div
                                                                key={clsName}
                                                                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs flex items-center gap-3 font-semibold"
                                                            >
                                                                <span className="text-slate-700 dark:text-slate-200">
                                                                    {clsName}
                                                                </span>
                                                                <span className="font-black text-primary">
                                                                    {String(count)}
                                                                </span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ── TAB 2: ACADEMIC PROGRESS ─────────────────────────────────────── */}
            {currentData && activeSubTab === "academics" && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                    {campuses.map((campus) => (
                        <div
                            key={campus.campusId}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm space-y-4"
                        >
                            <div>
                                <div className="flex items-center gap-2">
                                    <Building2 className="w-4 h-4 text-primary" />
                                    <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                        {campus.campusName}
                                    </h4>
                                </div>
                                <p className="text-xs text-slate-500 mt-0.5">Current academic cycle</p>
                            </div>

                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Active Academic Session
                                </span>
                                <p className="text-sm font-black text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                    <Calendar className="w-4 h-4 text-primary" />
                                    {campus.currentSessionName || "Not Configured"}
                                </p>
                            </div>

                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 space-y-1">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Active Term
                                </span>
                                <p className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                    <Clock className="w-4 h-4 text-amber-500" />
                                    {campus.currentTermName || campus.activeTerm || "None"}
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div className="text-center p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-bold uppercase text-slate-400">Classes</p>
                                    <p className="text-xl font-black text-slate-900 dark:text-slate-100 mt-0.5">
                                        {campus.totalClasses ?? 0}
                                    </p>
                                </div>
                                <div className="text-center p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                                    <p className="text-[10px] font-bold uppercase text-slate-400">Subjects</p>
                                    <p className="text-xl font-black text-slate-900 dark:text-slate-100 mt-0.5">
                                        {campus.totalSubjects ?? 0}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                                <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-400">Scores</p>
                                    <p className="font-black text-slate-800 dark:text-slate-100">
                                        {campus.scoresRecorded ?? 0}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-400">Mean</p>
                                    <p className="font-black text-primary">{campus.meanScore ?? 0}%</p>
                                </div>
                                <div>
                                    <p className="text-[10px] font-bold uppercase text-slate-400">Pass %</p>
                                    <p className="font-black text-emerald-600 dark:text-emerald-400">
                                        {campus.passRate ?? 0}%
                                    </p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* ── TAB 3: CBT & EXAMS ───────────────────────────────────────────── */}
            {currentData && activeSubTab === "cbt" && (() => {
                const totalExams = campuses.reduce(
                    (acc, c) => acc + (c.totalExams ?? c.totalAssessments ?? 0),
                    0
                );
                const totalSubmissions = campuses.reduce(
                    (acc, c) => acc + (c.totalSubmissions ?? c.submissionsCount ?? 0),
                    0
                );

                return (
                    <div className="space-y-6">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900">
                            <div>
                                <p className="text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                                    <Eye className="w-3.5 h-3.5 text-primary" /> Deep Exam Paper &amp; Statistical Results Audit
                                </p>
                                <p className="text-xs text-indigo-800/80 dark:text-indigo-300/80 mt-0.5">
                                    Inspect individual campus exams, authored questions &amp; answer keys, and read-only statistical item/grade breakdowns.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => onNavigateSection("exams")}
                                className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs shrink-0 hover:opacity-90"
                            >
                                Open Cross-Campus Exams Inspector →
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Total Exams Created
                                </p>
                                <p className="text-2xl font-black text-slate-900 dark:text-slate-100 mt-1">
                                    {totalExams.toLocaleString()}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">Across all academic sessions</p>
                            </div>
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                                    Total Student Submissions
                                </p>
                                <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                                    {totalSubmissions.toLocaleString()}
                                </p>
                                <p className="text-xs text-slate-500 mt-1">Automated grade records captured</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                            {campuses.map((campus) => (
                                <div
                                    key={campus.campusId}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm space-y-3"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Building2 className="w-4 h-4 text-primary" />
                                            <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                                {campus.campusName}
                                            </h4>
                                        </div>
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                            {campus.activeExams ?? campus.activeCount ?? 0} Active
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-500">Examination participation</p>

                                    <div className="space-y-2 pt-1">
                                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                                            <span className="text-slate-500">Total Exams</span>
                                            <span className="font-black text-slate-900 dark:text-slate-100">
                                                {campus.totalExams ?? campus.totalAssessments ?? 0}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                                            <span className="text-slate-500">Submissions</span>
                                            <span className="font-black text-primary">
                                                {Number(campus.totalSubmissions ?? campus.submissionsCount ?? 0).toLocaleString()}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                                            <span className="text-slate-500">Formats (CBT / CBP / CBE)</span>
                                            <span className="font-bold text-slate-800 dark:text-slate-200">
                                                {campus.cbtCount ?? 0} / {campus.cbpCount ?? 0} / {campus.cbeCount ?? 0}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800">
                                            <span className="text-slate-500">Mean Score %</span>
                                            <span className="font-black text-emerald-600 dark:text-emerald-400">
                                                {campus.meanPercentage ?? 0}%
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            })()}

            {/* ── TAB 4: REPORT CARDS ──────────────────────────────────────────── */}
            {currentData && activeSubTab === "reports" && (
                <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900">
                        <div>
                            <p className="text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
                                Detailed Master Broadsheets &amp; Student Report Cards
                            </p>
                            <p className="text-xs text-indigo-800/80 dark:text-indigo-300/80 mt-0.5">
                                View full class broadsheet matrices, individual A4 student report cards, PDF exports, and statistical performance distributions.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => onNavigateSection("broadsheet")}
                                className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-xs inline-flex items-center gap-1.5 hover:bg-slate-50"
                            >
                                <TableProperties className="w-3.5 h-3.5" /> Master Broadsheets
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigateSection("report_cards")}
                                className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs inline-flex items-center gap-1.5 hover:opacity-90"
                            >
                                <BookMarked className="w-3.5 h-3.5" /> Report Cards &amp; Stats
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        {campuses.map((campus) => (
                            <div
                                key={campus.campusId}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 shadow-sm space-y-4"
                            >
                                <div>
                                    <div className="flex items-center gap-2">
                                        <Building2 className="w-4 h-4 text-primary" />
                                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                            {campus.campusName}
                                        </h4>
                                    </div>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        {campus.studentCount ?? campus.activeStudents ?? 0} enrolled students
                                    </p>
                                </div>

                                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 text-center">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        Total Assessment Scores Recorded
                                    </span>
                                    <p className="text-2xl font-black text-primary mt-1">
                                        {Number(campus.totalScoresRecorded ?? 0).toLocaleString()}
                                    </p>
                                </div>

                                <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Published</p>
                                        <p className="font-black text-emerald-600 dark:text-emerald-400">
                                            {campus.publishedStudentReports ?? 0}
                                        </p>
                                    </div>
                                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Submitted</p>
                                        <p className="font-black">{campus.submittedClasses ?? 0}</p>
                                    </div>
                                    <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900">
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">Pub Lists</p>
                                        <p className="font-black text-primary">{campus.publishedClasses ?? 0}</p>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* ── TAB 5: STAFF & ADMINS ────────────────────────────────────────── */}
            {currentData && activeSubTab === "staff" && (
                <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-900">
                        <div>
                            <p className="text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                                <KeyRound className="w-3.5 h-3.5 text-primary" /> Full Profiles &amp; Login Credentials Vault
                            </p>
                            <p className="text-xs text-indigo-800/80 dark:text-indigo-300/80 mt-0.5">
                                Inspect complete campus administrator and teacher/class-teacher profiles, login emails, and passwords.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => onNavigateSection("admins")}
                                className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-bold text-xs hover:bg-slate-50"
                            >
                                Admin Profiles &amp; Passwords
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigateSection("teachers")}
                                className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold text-xs hover:opacity-90"
                            >
                                Teacher Profiles &amp; Passwords
                            </button>
                        </div>
                    </div>

                    <div className="space-y-6">
                        {campuses.map((campus) => {
                            const adminsList: any[] = campus.admins || [];
                            const teachersList: any[] = campus.teachers || [];
                            return (
                                <div
                                    key={campus.campusId}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] shadow-sm overflow-hidden"
                                >
                                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <Building2 className="w-5 h-5 text-primary" />
                                            <div>
                                                <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                                                    {campus.campusName}
                                                </h4>
                                                <p className="text-xs text-slate-500">
                                                    {adminsList.length || campus.adminsCount || 0} Administrators •{" "}
                                                    {teachersList.length || campus.teachersCount || 0} Faculty Members •{" "}
                                                    {campus.subjectAllocations ?? 0} Subject Allocations
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-5 space-y-6">
                                        {/* Administrators */}
                                        <div className="space-y-3">
                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                                                <Shield className="w-3.5 h-3.5 text-primary" />
                                                Campus Administration Team ({adminsList.length})
                                            </p>
                                            {adminsList.length === 0 ? (
                                                <p className="text-xs text-slate-400 italic">
                                                    No campus administrators assigned yet.
                                                </p>
                                            ) : (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                    {adminsList.map((admin, i) => (
                                                        <div
                                                            key={admin.id || i}
                                                            className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-1"
                                                        >
                                                            <div className="flex items-center justify-between gap-2">
                                                                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                                                    {admin.name}
                                                                </p>
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary shrink-0">
                                                                    {admin.roleTitle}
                                                                </span>
                                                            </div>
                                                            <p className="text-xs text-slate-500 flex items-center gap-1 truncate">
                                                                <Mail className="w-3 h-3 shrink-0" /> {admin.email}
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Faculty */}
                                        <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                                            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                                                <UserCheck className="w-3.5 h-3.5 text-indigo-500" />
                                                Faculty &amp; Teachers ({teachersList.length})
                                            </p>
                                            {teachersList.length === 0 ? (
                                                <p className="text-xs text-slate-400 italic">
                                                    No teachers enrolled in this campus yet.
                                                </p>
                                            ) : (
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                                    {teachersList.map((teacher, idx) => (
                                                        <div
                                                            key={teacher.id || idx}
                                                            className="p-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30 text-xs space-y-0.5"
                                                        >
                                                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                                                                {teacher.name}
                                                            </p>
                                                            <p className="text-slate-500 flex items-center gap-1 truncate">
                                                                <Mail className="w-3 h-3 shrink-0" /> {teacher.email}
                                                            </p>
                                                            {teacher.phone && (
                                                                <p className="text-[11px] text-slate-400 flex items-center gap-1">
                                                                    <Phone className="w-3 h-3 shrink-0" /> {teacher.phone}
                                                                </p>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}
