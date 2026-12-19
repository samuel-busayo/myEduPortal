import { useEffect, useState } from "react";
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    CloudOff,
    Database,
    Paperclip,
    RefreshCw,
    RotateCcw,
    Trash2,
    Wifi,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import {
    subscribeBackgroundSync,
    triggerImmediateBackgroundSync,
    type BackgroundSyncState,
} from "../../lib/backgroundSyncService";
import { uniportSyncEngine, type SyncStatusSnapshot } from "../../lib/offlineSync";
import { unifiedDb } from "../../lib/unifiedDb";

interface OfflineSyncDrawerProps {
    open: boolean;
    onClose: () => void;
    session: PortalSessionState;
    isOnline: boolean;
    syncSnapshot: SyncStatusSnapshot | null;
}

export function OfflineSyncDrawer({
    open,
    onClose,
    session,
    isOnline,
    syncSnapshot,
}: OfflineSyncDrawerProps) {
    const [bgState, setBgState] = useState<BackgroundSyncState | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    useEffect(() => {
        return subscribeBackgroundSync(setBgState);
    }, []);

    if (!open) return null;

    const items = syncSnapshot?.items || [];
    const pendingItems = items.filter((i) => i.status === "PENDING" || i.status === "SYNCING");
    const failedItems = items.filter((i) => i.status === "FAILED");
    const isSyncing = Boolean(syncSnapshot?.isSyncing || bgState?.isPrewarming || bgState?.isCheckingDigest);

    const handleSyncAll = async () => {
        if (!isOnline) return;
        await uniportSyncEngine.flush(session.user.id, session.token, { includeFailed: true });
        triggerImmediateBackgroundSync();
    };

    const handleRetryItem = async (mutationId: string) => {
        setBusyId(mutationId);
        try {
            await unifiedDb.updateMutationStatus(mutationId, "PENDING", null, false);
            await uniportSyncEngine.flush(session.user.id, session.token, { includeFailed: true });
        } finally {
            setBusyId(null);
        }
    };

    const handleDiscardItem = async (mutationId: string) => {
        setBusyId(mutationId);
        try {
            await uniportSyncEngine.discardMutation(mutationId, session.user.id);
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="fixed inset-0 z-[130] bg-slate-950/55 backdrop-blur-xs flex justify-end">
            <div className="flex-1" onClick={onClose} />
            <aside className="w-full max-w-md h-full bg-white dark:bg-[#090f24] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col text-xs">
                <header className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                !isOnline
                                    ? "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                                    : failedItems.length > 0
                                      ? "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                                      : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                            }`}
                        >
                            {!isOnline ? (
                                <CloudOff className="w-4 h-4" />
                            ) : failedItems.length > 0 ? (
                                <AlertTriangle className="w-4 h-4" />
                            ) : (
                                <Wifi className="w-4 h-4" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-sm font-black text-slate-900 dark:text-white truncate">
                                Offline Vault &amp; Sync Activity
                            </h3>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {!isOnline
                                    ? "Working offline — changes saved locally"
                                    : isSyncing
                                      ? bgState?.activeLabel || "Synchronizing with portal..."
                                      : failedItems.length > 0
                                        ? `${failedItems.length} item${failedItems.length === 1 ? "" : "s"} need attention`
                                        : pendingItems.length > 0
                                          ? `${pendingItems.length} change${pendingItems.length === 1 ? "" : "s"} queued`
                                          : "All sections & edits up to date"}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </header>

                {/* Sync Summary & Manual Trigger */}
                <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 space-y-3 bg-slate-50/70 dark:bg-slate-900/40">
                    <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
                            <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                                <Database className="w-3 h-3 text-primary" /> Vault
                            </span>
                            <p className="text-sm font-black mt-0.5 text-slate-900 dark:text-white">
                                {bgState?.cachedSectionsCount ?? 0} Cached
                            </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
                            <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                                <Clock className="w-3 h-3 text-sky-500" /> Outbox
                            </span>
                            <p className="text-sm font-black mt-0.5 text-sky-700 dark:text-sky-300">
                                {pendingItems.length} Pending
                            </p>
                        </div>
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5">
                            <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3 text-rose-500" /> Conflicts
                            </span>
                            <p className="text-sm font-black mt-0.5 text-rose-600 dark:text-rose-400">
                                {failedItems.length}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {bgState?.lastDigestAt
                                ? `Last checked: ${new Date(bgState.lastDigestAt).toLocaleTimeString()}`
                                : "Delta sync ready"}
                        </span>
                        <button
                            type="button"
                            disabled={!isOnline || isSyncing}
                            onClick={() => void handleSyncAll()}
                            className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                            {isSyncing ? "Syncing..." : "Sync All Now"}
                        </button>
                    </div>

                    {syncSnapshot?.lastError && (
                        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                            {syncSnapshot.lastError}
                        </div>
                    )}
                </div>

                {/* Outbox Queue & Conflict Resolution List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {items.length === 0 ? (
                        <div className="py-14 text-center space-y-2 text-slate-500 dark:text-slate-400">
                            <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
                            <p className="text-sm font-black text-slate-800 dark:text-slate-100">
                                Sync Queue Empty
                            </p>
                            <p className="leading-relaxed max-w-xs mx-auto">
                                Any scores, report edits, assessments, e-notes, or admin actions performed offline will appear here and sync automatically once connected.
                            </p>
                        </div>
                    ) : (
                        items.map((item) => {
                            const isFailed = item.status === "FAILED";
                            const isItemSyncing = item.status === "SYNCING";
                            const isBusy = busyId === item.mutationId;
                            return (
                                <div
                                    key={item.mutationId}
                                    className={`rounded-2xl border p-3.5 space-y-2 ${
                                        isFailed
                                            ? "border-rose-200 dark:border-rose-900 bg-rose-50/70 dark:bg-rose-950/25"
                                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                                    }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="font-black text-slate-900 dark:text-white truncate">
                                                {item.label || item.action}
                                            </p>
                                            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                {new Date(item.createdAt).toLocaleString()}
                                                {item.attempts > 0 ? ` • Attempt ${item.attempts}` : ""}
                                            </p>
                                        </div>
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                                                isFailed
                                                    ? "bg-rose-600 text-white"
                                                    : isItemSyncing
                                                      ? "bg-sky-600 text-white"
                                                      : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                                            }`}
                                        >
                                            {item.status}
                                        </span>
                                    </div>

                                    {item.attachmentBlobIds && item.attachmentBlobIds.length > 0 && (
                                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                            <Paperclip className="w-3 h-3" />
                                            {item.attachmentBlobIds.length} staged attachment
                                            {item.attachmentBlobIds.length === 1 ? "" : "s"}
                                        </div>
                                    )}

                                    {item.error && (
                                        <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-white/80 dark:bg-slate-950/60 rounded-lg px-2.5 py-1.5 border border-rose-200/70 dark:border-rose-800">
                                            {item.error}
                                        </p>
                                    )}

                                    {isFailed && (
                                        <div className="flex items-center gap-2 pt-1">
                                            <button
                                                type="button"
                                                disabled={!isOnline || isBusy}
                                                onClick={() => void handleRetryItem(item.mutationId)}
                                                className="px-3 py-1.5 rounded-lg bg-primary text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                            >
                                                <RotateCcw className="w-3 h-3" /> Retry
                                            </button>
                                            <button
                                                type="button"
                                                disabled={isBusy}
                                                onClick={() => void handleDiscardItem(item.mutationId)}
                                                className="px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold inline-flex items-center gap-1"
                                            >
                                                <Trash2 className="w-3 h-3" /> Discard Change
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    )}
                </div>
            </aside>
        </div>
    );
}

