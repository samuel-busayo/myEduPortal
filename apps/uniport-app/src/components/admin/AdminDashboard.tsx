import { useCallback, useEffect, useRef, useState } from "react";
import {
    AlertTriangle,
    ArrowUpRight,
    Award,
    BookOpen,
    BookOpenCheck,
    Calendar,
    CheckCircle2,
    ChevronRight,
    Clock,
    Eye,
    FileCheck2,
    FileText,
    GraduationCap,
    Laptop,
    LayoutDashboard,
    Megaphone,
    Receipt,
    Settings,
    ShieldCheck,
    UserCheck,
    UserPlus,
    Users,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { persistPortalSnapshot, portalFetch, portalFetchWithVault } from "../../lib/portalApi";
import { subscribeVaultKey } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";
import { InAppAssessmentHub } from "../shared/InAppAssessmentHub";
import { InAppBroadsheetView } from "../shared/InAppBroadsheetView";
import { InAppCurriculumHub } from "../shared/InAppCurriculumHub";
import { InAppENotesManager } from "../shared/InAppENotesManager";
import { InAppLessonNoteStudio } from "../shared/InAppLessonNoteStudio";
import { InAppNotificationCenter } from "../shared/InAppNotificationCenter";
import { InAppSubscriptionSection } from "../shared/InAppSubscriptionSection";
import { PortalHeroHeader } from "../shared/PortalHeroHeader";
import { SectionSkeleton } from "../shared/SectionSkeleton";
import { KeepAlivePanel, useVisitedTabs } from "../shared/VisitedTabsKeepAlive";
import { subscribeUniPortNotifications } from "../../lib/uniportNotificationService";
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
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [expiryAlert, setExpiryAlert] = useState<any | null>(null);
    const [unreadNotifications, setUnreadNotifications] = useState<number>(0);

    useEffect(() => {
        return subscribeUniPortNotifications((snap) => {
            if (snap.lastSyncedAt !== null) {
                setUnreadNotifications(snap.unreadCount);
            }
        });
    }, []);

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
        try {
            const expVault = await portalFetchWithVault<{ expiry: any }>(
                scope,
                "expiry",
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "expiry", campusId: effectiveCampusId }),
                { token: session.token, campusId: effectiveCampusId },
                (fresh) => {
                    if (fresh) setExpiryAlert(fresh.expiry || null);
                }
            );
            if (expVault?.data) {
                setExpiryAlert(expVault.data.expiry || null);
            }
        } catch {
            // Non-blocking supplementary check
        }
    }, [effectiveCampusId, scope, session.token]);

    const brandingCbRef = useRef(onSchoolBrandingUpdated);
    brandingCbRef.current = onSchoolBrandingUpdated;

    const loadBootstrap = useCallback(
        async (forceFresh = false) => {
            if (!data) setLoading(true);
            setError(null);
            try {
                if (forceFresh && isOnline) {
                    const fresh = await portalFetch<any>(ENDPOINTS.ADMIN_BOOTSTRAP(), {
                        token: session.token,
                        campusId: effectiveCampusId,
                    });
                    setData(fresh);
                    await persistPortalSnapshot(scope, "bootstrap", fresh);
                    if (fresh?.school && brandingCbRef.current) {
                        brandingCbRef.current(fresh.school);
                    }
                } else {
                    const res = await portalFetchWithVault<any>(
                        scope,
                        "bootstrap",
                        ENDPOINTS.ADMIN_BOOTSTRAP(),
                        { token: session.token, campusId: effectiveCampusId },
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
                }
                void loadSupplementary();
            } catch (err: any) {
                setError(err?.message || "Failed to load admin workspace");
            } finally {
                setLoading(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [effectiveCampusId, isOnline, loadSupplementary, scope, session.token]
    );

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    useEffect(() => {
        return subscribeVaultKey<any>(scope, "bootstrap", (entry) => {
            if (entry?.data) {
                setData(entry.data);
                if (entry.data?.school && brandingCbRef.current) {
                    brandingCbRef.current(entry.data.school);
                }
            }
        });
    }, [scope]);

    const { visitedIds } = useVisitedTabs(activeTab, scope);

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

    const adminPerms: string[] = Array.isArray(data?.adminProfile?.permissions)
        ? data.adminProfile.permissions
        : Array.isArray((session.user as any)?.adminPermissions)
            ? (session.user as any).adminPermissions
            : ["FULL_ADMIN"];
    const canShowAdminBilling =
        !campusOverride &&
        !session.user.groupId &&
        !data?.school?.groupId &&
        (adminPerms.includes("FULL_ADMIN") || adminPerms.length === 0);
    const adminBillingBadge = canShowAdminBilling ? data?.billingSummary?.badge || null : null;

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
                { id: "curriculum", label: "Curriculum & Schemes" },
                { id: "cbt", label: "Assessment Hub" },
                { id: "lesson_notes", label: "Lesson Notes" },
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
                ...(canShowAdminBilling
                    ? [{ id: "subscription", label: "Subscription & Invoices" }]
                    : []),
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
            billingBadge={adminBillingBadge}
            onOpenBilling={canShowAdminBilling ? () => setActiveTab("subscription") : undefined}
            onProfileUpdated={(updated) => setProfileOverride(updated)}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div
                    role="status"
                    className={`fixed top-4 right-4 z-[140] max-w-md px-4 py-2.5 rounded-xl border text-xs font-bold shadow-xl flex items-center gap-2 ${/fail|error|invalid|cannot|not assigned|required|already exists|warning|denied/i.test(
                        toastMsg
                    )
                            ? "bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200"
                            : "bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-200"
                        }`}
                >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {loading && !data ? (
                <SectionSkeleton variant="overview" label="Loading Admin Workspace" />
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap(true)}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    <KeepAlivePanel id="overview" activeTab={activeTab} visitedIds={visitedIds}>
                        {(() => {
                            const allStudents: any[] = data?.students || [];
                            const totalStudentsCount = stats.totalStudentsCount ?? allStudents.length ?? studentsCount;
                            const maleCount = allStudents.filter(
                                (s) => String(s.gender || "").toUpperCase() === "MALE" || String(s.gender || "").toUpperCase() === "M"
                            ).length;
                            const femaleCount = allStudents.filter(
                                (s) => String(s.gender || "").toUpperCase() === "FEMALE" || String(s.gender || "").toUpperCase() === "F"
                            ).length;
                            const classesList: any[] = data?.classes || [];
                            const armCount = classesList.reduce(
                                (sum, c) => sum + (Array.isArray(c.arms) ? c.arms.length : 0),
                                0
                            );
                            const parentsCount = stats.parentsCount ?? 0;
                            const activeExamsCount = stats.activeExamsCount ?? stats.examsCount ?? 0;
                            const pendingSubmissions = (data?.scoreSubmissions || [])
                                .filter((s: any) => s.status === "PENDING")
                                .slice(0, 5);
                            const latestStudents = [...allStudents]
                                .sort((a, b) => {
                                    const da = new Date(a.createdAt || a.enrollmentDate || 0).getTime();
                                    const db = new Date(b.createdAt || b.enrollmentDate || 0).getTime();
                                    return db - da;
                                })
                                .slice(0, 5);
                            const recentExams: any[] = data?.recentExams || [];
                            const adminDisplayName =
                                data?.adminProfile?.name || sessionForShell.user.name || "Administrator";
                            const adminRoleTitle =
                                data?.adminProfile?.roleTitle ||
                                (sessionForShell.user.role === "DIRECTOR"
                                    ? "Executive Director"
                                    : "School Administrator");
                            const schoolTitle =
                                data?.school?.name || session.school?.schoolName || "Campus Administration";
                            const formatOverviewDate = (d: any) => {
                                if (!d) return "—";
                                try {
                                    return new Date(d).toLocaleDateString("en-GB", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                    });
                                } catch {
                                    return "—";
                                }
                            };

                            return (
                                <div className="space-y-6 pb-8">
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
                                                Open Academics &amp; Setup
                                            </button>
                                        </div>
                                    )}

                                    {/* Executive Hero Command Banner matching Web /admin */}
                                    <PortalHeroHeader
                                        badge={adminRoleTitle}
                                        badgeIcon={<ShieldCheck className="h-3.5 w-3.5" />}
                                        title={`Welcome back, ${adminDisplayName}`}
                                        subtitle={`${schoolTitle} Command Center • Track academic operations, verify score submissions, and oversee CBT evaluations.`}
                                        metaPills={
                                            <>
                                                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 shadow-2xs">
                                                    <Calendar className="h-3.5 w-3.5 text-primary dark:text-sky-400" />
                                                    <span>Session: {data?.activeSession?.name || "Not Set"}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 shadow-2xs">
                                                    <Clock className="h-3.5 w-3.5 text-primary dark:text-sky-400" />
                                                    <span>Term: {data?.activeTerm?.name || "Not Set"}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/5 dark:bg-sky-500/10 border border-primary/20 dark:border-sky-400/30 text-primary dark:text-sky-300 shadow-2xs">
                                                    <GraduationCap className="h-3.5 w-3.5" />
                                                    <span>Enrollment: {totalStudentsCount.toLocaleString()} Students</span>
                                                </div>
                                            </>
                                        }
                                        actions={
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("students")}
                                                    className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground hover:opacity-95 font-bold shadow-sm transition-all active:scale-95 text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
                                                >
                                                    <UserPlus className="h-4 w-4" /> Enroll Student
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("teachers")}
                                                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-all"
                                                >
                                                    <Users className="h-4 w-4 text-primary dark:text-sky-400" /> Add Teacher
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("cbt")}
                                                    className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-all"
                                                >
                                                    <Laptop className="h-4 w-4 text-primary dark:text-sky-400" /> CBT Hub
                                                </button>
                                            </>
                                        }
                                    />

                                    {/* 6-Card High-Impact Executive KPIs matching Web /admin */}
                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("students")}
                                            className="text-left border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224] shadow-sm hover:shadow-md transition-all rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5"
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                    Total Students
                                                </span>
                                                <div className="h-8 w-8 rounded-lg bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 flex items-center justify-center">
                                                    <GraduationCap className="h-4 w-4" />
                                                </div>
                                            </div>
                                            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums">
                                                {totalStudentsCount.toLocaleString()}
                                            </div>
                                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                                {maleCount}M • {femaleCount}F enrolled
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("teachers")}
                                            className="text-left border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224] shadow-sm hover:shadow-md transition-all rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5"
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                    Faculty Staff
                                                </span>
                                                <div className="h-8 w-8 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                                                    <Users className="h-4 w-4" />
                                                </div>
                                            </div>
                                            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums">
                                                {teachersCount.toLocaleString()}
                                            </div>
                                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                                Academic instructors
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("academics")}
                                            className="text-left border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224] shadow-sm hover:shadow-md transition-all rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5"
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                    Class Streams
                                                </span>
                                                <div className="h-8 w-8 rounded-lg bg-violet-500/10 text-violet-700 dark:text-violet-400 flex items-center justify-center">
                                                    <BookOpen className="h-4 w-4" />
                                                </div>
                                            </div>
                                            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums">
                                                {classesList.length.toLocaleString()}
                                            </div>
                                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                                {armCount} Class arm(s)
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("parents")}
                                            className="text-left border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224] shadow-sm hover:shadow-md transition-all rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5"
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                    Guardians
                                                </span>
                                                <div className="h-8 w-8 rounded-lg bg-sky-500/10 text-sky-700 dark:text-sky-400 flex items-center justify-center">
                                                    <UserCheck className="h-4 w-4" />
                                                </div>
                                            </div>
                                            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums">
                                                {parentsCount.toLocaleString()}
                                            </div>
                                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                                Linked to portal
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("submissions")}
                                            className={`text-left border shadow-sm hover:shadow-md transition-all rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5 ${pendingSubmissionsCount > 0
                                                    ? "border-amber-300 dark:border-amber-500/40 ring-2 ring-amber-400/30 bg-amber-50/40 dark:bg-amber-950/25"
                                                    : "border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224]"
                                                }`}
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                    Score Approvals
                                                </span>
                                                <div
                                                    className={`h-8 w-8 rounded-lg flex items-center justify-center ${pendingSubmissionsCount > 0
                                                            ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                                                            : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                                        }`}
                                                >
                                                    <FileCheck2 className="h-4 w-4" />
                                                </div>
                                            </div>
                                            <div
                                                className={`text-2xl sm:text-3xl font-black tracking-tight tabular-nums ${pendingSubmissionsCount > 0
                                                        ? "text-amber-700 dark:text-amber-300"
                                                        : "text-slate-900 dark:text-white"
                                                    }`}
                                            >
                                                {pendingSubmissionsCount}
                                            </div>
                                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                                {pendingSubmissionsCount > 0 ? "Needs sign-off" : "All approved"}
                                            </p>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setActiveTab("cbt")}
                                            className="text-left border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224] shadow-sm hover:shadow-md transition-all rounded-2xl p-4 sm:p-5 hover:-translate-y-0.5"
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                    CBT Exams
                                                </span>
                                                <div className="h-8 w-8 rounded-lg bg-rose-500/10 text-rose-700 dark:text-rose-400 flex items-center justify-center">
                                                    <Laptop className="h-4 w-4" />
                                                </div>
                                            </div>
                                            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight tabular-nums">
                                                {activeExamsCount.toLocaleString()}
                                            </div>
                                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1">
                                                Published papers
                                            </p>
                                        </button>
                                    </div>

                                    {/* 8-Card Quick Operations Command Hub matching Web /admin */}
                                    <div>
                                        <div className="flex items-center justify-between mb-3">
                                            <h2 className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                Quick Operations Command Hub
                                            </h2>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                                            {[
                                                {
                                                    tab: "students",
                                                    title: "Student Admissions",
                                                    desc: "Enroll pupils, assign arms & reset credentials",
                                                    icon: GraduationCap,
                                                    boxClass: "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300",
                                                    hoverClass: "hover:border-indigo-400/50",
                                                    textHover: "group-hover:text-indigo-700 dark:group-hover:text-indigo-300",
                                                },
                                                {
                                                    tab: "teachers",
                                                    title: "Faculty & Teachers",
                                                    desc: "Allocate subjects, arms & class teachers",
                                                    icon: Users,
                                                    boxClass: "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300",
                                                    hoverClass: "hover:border-emerald-400/50",
                                                    textHover: "group-hover:text-emerald-700 dark:group-hover:text-emerald-300",
                                                },
                                                {
                                                    tab: "cbt",
                                                    title: "CBT / Practical Center",
                                                    desc: "Monitor live exams, CBE/CBP & results",
                                                    icon: Laptop,
                                                    boxClass: "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300",
                                                    hoverClass: "hover:border-purple-400/50",
                                                    textHover: "group-hover:text-purple-700 dark:group-hover:text-purple-300",
                                                },
                                                {
                                                    tab: "submissions",
                                                    title: "Score Approvals",
                                                    desc: "Audit teacher CA, midterm & exam sheets",
                                                    icon: FileCheck2,
                                                    boxClass: "bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300",
                                                    hoverClass: "hover:border-amber-400/50",
                                                    textHover: "group-hover:text-amber-700 dark:group-hover:text-amber-300",
                                                },
                                                {
                                                    tab: "broadsheet",
                                                    title: "Broadsheet & Results",
                                                    desc: "Compile termly class rankings & averages",
                                                    icon: BookOpenCheck,
                                                    boxClass: "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300",
                                                    hoverClass: "hover:border-blue-400/50",
                                                    textHover: "group-hover:text-blue-700 dark:group-hover:text-blue-300",
                                                },
                                                {
                                                    tab: "report_sheets",
                                                    title: "Termly Report Cards",
                                                    desc: "Generate printable official transcripts",
                                                    icon: Award,
                                                    boxClass: "bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300",
                                                    hoverClass: "hover:border-rose-400/50",
                                                    textHover: "group-hover:text-rose-700 dark:group-hover:text-rose-300",
                                                },
                                                {
                                                    tab: "bills",
                                                    title: "Bills & Fee Schedules",
                                                    desc: "Manage termly levies & fee structures",
                                                    icon: Receipt,
                                                    boxClass: "bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300",
                                                    hoverClass: "hover:border-sky-400/50",
                                                    textHover: "group-hover:text-sky-700 dark:group-hover:text-sky-300",
                                                },
                                                {
                                                    tab: "academics",
                                                    title: "Academic Settings",
                                                    desc: "Sessions, terms, classes, subjects & arms",
                                                    icon: Settings,
                                                    boxClass: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
                                                    hoverClass: "hover:border-slate-400/60",
                                                    textHover: "group-hover:text-slate-900 dark:group-hover:text-white",
                                                },
                                            ].map((item) => {
                                                const Icon = item.icon;
                                                return (
                                                    <button
                                                        key={item.tab}
                                                        type="button"
                                                        onClick={() => setActiveTab(item.tab)}
                                                        className={`text-left group border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224] ${item.hoverClass} p-4 rounded-2xl shadow-xs hover:shadow-md transition-all flex flex-col justify-between gap-3`}
                                                    >
                                                        <div className="flex items-center justify-between w-full">
                                                            <div className={`h-10 w-10 rounded-xl ${item.boxClass} flex items-center justify-center`}>
                                                                <Icon className="h-5 w-5" />
                                                            </div>
                                                            <ArrowUpRight className="h-4 w-4 text-slate-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                                        </div>
                                                        <div>
                                                            <h3 className={`text-sm font-black text-slate-900 dark:text-white ${item.textHover}`}>
                                                                {item.title}
                                                            </h3>
                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                                                                {item.desc}
                                                            </p>
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Two-Column Operational Worklists matching Web /admin */}
                                    <div className="grid gap-6 lg:grid-cols-7 items-start">
                                        {/* Column 1 (4/7): Pending Score Approvals */}
                                        <div className="lg:col-span-4 border border-slate-200/90 dark:border-slate-800 shadow-sm rounded-3xl overflow-hidden bg-white dark:bg-[#0b1224]">
                                            <div className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="h-9 w-9 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                                                        <FileCheck2 className="h-5 w-5" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2 flex-wrap">
                                                            Score Approval Queue
                                                            {pendingSubmissions.length > 0 && (
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700">
                                                                    {pendingSubmissions.length} Pending
                                                                </span>
                                                            )}
                                                        </h3>
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                                            Subject assessment sheets submitted by academic staff awaiting approval.
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("submissions")}
                                                    className="self-start sm:self-auto text-primary dark:text-sky-300 font-bold text-xs px-2.5 py-1.5 rounded-xl hover:bg-primary/10 dark:hover:bg-sky-500/10 inline-flex items-center gap-1 shrink-0"
                                                >
                                                    View All <ChevronRight className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                            <div>
                                                {pendingSubmissions.length > 0 ? (
                                                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                                        {pendingSubmissions.map((sub: any) => {
                                                            const teacherName =
                                                                sub.teacher?.user?.name ||
                                                                `${sub.teacher?.firstName || ""} ${sub.teacher?.lastName || ""}`.trim() ||
                                                                "Faculty Instructor";
                                                            return (
                                                                <div
                                                                    key={sub.id}
                                                                    className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors"
                                                                >
                                                                    <div className="flex items-center gap-3.5 min-w-0">
                                                                        <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/70 dark:border-amber-800 text-amber-700 dark:text-amber-300 font-black text-xs flex items-center justify-center shrink-0">
                                                                            {sub.subject?.name?.substring(0, 2).toUpperCase() || "SUB"}
                                                                        </div>
                                                                        <div className="min-w-0">
                                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                                <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                                                                                    {sub.subject?.name || "Subject Score"}
                                                                                </h4>
                                                                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                                                    {sub.class?.name || "Class"} {sub.classArm?.name ? `(${sub.classArm.name})` : ""}
                                                                                </span>
                                                                            </div>
                                                                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
                                                                                Submitted by{" "}
                                                                                <span className="font-semibold text-slate-700 dark:text-slate-200">
                                                                                    {teacherName}
                                                                                </span>{" "}
                                                                                • {formatOverviewDate(sub.submittedAt || sub.updatedAt)}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setActiveTab("submissions")}
                                                                        className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs uppercase tracking-wider h-8 px-3.5 rounded-xl shadow-xs shrink-0"
                                                                    >
                                                                        Review
                                                                    </button>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="p-8 text-center space-y-2">
                                                        <div className="h-12 w-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
                                                            <CheckCircle2 className="h-6 w-6" />
                                                        </div>
                                                        <h3 className="text-sm font-bold text-slate-800 dark:text-white">
                                                            All Caught Up!
                                                        </h3>
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium max-w-sm mx-auto">
                                                            There are currently no score submissions awaiting administrative approval.
                                                        </p>
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Column 2 (3/7): Recent Student Admissions */}
                                        <div className="lg:col-span-3 border border-slate-200/90 dark:border-slate-800 shadow-sm rounded-3xl overflow-hidden bg-white dark:bg-[#0b1224]">
                                            <div className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <div className="h-9 w-9 rounded-xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0">
                                                        <GraduationCap className="h-5 w-5" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                                                            Recent Admissions
                                                        </h3>
                                                        <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                                            Latest enrolled students.
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setActiveTab("students")}
                                                    className="self-start sm:self-auto text-primary dark:text-sky-300 font-bold text-xs px-2.5 py-1.5 rounded-xl hover:bg-primary/10 dark:hover:bg-sky-500/10 inline-flex items-center gap-1 shrink-0"
                                                >
                                                    View All <ChevronRight className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                            <div>
                                                {latestStudents.length > 0 ? (
                                                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                                        {latestStudents.map((st: any) => {
                                                            const studentName = `${st.lastName || ""}, ${st.firstName || ""} ${st.middleName || ""}`.trim();
                                                            const initials = `${(st.firstName || "S")[0] || ""}${(st.lastName || "T")[0] || ""}`.toUpperCase();
                                                            return (
                                                                <div
                                                                    key={st.id}
                                                                    className="p-3.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors"
                                                                >
                                                                    <div className="flex items-center gap-3 min-w-0">
                                                                        <div className="h-9 w-9 rounded-full bg-slate-800 dark:bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
                                                                            {initials}
                                                                        </div>
                                                                        <div className="min-w-0">
                                                                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                                                                {studentName}
                                                                            </p>
                                                                            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5">
                                                                                {st.class?.name || "Class unassigned"}{" "}
                                                                                {st.classArm?.name ? `• ${st.classArm.name}` : ""}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                    <div className="text-right shrink-0">
                                                                        <span className="text-[10px] font-mono font-bold text-slate-600 dark:text-slate-300 block">
                                                                            {st.admissionNumber || "Pending ID"}
                                                                        </span>
                                                                        <span className="text-[9px] font-semibold text-slate-400 dark:text-slate-500 block mt-0.5">
                                                                            {formatOverviewDate(st.createdAt || st.enrollmentDate)}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs font-medium">
                                                        No students currently registered in database.
                                                    </div>
                                                )}
                                                <div className="p-3 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => setActiveTab("students")}
                                                        className="text-primary dark:text-sky-300 font-bold text-xs w-full py-1.5 hover:bg-primary/10 dark:hover:bg-sky-500/10 rounded-xl inline-flex items-center justify-center gap-1"
                                                    >
                                                        Manage Student Registry ({totalStudentsCount.toLocaleString()} total)
                                                        <ChevronRight className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Assessments & Examinations Overview matching Web /admin */}
                                    <div className="border border-slate-200/90 dark:border-slate-800 shadow-sm rounded-3xl overflow-hidden bg-white dark:bg-[#0b1224]">
                                        <div className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className="h-9 w-9 rounded-xl bg-purple-500/10 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0">
                                                    <Laptop className="h-5 w-5" />
                                                </div>
                                                <div className="min-w-0">
                                                    <h3 className="text-base font-black text-slate-900 dark:text-white tracking-tight">
                                                        Assessments &amp; Examinations Overview
                                                    </h3>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                                        Live CBT, CBP, and CBE assessments scheduled for students.
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("cbt")}
                                                className="self-start sm:self-auto text-primary dark:text-sky-300 font-bold text-xs px-2.5 py-1.5 rounded-xl hover:bg-primary/10 dark:hover:bg-sky-500/10 inline-flex items-center gap-1 shrink-0"
                                            >
                                                View Examination Center <ChevronRight className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                        <div>
                                            {recentExams.length > 0 ? (
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-left border-collapse">
                                                        <thead>
                                                            <tr className="bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                                                <th className="py-3 px-5">Assessment</th>
                                                                <th className="py-3 px-4">Category</th>
                                                                <th className="py-3 px-4">Class Target</th>
                                                                <th className="py-3 px-4">Content</th>
                                                                <th className="py-3 px-4">Submissions</th>
                                                                <th className="py-3 px-4">Status</th>
                                                                <th className="py-3 px-5 text-right">Action</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                                            {recentExams.map((exam: any) => {
                                                                const type = String(exam.assessmentType || "CBT").toUpperCase();
                                                                const isCbp = type.endsWith("_CBP") || type === "CBP";
                                                                const isCbe = type.endsWith("_CBE") || type === "CBE";
                                                                return (
                                                                    <tr
                                                                        key={exam.id}
                                                                        className="hover:bg-slate-50/80 dark:hover:bg-slate-900/50 transition-colors"
                                                                    >
                                                                        <td className="px-5 py-3.5">
                                                                            <div className="font-bold text-slate-900 dark:text-white text-sm">
                                                                                {exam.title}
                                                                            </div>
                                                                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                                                                                {exam.subject?.name || "General Subject"}
                                                                            </div>
                                                                        </td>
                                                                        <td className="px-4 py-3.5">
                                                                            {isCbp ? (
                                                                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                                                                                    CBP Practical
                                                                                </span>
                                                                            ) : isCbe ? (
                                                                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800">
                                                                                    CBE Combined
                                                                                </span>
                                                                            ) : (
                                                                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black uppercase bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                                                                    CBT Objective
                                                                                </span>
                                                                            )}
                                                                        </td>
                                                                        <td className="px-4 py-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                                                                            {exam.class?.name || "All Classes"}
                                                                        </td>
                                                                        <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                                                                            {exam._count?.questions || 0}{" "}
                                                                            {isCbp ? "Tasks" : "Questions"}
                                                                        </td>
                                                                        <td className="px-4 py-3.5">
                                                                            <span className="text-xs font-bold text-slate-900 dark:text-white">
                                                                                {exam._count?.submissions || 0}
                                                                            </span>
                                                                            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium block">
                                                                                Completed
                                                                            </span>
                                                                        </td>
                                                                        <td className="px-4 py-3.5">
                                                                            <span
                                                                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${exam.status === "ACTIVE"
                                                                                        ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800"
                                                                                        : exam.status === "PUBLISHED"
                                                                                            ? "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800"
                                                                                            : exam.status === "CLOSED"
                                                                                                ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700"
                                                                                                : "bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800"
                                                                                    }`}
                                                                            >
                                                                                {exam.status}
                                                                            </span>
                                                                        </td>
                                                                        <td className="px-5 py-3.5 text-right">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setActiveTab("cbt")}
                                                                                className="h-8 px-2.5 text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold text-xs rounded-lg inline-flex items-center gap-1"
                                                                            >
                                                                                <Eye className="h-3.5 w-3.5" /> View
                                                                            </button>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            ) : (
                                                <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs font-medium">
                                                    No assessments currently scheduled.
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })()}
                    </KeepAlivePanel>

                    {(["students", "teachers", "parents", "administrators"] as const).map((tabKey) => (
                        <KeepAlivePanel key={tabKey} id={tabKey} activeTab={activeTab} visitedIds={visitedIds}>
                            <AdminUsersWorkspace
                                section={tabKey}
                                session={session}
                                data={data}
                                campusId={effectiveCampusId}
                                onReloadBootstrap={() => loadBootstrap(true)}
                                onNavigateSection={(tabId) => setActiveTab(tabId)}
                                onOpenDocument={handleOpenDocument}
                                onToast={showToast}
                            />
                        </KeepAlivePanel>
                    ))}

                    {(["academics", "submissions", "report_sheets", "reports_grading", "comments"] as const).map(
                        (tabKey) => (
                            <KeepAlivePanel key={tabKey} id={tabKey} activeTab={activeTab} visitedIds={visitedIds}>
                                <AdminAcademicsWorkspace
                                    section={tabKey}
                                    session={session}
                                    data={data}
                                    campusId={effectiveCampusId}
                                    onReloadBootstrap={() => loadBootstrap(true)}
                                    onOpenDocument={handleOpenDocument}
                                    onNavigateSection={(tabId) => setActiveTab(tabId)}
                                    onToast={showToast}
                                />
                            </KeepAlivePanel>
                        )
                    )}

                    {(["bills", "announcements", "settings"] as const).map((tabKey) => (
                        <KeepAlivePanel key={tabKey} id={tabKey} activeTab={activeTab} visitedIds={visitedIds}>
                            <AdminBillsAnnouncementsSettings
                                section={tabKey}
                                session={session}
                                data={data}
                                campusId={effectiveCampusId}
                                onSchoolBrandingUpdated={onSchoolBrandingUpdated}
                                onReloadBootstrap={() => loadBootstrap(true)}
                                onOpenDocument={handleOpenDocument}
                                onToast={showToast}
                            />
                        </KeepAlivePanel>
                    ))}

                    <KeepAlivePanel id="cbt" activeTab={activeTab} visitedIds={visitedIds}>
                        <InAppAssessmentHub
                            session={session}
                            campusId={effectiveCampusId}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="curriculum" activeTab={activeTab} visitedIds={visitedIds}>
                        <InAppCurriculumHub
                            session={session}
                            roleLabel="Academic Admin"
                            campusId={effectiveCampusId}
                            isOnline={isOnline}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="lesson_notes" activeTab={activeTab} visitedIds={visitedIds}>
                        <InAppLessonNoteStudio
                            session={session}
                            mode="oversight"
                            campusId={effectiveCampusId}
                            isOnline={isOnline}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="enotes" activeTab={activeTab} visitedIds={visitedIds}>
                        <InAppENotesManager
                            session={session}
                            mode="manage"
                            campusId={effectiveCampusId}
                            classes={data?.classes || []}
                            onOpenDocument={handleOpenDocument}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="broadsheet" activeTab={activeTab} visitedIds={visitedIds}>
                        <InAppBroadsheetView
                            session={session}
                            classes={data?.classes || []}
                            sessions={data?.sessions || []}
                            campusId={effectiveCampusId}
                            onOpenDocument={handleOpenDocument}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="notifications" activeTab={activeTab} visitedIds={visitedIds}>
                        <InAppNotificationCenter
                            session={session}
                            campusId={effectiveCampusId}
                            onOpenDocument={handleOpenDocument}
                            onUnreadCountChanged={setUnreadNotifications}
                            onNavigateTarget={(tab) => setActiveTab(tab)}
                        />
                    </KeepAlivePanel>

                    {canShowAdminBilling && (
                        <KeepAlivePanel id="subscription" activeTab={activeTab} visitedIds={visitedIds}>
                            <InAppSubscriptionSection
                                session={session}
                                initialBillingSummary={data?.billingSummary || null}
                                onToast={showToast}
                            />
                        </KeepAlivePanel>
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
