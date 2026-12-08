import { useCallback, useEffect, useState } from "react";
import {
    Award,
    BarChart3,
    Bell,
    BookOpen,
    BookOpenText,
    CreditCard,
    Eye,
    FileText,
    LayoutDashboard,
    Loader2,
    Plus,
    UserCheck,
    Users,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../lib/config";
import { portalFetch, portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { NewMessagePopup } from "../NewMessagePopup";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";
import { InAppENotesManager } from "../shared/InAppENotesManager";
import { InAppNotificationCenter } from "../shared/InAppNotificationCenter";

interface ParentDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function ParentDashboard({
    session,
    isOnline,
    onSwitchAccount,
    onSignOut,
}: ParentDashboardProps) {
    const [activeTab, setActiveTab] = useState("overview");
    const [data, setData] = useState<any>(null);
    const [selectedChildId, setSelectedChildId] = useState<string>("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    // Performance tab data
    const [perfData, setPerfData] = useState<any>(null);
    const [perfLoading, setPerfLoading] = useState(false);

    // Report Card inline preview modal + PDF viewer
    const [previewReport, setPreviewReport] = useState<any | null>(null);
    const [previewLoading, setPreviewLoading] = useState(false);

    // Link Another Child modal
    const [showLinkModal, setShowLinkModal] = useState(false);
    const [admInput, setAdmInput] = useState("");
    const [lookupStudent, setLookupStudent] = useState<any | null>(null);
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [linking, setLinking] = useState(false);

    // Startup announcement popup state
    const [popupDismissed, setPopupDismissed] = useState(false);

    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(
        undefined
    );

    const scope = `parent:${session.user.id}`;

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
                ENDPOINTS.PARENT_BOOTSTRAP(),
                { token: session.token },
                (fresh) => setData(fresh)
            );
            setData(res.data);
            setSelectedChildId((prev) => prev || res.data?.children?.[0]?.id || "");
        } catch (err: any) {
            setError(err?.message || "Failed to load parent workspace");
        } finally {
            setLoading(false);
        }
    }, [scope, session.token]);

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    const children: any[] = data?.children || [];
    const activeChild = children.find((c) => c.id === selectedChildId) || children[0] || null;
    const messages: any[] = data?.messages || [];
    const latestUnread = messages.find((m) => !m.isRead) || null;

    const loadPerformance = useCallback(
        async (childId: string) => {
            if (!childId) return;
            setPerfLoading(true);
            try {
                const res = await portalFetchWithVault<any>(
                    scope,
                    `perf:${childId}`,
                    PORTAL_ENDPOINTS.PARENT_PERFORMANCE(childId),
                    { token: session.token },
                    (fresh) => setPerfData(fresh)
                );
                setPerfData(res.data);
            } catch {
                // Use cached if available
            } finally {
                setPerfLoading(false);
            }
        },
        [scope, session.token]
    );

    useEffect(() => {
        if (activeChild?.id && (activeTab === "performance" || activeTab === "overview")) {
            void loadPerformance(activeChild.id);
        }
    }, [activeChild?.id, activeTab, loadPerformance]);

    const handleMarkRead = async (messageId?: string) => {
        try {
            await portalFetch(ENDPOINTS.PARENT_MESSAGES_READ(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify(messageId ? { messageId } : { markAll: true }),
            });
            setData((prev: any) =>
                prev
                    ? {
                          ...prev,
                          unreadCount: messageId ? Math.max(0, (prev.unreadCount || 1) - 1) : 0,
                          messages: (prev.messages || []).map((m: any) =>
                              !messageId || m.id === messageId ? { ...m, isRead: true } : m
                          ),
                      }
                    : prev
            );
        } catch {
            // Ignore offline
        }
    };

    const handlePreviewInlineReport = async (child: any, report: any) => {
        const termId = report.termId || report.term?.id;
        const sessionId = report.sessionId || report.session?.id;
        setPreviewLoading(true);
        try {
            const compiledRes = await portalFetchWithVault<any>(
                scope,
                `child-report:${child.id}:${sessionId}:${termId}`,
                ENDPOINTS.STUDENT_REPORT_DETAILS(child.id, termId, sessionId),
                { token: session.token }
            );
            setPreviewReport(compiledRes.data);
        } catch (err: any) {
            showToast(err?.message || "Failed to load report card details.");
        } finally {
            setPreviewLoading(false);
        }
    };

    const handleOpenChildReportPdf = (child: any, report: any, autoDownload = false) => {
        const termId = report.termId || report.term?.id;
        const sessionId = report.sessionId || report.session?.id;
        const label = `${report.term?.name || "Term"} - ${report.session?.name || "Session"}`;
        if (autoDownload) armNextPreviewAutoSave();

        setViewerFetchFn(() => async () => {
            const compiledRes = await portalFetchWithVault<any>(
                scope,
                `child-report:${child.id}:${sessionId}:${termId}`,
                ENDPOINTS.STUDENT_REPORT_DETAILS(child.id, termId, sessionId),
                { token: session.token }
            );
            return portalFetchBlob(ENDPOINTS.EXPORT_REPORT_PDF(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    report: compiledRes.data,
                    filename: `${child.firstName}_${child.lastName}_${label}_Report.pdf`,
                }),
            });
        });
        setViewerDoc({
            title: `${child.firstName} ${child.lastName} — Report Card`,
            subtitle: `${label} • ${child.admissionNumber}`,
            filename: `${child.firstName}_${child.lastName}_Report.pdf`,
            mimeType: "application/pdf",
        });
    };

    const handleOpenBillPdf = (bill: any, autoDownload = false) => {
        if (autoDownload) armNextPreviewAutoSave();
        const childFull = activeChild ? `${activeChild.firstName} ${activeChild.lastName}` : undefined;
        setViewerFetchFn(() => () =>
            portalFetchBlob(PORTAL_ENDPOINTS.EXPORT_BILL_PDF(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({ billId: bill.id, studentName: childFull }),
            })
        );
        setViewerDoc({
            title: bill.title,
            subtitle: `${bill.class?.name || ""} • ${bill.term?.name || ""} ${bill.session?.name || ""}`,
            filename: `${(bill.title || "School_Bill").replace(/\s+/g, "_")}.pdf`,
            mimeType: "application/pdf",
        });
    };

    const handleLookupChild = async () => {
        if (!admInput.trim()) return;
        setLookupError(null);
        setLookupStudent(null);
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.PARENT_LINK_CHILD(admInput.trim()), {
                token: session.token,
            });
            setLookupStudent(res?.student || null);
        } catch (err: any) {
            setLookupError(err?.message || "Student not found.");
        }
    };

    const handleLinkChild = async () => {
        if (!admInput.trim()) return;
        setLinking(true);
        setLookupError(null);
        try {
            await portalFetch(PORTAL_ENDPOINTS.PARENT_LINK_CHILD(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({ admissionNumber: admInput.trim() }),
            });
            setShowLinkModal(false);
            setAdmInput("");
            setLookupStudent(null);
            showToast("Child successfully linked to your Parent account.");
            void loadBootstrap();
        } catch (err: any) {
            setLookupError(err?.message || "Failed to link child.");
        } finally {
            setLinking(false);
        }
    };

    const navItems: ShellNavItem[] = [
        {
            id: "overview",
            label: "Overview",
            icon: <LayoutDashboard className="w-4 h-4" />,
            badge: children.length,
        },
        {
            id: "child_progress",
            label: "Child Progress",
            icon: <BookOpen className="w-4 h-4" />,
            children: [
                { id: "performance", label: "Performance" },
                { id: "reports", label: "Report Sheets", badge: activeChild?.reportStatuses?.length || 0 },
                { id: "enotes", label: "E-Notes" },
            ],
        },
        {
            id: "bills",
            label: "School Bills",
            icon: <CreditCard className="w-4 h-4" />,
            badge: activeChild?.bills?.length || 0,
        },
        {
            id: "notifications",
            label: "Notifications",
            icon: <Bell className="w-4 h-4" />,
            badge: data?.unreadCount || 0,
        },
    ];

    return (
        <UnifiedShellLayout
            session={session}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            unreadNotificationsCount={data?.unreadCount || 0}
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
                    <span>Loading Parent Portal...</span>
                </div>
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap()}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {/* Global Child Switcher */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                            {children.map((c) => {
                                const selected = activeChild?.id === c.id;
                                return (
                                    <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => setSelectedChildId(c.id)}
                                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                                            selected
                                                ? "bg-primary text-white border-primary"
                                                : "bg-white dark:bg-[#090f24] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                                        }`}
                                    >
                                        {c.firstName} {c.lastName} • {c.class?.name} {c.classArm?.name || ""}
                                    </button>
                                );
                            })}
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowLinkModal(true)}
                            className="px-3.5 py-2 rounded-xl border border-primary/30 text-primary dark:text-cyan-400 dark:border-cyan-800 bg-white dark:bg-[#090f24] text-xs font-bold inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-3.5 h-3.5" /> Link Child
                        </button>
                    </div>

                    {activeTab === "overview" && activeChild && (
                        <div className="space-y-5">
                            <div className="rounded-2xl border-2 border-primary/25 bg-white dark:bg-[#090f24] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-4">
                                    <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary dark:bg-cyan-950/60 dark:text-cyan-300 flex items-center justify-center font-black text-lg overflow-hidden shrink-0">
                                        {activeChild.passportPhoto ? (
                                            <img
                                                src={resolvePortalAssetUrl(activeChild.passportPhoto) || activeChild.passportPhoto}
                                                alt={activeChild.firstName}
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <Users className="w-6 h-6" />
                                        )}
                                    </div>
                                    <div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-primary dark:text-cyan-400">
                                            Active Ward Profile
                                        </span>
                                        <h2 className="text-lg font-black text-slate-900 dark:text-slate-100">
                                            {activeChild.firstName} {activeChild.lastName} {activeChild.middleName || ""}
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            {activeChild.admissionNumber} • {activeChild.class?.name}{" "}
                                            {activeChild.classArm?.name || ""}
                                        </p>
                                    </div>
                                </div>

                                {perfData?.classTeacher && (
                                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-xs">
                                        <p className="text-[10px] uppercase font-bold text-slate-500 flex items-center gap-1">
                                            <UserCheck className="w-3 h-3 text-emerald-600" /> Class Teacher
                                        </p>
                                        <p className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                                            {perfData.classTeacher.name}
                                        </p>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("performance")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                                >
                                    <BarChart3 className="w-4 h-4 text-primary dark:text-cyan-400" />
                                    <p className="text-xs text-slate-500 mt-2">Term Scores</p>
                                    <p className="text-base font-black mt-0.5">View Breakdown →</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("reports")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                                >
                                    <Award className="w-4 h-4 text-emerald-600" />
                                    <p className="text-xs text-slate-500 mt-2">Published Reports</p>
                                    <p className="text-2xl font-black mt-0.5">
                                        {activeChild.reportStatuses?.length ?? 0}
                                    </p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("enotes")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                                >
                                    <BookOpenText className="w-4 h-4 text-indigo-600" />
                                    <p className="text-xs text-slate-500 mt-2">Class Materials</p>
                                    <p className="text-base font-black mt-0.5">Open E-Notes →</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("bills")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 hover:border-primary/40"
                                >
                                    <CreditCard className="w-4 h-4 text-amber-600" />
                                    <p className="text-xs text-slate-500 mt-2">Active Bills</p>
                                    <p className="text-2xl font-black mt-0.5">
                                        {activeChild.bills?.length ?? 0}
                                    </p>
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === "performance" && activeChild && (
                        <div className="space-y-4">
                            {perfLoading && !perfData ? (
                                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                                    <Loader2 className="w-4 h-4 animate-spin" /> Loading Performance Ledger...
                                </div>
                            ) : !perfData?.termGroups?.length ? (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                                    No continuous assessment or exam marks recorded yet for {activeChild.firstName}.
                                </div>
                            ) : (
                                perfData.termGroups.map((group: any) => (
                                    <div
                                        key={group.key}
                                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden"
                                    >
                                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between">
                                            <div>
                                                <h4 className="text-sm font-black">
                                                    {group.termName} • {group.sessionName}
                                                </h4>
                                                <p className="text-[11px] text-slate-500">
                                                    {group.items.length} subjects
                                                </p>
                                            </div>
                                            <span className="px-3 py-1 rounded-full bg-primary/10 text-primary dark:bg-cyan-950/60 dark:text-cyan-300 text-xs font-black">
                                                Term Average: {group.average}%
                                            </span>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-xs text-left">
                                                <thead className="bg-slate-50/70 dark:bg-slate-800/50 text-slate-500 uppercase">
                                                    <tr>
                                                        <th className="p-3">Subject</th>
                                                        <th className="p-3 text-center">CA</th>
                                                        <th className="p-3 text-center">Exam</th>
                                                        <th className="p-3 text-center">Total</th>
                                                        <th className="p-3 text-center">Grade</th>
                                                        <th className="p-3">Remark</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                    {group.items.map((item: any) => (
                                                        <tr key={item.subjectId}>
                                                            <td className="p-3 font-bold">{item.subjectName}</td>
                                                            <td className="p-3 text-center">{item.caScore ?? "-"}</td>
                                                            <td className="p-3 text-center">{item.examScore ?? "-"}</td>
                                                            <td className="p-3 text-center font-black">{item.totalScore ?? "-"}</td>
                                                            <td className="p-3 text-center font-black text-primary dark:text-cyan-400">
                                                                {item.grade}
                                                            </td>
                                                            <td className="p-3 text-slate-600 dark:text-slate-300">{item.remark}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    )}

                    {activeTab === "reports" && activeChild && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(activeChild.reportStatuses || []).map((r: any) => (
                                <div
                                    key={r.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex items-center justify-between gap-3 flex-wrap"
                                >
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-emerald-600">
                                            Published Result
                                        </span>
                                        <h4 className="text-sm font-bold">
                                            {r.term?.name} • {r.session?.name}
                                        </h4>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={previewLoading}
                                            onClick={() => void handlePreviewInlineReport(activeChild, r)}
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                                        >
                                            <Eye className="w-3.5 h-3.5" />
                                            Inspect
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleOpenChildReportPdf(activeChild, r, false)}
                                            className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold inline-flex items-center gap-1.5"
                                        >
                                            <FileText className="w-3.5 h-3.5" />
                                            PDF / Save
                                        </button>
                                    </div>
                                </div>
                            ))}
                            {(!activeChild.reportStatuses ||
                                activeChild.reportStatuses.length === 0) && (
                                <p className="text-xs text-slate-400 py-8">
                                    No published reports available yet for {activeChild.firstName}.
                                </p>
                            )}
                        </div>
                    )}

                    {activeTab === "enotes" && activeChild && (
                        <InAppENotesManager
                            session={session}
                            mode="library"
                            studentId={activeChild.id}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "bills" && activeChild && (
                        <div className="space-y-4">
                            {(activeChild.bills || []).map((bill: any) => (
                                <div
                                    key={bill.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <h4 className="text-base font-bold">{bill.title}</h4>
                                            <p className="text-xs text-slate-500">
                                                {bill.class?.name} {bill.classArm?.name || ""} •{" "}
                                                {bill.term?.name} • {bill.session?.name}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <div className="text-right">
                                                <p className="text-[11px] text-slate-500">Total Bill</p>
                                                <p className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                                                    ₦{Number(bill.totalAmount || 0).toLocaleString()}
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenBillPdf(bill, true)}
                                                className="px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                                            >
                                                <FileText className="w-3.5 h-3.5" />
                                                Invoice PDF
                                            </button>
                                        </div>
                                    </div>

                                    <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800">
                                        {(bill.items || []).map((it: any) => (
                                            <div
                                                key={it.id}
                                                className="py-2 flex justify-between text-xs"
                                            >
                                                <span>{it.name}</span>
                                                <span className="font-semibold">
                                                    ₦{Number(it.amount || 0).toLocaleString()}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                            {(!activeChild.bills || activeChild.bills.length === 0) && (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                                    No published bills available for {activeChild.firstName} right now.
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

            {/* Startup New Message Popup for Parents */}
            {!popupDismissed && latestUnread && (
                <NewMessagePopup
                    message={latestUnread}
                    unreadCount={data?.unreadCount || 1}
                    onMarkRead={(id) => void handleMarkRead(id)}
                    onViewMessages={() => setActiveTab("notifications")}
                    onDismiss={() => setPopupDismissed(true)}
                />
            )}

            {/* Inline Report Card Inspection Modal */}
            {previewReport && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-3xl w-full max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <h3 className="text-base font-black text-primary dark:text-cyan-300">
                                    {previewReport.school?.name}
                                </h3>
                                <p className="text-xs font-bold">
                                    {previewReport.student?.firstName} {previewReport.student?.lastName} •{" "}
                                    {previewReport.term?.name} ({previewReport.session?.name})
                                </p>
                            </div>
                            <button type="button" onClick={() => setPreviewReport(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <span className="text-slate-500">Total Obtained</span>
                                <p className="font-black text-sm">
                                    {previewReport.summary?.totalObtained}/{previewReport.summary?.totalObtainable}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <span className="text-slate-500">
                                    {previewReport.summary?.isThirdTerm ? "Annual Cum. Avg" : "Average %"}
                                </span>
                                <p className="font-black text-sm">
                                    {previewReport.summary?.isThirdTerm
                                        ? `${previewReport.summary?.annualAverage ?? previewReport.summary?.percentage}%`
                                        : `${previewReport.summary?.percentage}%`}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <span className="text-slate-500">Grade</span>
                                <p className="font-black text-sm">{previewReport.summary?.grade}</p>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900">
                                <span className="text-slate-500">Position</span>
                                <p className="font-black text-sm">
                                    {previewReport.summary?.classPosition
                                        ? `${previewReport.summary.classPosition} of ${previewReport.summary.classSize}`
                                        : "-"}
                                </p>
                            </div>
                        </div>

                        {previewReport.summary?.isThirdTerm && (
                            <div className="grid grid-cols-3 gap-2">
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

            {/* Link Another Child Modal */}
            {showLinkModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
                    <div className="max-w-md w-full rounded-2xl bg-white dark:bg-[#090f24] border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs">
                        <div className="flex justify-between items-center">
                            <h4 className="text-sm font-black">Link Another Child</h4>
                            <button type="button" onClick={() => setShowLinkModal(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <p className="text-slate-500">
                            Enter your ward&apos;s official Admission Number to verify and link them to your Parent account.
                        </p>
                        <div className="flex gap-2">
                            <input
                                value={admInput}
                                onChange={(e) => setAdmInput(e.target.value)}
                                placeholder="e.g. SCH/2025/001"
                                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                            <button
                                type="button"
                                onClick={() => void handleLookupChild()}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Lookup
                            </button>
                        </div>
                        {lookupError && <p className="text-rose-600 font-semibold">{lookupError}</p>}
                        {lookupStudent && (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 p-3 space-y-2">
                                <p className="font-bold text-slate-900 dark:text-slate-100">
                                    {lookupStudent.firstName} {lookupStudent.lastName}
                                </p>
                                <p className="text-slate-600 dark:text-slate-300">
                                    {lookupStudent.admissionNumber} • {lookupStudent.className}{" "}
                                    {lookupStudent.armName || ""}
                                </p>
                                <button
                                    type="button"
                                    disabled={linking || lookupStudent.alreadyLinked}
                                    onClick={() => void handleLinkChild()}
                                    className="w-full py-2 rounded-xl bg-primary text-white font-bold disabled:opacity-50"
                                >
                                    {lookupStudent.alreadyLinked
                                        ? "Already Linked to a Parent"
                                        : linking
                                          ? "Linking..."
                                          : "Confirm & Link Child"}
                                </button>
                            </div>
                        )}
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
