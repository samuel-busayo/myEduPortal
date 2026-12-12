import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    AlertTriangle,
    ArrowRight,
    ArrowUpRight,
    BadgeCheck,
    BookOpen,
    BookOpenCheck,
    Calendar,
    CheckCircle2,
    Clock,
    Download,
    Eye,
    FileText,
    FlaskConical,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    Lock,
    Monitor,
    Play,
    Printer,
    Search,
    Sparkles,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import {
    formatExamScheduleDate,
    formatExamStartCountdown,
    getAssessmentWindowState,
    resolveAssessmentCategory,
} from "../../lib/cbtUtils";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../lib/config";
import { portalFetch, portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";
import { InAppENotesManager } from "../shared/InAppENotesManager";
import { InAppNotificationCenter } from "../shared/InAppNotificationCenter";

interface StudentPortalDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    onSchoolBrandingUpdated?: (school: any) => void;
    onEnterExamRoom: () => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function StudentPortalDashboard({
    session,
    isOnline,
    onSchoolBrandingUpdated,
    onEnterExamRoom,
    onSwitchAccount,
    onSignOut,
}: StudentPortalDashboardProps) {
    const [activeTab, setActiveTab] = useState("overview");
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    // CBT Hub state (matching Web /student/cbt)
    const [cbtSubTab, setCbtSubTab] = useState<"TEST_EXAM" | "ASSIGNMENT">("TEST_EXAM");
    const [cbtCategoryFilter, setCbtCategoryFilter] = useState<"ALL" | "CBT" | "CBP" | "CBE">("ALL");
    const [cbtStatusFilter, setCbtStatusFilter] = useState<"ALL" | "ACTIVE" | "UPCOMING" | "COMPLETED" | "CLOSED">("ALL");
    const [cbtSearch, setCbtSearch] = useState("");
    const [cbtData, setCbtData] = useState<{ assignments: any[]; testExams: any[] } | null>(null);
    const [cbtLoading, setCbtLoading] = useState(false);
    const [nowTick, setNowTick] = useState<number>(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNowTick(Date.now()), 15_000);
        return () => clearInterval(timer);
    }, []);
    const [scriptModal, setScriptModal] = useState<any | null>(null);
    const [loadingScript, setLoadingScript] = useState(false);

    // Reports state (matching Web /student/reports)
    const [reportSessionFilter, setReportSessionFilter] = useState("ALL");
    const [reportTermFilter, setReportTermFilter] = useState("ALL");
    const [reportStatusFilter, setReportStatusFilter] = useState<"ALL" | "PUBLISHED" | "PENDING">("ALL");
    const [reportSearch, setReportSearch] = useState("");
    const [previewReport, setPreviewReport] = useState<any | null>(null);
    const [loadingPreview, setLoadingPreview] = useState(false);

    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(
        undefined
    );

    const scope = `student:${session.user.id}`;
    const showToast = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg((p) => (p === msg ? null : p)), 4000);
    };

    const brandingCbRef = useRef(onSchoolBrandingUpdated);
    brandingCbRef.current = onSchoolBrandingUpdated;

    const loadBootstrap = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "bootstrap",
                ENDPOINTS.STUDENT_BOOTSTRAP(),
                { token: session.token },
                (fresh) => {
                    setData(fresh);
                    if (fresh?.school && brandingCbRef.current) {
                        brandingCbRef.current(fresh.school);
                    }
                }
            );
            setData(res.data);
            if (res.data?.school && brandingCbRef.current) {
                brandingCbRef.current(res.data.school);
            }
        } catch (err: any) {
            setError(err?.message || "Failed to load student workspace");
        } finally {
            setLoading(false);
        }
    }, [scope, session.token]);

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    const loadAssessments = useCallback(async () => {
        setCbtLoading(true);
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "assessments",
                PORTAL_ENDPOINTS.STUDENT_ASSESSMENTS(),
                { token: session.token },
                (fresh) => setCbtData(fresh)
            );
            setCbtData(res.data);
        } catch {
            // Fall back to bootstrap summary exams offline
        } finally {
            setCbtLoading(false);
        }
    }, [scope, session.token]);

    useEffect(() => {
        if (activeTab === "cbt") {
            void loadAssessments();
        }
    }, [activeTab, loadAssessments]);

    const student = data?.student;
    const reports: any[] = data?.allReportStatuses || data?.publishedReports || [];
    const publishedReportsCount = reports.filter((r) => Boolean(r.isPublished)).length;
    const pendingReportsCount = reports.length - publishedReportsCount;
    const mockExams: any[] = data?.mockExams || [];
    const subjectsList: any[] = data?.subjects || [];
    const sessions: any[] = data?.sessions || [];
    const eNotes: any[] = data?.eNotes || [];
    const examsSummary: any[] = data?.exams || [];
    const announcements: any[] = data?.announcements || [];

    const uniqueReportTerms = useMemo(
        () => Array.from(new Set(reports.map((r) => r.term?.name).filter(Boolean))),
        [reports]
    );

    const handleInspectScript = async (submissionId: string) => {
        setLoadingScript(true);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.STUDENT_ASSESSMENTS(submissionId), {
                token: session.token,
            });
            setScriptModal(res?.submission || null);
        } catch (err: any) {
            showToast(err?.message || "Unable to load script details right now.");
        } finally {
            setLoadingScript(false);
        }
    };

    const handlePreviewReportInline = async (rep: any) => {
        if (!student?.id) return;
        setLoadingPreview(true);
        try {
            const compiled = await portalFetchWithVault<any>(
                scope,
                `report:${rep.sessionId}:${rep.termId}`,
                ENDPOINTS.STUDENT_REPORT_DETAILS(student.id, rep.termId, rep.sessionId),
                { token: session.token }
            );
            setPreviewReport(compiled.data);
        } catch (err: any) {
            showToast(err?.message || "Failed to load report card details.");
        } finally {
            setLoadingPreview(false);
        }
    };

    const handleOpenReportPdf = (rep: any, autoDownload = false) => {
        if (!student?.id) return;
        const label = `${rep.term?.name || "Term"}_${rep.session?.name || "Session"}`;
        if (autoDownload) armNextPreviewAutoSave();

        setViewerFetchFn(() => async () => {
            const compiled = await portalFetchWithVault<any>(
                scope,
                `report:${rep.sessionId}:${rep.termId}`,
                ENDPOINTS.STUDENT_REPORT_DETAILS(student.id, rep.termId, rep.sessionId),
                { token: session.token }
            );
            return portalFetchBlob(ENDPOINTS.EXPORT_REPORT_PDF(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    report: compiled.data,
                    filename: `${student.firstName}_${student.lastName}_${label}_Report.pdf`,
                }),
            });
        });

        setViewerDoc({
            title: `${rep.term?.name || ""} Report Card`,
            subtitle: `${rep.session?.name || ""} • ${student.admissionNumber}`,
            filename: `${student.firstName}_${student.lastName}_Report.pdf`,
            mimeType: "application/pdf",
        });
    };

    // Identical menu grouping and labels to Web Portal (`apps/web/components/sidebar.tsx` NAV_ITEMS.student)
    const navItems: ShellNavItem[] = [
        { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
        {
            id: "academic_hub",
            label: "Academic Hub",
            icon: <BookOpen className="w-4 h-4" />,
            children: [
                {
                    id: "cbt",
                    label: "Assessment / CBT",
                    badge: examsSummary.length || undefined,
                },
                {
                    id: "enotes",
                    label: "E-Notes",
                    badge: eNotes.length || undefined,
                },
                {
                    id: "reports",
                    label: "Report Cards",
                    badge: reports.length || undefined,
                },
                {
                    id: "notifications",
                    label: "Notifications",
                    badge: announcements.length || undefined,
                },
            ],
        },
    ];

    const filteredReports = reports.filter((r) => {
        if (reportSessionFilter !== "ALL" && r.sessionId !== reportSessionFilter) return false;
        if (reportTermFilter !== "ALL" && r.term?.name !== reportTermFilter) return false;
        const isPub = Boolean(r.isPublished);
        if (reportStatusFilter === "PUBLISHED" && !isPub) return false;
        if (reportStatusFilter === "PENDING" && isPub) return false;
        if (reportSearch.trim()) {
            const q = reportSearch.trim().toLowerCase();
            if (
                !(r.term?.name || "").toLowerCase().includes(q) &&
                !(r.session?.name || "").toLowerCase().includes(q)
            ) {
                return false;
            }
        }
        return true;
    });

    const baseAssessmentsList =
        cbtSubTab === "ASSIGNMENT"
            ? cbtData?.assignments ||
            examsSummary.filter((e) => (e.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT"))
            : cbtData?.testExams ||
            examsSummary.filter((e) => !(e.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT"));

    const activeAssessmentsList = useMemo(() => {
        const q = cbtSearch.trim().toLowerCase();
        return baseAssessmentsList.filter((ex: any) => {
            const cat = resolveAssessmentCategory(ex);
            if (cbtCategoryFilter !== "ALL" && cat !== cbtCategoryFilter) return false;
            const sub = ex.submission;
            const isRejected = Boolean(sub?.rejectionReason && !sub?.submittedAt);
            const isDone = Boolean(sub && !isRejected);
            const win = getAssessmentWindowState(ex, nowTick);
            if (cbtStatusFilter === "ACTIVE" && (!win.isLive || isDone)) return false;
            if (cbtStatusFilter === "UPCOMING" && !win.isUpcoming) return false;
            if (cbtStatusFilter === "COMPLETED" && !isDone) return false;
            if (cbtStatusFilter === "CLOSED" && !win.isClosed) return false;
            if (q) {
                const hay = `${ex.title || ""} ${ex.subject?.name || ""} ${cat}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }, [baseAssessmentsList, cbtCategoryFilter, cbtSearch, cbtStatusFilter, nowTick]);

    const cbtStats = useMemo(() => {
        const total = baseAssessmentsList.length;
        const activeNow = baseAssessmentsList.filter(
            (ex: any) => getAssessmentWindowState(ex, nowTick).isLive && (!ex.submission || ex.submission.rejectionReason)
        ).length;
        const completed = baseAssessmentsList.filter(
            (ex: any) => ex.submission && !(ex.submission.rejectionReason && !ex.submission.submittedAt)
        ).length;
        const scored = baseAssessmentsList.filter(
            (ex: any) =>
                ex.submission &&
                ex.submission.score !== null &&
                ex.submission.score !== undefined &&
                ex.totalScore > 0
        );
        const meanPct = scored.length
            ? Math.round(
                scored.reduce(
                    (acc: number, ex: any) =>
                        acc + (Number(ex.submission.score) / Number(ex.totalScore)) * 100,
                    0
                ) / scored.length
            )
            : null;
        return { total, activeNow, completed, meanPct };
    }, [baseAssessmentsList]);

    return (
        <UnifiedShellLayout
            session={session}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            unreadNotificationsCount={announcements.length}
            onOpenNotifications={() => setActiveTab("notifications")}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    {toastMsg}
                </div>
            )}

            {loading && !data ? (
                <div className="flex items-center justify-center py-20 gap-3 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading Student Portal...</span>
                </div>
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap()}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {activeTab === "overview" && (() => {
                        const hour = new Date().getHours();
                        const timeGreeting = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
                        const assignmentsList = examsSummary.filter((e) =>
                            (e.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT")
                        );
                        const testExamsList = examsSummary.filter(
                            (e) => !(e.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT")
                        );
                        const liveExamsCount = testExamsList.filter(
                            (e) => !e.submission && getAssessmentWindowState(e, nowTick).isLive
                        ).length;
                        const liveAssignCount = assignmentsList.filter(
                            (e) => !e.submission && getAssessmentWindowState(e, nowTick).isLive
                        ).length;

                        return (
                            <div className="space-y-6">
                                {/* Web-Parity Greeting Hero */}
                                <div className="rounded-3xl border-2 border-primary bg-white dark:bg-[#0b1224] dark:border-slate-700 p-5 sm:p-7 space-y-5 shadow-sm">
                                    <div className="flex items-center justify-between gap-3 flex-wrap">
                                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary dark:bg-sky-500/15 dark:text-sky-300 text-[11px] font-bold uppercase tracking-wider border border-primary/20 dark:border-sky-400/30">
                                            <BadgeCheck className="w-3.5 h-3.5" /> Official Student Portal
                                        </span>
                                        <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold">
                                            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                                            Academic Status: Active
                                        </span>
                                    </div>

                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                        <div className="flex items-center gap-4">
                                            <div className="relative shrink-0">
                                                <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary dark:bg-sky-500/15 dark:text-sky-300 flex items-center justify-center font-black text-xl overflow-hidden border-2 border-primary/20 dark:border-sky-400/30">
                                                    {student?.passportPhoto ? (
                                                        <img
                                                            src={resolvePortalAssetUrl(student.passportPhoto) || student.passportPhoto}
                                                            alt={student.firstName}
                                                            className="w-full h-full object-cover"
                                                        />
                                                    ) : (
                                                        `${student?.firstName?.[0] || "S"}${student?.lastName?.[0] || "T"}`
                                                    )}
                                                </div>
                                                <span className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shadow-sm border-2 border-white dark:border-[#0b1224]">
                                                    <GraduationCap className="w-3.5 h-3.5" />
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                                                    Welcome
                                                </span>
                                                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                                                    Good {timeGreeting},{" "}
                                                    <span className="text-primary dark:text-sky-300">
                                                        {student?.firstName || session.user.name}
                                                    </span>
                                                    !
                                                </h2>
                                                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                                                    Welcome to your learning workspace at{" "}
                                                    <strong className="text-slate-800 dark:text-slate-200">
                                                        {data?.school?.name || session.school?.schoolName || "your school"}
                                                    </strong>
                                                    .
                                                </p>
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={onEnterExamRoom}
                                            className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-black inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95 shrink-0"
                                        >
                                            <Play className="w-4 h-4" />
                                            Launch Offline CBT Exam Room
                                        </button>
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                Class: {student?.class?.name} {student?.classArm?.name || ""}
                                            </span>
                                            <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                Session: {data?.activeSession?.name || "Active Session"}
                                            </span>
                                            <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                Term: {data?.activeTerm?.name || "Current Term"}
                                            </span>
                                        </div>
                                        <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 font-mono">
                                            ID: {student?.admissionNumber}
                                        </span>
                                    </div>
                                </div>

                                {/* 4 Quick Access Hubs matching Web /student */}
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-xs font-black uppercase tracking-widest text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                                                <Sparkles className="w-3.5 h-3.5 text-amber-500" /> Quick Access Hubs
                                            </h3>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                Select a portal area to continue learning
                                            </p>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCbtSubTab("ASSIGNMENT");
                                                setActiveTab("cbt");
                                            }}
                                            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 bg-white dark:bg-[#0b1224] p-4 space-y-3 hover:border-emerald-400 transition group"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
                                                    <BookOpenCheck className="w-5 h-5" />
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                    {liveAssignCount > 0 ? `${liveAssignCount} Pending` : "Homework"}
                                                </span>
                                            </div>
                                            <div>
                                                <p className="font-black text-sm text-slate-900 dark:text-white">Assignment Hub</p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                    Submit homework &amp; review teacher grading.
                                                </p>
                                            </div>
                                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                                <span>Open Assignments</span>
                                                <ArrowUpRight className="w-3.5 h-3.5" />
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => {
                                                setCbtSubTab("TEST_EXAM");
                                                setActiveTab("cbt");
                                            }}
                                            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-600 bg-white dark:bg-[#0b1224] p-4 space-y-3 hover:border-indigo-400 transition group"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="h-11 w-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-200 dark:border-indigo-800">
                                                    <Monitor className="w-5 h-5" />
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                                    {liveExamsCount > 0 ? `${liveExamsCount} Live` : "CBT Engine"}
                                                </span>
                                            </div>
                                            <div>
                                                <p className="font-black text-sm text-slate-900 dark:text-white">Test &amp; Exam Hub</p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                    Sit scheduled assessments &amp; inspect scripts.
                                                </p>
                                            </div>
                                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                                                <span>Enter Exam Hub</span>
                                                <ArrowUpRight className="w-3.5 h-3.5" />
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("reports")}
                                            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary dark:border-t-sky-400 bg-white dark:bg-[#0b1224] p-4 space-y-3 hover:border-primary/40 transition group"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="h-11 w-11 rounded-xl bg-primary/10 dark:bg-sky-500/15 text-primary dark:text-sky-300 flex items-center justify-center border border-primary/20 dark:border-sky-400/30">
                                                    <FileText className="w-5 h-5" />
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 dark:bg-sky-500/15 text-primary dark:text-sky-300 border border-primary/20 dark:border-sky-400/30">
                                                    {publishedReportsCount} Published
                                                </span>
                                            </div>
                                            <div>
                                                <p className="font-black text-sm text-slate-900 dark:text-white">Report Sheets</p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                    View termly report cards &amp; cumulative grades.
                                                </p>
                                            </div>
                                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-primary dark:text-sky-300">
                                                <span>View Reports</span>
                                                <ArrowUpRight className="w-3.5 h-3.5" />
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("enotes")}
                                            className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 bg-white dark:bg-[#0b1224] p-4 space-y-3 hover:border-amber-400 transition group"
                                        >
                                            <div className="flex items-center justify-between">
                                                <div className="h-11 w-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-300 flex items-center justify-center border border-amber-200 dark:border-amber-800">
                                                    <BookOpen className="w-5 h-5" />
                                                </div>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                                                    {eNotes.length} Notes
                                                </span>
                                            </div>
                                            <div>
                                                <p className="font-black text-sm text-slate-900 dark:text-white">Class E-Notes</p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                    Download lesson materials &amp; study guides.
                                                </p>
                                            </div>
                                            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-bold text-amber-700 dark:text-amber-300">
                                                <span>Browse Library</span>
                                                <ArrowUpRight className="w-3.5 h-3.5" />
                                            </div>
                                        </button>
                                    </div>
                                </div>

                                {/* 4-Card Overview Metrics Strip matching Web /student */}
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-l-4 border-l-primary dark:border-l-sky-400 bg-white dark:bg-[#0b1224] p-4 shadow-sm">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            Active Subjects
                                        </p>
                                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                                            {subjectsList.length}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Enrolled curriculum</p>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-l-4 border-l-emerald-500 bg-white dark:bg-[#0b1224] p-4 shadow-sm">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            Assignments
                                        </p>
                                        <p className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1 tabular-nums">
                                            {assignmentsList.length}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                            {liveAssignCount} pending submission
                                        </p>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-l-4 border-l-indigo-500 bg-white dark:bg-[#0b1224] p-4 shadow-sm">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            Tests &amp; Exams
                                        </p>
                                        <p className="text-2xl font-black text-indigo-700 dark:text-indigo-300 mt-1 tabular-nums">
                                            {testExamsList.length}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                            {liveExamsCount} scheduled / live
                                        </p>
                                    </div>
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-l-4 border-l-amber-500 bg-white dark:bg-[#0b1224] p-4 shadow-sm">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            Term Reports
                                        </p>
                                        <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                                            {publishedReportsCount}
                                        </p>
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                            {pendingReportsCount} awaiting release
                                        </p>
                                    </div>
                                </div>

                                {/* Latest Report Sheets matching Web /student */}
                                <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] overflow-hidden shadow-sm">
                                    <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <div className="h-10 w-10 rounded-xl bg-primary/10 dark:bg-sky-500/15 text-primary dark:text-sky-300 flex items-center justify-center border border-primary/20 dark:border-sky-400/30">
                                                <FileText className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                                                    Latest Report Sheets
                                                </h3>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                                    Download official termly academic results and cumulative grades.
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("reports")}
                                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-primary dark:text-sky-300 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                                        >
                                            View All Reports <ArrowRight className="w-3.5 h-3.5" />
                                        </button>
                                    </div>

                                    {reports.length === 0 ? (
                                        <div className="py-12 px-4 text-center space-y-1.5 text-slate-500 dark:text-slate-400">
                                            <FileText className="w-9 h-9 mx-auto opacity-45" />
                                            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                                                No report sheets published yet
                                            </p>
                                            <p className="text-xs">
                                                Reports will appear here once finalized by your teachers.
                                            </p>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="hidden md:block overflow-x-auto">
                                                <table className="w-full text-left text-xs">
                                                    <thead className="bg-slate-50 dark:bg-slate-900/70 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                                        <tr>
                                                            <th className="py-3.5 px-5">Term &amp; Session</th>
                                                            <th className="py-3.5 px-4">Date</th>
                                                            <th className="py-3.5 px-4 text-center">Status</th>
                                                            <th className="py-3.5 px-5 text-right">Actions</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                        {reports.slice(0, 4).map((rep) => {
                                                            const isPub = Boolean(rep.isPublished);
                                                            return (
                                                                <tr key={rep.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                                                                    <td className="py-3.5 px-5">
                                                                        <p className="font-bold text-slate-900 dark:text-white">
                                                                            {rep.term?.name}
                                                                        </p>
                                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                                            {rep.session?.name}
                                                                        </p>
                                                                    </td>
                                                                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                                                                        {rep.term?.endDate
                                                                            ? new Date(rep.term.endDate).toLocaleDateString()
                                                                            : "Current Term"}
                                                                    </td>
                                                                    <td className="py-3.5 px-4 text-center">
                                                                        {isPub ? (
                                                                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold uppercase">
                                                                                Published
                                                                            </span>
                                                                        ) : (
                                                                            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase inline-flex items-center gap-1">
                                                                                <Lock className="w-2.5 h-2.5" /> Pending
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                    <td className="py-3.5 px-5 text-right">
                                                                        <div className="inline-flex items-center gap-2">
                                                                            <button
                                                                                type="button"
                                                                                disabled={loadingPreview || !isPub}
                                                                                onClick={() => void handlePreviewReportInline(rep)}
                                                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-[11px] inline-flex items-center gap-1 disabled:opacity-45 hover:border-primary/40"
                                                                            >
                                                                                <Eye className="w-3.5 h-3.5" /> Preview
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                disabled={!isPub}
                                                                                onClick={() => handleOpenReportPdf(rep, true)}
                                                                                className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground font-bold text-[11px] inline-flex items-center gap-1 disabled:opacity-45"
                                                                            >
                                                                                <Printer className="w-3.5 h-3.5" /> Print PDF
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                                                {reports.slice(0, 4).map((rep) => {
                                                    const isPub = Boolean(rep.isPublished);
                                                    return (
                                                        <div key={rep.id} className="p-4 space-y-2.5 text-xs">
                                                            <div className="flex items-start justify-between gap-2">
                                                                <div>
                                                                    <p className="font-bold text-slate-900 dark:text-white">
                                                                        {rep.term?.name}
                                                                    </p>
                                                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                                        {rep.session?.name}
                                                                    </p>
                                                                </div>
                                                                {isPub ? (
                                                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold uppercase">
                                                                        Published
                                                                    </span>
                                                                ) : (
                                                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[10px] font-bold uppercase inline-flex items-center gap-1">
                                                                        <Lock className="w-2.5 h-2.5" /> Pending
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="grid grid-cols-2 gap-2">
                                                                <button
                                                                    type="button"
                                                                    disabled={loadingPreview || !isPub}
                                                                    onClick={() => void handlePreviewReportInline(rep)}
                                                                    className="py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center justify-center gap-1 disabled:opacity-45"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5" /> Preview
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={!isPub}
                                                                    onClick={() => handleOpenReportPdf(rep, true)}
                                                                    className="py-2 rounded-xl bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-1 disabled:opacity-45"
                                                                >
                                                                    <Printer className="w-3.5 h-3.5" /> Download PDF
                                                                </button>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </>
                                    )}
                                </div>

                                {/* Mock & Preparatory Exams matching Web /student */}
                                {mockExams.length > 0 && (
                                    <div className="rounded-3xl border border-amber-200/80 dark:border-amber-800 bg-white dark:bg-[#0b1224] overflow-hidden shadow-sm">
                                        <div className="px-5 py-4 bg-amber-50/70 dark:bg-amber-950/30 border-b border-amber-200/70 dark:border-amber-800 flex items-center gap-3">
                                            <div className="h-10 w-10 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center border border-amber-200 dark:border-amber-700 shrink-0">
                                                <FlaskConical className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                                                    Mock &amp; Preparatory Exams
                                                </h3>
                                                <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                                                    Simulated national &amp; entrance examination performance analytics.
                                                </p>
                                            </div>
                                        </div>
                                        <div className="divide-y divide-amber-100 dark:divide-slate-800">
                                            {mockExams.slice(0, 3).map((m) => (
                                                <div
                                                    key={m.id}
                                                    className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                                                >
                                                    <div>
                                                        <p className="font-bold text-sm text-slate-900 dark:text-white">
                                                            {m.title || m.name}
                                                        </p>
                                                        <p className="text-[10px] font-bold text-amber-600 dark:text-amber-300 uppercase tracking-wider mt-0.5">
                                                            Preparatory Series • {m.subjectCount || "10+"} Components
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 text-[10px] font-bold uppercase">
                                                            Finalized
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => setActiveTab("reports")}
                                                            className="px-3 py-1.5 rounded-xl border border-amber-200 dark:border-amber-700 text-amber-800 dark:text-amber-200 font-bold inline-flex items-center gap-1 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" /> View Analysis
                                                        </button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    {activeTab === "cbt" && (
                        <div className="space-y-4">
                            {/* KPI Strip matching Web /student/cbt */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Listed</p>
                                    <p className="text-2xl font-black mt-1">{cbtStats.total}</p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Active Windows</p>
                                    <p className="text-2xl font-black text-emerald-600 mt-1">{cbtStats.activeNow}</p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-600 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Submitted</p>
                                    <p className="text-2xl font-black mt-1">{cbtStats.completed}</p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 bg-white dark:bg-[#090f24] p-3.5">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Mean Score</p>
                                    <p className="text-2xl font-black mt-1">
                                        {cbtStats.meanPct !== null ? `${cbtStats.meanPct}%` : "—"}
                                    </p>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setCbtSubTab("TEST_EXAM")}
                                            className={`px-3.5 py-2 rounded-xl font-bold ${cbtSubTab === "TEST_EXAM"
                                                ? "bg-primary text-white"
                                                : "bg-slate-100 dark:bg-slate-800"
                                                }`}
                                        >
                                            Tests &amp; Exams
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setCbtSubTab("ASSIGNMENT")}
                                            className={`px-3.5 py-2 rounded-xl font-bold ${cbtSubTab === "ASSIGNMENT"
                                                ? "bg-primary text-white"
                                                : "bg-slate-100 dark:bg-slate-800"
                                                }`}
                                        >
                                            Assignments
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={onEnterExamRoom}
                                        className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-2"
                                    >
                                        <Play className="w-3.5 h-3.5" /> Open Exam Player
                                    </button>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    <div className="relative flex-1 min-w-[180px]">
                                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                        <input
                                            value={cbtSearch}
                                            onChange={(e) => setCbtSearch(e.target.value)}
                                            placeholder="Search assessment or subject..."
                                            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                        />
                                    </div>
                                    <select
                                        value={cbtCategoryFilter}
                                        onChange={(e) => setCbtCategoryFilter(e.target.value as any)}
                                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                    >
                                        <option value="ALL">All Types</option>
                                        <option value="CBT">CBT (Objective)</option>
                                        <option value="CBP">CBP (Practical)</option>
                                        <option value="CBE">CBE (Combined)</option>
                                    </select>
                                    <select
                                        value={cbtStatusFilter}
                                        onChange={(e) => setCbtStatusFilter(e.target.value as any)}
                                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                    >
                                        <option value="ALL">All Statuses</option>
                                        <option value="ACTIVE">Active</option>
                                        <option value="UPCOMING">Upcoming</option>
                                        <option value="COMPLETED">Completed</option>
                                        <option value="CLOSED">Closed</option>
                                    </select>
                                </div>
                            </div>

                            {cbtLoading && !cbtData ? (
                                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                                    <Loader2 className="w-4 h-4 animate-spin" /> Loading Assessments...
                                </div>
                            ) : activeAssessmentsList.length === 0 ? (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                                    No assessments scheduled under this category right now.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                                    {activeAssessmentsList.map((ex: any) => {
                                        const sub = ex.submission;
                                        const isRejected = Boolean(sub?.rejectionReason && !sub?.submittedAt);
                                        const win = getAssessmentWindowState(ex, nowTick);
                                        const countdown = win.isUpcoming
                                            ? formatExamStartCountdown(ex, nowTick)
                                            : null;
                                        const statusLabel = win.isLive
                                            ? "Active"
                                            : win.isClosed
                                                ? "Closed"
                                                : countdown || "Scheduled";
                                        return (
                                            <div
                                                key={ex.id}
                                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-secondary/20 text-slate-900 dark:text-amber-200">
                                                            {ex.assessmentType || "CBT"} • {ex.subject?.name}
                                                        </span>
                                                        <h4 className="text-sm font-black mt-1">{ex.title}</h4>
                                                    </div>
                                                    {isRejected ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700">
                                                            Retake Required
                                                        </span>
                                                    ) : sub ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 inline-flex items-center gap-1">
                                                            <CheckCircle2 className="w-3 h-3" />
                                                            {sub.score !== null && sub.score !== undefined
                                                                ? `${sub.score}/${ex.totalScore}`
                                                                : sub.status}
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${win.isLive
                                                                ? "bg-emerald-100 text-emerald-700"
                                                                : win.isUpcoming
                                                                    ? "bg-blue-100 text-blue-700"
                                                                    : "bg-slate-100 text-slate-600"
                                                                }`}
                                                        >
                                                            <Clock className="w-3 h-3" />
                                                            {statusLabel}
                                                        </span>
                                                    )}
                                                </div>

                                                {isRejected && (
                                                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 flex items-start gap-2">
                                                        <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                                                        <div>
                                                            <span className="font-bold block">Teacher Feedback:</span>
                                                            {sub.rejectionReason}
                                                        </div>
                                                    </div>
                                                )}

                                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                                                    <span className="text-slate-500">
                                                        {win.isUpcoming
                                                            ? `Opens ${formatExamScheduleDate(ex.startAt)} • ${ex.duration} mins`
                                                            : `Due ${new Date(ex.endAt).toLocaleDateString()} • ${ex.duration} mins`}
                                                    </span>
                                                    {sub && !isRejected ? (
                                                        <button
                                                            type="button"
                                                            disabled={loadingScript}
                                                            onClick={() => void handleInspectScript(sub.id)}
                                                            className="px-3 py-1.5 rounded-xl bg-primary text-white font-bold"
                                                        >
                                                            View Script Breakdown
                                                        </button>
                                                    ) : win.isUpcoming && !isRejected ? (
                                                        <span className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 font-bold inline-flex items-center gap-1 cursor-not-allowed">
                                                            <Lock className="w-3 h-3" /> Not Yet Open
                                                        </span>
                                                    ) : win.isClosed && !isRejected ? (
                                                        <span className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-500 border border-slate-200 font-bold">
                                                            Window Closed
                                                        </span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={onEnterExamRoom}
                                                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-bold"
                                                        >
                                                            {isRejected ? "Retake in Exam Room" : "Take in Exam Room"}
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === "enotes" && (
                        <InAppENotesManager
                            session={session}
                            mode="library"
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "reports" && (
                        <div className="space-y-5">
                            {/* 4-Card KPI Strip matching Web /student/reports */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary bg-white dark:bg-[#090f24] p-4">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Total Reports</p>
                                    <p className="text-2xl font-black mt-1">{reports.length}</p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 bg-white dark:bg-[#090f24] p-4">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Published Cards</p>
                                    <p className="text-2xl font-black text-emerald-600 mt-1">{publishedReportsCount}</p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-600 bg-white dark:bg-[#090f24] p-4">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Current Session</p>
                                    <p className="text-base font-black mt-1 truncate">
                                        {data?.activeSession?.name || "Active Session"}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 bg-white dark:bg-[#090f24] p-4">
                                    <p className="text-[10px] font-bold uppercase text-slate-500">Active Term</p>
                                    <p className="text-base font-black mt-1 truncate">
                                        {data?.activeTerm?.name || "Current Term"}
                                    </p>
                                </div>
                            </div>

                            {/* Filter Strip */}
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="inline-flex flex-wrap p-1 bg-slate-100 dark:bg-slate-900 rounded-xl gap-1">
                                        {(
                                            [
                                                { id: "ALL", label: `All (${reports.length})` },
                                                { id: "PUBLISHED", label: `Published (${publishedReportsCount})` },
                                                { id: "PENDING", label: `Pending (${pendingReportsCount})` },
                                            ] as const
                                        ).map((tab) => (
                                            <button
                                                key={tab.id}
                                                type="button"
                                                onClick={() => setReportStatusFilter(tab.id)}
                                                className={`px-3 py-1 rounded-lg font-bold ${reportStatusFilter === tab.id
                                                    ? "bg-primary text-primary-foreground"
                                                    : "text-slate-600 dark:text-slate-300"
                                                    }`}
                                            >
                                                {tab.label}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <input
                                            value={reportSearch}
                                            onChange={(e) => setReportSearch(e.target.value)}
                                            placeholder="Search session or term..."
                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                        />
                                        <select
                                            value={reportSessionFilter}
                                            onChange={(e) => setReportSessionFilter(e.target.value)}
                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                        >
                                            <option value="ALL">All Sessions</option>
                                            {sessions.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.name}
                                                </option>
                                            ))}
                                        </select>
                                        {uniqueReportTerms.length > 0 && (
                                            <select
                                                value={reportTermFilter}
                                                onChange={(e) => setReportTermFilter(e.target.value)}
                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                            >
                                                <option value="ALL">All Terms</option>
                                                {uniqueReportTerms.map((t) => (
                                                    <option key={t} value={t}>
                                                        {t}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {filteredReports.map((rep) => {
                                    const isPub = Boolean(rep.isPublished);
                                    return (
                                        <div
                                            key={rep.id}
                                            className={`rounded-2xl border bg-white dark:bg-[#090f24] p-4 flex items-center justify-between gap-3 flex-wrap ${isPub
                                                ? "border-slate-200 dark:border-slate-800"
                                                : "border-slate-200/70 dark:border-slate-800/70 opacity-85"
                                                }`}
                                        >
                                            <div>
                                                <span
                                                    className={`text-[10px] font-bold uppercase inline-flex items-center gap-1 ${isPub ? "text-emerald-600" : "text-slate-500"
                                                        }`}
                                                >
                                                    {isPub ? (
                                                        <>
                                                            <CheckCircle2 className="w-3 h-3" /> Official / Released
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Lock className="w-3 h-3" /> Pending Release
                                                        </>
                                                    )}
                                                </span>
                                                <h4 className="text-sm font-bold mt-0.5">
                                                    {rep.term?.name} • {rep.session?.name}
                                                </h4>
                                                {rep.term?.endDate && (
                                                    <p className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5">
                                                        <Calendar className="w-3 h-3" />
                                                        {new Date(rep.term.endDate).toLocaleDateString()}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    disabled={loadingPreview || !isPub}
                                                    onClick={() => void handlePreviewReportInline(rep)}
                                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1 disabled:opacity-45"
                                                >
                                                    <Eye className="w-3.5 h-3.5" /> Preview
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={!isPub}
                                                    onClick={() => handleOpenReportPdf(rep, true)}
                                                    className="px-3 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1 disabled:opacity-45"
                                                >
                                                    <Download className="w-3.5 h-3.5" /> PDF
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {filteredReports.length === 0 && (
                                    <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center text-xs text-slate-400">
                                        No report cards match your filter.
                                    </div>
                                )}
                            </div>

                            {/* Mock & Preparatory Examinations */}
                            {mockExams.length > 0 && (
                                <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-white dark:bg-[#090f24] overflow-hidden">
                                    <div className="px-5 py-3.5 bg-amber-50/70 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-800 flex items-center gap-2">
                                        <FlaskConical className="w-4 h-4 text-amber-700 dark:text-amber-300" />
                                        <div>
                                            <h4 className="text-sm font-black">Mock &amp; Preparatory Exam Series</h4>
                                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                                Approved simulated entrance &amp; national examination series for this term.
                                            </p>
                                        </div>
                                    </div>
                                    <div className="divide-y divide-amber-100 dark:divide-slate-800">
                                        {mockExams.map((m) => (
                                            <div key={m.id} className="px-5 py-3 flex items-center justify-between text-xs">
                                                <div>
                                                    <p className="font-bold">{m.title || m.name}</p>
                                                    <p className="text-[11px] text-amber-700 dark:text-amber-300 uppercase font-bold">
                                                        Preparatory Series
                                                    </p>
                                                </div>
                                                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                                    Approved Scores Ready
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === "notifications" && (
                        <InAppNotificationCenter
                            session={session}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                        />
                    )}
                </div>
            )}

            {/* Graded Assessment Script Modal */}
            {scriptModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-2xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                            <div>
                                <h4 className="text-sm font-black">{scriptModal.exam?.title}</h4>
                                <p className="text-slate-500">
                                    Score: {scriptModal.score ?? "-"} / {scriptModal.exam?.totalScore} • Grade: {scriptModal.grade || "-"} • Pass Mark: {scriptModal.exam?.passMark ?? 50}%
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                {scriptModal.percentage !== null && scriptModal.percentage !== undefined && (
                                    <span
                                        className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${Number(scriptModal.percentage) >= Number(scriptModal.exam?.passMark ?? 50)
                                            ? "bg-emerald-100 text-emerald-700"
                                            : "bg-rose-100 text-rose-700"
                                            }`}
                                    >
                                        {Number(scriptModal.percentage) >= Number(scriptModal.exam?.passMark ?? 50)
                                            ? "PASSED"
                                            : "NEEDS REVIEW"}{" "}
                                        ({Math.round(Number(scriptModal.percentage))}%)
                                    </span>
                                )}
                                <button type="button" onClick={() => setScriptModal(null)}>
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            {(scriptModal.answers || []).map((ans: any, idx: number) => {
                                const fullQuestion = (scriptModal.exam?.questions || []).find(
                                    (q: any) => q.id === ans.questionId
                                );
                                return (
                                    <div key={ans.id || idx} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="font-bold">
                                                {idx + 1}. <span dangerouslySetInnerHTML={{ __html: ans.question?.body || fullQuestion?.body || "" }} />
                                            </p>
                                            {ans.isCorrect !== null && ans.isCorrect !== undefined && (
                                                <span
                                                    className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${ans.isCorrect
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : "bg-rose-50 text-rose-700"
                                                        }`}
                                                >
                                                    {ans.isCorrect ? "Correct" : "Incorrect"}
                                                </span>
                                            )}
                                        </div>
                                        {fullQuestion?.options && fullQuestion.options.length > 0 ? (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                                {fullQuestion.options.map((opt: any) => {
                                                    const isSelected = opt.id === ans.selectedOptionId;
                                                    return (
                                                        <div
                                                            key={opt.id}
                                                            className={`px-2.5 py-1.5 rounded-lg border ${isSelected && ans.isCorrect
                                                                ? "border-emerald-300 bg-emerald-50/70 text-emerald-800 font-bold"
                                                                : isSelected && !ans.isCorrect
                                                                    ? "border-rose-300 bg-rose-50/70 text-rose-800 font-bold"
                                                                    : "border-slate-200 dark:border-slate-800"
                                                                }`}
                                                        >
                                                            <strong>({opt.label})</strong>{" "}
                                                            <span dangerouslySetInnerHTML={{ __html: opt.body }} />
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : ans.selectedOption ? (
                                            <p className={ans.isCorrect ? "text-emerald-600 font-bold" : "text-rose-600 font-bold"}>
                                                Your Answer: ({ans.selectedOption.label}) {ans.selectedOption.body}
                                            </p>
                                        ) : null}
                                        {ans.openAnswer && (
                                            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800" dangerouslySetInnerHTML={{ __html: ans.openAnswer }} />
                                        )}
                                        {ans.hasFileUpload && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setViewerFetchFn(() => () =>
                                                        portalFetchBlob(PORTAL_ENDPOINTS.CBT_ANSWER_DOWNLOAD(ans.id, true), {
                                                            token: session.token,
                                                        })
                                                    );
                                                    setViewerDoc({
                                                        title: ans.fileUploadName || "Submitted Attachment",
                                                        filename: ans.fileUploadName || "attachment",
                                                        mimeType: "application/octet-stream",
                                                    });
                                                }}
                                                className="px-2.5 py-1 rounded bg-primary text-white font-bold inline-flex items-center gap-1"
                                            >
                                                <FileText className="w-3 h-3" /> Preview Submitted File
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}

            {/* Inline Report Card Modal */}
            {previewReport && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-3xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                        <div className="flex justify-between items-center">
                            <div>
                                <h4 className="text-base font-black text-primary dark:text-primary-accent">
                                    {previewReport.school?.name}
                                </h4>
                                <p className="font-bold">
                                    {previewReport.term?.name} ({previewReport.session?.name})
                                    {previewReport.student?.className
                                        ? ` • ${[previewReport.student.className, previewReport.student.classArmName].filter(Boolean).join(" ")}`
                                        : ""}{" "}
                                    •{" "}
                                    {previewReport.summary?.isThirdTerm
                                        ? `Annual Cumulative: ${previewReport.summary?.annualAverage ?? previewReport.summary?.percentage}% (${previewReport.summary?.grade})`
                                        : `Average: ${previewReport.summary?.percentage}%`}
                                </p>
                            </div>
                            <button type="button" onClick={() => setPreviewReport(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {previewReport.summary?.isThirdTerm && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <span className="text-slate-500">1st Term Avg</span>
                                    <p className="font-black text-sm">
                                        {previewReport.summary?.firstTermAverage !== null && previewReport.summary?.firstTermAverage !== undefined
                                            ? `${previewReport.summary.firstTermAverage}%`
                                            : "—"}
                                    </p>
                                </div>
                                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <span className="text-slate-500">2nd Term Avg</span>
                                    <p className="font-black text-sm">
                                        {previewReport.summary?.secondTermAverage !== null && previewReport.summary?.secondTermAverage !== undefined
                                            ? `${previewReport.summary.secondTermAverage}%`
                                            : "—"}
                                    </p>
                                </div>
                                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <span className="text-slate-500">3rd Term Avg</span>
                                    <p className="font-black text-sm">{previewReport.summary?.percentage}%</p>
                                </div>
                                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900">
                                    <span className="text-slate-500">Annual Cum. Avg</span>
                                    <p className="font-black text-sm text-primary dark:text-primary-accent">
                                        {previewReport.summary?.annualAverage ?? previewReport.summary?.percentage}% ({previewReport.summary?.grade})
                                    </p>
                                </div>
                            </div>
                        )}

                        <div className="overflow-x-auto border rounded-xl border-slate-200 dark:border-slate-800">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 dark:bg-slate-800 uppercase">
                                    <tr>
                                        <th className="p-2.5">Subject</th>
                                        <th className="p-2.5 text-center">CA</th>
                                        <th className="p-2.5 text-center">Exam</th>
                                        <th className="p-2.5 text-center">{previewReport.summary?.isThirdTerm ? "3rd Tot" : "Total"}</th>
                                        {previewReport.summary?.isThirdTerm && (
                                            <>
                                                <th className="p-2.5 text-center">1st</th>
                                                <th className="p-2.5 text-center">2nd</th>
                                                <th className="p-2.5 text-center">Cum.Avg</th>
                                            </>
                                        )}
                                        <th className="p-2.5 text-center">Grade</th>
                                        <th className="p-2.5">Remark</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {(previewReport.subjectScores || []).map((s: any) => (
                                        <tr key={s.subjectId}>
                                            <td className="p-2.5 font-bold">{s.subjectName}</td>
                                            <td className="p-2.5 text-center">{s.ca ?? "-"}</td>
                                            <td className="p-2.5 text-center">{s.exam ?? "-"}</td>
                                            <td className="p-2.5 text-center font-black">{s.total ?? "-"}</td>
                                            {previewReport.summary?.isThirdTerm && (
                                                <>
                                                    <td className="p-2.5 text-center">{s.firstTermTotal ?? "-"}</td>
                                                    <td className="p-2.5 text-center">{s.secondTermTotal ?? "-"}</td>
                                                    <td className="p-2.5 text-center font-black text-primary dark:text-primary-accent">
                                                        {s.cumulativeAverage ?? "-"}
                                                    </td>
                                                </>
                                            )}
                                            <td className="p-2.5 text-center font-black">
                                                {previewReport.summary?.isThirdTerm ? (s.cumulativeGrade ?? s.grade) : s.grade}
                                            </td>
                                            <td className="p-2.5">
                                                {previewReport.summary?.isThirdTerm ? (s.cumulativeRemark ?? s.remark) : s.remark}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            <InAppDocumentViewer
                document={viewerDoc}
                onFetchBlob={viewerFetchFn}
                onClose={() => {
                    setViewerDoc(null);
                    setViewerFetchFn(undefined);
                }}
            />
        </UnifiedShellLayout>
    );
}
