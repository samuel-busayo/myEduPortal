import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ArrowLeftRight,
    Award,
    Bell,
    BookOpen,
    Download,
    FileSpreadsheet,
    FileText,
    LayoutDashboard,
    Loader2,
    MonitorPlay,
    Search,
    Sparkles,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { isDesktopRuntime } from "../../lib/runtimePlatform";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";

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
    const [noteSearch, setNoteSearch] = useState("");
    const [subjectFilter, setSubjectFilter] = useState("ALL");
    const [selectedTermId, setSelectedTermId] = useState("");
    const [selectedSessionId, setSelectedSessionId] = useState("");
    const [breakdown, setBreakdown] = useState<any>(null);
    const [loadingBreakdown, setLoadingBreakdown] = useState(false);
    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(
        undefined
    );
    const [showEnterExamPrompt, setShowEnterExamPrompt] = useState(false);

    const scope = `student:${session.user.id}`;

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
            if (!selectedSessionId && res.data?.activeSession?.id) {
                setSelectedSessionId(res.data.activeSession.id);
            }
            if (!selectedTermId && res.data?.activeTerm?.id) {
                setSelectedTermId(res.data.activeTerm.id);
            }
        } catch (err: any) {
            setError(err?.message || "Failed to load student workspace");
        } finally {
            setLoading(false);
        }
    }, [scope, selectedSessionId, selectedTermId, session.token]);

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    const student = data?.student;

    useEffect(() => {
        if (!student?.id || !selectedTermId || !selectedSessionId) return;
        let cancelled = false;
        setLoadingBreakdown(true);
        portalFetchWithVault<any>(
            scope,
            `breakdown:${selectedSessionId}:${selectedTermId}`,
            ENDPOINTS.STUDENT_REPORT_BREAKDOWN(
                student.id,
                selectedTermId,
                selectedSessionId
            ),
            { token: session.token },
            (fresh) => {
                if (!cancelled) setBreakdown(fresh);
            }
        )
            .then((res) => {
                if (!cancelled) setBreakdown(res.data);
            })
            .catch(() => {
                if (!cancelled) setBreakdown(null);
            })
            .finally(() => {
                if (!cancelled) setLoadingBreakdown(false);
            });
        return () => {
            cancelled = true;
        };
    }, [scope, selectedSessionId, selectedTermId, session.token, student?.id]);

    const filteredNotes = useMemo(() => {
        const list = Array.isArray(data?.eNotes) ? data.eNotes : [];
        return list.filter((n: any) => {
            if (subjectFilter !== "ALL" && n.subjectId !== subjectFilter) return false;
            if (noteSearch.trim()) {
                const q = noteSearch.toLowerCase();
                return (
                    (n.title || "").toLowerCase().includes(q) ||
                    (n.subject?.name || "").toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [data?.eNotes, noteSearch, subjectFilter]);

    const handleOpenENote = (note: any) => {
        setViewerFetchFn(() => async () => {
            return portalFetchBlob(ENDPOINTS.ENOTE_DOWNLOAD(note.id), {
                token: session.token,
            });
        });
        setViewerDoc({
            title: note.title || note.fileName,
            subtitle: `${note.subject?.name || "Subject"} • ${note.uploader?.name || "Teacher"}`,
            filename: note.fileName || "note.pdf",
            mimeType: note.mimeType || "application/pdf",
        });
    };

    const handleOpenPublishedReportPdf = async (reportStatus: any) => {
        if (!student?.id) return;
        const termId = reportStatus.termId || reportStatus.term?.id;
        const sessionId = reportStatus.sessionId || reportStatus.session?.id;
        const label = `${reportStatus.term?.name || "Term"} - ${reportStatus.session?.name || "Session"}`;

        setViewerFetchFn(() => async () => {
            const compiledRes = await portalFetchWithVault<any>(
                scope,
                `report-details:${sessionId}:${termId}`,
                ENDPOINTS.STUDENT_REPORT_DETAILS(student.id, termId, sessionId),
                { token: session.token }
            );
            return portalFetchBlob(ENDPOINTS.EXPORT_REPORT_PDF(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    report: compiledRes.data,
                    filename: `${student.firstName}_${student.lastName}_${label}_Report.pdf`,
                }),
            });
        });
        setViewerDoc({
            title: `Official Report Card (${label})`,
            subtitle: `${student.firstName} ${student.lastName} • ${student.admissionNumber}`,
            filename: `${student.firstName}_${student.lastName}_Report_${termId}.pdf`,
            mimeType: "application/pdf",
        });
    };

    const navItems: ShellNavItem[] = [
        { id: "overview", label: "Overview", icon: <LayoutDashboard className="w-4 h-4" /> },
        {
            id: "enotes",
            label: "E-Notes",
            icon: <BookOpen className="w-4 h-4" />,
            badge: data?.eNotes?.length || 0,
        },
        { id: "results", label: "Results", icon: <FileSpreadsheet className="w-4 h-4" /> },
        {
            id: "reports",
            label: "Report Cards",
            icon: <Award className="w-4 h-4" />,
            badge: data?.publishedReports?.length || 0,
        },
        {
            id: "notices",
            label: "Notices",
            icon: <Bell className="w-4 h-4" />,
            badge: data?.announcements?.length || 0,
        },
    ];

    const unsubmittedExams = Array.isArray(data?.exams)
        ? data.exams.filter((ex: any) => !ex.submission || ex.submission.status === "IN_PROGRESS")
        : [];

    return (
        <UnifiedShellLayout
            session={session}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
            onEnterExamRoom={() => setShowEnterExamPrompt(true)}
        >
            {loading && !data ? (
                <div className="flex items-center justify-center py-20 gap-3 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading Student Portal...</span>
                </div>
            ) : error && !data ? (
                <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 p-6 text-sm text-rose-700 dark:text-rose-300 space-y-3">
                    <p>{error}</p>
                    <button
                        type="button"
                        onClick={() => void loadBootstrap()}
                        className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
                    >
                        Retry
                    </button>
                </div>
            ) : (
                <div className="space-y-6">
                    {activeTab === "overview" && (
                        <>
                            {/* Student Banner + Exam Room Bridge Hero */}
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                                <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4 shadow-xs">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-bold text-lg shrink-0"
                                            style={{
                                                backgroundColor:
                                                    session.school.themePrimary || "#1e3a5f",
                                            }}
                                        >
                                            {(student?.firstName || session.user.name).slice(0, 2).toUpperCase()}
                                        </div>
                                        <div>
                                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                                                <Sparkles className="w-3.5 h-3.5" />
                                                Student Portal Ecosystem
                                            </span>
                                            <h2 className="text-lg font-bold">
                                                {student?.firstName} {student?.lastName}
                                            </h2>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                {student?.admissionNumber} • {student?.class?.name}{" "}
                                                {student?.classArm?.name || ""}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60">
                                            <p className="text-[11px] text-slate-500">Enrolled Subjects</p>
                                            <p className="text-lg font-bold">
                                                {data?.subjects?.length ?? 0}
                                            </p>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60">
                                            <p className="text-[11px] text-slate-500">Study E-Notes</p>
                                            <p className="text-lg font-bold">
                                                {data?.eNotes?.length ?? 0}
                                            </p>
                                        </div>
                                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/60">
                                            <p className="text-[11px] text-slate-500">Published Reports</p>
                                            <p className="text-lg font-bold">
                                                {data?.publishedReports?.length ?? 0}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Pre-Existing Offline CBT Exam Room Bridge Card */}
                                <div className="lg:col-span-5 rounded-2xl bg-slate-900 dark:bg-slate-900 border border-indigo-500/40 text-white p-5 flex flex-col justify-between gap-4 shadow-lg">
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between">
                                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-2.5 py-1 rounded-full">
                                                <MonitorPlay className="w-3.5 h-3.5" />
                                                Exam Room Bridge
                                            </span>
                                            {unsubmittedExams.length > 0 && (
                                                <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                                                    {unsubmittedExams.length} Ready
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="text-base font-bold pt-1">
                                            CBT, Practicals & Assignments
                                        </h3>
                                        <p className="text-xs text-blue-100/90 leading-relaxed">
                                            Enter the isolated Exam Room to sync offline test papers, launch kiosk CBT assessments, or complete Word/Spreadsheet/Slide practicals.
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setShowEnterExamPrompt(true)}
                                        className="w-full py-2.5 px-4 rounded-xl bg-white text-indigo-900 hover:bg-blue-50 font-bold text-xs inline-flex items-center justify-center gap-2 transition shadow"
                                    >
                                        <ArrowLeftRight className="w-4 h-4" />
                                        Enter Exam Room
                                    </button>
                                </div>
                            </div>

                            {/* Recent E-Notes & Notices */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-bold">Latest E-Notes</h3>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("enotes")}
                                            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400"
                                        >
                                            View All →
                                        </button>
                                    </div>
                                    <div className="space-y-2">
                                        {(data?.eNotes || []).slice(0, 4).map((note: any) => (
                                            <button
                                                key={note.id}
                                                type="button"
                                                onClick={() => handleOpenENote(note)}
                                                className="w-full flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 text-left"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold truncate">
                                                        {note.title}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 truncate">
                                                        {note.subject?.name} • {note.fileName}
                                                    </p>
                                                </div>
                                                <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                                            </button>
                                        ))}
                                        {(!data?.eNotes || data.eNotes.length === 0) && (
                                            <p className="text-xs text-slate-400 py-4 text-center">
                                                No E-Notes uploaded for your subjects yet.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-bold">School Announcements</h3>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("notices")}
                                            className="text-xs font-semibold text-indigo-600 dark:text-indigo-400"
                                        >
                                            View All →
                                        </button>
                                    </div>
                                    <div className="space-y-2">
                                        {(data?.announcements || []).slice(0, 4).map((a: any) => (
                                            <div
                                                key={a.id}
                                                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800"
                                            >
                                                <p className="text-xs font-bold">{a.title}</p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                                                    {a.body}
                                                </p>
                                            </div>
                                        ))}
                                        {(!data?.announcements || data.announcements.length === 0) && (
                                            <p className="text-xs text-slate-400 py-4 text-center">
                                                No student announcements at the moment.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}

                    {activeTab === "enotes" && (
                        <div className="space-y-4">
                            <div className="flex flex-col sm:flex-row gap-3">
                                <div className="relative flex-1">
                                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={noteSearch}
                                        onChange={(e) => setNoteSearch(e.target.value)}
                                        placeholder="Search E-Notes by title or subject..."
                                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
                                    />
                                </div>
                                <select
                                    value={subjectFilter}
                                    onChange={(e) => setSubjectFilter(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
                                >
                                    <option value="ALL">All Subjects</option>
                                    {(data?.subjects || []).map((s: any) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {filteredNotes.map((note: any) => (
                                    <div
                                        key={note.id}
                                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
                                    >
                                        <div className="min-w-0">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                                                {note.subject?.name}
                                            </span>
                                            <p className="text-sm font-bold truncate mt-0.5">
                                                {note.title}
                                            </p>
                                            <p className="text-xs text-slate-500 truncate">
                                                {note.uploader?.name || "Teacher"} • {note.fileName}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleOpenENote(note)}
                                            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            Read
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeTab === "results" && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap gap-3">
                                <select
                                    value={selectedSessionId}
                                    onChange={(e) => setSelectedSessionId(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
                                >
                                    {(data?.sessions || []).map((s: any) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name}
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={selectedTermId}
                                    onChange={(e) => setSelectedTermId(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
                                >
                                    {(
                                        data?.sessions?.find((s: any) => s.id === selectedSessionId)
                                            ?.terms || []
                                    ).map((t: any) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {loadingBreakdown ? (
                                <div className="py-12 text-center text-sm text-slate-500">
                                    Loading termly scores...
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                                    <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap gap-4 text-xs">
                                        <span>
                                            <strong>Average:</strong>{" "}
                                            {breakdown?.summary?.averageScore ?? "-"}%
                                        </span>
                                        <span>
                                            <strong>Total Score:</strong>{" "}
                                            {breakdown?.summary?.totalScore ?? "-"}
                                        </span>
                                        <span>
                                            <strong>Subjects:</strong>{" "}
                                            {breakdown?.summary?.totalSubjects ?? 0}
                                        </span>
                                        {breakdown?.summary?.position && (
                                            <span>
                                                <strong>Class Position:</strong>{" "}
                                                {breakdown.summary.position}
                                            </span>
                                        )}
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-xs text-left">
                                            <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                                                <tr>
                                                    <th className="p-3">Subject</th>
                                                    <th className="p-3">CA</th>
                                                    <th className="p-3">Exam</th>
                                                    <th className="p-3">Total</th>
                                                    <th className="p-3">Grade</th>
                                                    <th className="p-3">Remark</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                {(breakdown?.breakdown || []).map(
                                                    (row: any, idx: number) => (
                                                        <tr key={idx}>
                                                            <td className="p-3 font-semibold">
                                                                {row.subject}
                                                            </td>
                                                            <td className="p-3">{row.caScore}</td>
                                                            <td className="p-3">{row.examScore}</td>
                                                            <td className="p-3 font-bold">
                                                                {row.totalScore}
                                                            </td>
                                                            <td className="p-3">{row.grade}</td>
                                                            <td className="p-3">{row.remark}</td>
                                                        </tr>
                                                    )
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === "reports" && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(data?.publishedReports || []).map((r: any) => (
                                <div
                                    key={r.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
                                >
                                    <div>
                                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                                            Published Report
                                        </span>
                                        <h4 className="text-sm font-bold mt-1">
                                            {r.term?.name} • {r.session?.name}
                                        </h4>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => void handleOpenPublishedReportPdf(r)}
                                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                                    >
                                        <FileText className="w-3.5 h-3.5" />
                                        View / Save PDF
                                    </button>
                                </div>
                            ))}
                            {(!data?.publishedReports || data.publishedReports.length === 0) && (
                                <div className="col-span-full text-center py-12 text-xs text-slate-400">
                                    No published report cards yet for this student profile.
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === "notices" && (
                        <div className="space-y-3">
                            {(data?.announcements || []).map((a: any) => (
                                <div
                                    key={a.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <h4 className="text-sm font-bold">{a.title}</h4>
                                        <span className="text-[11px] text-slate-400">
                                            {new Date(a.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                                        {a.body}
                                    </p>
                                    <p className="text-[11px] text-slate-400">
                                        From: {a.senderName}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Dual-Ecosystem Prompt Switcher Modal */}
            {showEnterExamPrompt && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                        <div className="p-6 text-center space-y-3">
                            <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                                <ArrowLeftRight className="w-6 h-6" />
                            </div>
                            <h3 className="text-lg font-bold">Enter Exam Room?</h3>
                            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                                {isDesktopRuntime()
                                    ? "You are switching from the Student Portal to the isolated CBT Exam Room (staying in Landscape). You can click 'Exit Exam Room' anytime when no exam is running."
                                    : "You are switching to the CBT Exam Room. Your phone/tablet screen will rotate to Landscape to support full exam & practical tools until you tap 'Exit Exam Room'."}
                            </p>
                        </div>
                        <div className="p-4 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex gap-3">
                            <button
                                type="button"
                                onClick={() => setShowEnterExamPrompt(false)}
                                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold"
                            >
                                Stay in Portal
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setShowEnterExamPrompt(false);
                                    onEnterExamRoom();
                                }}
                                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold"
                            >
                                Enter Exam Room
                            </button>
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

