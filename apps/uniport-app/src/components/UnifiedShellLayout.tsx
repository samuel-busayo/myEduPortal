import { type ReactNode, useEffect, useState } from "react";
import {
    ArrowLeft,
    ArrowLeftRight,
    CheckCircle2,
    Cloud,
    CloudOff,
    Loader2,
    LogOut,
    RefreshCw,
    RotateCcw,
    Trash2,
    Users,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../lib/auth";
import { resolvePortalAssetUrl } from "../lib/config";
import { uniportSyncEngine, type SyncStatusSnapshot } from "../lib/offlineSync";
import { ThemeModeSelector } from "./ThemeModeSelector";
import { triggerAppUpdateCheck } from "./UpdateChecker";

export interface ShellNavItem {
    id: string;
    label: string;
    icon: ReactNode;
    badge?: string | number;
}

interface UnifiedShellLayoutProps {
    session: PortalSessionState;
    isOnline: boolean;
    navItems: ShellNavItem[];
    activeTab: string;
    onSelectTab: (id: string) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
    onSwitchActiveClass?: (classTeacherId: string) => void;
    onExitCampusDrillDown?: () => void;
    campusDrillDownName?: string | null;
    onEnterExamRoom?: () => void;
    children: ReactNode;
}

export function UnifiedShellLayout({
    session,
    isOnline,
    navItems,
    activeTab,
    onSelectTab,
    onSwitchAccount,
    onSignOut,
    onSwitchActiveClass,
    onExitCampusDrillDown,
    campusDrillDownName,
    onEnterExamRoom,
    children,
}: UnifiedShellLayoutProps) {
    const [syncSnap, setSyncSnap] = useState<SyncStatusSnapshot>({
        pendingCount: 0,
        failedCount: 0,
        isSyncing: false,
        lastSyncedAt: null,
        lastError: null,
        items: [],
    });
    const [showSyncDrawer, setShowSyncDrawer] = useState(false);

    useEffect(() => {
        uniportSyncEngine.attachSession(session.user.id, session.token);
        return uniportSyncEngine.subscribe(setSyncSnap);
    }, [session.user.id, session.token]);

    const logoSrc =
        session.school.cachedLogoDataUrl ||
        resolvePortalAssetUrl(session.school.logoUrl) ||
        "/schmgt_logo.png";

    const isStaffOfflineCapable =
        session.user.role === "ADMIN" ||
        session.user.role === "TEACHER" ||
        session.user.role === "DIRECTOR";

    const totalQueueCount = syncSnap.pendingCount + syncSnap.failedCount;

    return (
        <div className="min-h-screen w-full flex flex-col md:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
            {/* Desktop Left Sidebar */}
            <aside className="hidden md:flex md:w-64 lg:w-72 flex-col shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <div
                    className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3"
                    style={{
                        borderTop: `3px solid ${session.school.themePrimary || "#1e3a5f"}`,
                    }}
                >
                    <img
                        src={logoSrc}
                        alt={session.school.schoolName}
                        className="w-10 h-10 rounded-xl bg-white p-1 border border-slate-200 object-contain shrink-0"
                        onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = "/schmgt_logo.png";
                        }}
                    />
                    <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {campusDrillDownName || session.school.schoolName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            SchMgt UniPort • {session.school.subdomain}
                        </p>
                    </div>
                </div>

                {campusDrillDownName && onExitCampusDrillDown && (
                    <div className="px-3 pt-3">
                        <button
                            type="button"
                            onClick={onExitCampusDrillDown}
                            className="w-full py-2 px-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            Back to Directorate
                        </button>
                    </div>
                )}

                {session.user.role === "TEACHER" &&
                    session.user.classTeacherAssignments &&
                    session.user.classTeacherAssignments.length > 1 &&
                    onSwitchActiveClass && (
                        <div className="px-3 pt-3">
                            <label className="block space-y-1">
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                    Active Assigned Class
                                </span>
                                <select
                                    value={session.activeClassId || ""}
                                    onChange={(e) => onSwitchActiveClass(e.target.value)}
                                    className="w-full px-2.5 py-2 rounded-xl text-xs bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium"
                                >
                                    {session.user.classTeacherAssignments.map((ct) => (
                                        <option key={ct.id} value={ct.id}>
                                            {ct.className}{" "}
                                            {ct.classArmName ? `(${ct.classArmName})` : "(All Arms)"}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        </div>
                    )}

                <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
                    {navItems.map((item) => {
                        const active = item.id === activeTab;
                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => onSelectTab(item.id)}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                                    active
                                        ? "text-white shadow-sm"
                                        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                                }`}
                                style={
                                    active
                                        ? {
                                              backgroundColor:
                                                  session.school.themePrimary || "#1e3a5f",
                                          }
                                        : undefined
                                }
                            >
                                <span className="flex items-center gap-2.5 min-w-0">
                                    {item.icon}
                                    <span className="truncate">{item.label}</span>
                                </span>
                                {item.badge !== undefined && Number(item.badge) > 0 && (
                                    <span
                                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                            active
                                                ? "bg-white/20 text-white"
                                                : "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                                        }`}
                                    >
                                        {item.badge}
                                    </span>
                                )}
                            </button>
                        );
                    })}

                    {onEnterExamRoom && (
                        <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={onEnterExamRoom}
                                className="w-full flex items-center justify-between gap-2 px-3 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition"
                            >
                                <span className="flex items-center gap-2">
                                    <ArrowLeftRight className="w-4 h-4" />
                                    Enter Exam Room
                                </span>
                                <span className="text-[10px] uppercase tracking-wider bg-white/20 px-1.5 py-0.5 rounded">
                                    CBT
                                </span>
                            </button>
                        </div>
                    )}
                </nav>

                <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="px-2 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {session.user.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {session.user.role} • {session.user.admissionNumber || session.user.email}
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5">
                        <button
                            type="button"
                            onClick={onSwitchAccount}
                            className="py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1"
                        >
                            <Users className="w-3.5 h-3.5" />
                            Switch
                        </button>
                        <button
                            type="button"
                            onClick={onSignOut}
                            className="py-2 px-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 inline-flex items-center justify-center gap-1"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            Sign Out
                        </button>
                    </div>
                </div>
            </aside>

            {/* Main Viewport */}
            <div className="flex-1 flex flex-col min-w-0 min-h-screen pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))] md:pb-0">
                {/* Top Utility Bar */}
                <header className="sticky top-0 z-30 min-h-14 py-2 px-3 sm:px-5 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <img
                            src={logoSrc}
                            alt={session.school.schoolName}
                            className="md:hidden w-8 h-8 rounded-lg bg-white p-0.5 border border-slate-200 object-contain shrink-0"
                            onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = "/schmgt_logo.png";
                            }}
                        />
                        <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold truncate">
                                {navItems.find((i) => i.id === activeTab)?.label || "Dashboard"}
                            </p>
                            <p className="md:hidden text-[10px] text-slate-500 truncate">
                                {campusDrillDownName || session.school.schoolName}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        {/* Live Connectivity Pill */}
                        <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                                isOnline
                                    ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                    : "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                            }`}
                        >
                            {isOnline ? (
                                <Cloud className="w-3.5 h-3.5" />
                            ) : (
                                <CloudOff className="w-3.5 h-3.5" />
                            )}
                            <span className="hidden sm:inline">
                                {isOnline ? "Online" : "Offline Vault"}
                            </span>
                        </span>

                        {/* Staff Offline Mutation Sync Queue Pill */}
                        {isStaffOfflineCapable && (
                            <button
                                type="button"
                                onClick={() => setShowSyncDrawer(true)}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition ${
                                    syncSnap.failedCount > 0
                                        ? "bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                                        : totalQueueCount > 0
                                          ? "bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300"
                                          : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                }`}
                                title="Open Offline Sync Queue"
                            >
                                {syncSnap.isSyncing ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                    <RefreshCw className="w-3.5 h-3.5" />
                                )}
                                <span>
                                    {syncSnap.isSyncing
                                        ? "Syncing..."
                                        : totalQueueCount > 0
                                          ? `Sync Queue (${totalQueueCount})`
                                          : "Synced"}
                                </span>
                            </button>
                        )}

                        {onEnterExamRoom && (
                            <button
                                type="button"
                                onClick={onEnterExamRoom}
                                className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[11px] font-bold shadow-xs"
                            >
                                <ArrowLeftRight className="w-3 h-3" />
                                Exam
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={triggerAppUpdateCheck}
                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 hidden sm:inline-flex"
                        >
                            Updates
                        </button>

                        <ThemeModeSelector compact />

                        <button
                            type="button"
                            onClick={onSignOut}
                            className="md:hidden p-2 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400"
                            title="Sign Out"
                        >
                            <LogOut className="w-4 h-4" />
                        </button>
                    </div>
                </header>

                {campusDrillDownName && onExitCampusDrillDown && (
                    <div className="md:hidden px-3 py-2 bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 flex items-center justify-between text-xs">
                        <span className="font-semibold text-amber-800 dark:text-amber-300 truncate">
                            Inspecting: {campusDrillDownName}
                        </span>
                        <button
                            type="button"
                            onClick={onExitCampusDrillDown}
                            className="font-bold text-amber-900 dark:text-amber-200 underline shrink-0"
                        >
                            Exit Campus
                        </button>
                    </div>
                )}

                <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-7xl w-full mx-auto">
                    {children}
                </main>
            </div>

            {/* Mobile Portrait Bottom Tab Navigation */}
            <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 min-h-16 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-1">
                {navItems.slice(0, 5).map((item) => {
                    const active = item.id === activeTab;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => onSelectTab(item.id)}
                            className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-xl text-[10px] font-semibold min-w-0 flex-1 ${
                                active
                                    ? "text-indigo-600 dark:text-indigo-400"
                                    : "text-slate-500 dark:text-slate-400"
                            }`}
                        >
                            {item.icon}
                            <span className="truncate max-w-full">{item.label}</span>
                        </button>
                    );
                })}
            </nav>

            {/* Offline Mutation Sync Queue Drawer */}
            {showSyncDrawer && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex justify-end">
                    <div className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
                        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold">Offline Auto-Sync Queue</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Queued changes sync automatically when online.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowSyncDrawer(false)}
                                className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
                            <button
                                type="button"
                                disabled={!isOnline || syncSnap.isSyncing}
                                onClick={() =>
                                    void uniportSyncEngine.flush(session.user.id, session.token)
                                }
                                className="flex-1 py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                            >
                                {syncSnap.isSyncing ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                    <RefreshCw className="w-3.5 h-3.5" />
                                )}
                                Sync Now
                            </button>

                            {syncSnap.failedCount > 0 && (
                                <button
                                    type="button"
                                    disabled={!isOnline || syncSnap.isSyncing}
                                    onClick={() =>
                                        void uniportSyncEngine.retryAllFailed(
                                            session.user.id,
                                            session.token
                                        )
                                    }
                                    className="py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1"
                                >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    Retry Failed
                                </button>
                            )}
                        </div>

                        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
                            {syncSnap.items.length === 0 ? (
                                <div className="text-center py-12 space-y-2 text-slate-400">
                                    <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-500" />
                                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                                        All changes synchronized
                                    </p>
                                    <p className="text-xs">
                                        No pending offline operations in local vault.
                                    </p>
                                </div>
                            ) : (
                                syncSnap.items.map((m) => (
                                    <div
                                        key={m.mutationId}
                                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 bg-slate-50 dark:bg-slate-950/60"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-xs font-bold truncate">
                                                    {m.label || m.action}
                                                </p>
                                                <p className="text-[11px] text-slate-500">
                                                    {m.action} •{" "}
                                                    {new Date(m.createdAt).toLocaleTimeString()}
                                                </p>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                                    m.status === "FAILED"
                                                        ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300"
                                                        : m.status === "SYNCING"
                                                          ? "bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300"
                                                          : "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300"
                                                }`}
                                            >
                                                {m.status}
                                            </span>
                                        </div>

                                        {m.error && (
                                            <p className="text-[11px] text-rose-600 dark:text-rose-400">
                                                {m.error}
                                            </p>
                                        )}

                                        <div className="flex justify-end">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    void uniportSyncEngine.discardMutation(
                                                        m.mutationId,
                                                        session.user.id
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-rose-600"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                                Discard
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

