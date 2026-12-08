import { useCallback, useEffect, useState } from "react";
import {
    AlertTriangle,
    Award,
    Bell,
    BookOpen,
    CheckCircle2,
    Clock,
    Download,
    Eye,
    FileText,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    Monitor,
    Play,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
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
    onEnterExamRoom: () => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function StudentPortalDashboard({
    session,
    isOnline,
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
    const [cbtData, setCbtData] = useState<{ assignments: any[]; testExams: any[] } | null>(null);
    const [cbtLoading, setCbtLoading] = useState(false);
    const [scriptModal, setScriptModal] = useState<any | null>(null);
    const [loadingScript, setLoadingScript] = useState(false);

    // Reports state
    const [reportSessionFilter, setReportSessionFilter] = useState("ALL");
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

    const loadBootstrap = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "bootstrap",
                ENDPOINTS.STUDENT_BOOTSTRAP(),
                { token: session.token },
                (fresh) => setData(fresh)
            );
            setData(res.data);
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
    const reports: any[] = data?.publishedReports || [];
    const sessions: any[] = data?.sessions || [];
    const eNotes: any[] = data?.eNotes || [];
    const examsSummary: any[] = data?.exams || [];
    const announcements: any[] = data?.announcements || [];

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

    const navItems: ShellNavItem[] = [
        { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
        {
            id: "cbt",
            label: "Assessment / CBT",
            icon: <Monitor className="w-4 h-4" />,
            badge: examsSummary.length || undefined,
        },
        {
            id: "enotes",
            label: "E-Notes",
            icon: <BookOpen className="w-4 h-4" />,
            badge: eNotes.length || undefined,
        },
        {
            id: "reports",
            label: "Report Cards",
            icon: <Award className="w-4 h-4" />,
            badge: reports.length || undefined,
        },
        {
            id: "notifications",
            label: "Notifications",
            icon: <Bell className="w-4 h-4" />,
            badge: announcements.length || undefined,
        },
    ];

    const filteredReports = reports.filter(
        (r) => reportSessionFilter === "ALL" || r.sessionId === reportSessionFilter
    );

    const activeAssessmentsList =
        cbtSubTab === "ASSIGNMENT"
            ? cbtData?.assignments ||
            examsSummary.filter((e) => (e.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT"))
            : cbtData?.testExams ||
            examsSummary.filter((e) => !(e.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT"));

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
                    {activeTab === "overview" && (
                        <div className="space-y-5">
                            {/* Student Greeting Hero */}
                            <div className="rounded-3xl border-2 border-primary/25 bg-white dark:bg-[#090f24] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary dark:bg-cyan-950/60 dark:text-cyan-300 flex items-center justify-center overflow-hidden shrink-0">
                                        {student?.passportPhoto ? (
                                            <img
                                                src={resolvePortalAssetUrl(student.passportPhoto) || student.passportPhoto}
                                                alt={student.firstName}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <GraduationCap className="w-7 h-7" />
                                        )}
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary dark:text-cyan-400">
                                            Student Academic Space
                                        </span>
                                        <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">
                                            Welcome, {student?.firstName} {student?.lastName}
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            {student?.admissionNumber} • {student?.class?.name}{" "}
                                            {student?.classArm?.name || ""} • {data?.activeTerm?.name || "Current Term"}
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={onEnterExamRoom}
                                    className="px-5 py-3 rounded-2xl bg-primary text-white text-xs font-black inline-flex items-center justify-center gap-2 shadow-sm hover:opacity-95"
                                >
                                    <Play className="w-4 h-4" />
                                    Launch Offline CBT Exam Room
                                </button>
                            </div>

                            {/* 4 Quick Hubs matching Web /student */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("cbt")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                                >
                                    <Monitor className="w-5 h-5 text-primary dark:text-cyan-400" />
                                    <p className="text-xs text-slate-500 mt-2">Tests & Assignments</p>
                                    <p className="text-2xl font-black mt-0.5">{examsSummary.length}</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("enotes")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                                >
                                    <BookOpen className="w-5 h-5 text-emerald-600" />
                                    <p className="text-xs text-slate-500 mt-2">Course E-Notes</p>
                                    <p className="text-2xl font-black mt-0.5">{eNotes.length}</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("reports")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                                >
                                    <Award className="w-5 h-5 text-amber-600" />
                                    <p className="text-xs text-slate-500 mt-2">Published Reports</p>
                                    <p className="text-2xl font-black mt-0.5">{reports.length}</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("notifications")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                                >
                                    <Bell className="w-5 h-5 text-indigo-600" />
                                    <p className="text-xs text-slate-500 mt-2">Announcements</p>
                                    <p className="text-2xl font-black mt-0.5">{announcements.length}</p>
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === "cbt" && (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-cyan-900/40 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setCbtSubTab("TEST_EXAM")}
                                        className={`px-3.5 py-2 rounded-xl text-xs font-bold ${cbtSubTab === "TEST_EXAM"
                                            ? "bg-primary text-white"
                                            : "bg-slate-100 dark:bg-slate-800"
                                            }`}
                                    >
                                        Tests & Exams
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCbtSubTab("ASSIGNMENT")}
                                        className={`px-3.5 py-2 rounded-xl text-xs font-bold ${cbtSubTab === "ASSIGNMENT"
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
                                    className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-2"
                                >
                                    <Play className="w-3.5 h-3.5" /> Open Exam Player
                                </button>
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
                                        return (
                                            <div
                                                key={ex.id}
                                                className="rounded-2xl border border-slate-200 dark:border-cyan-900/40 bg-white dark:bg-[#090f24] p-4 space-y-3"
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
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 inline-flex items-center gap-1">
                                                            <Clock className="w-3 h-3" />
                                                            {ex.isActive ? "Active" : ex.isClosed ? "Closed" : "Upcoming"}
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
                                                        Due {new Date(ex.endAt).toLocaleDateString()} • {ex.duration} mins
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
                        <div className="space-y-4">
                            {sessions.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setReportSessionFilter("ALL")}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${reportSessionFilter === "ALL"
                                            ? "bg-primary text-white border-primary"
                                            : "border-slate-200 dark:border-slate-700"
                                            }`}
                                    >
                                        All Sessions
                                    </button>
                                    {sessions.map((s) => (
                                        <button
                                            key={s.id}
                                            type="button"
                                            onClick={() => setReportSessionFilter(s.id)}
                                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${reportSessionFilter === s.id
                                                ? "bg-primary text-white border-primary"
                                                : "border-slate-200 dark:border-slate-700"
                                                }`}
                                        >
                                            {s.name}
                                        </button>
                                    ))}
                                </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {filteredReports.map((rep) => (
                                    <div
                                        key={rep.id}
                                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex items-center justify-between gap-3 flex-wrap"
                                    >
                                        <div>
                                            <span className="text-[10px] font-bold uppercase text-emerald-600">
                                                Published Report
                                            </span>
                                            <h4 className="text-sm font-bold">
                                                {rep.term?.name} • {rep.session?.name}
                                            </h4>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                disabled={loadingPreview}
                                                onClick={() => void handlePreviewReportInline(rep)}
                                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1"
                                            >
                                                <Eye className="w-3.5 h-3.5" /> Preview
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenReportPdf(rep, true)}
                                                className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1"
                                            >
                                                <Download className="w-3.5 h-3.5" /> PDF
                                            </button>
                                        </div>
                                    </div>
                                ))}
                                {filteredReports.length === 0 && (
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center text-xs text-slate-400">
                                        No published report cards yet for this session.
                                    </div>
                                )}
                            </div>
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
                        <div className="flex justify-between items-center">
                            <div>
                                <h4 className="text-sm font-black">{scriptModal.exam?.title}</h4>
                                <p className="text-slate-500">
                                    Score: {scriptModal.score ?? "-"} / {scriptModal.exam?.totalScore} • Grade: {scriptModal.grade || "-"}
                                </p>
                            </div>
                            <button type="button" onClick={() => setScriptModal(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="space-y-2.5">
                            {(scriptModal.answers || []).map((ans: any, idx: number) => (
                                <div key={ans.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                                    <p className="font-bold">
                                        {idx + 1}. <span dangerouslySetInnerHTML={{ __html: ans.question?.body || "" }} />
                                    </p>
                                    {ans.selectedOption && (
                                        <p className={ans.isCorrect ? "text-emerald-600 font-bold" : "text-rose-600 font-bold"}>
                                            Your Answer: ({ans.selectedOption.label}) {ans.selectedOption.body}
                                        </p>
                                    )}
                                    {ans.openAnswer && (
                                        <div className="p-2 rounded bg-slate-50 dark:bg-slate-900" dangerouslySetInnerHTML={{ __html: ans.openAnswer }} />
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
                            ))}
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
                                <h4 className="text-base font-black text-primary dark:text-cyan-300">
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
                                    <p className="font-black text-sm text-primary dark:text-cyan-300">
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
                                                    <td className="p-2.5 text-center font-black text-primary dark:text-cyan-300">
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
