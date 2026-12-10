import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Award,
    BarChart3,
    Bell,
    BookOpenText,
    CheckCircle2,
    CreditCard,
    Download,
    Eye,
    FileText,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    Lock,
    Plus,
    Receipt,
    Search,
    UserCheck,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../lib/config";
import { buildCsvBlob, prepareBlobDownload } from "../../lib/csvExport";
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
    onSchoolBrandingUpdated?: (school: any) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function ParentDashboard({
    session,
    isOnline,
    onSchoolBrandingUpdated,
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
    const [perfTermFilter, setPerfTermFilter] = useState("ALL");

    // Reports filter state
    const [reportStatusFilter, setReportStatusFilter] = useState<"ALL" | "PUBLISHED" | "PENDING">("ALL");

    // Bills filter state
    const [billSearch, setBillSearch] = useState("");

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
                (fresh) => {
                    setData(fresh);
                    if (fresh?.school && onSchoolBrandingUpdated) {
                        onSchoolBrandingUpdated(fresh.school);
                    }
                }
            );
            setData(res.data);
            if (res.data?.school && onSchoolBrandingUpdated) {
                onSchoolBrandingUpdated(res.data.school);
            }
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
    const childReportsAll: any[] =
        activeChild?.allReportStatuses || activeChild?.reportStatuses || [];
    const filteredChildReports = useMemo(() => {
        return childReportsAll.filter((r) => {
            const isPub = Boolean(r.isPublished);
            if (reportStatusFilter === "PUBLISHED" && !isPub) return false;
            if (reportStatusFilter === "PENDING" && isPub) return false;
            return true;
        });
    }, [childReportsAll, reportStatusFilter]);

    const filteredPerfGroups = useMemo(() => {
        const groups: any[] = perfData?.termGroups || [];
        if (perfTermFilter === "ALL") return groups;
        return groups.filter((g) => g.key === perfTermFilter);
    }, [perfData?.termGroups, perfTermFilter]);

    const activeChildBills: any[] = activeChild?.bills || [];
    const filteredBills = useMemo(() => {
        const q = billSearch.trim().toLowerCase();
        if (!q) return activeChildBills;
        return activeChildBills.filter(
            (b) =>
                (b.title || "").toLowerCase().includes(q) ||
                (b.term?.name || "").toLowerCase().includes(q) ||
                (b.session?.name || "").toLowerCase().includes(q)
        );
    }, [activeChildBills, billSearch]);
    const totalBillsAmount = useMemo(
        () => filteredBills.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0),
        [filteredBills]
    );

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

    // Identical menu grouping and labels to Web Portal (`apps/web/components/sidebar.tsx` NAV_ITEMS.parent)
    const navItems: ShellNavItem[] = [
        {
            id: "overview",
            label: "Dashboard",
            icon: <LayoutDashboard className="w-4 h-4" />,
            badge: children.length || undefined,
        },
        {
            id: "child_progress",
            label: "Child Progress",
            icon: <BarChart3 className="w-4 h-4" />,
            children: [
                { id: "performance", label: "Performance" },
                { id: "reports", label: "Report Sheets", badge: activeChild?.reportStatuses?.length || 0 },
                { id: "enotes", label: "E-Notes" },
            ],
        },
        {
            id: "bills",
            label: "School Bills",
            icon: <Receipt className="w-4 h-4" />,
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
                                        className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${selected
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
                            className="px-3.5 py-2 rounded-xl border border-primary/30 text-primary dark:text-primary-accent dark:border-primary/40 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                            <Plus className="w-3.5 h-3.5" /> Link Child
                        </button>
                    </div>

                    {activeTab === "overview" && (
                        <div className="space-y-6">
                            {/* Web-Parity Family Portal Hero */}
                            <div className="rounded-3xl border-2 border-primary bg-white dark:bg-[#090f24] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-1.5 text-primary dark:text-primary-accent font-bold text-[10px] uppercase tracking-widest">
                                        <GraduationCap className="w-3.5 h-3.5" /> Family Portal
                                    </div>
                                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white uppercase">
                                        Parent Hub
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Manage and monitor your children&apos;s academic activities, report cards, e-notes, and school bills.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowLinkModal(true)}
                                    className="px-4 py-2.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                                >
                                    <Plus className="w-3.5 h-3.5" /> Link Child Profile
                                </button>
                            </div>

                            {children.length === 0 ? (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center space-y-3 max-w-lg mx-auto">
                                    <GraduationCap className="w-10 h-10 text-amber-500 mx-auto" />
                                    <h3 className="text-base font-black">No Connected Child Profiles</h3>
                                    <p className="text-xs text-slate-500">
                                        Link your ward using their official school Admission Number to view report cards, grades, and bills.
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setShowLinkModal(true)}
                                        className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5"
                                    >
                                        <Plus className="w-3.5 h-3.5" /> Link Child Now
                                    </button>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    <h3 className="text-sm font-black flex items-center gap-2 text-slate-800 dark:text-slate-100">
                                        <UserCheck className="w-4 h-4 text-primary" /> Registered Children ({children.length})
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {children.map((child) => {
                                            const isSelected = activeChild?.id === child.id;
                                            return (
                                                <div
                                                    key={child.id}
                                                    onClick={() => setSelectedChildId(child.id)}
                                                    className={`rounded-2xl border bg-white dark:bg-[#090f24] p-5 space-y-4 transition cursor-pointer ${isSelected
                                                            ? "border-primary ring-2 ring-primary/15"
                                                            : "border-slate-200 dark:border-slate-800 hover:border-primary/40"
                                                        }`}
                                                >
                                                    <div className="flex items-center justify-between gap-3">
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent flex items-center justify-center font-black overflow-hidden shrink-0">
                                                                {child.passportPhoto ? (
                                                                    <img
                                                                        src={resolvePortalAssetUrl(child.passportPhoto) || child.passportPhoto}
                                                                        alt={child.firstName}
                                                                        className="w-full h-full object-cover"
                                                                    />
                                                                ) : (
                                                                    `${child.firstName?.[0] || ""}${child.lastName?.[0] || ""}`
                                                                )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <h4 className="text-base font-black truncate">
                                                                    {child.firstName} {child.lastName}
                                                                </h4>
                                                                <p className="text-[11px] font-mono text-slate-500">
                                                                    Adm: {child.admissionNumber}
                                                                </p>
                                                            </div>
                                                        </div>
                                                        {isSelected && (
                                                            <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[10px] font-bold uppercase shrink-0">
                                                                Active
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                                                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                            <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                                                Active Class
                                                            </span>
                                                            <strong className="text-slate-900 dark:text-white">
                                                                {child.class?.name} {child.classArm?.name || ""}
                                                            </strong>
                                                        </div>
                                                        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                                                            <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                                                Gender
                                                            </span>
                                                            <strong className="capitalize text-slate-900 dark:text-white">
                                                                {String(child.gender || "-").toLowerCase()}
                                                            </strong>
                                                        </div>
                                                    </div>

                                                    {isSelected && perfData?.classTeacher && (
                                                        <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 text-xs">
                                                            <UserCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                                                            <div>
                                                                <span className="text-[10px] uppercase font-bold text-slate-500 block">
                                                                    Class Teacher
                                                                </span>
                                                                <strong className="text-indigo-800 dark:text-indigo-200">
                                                                    {perfData.classTeacher.name}
                                                                </strong>
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedChildId(child.id);
                                                                setActiveTab("enotes");
                                                            }}
                                                            className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                        >
                                                            <BookOpenText className="w-3.5 h-3.5" /> E-Notes
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedChildId(child.id);
                                                                setActiveTab("performance");
                                                            }}
                                                            className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                        >
                                                            <BarChart3 className="w-3.5 h-3.5" /> Scores
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedChildId(child.id);
                                                                setActiveTab("reports");
                                                            }}
                                                            className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                        >
                                                            <Award className="w-3.5 h-3.5" /> Reports
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setSelectedChildId(child.id);
                                                                setActiveTab("bills");
                                                            }}
                                                            className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center justify-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800"
                                                        >
                                                            <CreditCard className="w-3.5 h-3.5" /> Bills
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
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
                                <>
                                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                                        <div>
                                            <h3 className="text-sm font-black">
                                                {activeChild.firstName} {activeChild.lastName} — Academic Performance
                                            </h3>
                                            <p className="text-[11px] text-slate-500">
                                                CA &amp; Exam breakdown scored against your school&apos;s active grading rules.
                                            </p>
                                        </div>
                                        <select
                                            value={perfTermFilter}
                                            onChange={(e) => setPerfTermFilter(e.target.value)}
                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                        >
                                            <option value="ALL">All Terms ({perfData.termGroups.length})</option>
                                            {perfData.termGroups.map((g: any) => (
                                                <option key={g.key} value={g.key}>
                                                    {g.termName} • {g.sessionName}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {filteredPerfGroups.map((group: any) => {
                                        const gradedCount = group.items.filter(
                                            (it: any) => it.totalScore !== null && it.totalScore !== undefined
                                        ).length;
                                        const passCount = group.items.filter(
                                            (it: any) => Number(it.totalScore ?? 0) >= 50
                                        ).length;
                                        return (
                                            <div
                                                key={group.key}
                                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden"
                                            >
                                                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex flex-wrap items-center justify-between gap-2">
                                                    <div>
                                                        <h4 className="text-sm font-black">
                                                            {group.termName} • {group.sessionName}
                                                        </h4>
                                                        <p className="text-[11px] text-slate-500">
                                                            {gradedCount} graded subjects • Pass Rate:{" "}
                                                            {gradedCount > 0 ? Math.round((passCount / gradedCount) * 100) : 0}%
                                                            {group.bestSubject
                                                                ? ` • Best: ${group.bestSubject.subjectName} (${group.bestSubject.score})`
                                                                : ""}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <span className="px-3 py-1 rounded-full bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent text-xs font-black">
                                                            Term Average: {group.average}%
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const dl = prepareBlobDownload({
                                                                    blob: buildCsvBlob(
                                                                        ["Subject", "CA", "Exam", "Total", "Grade", "Remark"],
                                                                        group.items.map((it: any) => [
                                                                            it.subjectName,
                                                                            it.caScore ?? "-",
                                                                            it.examScore ?? "-",
                                                                            it.totalScore ?? "-",
                                                                            it.grade,
                                                                            it.remark,
                                                                        ])
                                                                    ),
                                                                    title: `${activeChild.firstName} ${group.termName} Scores`,
                                                                    filename: `${activeChild.firstName}_${group.termName}_Scores.csv`.replace(/\s+/g, "_"),
                                                                    mimeType: "text/csv;charset=utf-8",
                                                                });
                                                                setViewerFetchFn(() => dl.fetchFn);
                                                                setViewerDoc(dl.doc);
                                                            }}
                                                            className="px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1"
                                                        >
                                                            <Download className="w-3.5 h-3.5" /> CSV
                                                        </button>
                                                    </div>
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
                                                            {group.items.map((item: any) => {
                                                                const g = String(item.grade || "").toUpperCase();
                                                                const badgeCls = g.startsWith("A")
                                                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                                    : g.startsWith("B")
                                                                        ? "bg-blue-50 text-blue-700 border-blue-200"
                                                                        : g.startsWith("C")
                                                                            ? "bg-amber-50 text-amber-700 border-amber-200"
                                                                            : g.startsWith("F")
                                                                                ? "bg-rose-50 text-rose-700 border-rose-200"
                                                                                : "bg-slate-100 text-slate-700 border-slate-200";
                                                                return (
                                                                    <tr key={item.subjectId}>
                                                                        <td className="p-3 font-bold">{item.subjectName}</td>
                                                                        <td className="p-3 text-center">{item.caScore ?? "-"}</td>
                                                                        <td className="p-3 text-center">{item.examScore ?? "-"}</td>
                                                                        <td className="p-3 text-center font-black">{item.totalScore ?? "-"}</td>
                                                                        <td className="p-3 text-center">
                                                                            <span className={`px-2 py-0.5 rounded border font-black ${badgeCls}`}>
                                                                                {item.grade}
                                                                            </span>
                                                                        </td>
                                                                        <td className="p-3 text-slate-600 dark:text-slate-300">{item.remark}</td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </>
                            )}
                        </div>
                    )}

                    {activeTab === "reports" && activeChild && (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div>
                                    <h3 className="text-sm font-black">
                                        {activeChild.firstName} {activeChild.lastName} — Report Sheets
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Preview or download official published termly report sheets.
                                    </p>
                                </div>
                                <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl gap-1">
                                    {(
                                        [
                                            { id: "ALL", label: `All (${childReportsAll.length})` },
                                            {
                                                id: "PUBLISHED",
                                                label: `Published (${childReportsAll.filter((r) => Boolean(r.isPublished)).length})`,
                                            },
                                            {
                                                id: "PENDING",
                                                label: `Pending (${childReportsAll.filter((r) => !r.isPublished).length})`,
                                            },
                                        ] as const
                                    ).map((tab) => (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setReportStatusFilter(tab.id)}
                                            className={`px-3 py-1 rounded-lg font-bold ${reportStatusFilter === tab.id
                                                    ? "bg-primary text-white"
                                                    : "text-slate-600 dark:text-slate-300"
                                                }`}
                                        >
                                            {tab.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {filteredChildReports.map((r: any) => {
                                    const isPub = Boolean(r.isPublished);
                                    return (
                                        <div
                                            key={r.id}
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
                                                    {r.term?.name} • {r.session?.name}
                                                </h4>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    disabled={previewLoading || !isPub}
                                                    onClick={() => void handlePreviewInlineReport(activeChild, r)}
                                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-45"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    Inspect
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={!isPub}
                                                    onClick={() => handleOpenChildReportPdf(activeChild, r, false)}
                                                    className="px-3 py-2 rounded-xl bg-primary text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                                                >
                                                    <FileText className="w-3.5 h-3.5" />
                                                    PDF / Save
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                                {filteredChildReports.length === 0 && (
                                    <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-8 text-center text-xs text-slate-400">
                                        No reports match your filter for {activeChild.firstName}.
                                    </div>
                                )}
                            </div>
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
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                                <div>
                                    <h3 className="text-sm font-black">
                                        School Fee Bills ({filteredBills.length})
                                    </h3>
                                    <p className="text-[11px] text-slate-500">
                                        Total Published Fees: <strong className="text-emerald-600">₦{totalBillsAmount.toLocaleString()}</strong>
                                    </p>
                                </div>
                                <div className="relative min-w-[200px]">
                                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <input
                                        value={billSearch}
                                        onChange={(e) => setBillSearch(e.target.value)}
                                        placeholder="Search bill or term..."
                                        className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                    />
                                </div>
                            </div>

                            {filteredBills.map((bill: any) => (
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
                            {filteredBills.length === 0 && (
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
                                <h3 className="text-base font-black text-primary dark:text-primary-accent">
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
