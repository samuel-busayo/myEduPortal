import { useEffect, useState, type ReactNode } from "react";
import {
    AlertTriangle,
    ArrowLeft,
    ArrowLeftRight,
    Bell,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    CloudOff,
    Download,
    LogOut,
    Menu,
    Moon,
    RefreshCw,
    Sun,
    UserCog,
    Wifi,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../lib/auth";
import { resolvePortalAssetUrl } from "../lib/config";
import { usePortalTheme } from "../lib/theme";
import { uniportSyncEngine, type SyncStatusSnapshot } from "../lib/offlineSync";
import { triggerAppUpdateCheck } from "./UpdateChecker";
import { UserProfilePanel } from "./UserProfilePanel";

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

    useEffect(() => {
        uniportSyncEngine.attachSession(session.user.id, session.token);
        return uniportSyncEngine.subscribe(setSyncSnapshot);
    }, [session.user.id, session.token]);

    // Auto-expand any parent nav group matching the current activeTab
    useEffect(() => {
        for (const item of navItems) {
            if (item.children?.some((c) => c.id === activeTab)) {
                setExpandedGroups((prev) => ({ ...prev, [item.id]: true }));
            }
        }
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
        Boolean((session.user as any)?.mustChangePassword) && !clearedTempPw && !mustChangeDismissed;

    const handleManualSync = async () => {
        if (!isOnline) return;
        await uniportSyncEngine.flush(session.user.id, session.token, { includeFailed: true });
    };

    const mobilePrimaryTabs = navItems.slice(0, 3);

    const renderNavList = (isDrawer: boolean) => (
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
            {navItems.map((item) => {
                const hasChildren = Boolean(item.children && item.children.length > 0);
                const childActive = item.children?.some((c) => c.id === activeTab) ?? false;
                const isSelfActive = activeTab === item.id;
                const isOpen = expandedGroups[item.id] ?? childActive;

                if (hasChildren) {
                    return (
                        <div key={item.id} className="space-y-1">
                            <button
                                type="button"
                                onClick={() => toggleGroup(item)}
                                title={item.label}
                                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                                    childActive
                                        ? "bg-white/15 text-white font-semibold"
                                        : isDrawer
                                          ? "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                                          : "text-slate-100 hover:bg-white/10"
                                }`}
                            >
                                <span className="flex items-center gap-3 min-w-0">
                                    <span className="shrink-0">{item.icon}</span>
                                    {(!sidebarCollapsed || isDrawer) && (
                                        <span className="truncate">{item.label}</span>
                                    )}
                                </span>
                                {(!sidebarCollapsed || isDrawer) && (
                                    <ChevronDown
                                        className={`w-4 h-4 shrink-0 transition-transform ${
                                            isOpen ? "rotate-180" : ""
                                        }`}
                                    />
                                )}
                            </button>

                            {(!sidebarCollapsed || isDrawer) && isOpen && (
                                <div className="pl-7 space-y-1">
                                    {item.children!.map((sub) => {
                                        const subActive = activeTab === sub.id;
                                        return (
                                            <button
                                                key={sub.id}
                                                type="button"
                                                onClick={() => handleSelectNav(sub.id)}
                                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                                                    subActive
                                                        ? isDrawer
                                                            ? "bg-primary text-white shadow-sm"
                                                            : "bg-secondary text-slate-950 font-bold shadow-sm"
                                                        : isDrawer
                                                          ? "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                          : "text-slate-200/85 hover:bg-white/10 hover:text-white"
                                                }`}
                                            >
                                                <span className="truncate">{sub.label}</span>
                                                {sub.badge !== undefined && sub.badge !== 0 && (
                                                    <span
                                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                                            subActive
                                                                ? "bg-slate-950/15 text-current"
                                                                : "bg-white/15 text-current"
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
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                            isSelfActive
                                ? isDrawer
                                    ? "bg-primary text-white shadow-sm"
                                    : "bg-secondary text-slate-950 font-bold shadow-sm"
                                : isDrawer
                                  ? "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                                  : "text-slate-100 hover:bg-white/10"
                        }`}
                    >
                        <span className="flex items-center gap-3 min-w-0">
                            <span className="shrink-0">{item.icon}</span>
                            {(!sidebarCollapsed || isDrawer) && (
                                <span className="truncate">{item.label}</span>
                            )}
                        </span>
                        {(!sidebarCollapsed || isDrawer) &&
                            item.badge !== undefined &&
                            item.badge !== 0 && (
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        isSelfActive
                                            ? "bg-slate-950/15 text-current"
                                            : isDrawer
                                              ? "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                                              : "bg-white/15 text-white"
                                    }`}
                                >
                                    {item.badge}
                                </span>
                            )}
                    </button>
                );
            })}

            {/* Always include My Profile inside Navigation Menu */}
            <button
                type="button"
                onClick={() => handleSelectNav(PROFILE_TAB_ID)}
                title="My Profile"
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                    activeTab === PROFILE_TAB_ID
                        ? isDrawer
                            ? "bg-primary text-white shadow-sm"
                            : "bg-secondary text-slate-950 font-bold shadow-sm"
                        : isDrawer
                          ? "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                          : "text-slate-100 hover:bg-white/10"
                }`}
            >
                <UserCog className="w-4 h-4 shrink-0" />
                {(!sidebarCollapsed || isDrawer) && <span className="truncate">My Profile</span>}
            </button>
        </nav>
    );

    return (
        <div className="min-h-screen w-full flex bg-slate-50 dark:bg-[#030712] text-slate-900 dark:text-slate-100">
            {/* Desktop Retractable Web-Style Primary Sidebar */}
            <aside
                className={`hidden md:flex flex-col shrink-0 transition-all duration-200 border-r border-slate-200/20 dark:border-cyan-900/40 bg-primary dark:bg-[#060b1d] text-slate-50 sticky top-0 h-screen ${
                    sidebarCollapsed ? "w-[74px]" : "w-[264px]"
                }`}
            >
                <div className="p-4 border-b border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-sm overflow-hidden">
                            {logoSrc ? (
                                <img src={logoSrc} alt={schoolDisplayName} className="w-full h-full object-contain" />
                            ) : (
                                <span className="font-black text-primary text-xs">
                                    {schoolDisplayName.slice(0, 2).toUpperCase()}
                                </span>
                            )}
                        </div>
                        {!sidebarCollapsed && (
                            <div className="min-w-0">
                                <p className="text-sm font-black tracking-tight text-white truncate">
                                    {schoolDisplayName}
                                </p>
                                <p className="text-[10px] font-bold uppercase tracking-wider text-secondary truncate">
                                    {session.user.role} • {session.school?.subdomain}
                                </p>
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={() => setSidebarCollapsed((c) => !c)}
                        className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white shrink-0"
                        title={sidebarCollapsed ? "Expand Menu Sidebar" : "Retract Menu Sidebar"}
                    >
                        {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                    </button>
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

                {renderNavList(false)}

                <div className="p-3 border-t border-white/10 space-y-2">
                    {!sidebarCollapsed && (
                        <button
                            type="button"
                            onClick={() => handleSelectNav(PROFILE_TAB_ID)}
                            className="w-full rounded-xl bg-white/10 hover:bg-white/15 px-3 py-2 text-left transition"
                        >
                            <p className="text-xs font-bold text-white truncate">{session.user.name}</p>
                            <p className="text-[10px] text-slate-300 truncate">{session.user.email}</p>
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
                            title="Sign Out"
                            className="py-2 px-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 text-xs font-semibold flex items-center justify-center gap-1.5"
                        >
                            <LogOut className="w-3.5 h-3.5 shrink-0" />
                            {!sidebarCollapsed && <span>Sign Out</span>}
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Content Column */}
            <div className="flex-1 min-w-0 flex flex-col">
                {/* Sticky Top Bar (Desktop utility strip + Uncrowded Android header) */}
                <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#060b1d]/95 backdrop-blur border-b border-slate-200 dark:border-cyan-900/40 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                        {/* Mobile Menu Hamburger Button */}
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(true)}
                            className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-cyan-900/60 text-slate-700 dark:text-cyan-300"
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
                            <h1 className="text-sm sm:text-base font-black text-slate-900 dark:text-slate-100 truncate">
                                {resolveActiveLabel()}
                            </h1>
                            <p className="md:hidden text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {schoolDisplayName} • {session.user.role}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {/* Connectivity & Sync status pill */}
                        <button
                            type="button"
                            onClick={() => void handleManualSync()}
                            disabled={!isOnline || syncSnapshot?.isSyncing}
                            title={isOnline ? "Click to sync pending changes" : "Offline mode active"}
                            className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 ${
                                !isOnline
                                    ? "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                                    : pendingCount > 0
                                      ? "bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300"
                                      : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                            }`}
                        >
                            {!isOnline ? (
                                <CloudOff className="w-3.5 h-3.5" />
                            ) : syncSnapshot?.isSyncing ? (
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                                <Wifi className="w-3.5 h-3.5" />
                            )}
                            <span className="hidden sm:inline">
                                {!isOnline
                                    ? "Offline"
                                    : pendingCount > 0
                                      ? `${pendingCount} Queued`
                                      : "Synced"}
                            </span>
                        </button>

                        {/* Notification Bell (Visible on BOTH Desktop and Mobile) */}
                        {onOpenNotifications && (
                            <button
                                type="button"
                                onClick={onOpenNotifications}
                                className="relative p-2 rounded-xl border border-slate-200 dark:border-cyan-900/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                                title="Announcements & Notifications"
                            >
                                <Bell className="w-4 h-4" />
                                {unreadNotificationsCount > 0 && (
                                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                                        {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                                    </span>
                                )}
                            </button>
                        )}

                        {/* Desktop-only Quick Update & Theme buttons (Mobile keeps them neatly inside Menu Drawer) */}
                        <button
                            type="button"
                            onClick={() => triggerAppUpdateCheck()}
                            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Updates
                        </button>

                        <button
                            type="button"
                            onClick={toggleTheme}
                            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-cyan-800 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                            {isNeon ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-primary" />}
                            <span>{isNeon ? "Light" : "Neon Dark"}</span>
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
                <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#060b1d]/95 backdrop-blur border-t border-slate-200 dark:border-cyan-900/50 px-2 py-1.5 flex items-center justify-around">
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
                                className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold min-w-[64px] ${
                                    active
                                        ? "text-primary dark:text-cyan-400"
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
                        className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[10px] font-bold min-w-[64px] ${
                            mobileMenuOpen
                                ? "text-primary dark:text-cyan-400"
                                : "text-slate-500 dark:text-slate-400"
                        }`}
                    >
                        <Menu className="w-4 h-4" />
                        <span>Menu</span>
                    </button>
                </nav>
            </div>

            {/* Mobile Slide-Over Full Menu Drawer */}
            {mobileMenuOpen && (
                <div className="md:hidden fixed inset-0 z-50 bg-slate-950/60 flex">
                    <div className="w-[86%] max-w-sm h-full bg-white dark:bg-[#090f24] flex flex-col shadow-2xl border-r border-slate-200 dark:border-cyan-900/50">
                        <div className="p-4 bg-primary text-white flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 overflow-hidden">
                                    {logoSrc ? (
                                        <img src={logoSrc} alt={schoolDisplayName} className="w-full h-full object-contain" />
                                    ) : (
                                        <span className="font-black text-primary text-xs">
                                            {schoolDisplayName.slice(0, 2).toUpperCase()}
                                        </span>
                                    )}
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-black truncate">{session.user.name}</p>
                                    <p className="text-[10px] text-secondary font-bold uppercase truncate">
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

                        {renderNavList(true)}

                        {/* Mobile Utilities inside Menu: Theme Toggle, Updates, Switch Account, Sign Out */}
                        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={toggleTheme}
                                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-cyan-900/50 text-xs font-bold flex items-center justify-center gap-2 text-slate-700 dark:text-slate-200"
                                >
                                    {isNeon ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-primary" />}
                                    <span>{isNeon ? "Light Mode" : "Neon Dark"}</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setMobileMenuOpen(false);
                                        triggerAppUpdateCheck();
                                    }}
                                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center justify-center gap-2 text-slate-700 dark:text-slate-200"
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
                                    className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 text-slate-800 dark:text-slate-100"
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
                                    className="py-2.5 px-3 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                                >
                                    <LogOut className="w-3.5 h-3.5" />
                                    <span>Sign Out</span>
                                </button>
                            </div>
                        </div>
                    </div>
                    <div className="flex-1" onClick={() => setMobileMenuOpen(false)} />
                </div>
            )}
        </div>
    );
}
