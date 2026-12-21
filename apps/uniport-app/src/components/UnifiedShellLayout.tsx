import { useEffect, useRef, useState, type ReactNode } from "react";
import {
    AlertTriangle,
    ArrowLeft,
    ArrowLeftRight,
    Bell,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CloudOff,
    CreditCard,
    Download,
    LogOut,
    Menu,
    Moon,
    RefreshCw,
    Sun,
    Wifi,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../lib/auth";
import { resolvePortalAssetUrl } from "../lib/config";
import { usePortalTheme } from "../lib/theme";
import { uniportSyncEngine, type SyncStatusSnapshot } from "../lib/offlineSync";
import { subscribeBackgroundSync, type BackgroundSyncState } from "../lib/backgroundSyncService";
import { triggerAppUpdateCheck } from "./UpdateChecker";
import { triggerNavigationLoading } from "../lib/loadingTracker";
import { UserProfilePanel } from "./UserProfilePanel";
import { OfflineSyncDrawer } from "./shared/OfflineSyncDrawer";
import { FeatureAwarenessModal } from "./shared/FeatureAwarenessModal";
import { subscribeUniPortNotifications } from "../lib/uniportNotificationService";
import { UNIPORT_OPEN_NOTIFICATIONS_EVENT } from "../lib/systemNotification";

export interface ShellNavChildItem {
    id: string;
    label: string;
    badge?: string | number;
}

export interface ShellNavItem {
    id: string;
    label: string;
    icon: ReactNode;
    badge?: string | number;
    children?: ShellNavChildItem[];
}

interface UnifiedShellLayoutProps {
    session: PortalSessionState;
    isOnline: boolean;
    navItems: ShellNavItem[];
    activeTab: string;
    onSelectTab: (tabId: string) => void;
    campusDrillDownName?: string | null;
    onExitCampusDrillDown?: () => void;
    unreadNotificationsCount?: number;
    onOpenNotifications?: () => void;
    billingBadge?: { label: string; tone: string; detail?: string } | null;
    onOpenBilling?: () => void;
    onProfileUpdated?: (updated: { name: string; email: string; roleTitle?: string | null; mustChangePassword?: boolean }) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
    children: ReactNode;
}

const PROFILE_TAB_ID = "__profile__";

/**
 * Cross-platform navigation shell mirroring the Web Portal sidebar/header UX:
 * - Desktop: Primary-branded (`bg-primary`) retractable sidebar with Web accordion menus + Secondary (`bg-secondary`) active pills.
 * - Mobile / Android: Clean uncrowded top bar (Title + Notification Bell + Menu trigger), bottom primary tabs + full Menu drawer.
 */
export function UnifiedShellLayout({
    session,
    isOnline,
    navItems,
    activeTab,
    onSelectTab,
    campusDrillDownName,
    onExitCampusDrillDown,
    unreadNotificationsCount = 0,
    onOpenNotifications,
    billingBadge = null,
    onOpenBilling,
    onProfileUpdated,
    onSwitchAccount,
    onSignOut,
    children,
}: UnifiedShellLayoutProps) {
    const { theme, toggleTheme } = usePortalTheme();
    const isNeon = theme === "neon-dark";
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
    const [syncSnapshot, setSyncSnapshot] = useState<SyncStatusSnapshot | null>(null);
    const [mustChangeDismissed, setMustChangeDismissed] = useState(false);
    const [clearedTempPw, setClearedTempPw] = useState(false);
    const [liveNotifUnread, setLiveNotifUnread] = useState<number | null>(null);
    const [syncDrawerOpen, setSyncDrawerOpen] = useState(false);
    const [bgSyncState, setBgSyncState] = useState<BackgroundSyncState | null>(null);

    useEffect(() => {
        return subscribeBackgroundSync(setBgSyncState);
    }, []);

    useEffect(() => {
        return subscribeUniPortNotifications((snap) => {
            if (snap.lastSyncedAt !== null) {
                setLiveNotifUnread(snap.unreadCount);
            } else {
                setLiveNotifUnread(null);
            }
        });
    }, []);

    useEffect(() => {
        const handleOpenNotifEvent = (e: Event) => {
            const detail = (e as CustomEvent<{ tab?: string }>).detail;
            const targetTab = detail?.tab;
            if (targetTab && targetTab !== "notifications") {
                const knownChildOrRoot = navItems.some(
                    (it) => it.id === targetTab || it.children?.some((c) => c.id === targetTab)
                );
                if (knownChildOrRoot) {
                    onSelectTab(targetTab);
                    setMobileMenuOpen(false);
                    return;
                }
            }
            if (onOpenNotifications) {
                onOpenNotifications();
                setMobileMenuOpen(false);
            }
        };
        window.addEventListener(UNIPORT_OPEN_NOTIFICATIONS_EVENT, handleOpenNotifEvent);
        return () => {
            window.removeEventListener(UNIPORT_OPEN_NOTIFICATIONS_EVENT, handleOpenNotifEvent);
        };
    }, [navItems, onOpenNotifications, onSelectTab]);

    const effectiveUnreadCount = liveNotifUnread !== null ? liveNotifUnread : unreadNotificationsCount;

    useEffect(() => {
        uniportSyncEngine.attachSession(session.user.id, session.token);
        return uniportSyncEngine.subscribe(setSyncSnapshot);
    }, [session.user.id, session.token]);

    // Auto-expand any parent nav group matching the current activeTab & pulse Web-Parity progress bar
    const prevTabRef = useRef<string>(activeTab);
    useEffect(() => {
        if (prevTabRef.current !== activeTab) {
            prevTabRef.current = activeTab;
            triggerNavigationLoading(resolveActiveLabel());
        }
        for (const item of navItems) {
            if (item.children?.some((c) => c.id === activeTab)) {
                setExpandedGroups((prev) => ({ ...prev, [item.id]: true }));
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab, navItems]);

    const logoSrc = session.school?.cachedLogoDataUrl || resolvePortalAssetUrl(session.school?.logoUrl);
    const schoolDisplayName = session.school?.schoolName || session.school?.groupName || "SchMgtPortal";
    const pendingCount = (syncSnapshot?.pendingCount ?? 0) + (syncSnapshot?.failedCount ?? 0);

    const resolveActiveLabel = (): string => {
        if (activeTab === PROFILE_TAB_ID) return "My Profile & Password";
        for (const item of navItems) {
            if (item.id === activeTab) return item.label;
            const child = item.children?.find((c) => c.id === activeTab);
            if (child) return `${item.label} — ${child.label}`;
        }
        return navItems[0]?.label || "Workspace";
    };

    const handleSelectNav = (tabId: string) => {
        if (tabId !== activeTab) {
            triggerNavigationLoading();
        }
        onSelectTab(tabId);
        setMobileMenuOpen(false);
    };

    const toggleGroup = (item: ShellNavItem) => {
        if (sidebarCollapsed) {
            setSidebarCollapsed(false);
            setExpandedGroups((prev) => ({ ...prev, [item.id]: true }));
            return;
        }
        setExpandedGroups((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
    };

    const showMustChangeBanner =
        String(session.user.role || "").toUpperCase() !== "STUDENT" &&
        Boolean((session.user as any)?.mustChangePassword) &&
        !clearedTempPw &&
        !mustChangeDismissed;

    const failedCount = syncSnapshot?.failedCount ?? 0;
    const isAnySyncActive = Boolean(
        syncSnapshot?.isSyncing || bgSyncState?.isPrewarming || bgSyncState?.isCheckingDigest
    );

    const mobilePrimaryTabs = navItems.slice(0, 3);

    const renderNavList = (isCollapsed: boolean) => (
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
            {navItems.map((item) => {
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const childActive = item.children?.some((c) => c.id === activeTab) ?? false;
                const isSelfActive = activeTab === item.id;
                const isOpen = expandedGroups[item.id] ?? childActive;

                if (hasChildren) {
                    return (
                        <div key={item.id} className="space-y-0.5">
                            <button
                                type="button"
                                onClick={() => toggleGroup(item)}
                                title={item.label}
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${childActive
                                    ? "bg-white/15 text-white"
                                    : "text-slate-200 hover:bg-white/10 hover:text-white"
                                    }`}
                            >
                                <span className="flex items-center gap-3 min-w-0">
                                    <span
                                        className={`shrink-0 ${childActive ? "text-secondary dark:text-sky-400" : "text-slate-300 dark:text-slate-400"
                                            }`}
                                    >
                                        {item.icon}
                                    </span>
                                    {!isCollapsed && (
                                        <span className="truncate">{item.label}</span>
                                    )}
                                </span>
                                {!isCollapsed && (
                                    <ChevronDown
                                        className={`w-3.5 h-3.5 shrink-0 text-slate-300 transition-transform duration-200 ${isOpen ? "rotate-180" : ""
                                            }`}
                                    />
                                )}
                            </button>

                            {!isCollapsed && isOpen && (
                                <div className="ml-5 pl-3 border-l-2 border-white/15 space-y-0.5 py-1">
                                    {item.children!.map((sub) => {
                                        const subActive = activeTab === sub.id;
                                        return (
                                            <button
                                                key={sub.id}
                                                type="button"
                                                onClick={() => handleSelectNav(sub.id)}
                                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${subActive
                                                    ? "bg-secondary text-secondary-foreground dark:bg-sky-500/20 dark:text-sky-300 dark:border dark:border-sky-400/30 font-bold shadow-xs"
                                                    : "text-slate-300 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800/80 font-medium"
                                                    }`}
                                            >
                                                <span className="truncate">{sub.label}</span>
                                                {sub.badge !== undefined && sub.badge !== 0 && (
                                                    <span
                                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${subActive
                                                            ? "bg-black/15 text-current"
                                                            : "bg-white/15 text-white"
                                                            }`}
                                                    >
                                                        {sub.badge}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    );
                }

                return (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => handleSelectNav(item.id)}
                        title={item.label}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors ${isSelfActive
                            ? "bg-secondary text-secondary-foreground dark:bg-sky-500/20 dark:text-sky-300 dark:border dark:border-sky-400/30 shadow-xs font-bold"
                            : "text-slate-200 hover:bg-white/10 hover:text-white dark:text-slate-300 dark:hover:bg-slate-800/80"
                            }`}
                    >
                        <span className="flex items-center gap-3 min-w-0">
                            <span
                                className={`shrink-0 ${isSelfActive ? "text-secondary-foreground dark:text-sky-300" : "text-slate-300 dark:text-slate-400"
                                    }`}
                            >
                                {item.icon}
                            </span>
                            {!isCollapsed && (
                                <span className="truncate">{item.label}</span>
                            )}
                        </span>
                        {!isCollapsed &&
                            item.badge !== undefined &&
                            item.badge !== 0 && (
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isSelfActive
                                        ? "bg-black/15 text-current"
                                        : "bg-white/15 text-white"
                                        }`}
                                >
                                    {item.badge}
                                </span>
                            )}
                    </button>
                );
            })}
        </nav>
    );

    const userInitials = (session.user.name || "U")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || "")
        .join("") || "U";

    return (
        <div className="min-h-screen w-full flex bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100">
            {/* Desktop Retractable Web-Style Primary Sidebar */}
            <aside
                className={`hidden md:flex flex-col shrink-0 transition-all duration-300 border-r border-white/10 dark:border-slate-800 bg-primary dark:bg-[#090f24] text-slate-50 dark:text-slate-100 sticky top-0 h-screen shadow-lg z-20 select-none ${sidebarCollapsed ? "w-[70px]" : "w-[260px]"
                    }`}
            >
                {/* Collapse Toggle Button mirroring Web Sidebar */}
                <button
                    type="button"
                    onClick={() => setSidebarCollapsed((c) => !c)}
                    className="hidden md:flex absolute -right-3 top-5 h-6 w-6 items-center justify-center rounded-full bg-secondary text-secondary-foreground dark:bg-slate-800 dark:text-sky-300 shadow-md hover:bg-secondary/90 dark:hover:bg-slate-700 z-30 ring-2 ring-primary dark:ring-slate-700"
                    title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                >
                    {sidebarCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
                </button>

                {/* School Brand Header */}
                <div className="h-14 border-b border-white/10 dark:border-slate-800 px-4 flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0 shadow-sm overflow-hidden">
                        {logoSrc ? (
                            <img src={logoSrc} alt={schoolDisplayName} className="w-full h-full object-contain" />
                        ) : (
                            <span className="font-black text-primary dark:text-slate-900 text-xs">
                                {schoolDisplayName.slice(0, 2).toUpperCase()}
                            </span>
                        )}
                    </div>
                    {!sidebarCollapsed && (
                        <div className="min-w-0">
                            <p className="text-sm font-black tracking-tight text-white dark:text-slate-100 truncate">
                                {schoolDisplayName}
                            </p>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-secondary dark:text-sky-400 truncate">
                                {session.user.role} • {session.school?.subdomain}
                            </p>
                        </div>
                    )}
                </div>

                {onExitCampusDrillDown && !sidebarCollapsed && (
                    <button
                        type="button"
                        onClick={onExitCampusDrillDown}
                        className="mx-3 mt-3 px-3 py-2 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-100 text-xs font-bold flex items-center gap-2 hover:bg-amber-500/30"
                    >
                        <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Back to Directorate ({campusDrillDownName})</span>
                    </button>
                )}

                {renderNavList(sidebarCollapsed)}

                <div className="p-3 border-t border-white/10 dark:border-slate-800 space-y-2">
                    {!sidebarCollapsed && (
                        <button
                            type="button"
                            onClick={() => handleSelectNav(PROFILE_TAB_ID)}
                            className={`w-full rounded-xl px-3 py-2 text-left transition ${activeTab === PROFILE_TAB_ID
                                ? "bg-secondary text-secondary-foreground dark:bg-sky-500/20 dark:text-sky-300 dark:border dark:border-sky-400/30"
                                : "bg-white/10 hover:bg-white/15 dark:bg-slate-800/70 dark:hover:bg-slate-800 text-white"
                                }`}
                        >
                            <p className="text-xs font-bold truncate">{session.user.name}</p>
                            <p className={`text-[10px] truncate ${activeTab === PROFILE_TAB_ID ? "opacity-80" : "text-slate-300"}`}>
                                {session.user.email}
                            </p>
                        </button>
                    )}
                    <div className={`grid gap-1.5 ${sidebarCollapsed ? "grid-cols-1" : "grid-cols-2"}`}>
                        <button
                            type="button"
                            onClick={onSwitchAccount}
                            title="Switch Account"
                            className="py-2 px-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                            <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
                            {!sidebarCollapsed && <span>Switch</span>}
                        </button>
                        <button
                            type="button"
                            onClick={onSignOut}
                            title="Log out"
                            className="py-2 px-2 rounded-xl bg-white/10 hover:bg-rose-500/30 text-slate-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                            <LogOut className="w-3.5 h-3.5 shrink-0" />
                            {!sidebarCollapsed && <span>Log out</span>}
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Content Column */}
            <div className="flex-1 min-w-0 flex flex-col">
                {/* Sticky Top Bar mirroring Web PortalLayout + UniPort utilities */}
                <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-[#060b1d]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                        {/* Mobile Menu Hamburger Button */}
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-sky-300"
                            aria-label="Open Navigation Menu"
                        >
                            <Menu className="w-4 h-4" />
                        </button>

                        {onExitCampusDrillDown && (
                            <button
                                type="button"
                                onClick={onExitCampusDrillDown}
                                className="md:hidden p-2 rounded-xl bg-amber-100 text-amber-800 text-xs font-bold"
                                aria-label="Back to Directorate"
                            >
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                        )}

                        <div className="min-w-0">
                            <p className="font-black text-primary dark:text-primary-accent text-sm sm:text-base tracking-tight truncate">
                                {schoolDisplayName}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                {resolveActiveLabel()}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                        {billingBadge && onOpenBilling && (
                            <button
                                type="button"
                                onClick={onOpenBilling}
                                title={billingBadge.detail || billingBadge.label}
                                className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 ${
                                    billingBadge.tone === "rose"
                                        ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                                        : billingBadge.tone === "amber"
                                          ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                                          : billingBadge.tone === "blue"
                                            ? "bg-blue-50 dark:bg-blue-950/50 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300"
                                            : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                }`}
                            >
                                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                                <span className="hidden md:inline">{billingBadge.label}</span>
                            </button>
                        )}
                        {/* Connectivity & Interactive Sync Queue Pill */}
                        <button
                            type="button"
                            onClick={() => setSyncDrawerOpen(true)}
                            title={
                                !isOnline
                                    ? "Offline mode active — click to view local queue & vault"
                                    : failedCount > 0
                                        ? `${failedCount} sync conflict(s) need attention — click to inspect`
                                        : pendingCount > 0
                                            ? `${pendingCount} queued change(s) — click to inspect or sync`
                                            : "All sections synced locally — click for sync activity"
                            }
                            className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 ${!isOnline
                                ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                                : failedCount > 0
                                    ? "bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                                    : pendingCount > 0 || isAnySyncActive
                                        ? "bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300"
                                        : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                }`}
                        >
                            {!isOnline ? (
                                <CloudOff className="w-3.5 h-3.5" />
                            ) : failedCount > 0 ? (
                                <AlertTriangle className="w-3.5 h-3.5" />
                            ) : isAnySyncActive ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Wifi className="w-3.5 h-3.5" />
                            )}
                            <span className="hidden sm:inline">
                                {!isOnline
                                    ? pendingCount > 0
                                        ? `Offline (${pendingCount})`
                                        : "Offline"
                                    : failedCount > 0
                                        ? `${failedCount} Conflict${failedCount === 1 ? "" : "s"}`
                                        : isAnySyncActive
                                            ? bgSyncState?.isPrewarming
                                                ? "Pre-warming..."
                                                : "Syncing..."
                                            : pendingCount > 0
                                                ? `${pendingCount} Queued`
                                                : "Synced"}
                            </span>
                        </button>

                        {/* Notification Bell */}
                        {onOpenNotifications && (
                            <button
                                type="button"
                                onClick={onOpenNotifications}
                                className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="Announcements & Notifications"
                            >
                                <Bell className="w-4 h-4" />
                                {effectiveUnreadCount > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                                        {effectiveUnreadCount > 99 ? "99+" : effectiveUnreadCount}
                                    </span>
                                )}
                            </button>
                        )}

                        {/* Desktop Updates & Theme toggle */}
                        <button
                            type="button"
                            onClick={() => triggerAppUpdateCheck()}
                            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Updates
                        </button>

                        <button
                            type="button"
                            onClick={toggleTheme}
                            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-primary/40 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                            {isNeon ? (
                                <Sun className="w-3.5 h-3.5 text-amber-400" />
                            ) : (
                                <Moon className="w-3.5 h-3.5 text-primary" />
                            )}
                            <span>{isNeon ? "Light" : "Dark"}</span>
                        </button>

                        {/* User Avatar / Profile Trigger mirroring Web PortalLayout */}
                        <button
                            type="button"
                            onClick={() => handleSelectNav(PROFILE_TAB_ID)}
                            className="flex items-center gap-2 border-l border-slate-200 dark:border-slate-800 pl-2 sm:pl-3 group"
                            title="My Profile & Password"
                        >
                            <div className="hidden lg:flex flex-col items-end">
                                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 leading-tight max-w-[140px] truncate">
                                    {session.user.name}
                                </span>
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                    {session.user.role}
                                </span>
                            </div>
                            <div className="h-8 w-8 rounded-full bg-primary/10 border border-primary/20 dark:bg-sky-500/15 dark:border-sky-400/30 flex items-center justify-center text-primary dark:text-sky-300 font-bold text-xs shadow-sm uppercase group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                {userInitials}
                            </div>
                        </button>
                    </div>
                </header>

                {/* Must-Change-Password Alert Banner matching Web Portal */}
                {showMustChangeBanner && (
                    <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
                        <div className="flex items-center gap-2 min-w-0">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span className="font-medium truncate">
                                You are signed in with a temporary password. Update it in My Profile to secure your account.
                            </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => handleSelectNav(PROFILE_TAB_ID)}
                                className="px-3 py-1 rounded-lg bg-amber-600 text-white font-bold"
                            >
                                Update Password
                            </button>
                            <button
                                type="button"
                                onClick={() => setMustChangeDismissed(true)}
                                className="p-1 text-amber-700 dark:text-amber-300"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Workspace Content */}
                <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 max-w-7xl w-full mx-auto">
                    {activeTab === PROFILE_TAB_ID ? (
                        <UserProfilePanel
                            session={session}
                            onProfileUpdated={(updated) => {
                                if (!updated.mustChangePassword) setClearedTempPw(true);
                                onProfileUpdated?.(updated);
                            }}
                        />
                    ) : (
                        children
                    )}
                </main>

                {/* Mobile Bottom Navigation Bar */}
                <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#060b1d]/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 flex items-center justify-around">
                    {mobilePrimaryTabs.map((item) => {
                        const targetId = item.children?.[0]?.id || item.id;
                        const active =
                            activeTab === item.id ||
                            Boolean(item.children?.some((c) => c.id === activeTab));
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => handleSelectNav(targetId)}
                                className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold min-w-[64px] ${active
                                    ? "text-primary dark:text-primary-accent"
                                    : "text-slate-500 dark:text-slate-400"
                                    }`}
                            >
                                {item.icon}
                                <span className="truncate max-w-[72px]">{item.label}</span>
                            </button>
                        );
                    })}
                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(true)}
                        className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold min-w-[64px] ${mobileMenuOpen
                            ? "text-primary dark:text-primary-accent"
                            : "text-slate-500 dark:text-slate-400"
                            }`}
                    >
                        <Menu className="w-4 h-4" />
                        <span>Menu</span>
                    </button>
                </nav>
            </div>

            {/* Mobile Slide-Over Full Menu Drawer mirroring Web MobileSidebar */}
            {mobileMenuOpen && (
                <div className="md:hidden fixed inset-0 z-50 bg-slate-950/60 flex">
                    <div className="w-[86%] max-w-sm h-full bg-primary dark:bg-[#090f24] text-slate-50 dark:text-slate-100 flex flex-col shadow-2xl border-r border-white/10 dark:border-slate-800">
                        <div className="p-4 border-b border-white/10 dark:border-slate-800 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
                                    {logoSrc ? (
                                        <img src={logoSrc} alt={schoolDisplayName} className="w-full h-full object-contain" />
                                    ) : (
                                        <span className="font-black text-primary dark:text-slate-900 text-xs">
                                            {schoolDisplayName.slice(0, 2).toUpperCase()}
                                        </span>
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-black text-white dark:text-slate-100 truncate">{session.user.name}</p>
                                    <p className="text-[10px] text-secondary dark:text-sky-400 font-bold uppercase truncate">
                                        {session.user.role} • {schoolDisplayName}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setMobileMenuOpen(false)}
                                className="p-1.5 rounded-lg bg-white/10 text-white"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        {renderNavList(false)}

                        {/* Mobile Utilities inside Menu: Theme Toggle, Updates, Switch Account, Log out */}
                        <div className="p-3 border-t border-white/10 space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={toggleTheme}
                                    className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center gap-2 text-white"
                                >
                                    {isNeon ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-secondary" />}
                                    <span>{isNeon ? "Light Mode" : "Dark Mode"}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        triggerAppUpdateCheck();
                                    }}
                                    className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center gap-2 text-white"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Updates</span>
                                </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        onSwitchAccount();
                                    }}
                                    className="py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold flex items-center justify-center gap-1.5 text-white"
                                >
                                    <ArrowLeftRight className="w-3.5 h-3.5" />
                                    <span>Switch User</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        onSignOut();
                                    }}
                                    className="py-2.5 px-3 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                    <span>Log out</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
                </div>
            )}

            <OfflineSyncDrawer
                open={syncDrawerOpen}
                onClose={() => setSyncDrawerOpen(false)}
                session={session}
                isOnline={isOnline}
                syncSnapshot={syncSnapshot}
            />

            <FeatureAwarenessModal
                userId={session.user.id}
                role={session.user.role}
                onOpenLessonNotes={() => onSelectTab("lesson_notes")}
            />
        </div>
    );
}
