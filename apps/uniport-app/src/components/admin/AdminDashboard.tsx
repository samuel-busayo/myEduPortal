import { useCallback, useEffect, useState } from "react";
import {
    AlertTriangle,
    BookOpen,
    CheckCircle2,
    FileText,
    LayoutDashboard,
    Loader2,
    Megaphone,
    RefreshCw,
    Settings,
    Users,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { portalFetch, portalFetchWithVault } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";
import { InAppAssessmentHub } from "../shared/InAppAssessmentHub";
import { InAppBroadsheetView } from "../shared/InAppBroadsheetView";
import { InAppENotesManager } from "../shared/InAppENotesManager";
import { InAppNotificationCenter } from "../shared/InAppNotificationCenter";
import { AdminAcademicsWorkspace } from "./AdminAcademicsWorkspace";
import { AdminBillsAnnouncementsSettings } from "./AdminBillsAnnouncementsSettings";
import { AdminUsersWorkspace } from "./AdminUsersWorkspace";

interface AdminDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    campusOverride?: { id: string; name: string } | null;
    onExitCampusDrillDown?: () => void;
    onSchoolBrandingUpdated?: (school: any) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function AdminDashboard({
    session,
    isOnline,
    campusOverride,
    onExitCampusDrillDown,
    onSchoolBrandingUpdated,
    onSwitchAccount,
    onSignOut,
}: AdminDashboardProps) {
    const [activeTab, setActiveTab] = useState("overview");
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [expiryAlert, setExpiryAlert] = useState<any | null>(null);
    const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

    const [profileOverride, setProfileOverride] = useState<{
        name?: string;
        email?: string;
        roleTitle?: string | null;
        mustChangePassword?: boolean;
    } | null>(null);

    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(
        undefined
    );

    const effectiveCampusId =
        campusOverride?.id || session.activeCampusId || session.user.schoolId || undefined;
    const scope = `admin:${session.user.id}:${effectiveCampusId || "default"}`;

    const showToast = useCallback((msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4200);
    }, []);

    const handleOpenDocument = useCallback(
        (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => {
            setViewerFetchFn(() => fetchFn);
            setViewerDoc(doc);
        },
        []
    );

    const loadSupplementary = useCallback(async () => {
        if (!isOnline) return;
        try {
            const [expRes, notifRes] = await Promise.all([
                portalFetch<{ expiry: any }>(
                    PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "expiry", campusId: effectiveCampusId }),
                    { token: session.token, campusId: effectiveCampusId }
                ).catch(() => null),
                portalFetch<{ unreadCount: number }>(
                    PORTAL_ENDPOINTS.NOTIFICATIONS(effectiveCampusId),
                    { token: session.token, campusId: effectiveCampusId }
                ).catch(() => null),
            ]);
            if (expRes !== null) setExpiryAlert(expRes?.expiry || null);
            if (typeof notifRes?.unreadCount === "number") {
                setUnreadNotifications(notifRes.unreadCount);
            }
        } catch {
            // Non-blocking supplementary checks
        }
    }, [effectiveCampusId, isOnline, session.token]);

    const loadBootstrap = useCallback(
        async (forceFresh = false) => {
            if (!data) setLoading(true);
            else if (forceFresh) setRefreshing(true);
            setError(null);
            try {
                if (forceFresh && isOnline) {
                    const fresh = await portalFetch<any>(ENDPOINTS.ADMIN_BOOTSTRAP(), {
                        token: session.token,
                        campusId: effectiveCampusId,
                    });
                    setData(fresh);
                    if (fresh?.school && onSchoolBrandingUpdated) {
                        onSchoolBrandingUpdated(fresh.school);
                    }
                } else {
                    const res = await portalFetchWithVault<any>(
                        scope,
                        "bootstrap",
                        ENDPOINTS.ADMIN_BOOTSTRAP(),
                        { token: session.token, campusId: effectiveCampusId },
                        (fresh) => {
                            setData(fresh);
                            if (fresh?.school && onSchoolBrandingUpdated) {
                                onSchoolBrandingUpdated(fresh.school);
                            }
                        }
                    );
                    setData(res.data);
                }
                void loadSupplementary();
            } catch (err: any) {
                setError(err?.message || "Failed to load admin workspace");
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [effectiveCampusId, isOnline, loadSupplementary, onSchoolBrandingUpdated, scope, session.token]
    );

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    const stats = data?.stats || {};
    const studentsCount =
        stats.activeStudentsCount ?? stats.totalStudentsCount ?? data?.students?.length ?? 0;
    const teachersCount = stats.teachersCount ?? data?.teachers?.length ?? 0;
    const pendingSubmissionsCount =
        stats.pendingScoreApprovals ??
        (data?.scoreSubmissions || []).filter((s: any) => s.status === "PENDING").length ??
        0;
    const billsCount = data?.bills?.length ?? 0;
    const announcementsCount = data?.announcements?.length ?? 0;

    // Identical menu grouping and labels to Web Portal (`apps/web/components/sidebar.tsx` NAV_ITEMS.admin)
    const navItems: ShellNavItem[] = [
        { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
        {
            id: "announcements",
            label: "Announcements",
            icon: <Megaphone className="w-4 h-4" />,
            badge: announcementsCount || undefined,
        },
        {
            id: "school_personnel",
            label: "School Personnel",
            icon: <Users className="w-4 h-4" />,
            children: [
                { id: "students", label: "Students", badge: studentsCount },
                { id: "teachers", label: "Teachers", badge: teachersCount },
                { id: "parents", label: "Parents", badge: stats.parentsCount || undefined },
                { id: "administrators", label: "Administrators" },
            ],
        },
        {
            id: "academics_group",
            label: "Academics",
            icon: <BookOpen className="w-4 h-4" />,
            children: [
                { id: "academics", label: "Academic Setup" },
                { id: "cbt", label: "Assessment Hub" },
                { id: "enotes", label: "E-Notes" },
            ],
        },
        {
            id: "grades_reports",
            label: "Grades & Reports",
            icon: <FileText className="w-4 h-4" />,
            children: [
                {
                    id: "submissions",
                    label: "Score Approvals",
                    badge: pendingSubmissionsCount || undefined,
                },
                { id: "broadsheet", label: "Broadsheet" },
                { id: "report_sheets", label: "Report Cards" },
                { id: "comments", label: "Management Comments" },
                { id: "reports_grading", label: "Grading Logic" },
            ],
        },
        {
            id: "management_group",
            label: "Management",
            icon: <Settings className="w-4 h-4" />,
            children: [
                { id: "bills", label: "School Bills", badge: billsCount || undefined },
                {
                    id: "notifications",
                    label: "Notifications",
                    badge: unreadNotifications || undefined,
                },
                { id: "settings", label: "Portal Settings" },
            ],
        },
    ];

    const sessionForShell: PortalSessionState = profileOverride
        ? {
            ...session,
            user: {
                ...session.user,
                name: profileOverride.name ?? session.user.name,
                email: profileOverride.email ?? session.user.email,
                ...(profileOverride.mustChangePassword !== undefined
                    ? { mustChangePassword: profileOverride.mustChangePassword }
                    : {}),
            },
        }
        : session;

    const isUsersSection =
        activeTab === "students" ||
        activeTab === "teachers" ||
        activeTab === "parents" ||
        activeTab === "administrators";

    const isAcademicsSection =
        activeTab === "academics" ||
        activeTab === "submissions" ||
        activeTab === "report_sheets" ||
        activeTab === "reports_grading" ||
        activeTab === "comments";

    const isBillsSettingsSection =
        activeTab === "bills" || activeTab === "announcements" || activeTab === "settings";

    return (
        <UnifiedShellLayout
            session={sessionForShell}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            campusDrillDownName={campusOverride?.name || null}
            onExitCampusDrillDown={onExitCampusDrillDown}
            unreadNotificationsCount={unreadNotifications}
            onOpenNotifications={() => setActiveTab("notifications")}
            onProfileUpdated={(updated) => setProfileOverride(updated)}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div className="mb-4 px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {loading && !data ? (
                <div className="flex items-center justify-center py-20 text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading admin workspace...
                </div>
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap(true)}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {activeTab === "overview" && (
                        <div className="space-y-6">
                            {/* Expiry Alert Strip */}
                            {expiryAlert && (
                                <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-start gap-3">
                                        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                                        <div className="text-xs">
                                            <p className="font-black text-amber-900 dark:text-amber-100">
                                                {expiryAlert.type === "WIZARD_RESUME"
                                                    ? `Pending Session Transition Wizard (${expiryAlert.sessionName})`
                                                    : expiryAlert.type === "SESSION"
                                                        ? `Academic Session "${expiryAlert.session?.name}" Has Expired`
                                                        : `Academic Term "${expiryAlert.term?.name}" Has Expired`}
                                            </p>
                                            <p className="text-amber-800 dark:text-amber-200 mt-0.5">
                                                {expiryAlert.type === "TERM"
                                                    ? "Create or activate the next term so teachers can enter scores and publish reports."
                                                    : "Create the new academic session and process student class promotions in Academics."}
                                            </p>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("academics")}
                                        className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0"
                                    >
                                        Open Academics & Setup
                                    </button>
                                </div>
                            )}

                            {/* School / Active Term Header */}
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 flex flex-wrap items-center justify-between gap-4">
                                <div>
                                    <h2 className="text-lg font-black text-slate-900 dark:text-white">
                                        {data?.school?.name || session.school?.schoolName || "Campus Administration"}
                                    </h2>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Active Session:{" "}
                                        <span className="font-bold text-slate-700 dark:text-slate-200">
                                            {data?.activeSession?.name || "Not Configured"}
                                        </span>{" "}
                                        • Active Term:{" "}
                                        <span className="font-bold text-slate-700 dark:text-slate-200">
                                            {data?.activeTerm?.name || "None"}
                                        </span>{" "}
                                        • Portal Code:{" "}
                                        <span className="font-mono font-bold text-primary dark:text-cyan-300">
                                            {data?.school?.subdomain || session.school?.subdomain}
                                        </span>
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    disabled={refreshing || !isOnline}
                                    onClick={() => void loadBootstrap(true)}
                                    className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                                >
                                    <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                                    Sync Workspace
                                </button>
                            </div>

                            {/* KPI Grid */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                {[
                                    {
                                        label: "Enrolled Students",
                                        value: studentsCount,
                                        tab: "students",
                                        sub: "View student directory",
                                    },
                                    {
                                        label: "Teaching Staff",
                                        value: teachersCount,
                                        tab: "teachers",
                                        sub: "Allocations & roster",
                                    },
                                    {
                                        label: "Pending Score Approvals",
                                        value: pendingSubmissionsCount,
                                        tab: "submissions",
                                        sub: "Review & approve scores",
                                    },
                                    {
                                        label: "Active Classes / Bills",
                                        value: `${data?.classes?.length ?? 0} / ${billsCount}`,
                                        tab: "bills",
                                        sub: "Academics & invoicing",
                                    },
                                ].map((card) => (
                                    <button
                                        key={card.label}
                                        type="button"
                                        onClick={() => setActiveTab(card.tab)}
                                        className="text-left p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] hover:border-primary/40 transition-colors space-y-1"
                                    >
                                        <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                                            {card.label}
                                        </p>
                                        <p className="text-2xl font-black text-primary dark:text-cyan-300">
                                            {card.value}
                                        </p>
                                        <p className="text-[11px] text-slate-400">{card.sub}</p>
                                    </button>
                                ))}
                            </div>

                            {/* Quick Shortcuts */}
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3">
                                <h3 className="text-xs font-black uppercase tracking-wider text-slate-500">
                                    Quick Administration Actions
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs font-bold">
                                    {[
                                        { id: "students", label: "Add / CSV Students" },
                                        { id: "cbt", label: "Create CBT / Test" },
                                        { id: "submissions", label: "Approve Scores" },
                                        { id: "report_sheets", label: "Publish Reports" },
                                        { id: "broadsheet", label: "Class Broadsheet" },
                                        { id: "announcements", label: "Post Notice" },
                                    ].map((q) => (
                                        <button
                                            key={q.id}
                                            type="button"
                                            onClick={() => setActiveTab(q.id)}
                                            className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-primary hover:text-white hover:border-primary transition-colors text-center"
                                        >
                                            {q.label}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Recent Notices & Classes Snapshot */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-black">Recent School Announcements</h3>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("announcements")}
                                            className="text-xs font-bold text-primary dark:text-cyan-400"
                                        >
                                            Manage
                                        </button>
                                    </div>
                                    <div className="space-y-2">
                                        {(data?.announcements || []).slice(0, 4).map((a: any) => (
                                            <div
                                                key={a.id}
                                                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-xs"
                                            >
                                                <p className="font-bold text-slate-900 dark:text-white truncate">
                                                    {a.title}
                                                </p>
                                                <p className="text-slate-500 line-clamp-2 mt-0.5">
                                                    {a.content}
                                                </p>
                                            </div>
                                        ))}
                                        {(!data?.announcements || data.announcements.length === 0) && (
                                            <p className="text-xs text-slate-400 py-4 text-center">
                                                No announcements published yet.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-5 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-sm font-black">Active Classes & Arms</h3>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("academics")}
                                            className="text-xs font-bold text-primary dark:text-cyan-400"
                                        >
                                            Configure
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        {(data?.classes || []).slice(0, 8).map((c: any) => (
                                            <div
                                                key={c.id}
                                                className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between"
                                            >
                                                <span className="font-bold truncate">{c.name}</span>
                                                <span className="text-[11px] text-slate-500 shrink-0">
                                                    {c.arms?.length || 0} arms
                                                </span>
                                            </div>
                                        ))}
                                        {(!data?.classes || data.classes.length === 0) && (
                                            <p className="col-span-2 text-xs text-slate-400 py-4 text-center">
                                                No classes created yet.
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {isUsersSection && (
                        <AdminUsersWorkspace
                            section={activeTab as "students" | "teachers" | "parents" | "administrators"}
                            session={session}
                            data={data}
                            campusId={effectiveCampusId}
                            onReloadBootstrap={() => void loadBootstrap(true)}
                            onNavigateSection={(tabId) => setActiveTab(tabId)}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    )}

                    {isAcademicsSection && (
                        <AdminAcademicsWorkspace
                            section={
                                activeTab as
                                | "academics"
                                | "submissions"
                                | "report_sheets"
                                | "reports_grading"
                                | "comments"
                            }
                            session={session}
                            data={data}
                            campusId={effectiveCampusId}
                            onReloadBootstrap={() => void loadBootstrap(true)}
                            onOpenDocument={handleOpenDocument}
                            onNavigateSection={(tabId) => setActiveTab(tabId)}
                            onToast={showToast}
                        />
                    )}

                    {isBillsSettingsSection && (
                        <AdminBillsAnnouncementsSettings
                            section={activeTab as "bills" | "announcements" | "settings"}
                            session={session}
                            data={data}
                            campusId={effectiveCampusId}
                            onSchoolBrandingUpdated={onSchoolBrandingUpdated}
                            onReloadBootstrap={() => void loadBootstrap(true)}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "cbt" && (
                        <InAppAssessmentHub
                            session={session}
                            campusId={effectiveCampusId}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "enotes" && (
                        <InAppENotesManager
                            session={session}
                            mode="manage"
                            campusId={effectiveCampusId}
                            classes={data?.classes || []}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "broadsheet" && (
                        <InAppBroadsheetView
                            session={session}
                            classes={data?.classes || []}
                            sessions={data?.sessions || []}
                            campusId={effectiveCampusId}
                            onOpenDocument={handleOpenDocument}
                        />
                    )}

                    {activeTab === "notifications" && (
                        <InAppNotificationCenter
                            session={session}
                            campusId={effectiveCampusId}
                            onOpenDocument={handleOpenDocument}
                            onUnreadCountChanged={setUnreadNotifications}
                        />
                    )}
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
