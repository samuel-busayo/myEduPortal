import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type { PortalSessionState } from "./auth";
import { uniportSyncEngine } from "./offlineSync";
import { emitAccountRevoked, portalFetch } from "./portalApi";
import { commitVaultSnapshot, readVaultEntryAsync } from "./portalQueryStore";
import { PORTAL_ENDPOINTS } from "./portalEndpoints";
import { isTauriRuntime } from "./runtimePlatform";
import {
    dispatchPortalSystemNotification,
    requestSystemNotificationPermission,
    UNIPORT_OPEN_NOTIFICATIONS_EVENT,
} from "./systemNotification";
import { unifiedDb } from "./unifiedDb";

export interface PortalNotificationItem {
    id: string;
    source: string;
    category?: string;
    priority?: "urgent" | "attention" | "info";
    title: string;
    body: string;
    senderName?: string;
    routeTab?: string;
    attachment?: {
        fileUrl: string;
        fileName: string;
        fileSize: number;
        mimeType: string;
    } | null;
    downloadUrl?: string | null;
    isRead: boolean;
    createdAt: string;
}

export interface NotificationStoreSnapshot {
    notifications: PortalNotificationItem[];
    unreadCount: number;
    loading: boolean;
    error: string | null;
    lastSyncedAt: number | null;
}

const POLL_INTERVAL_MS = 35_000;
const MAX_PERSISTED_IDS = 500;
const INITIAL_RECENT_WINDOW_MS = 120_000; // Push brand-new alerts arriving <=2m ago on fresh device seed

let activeSession: PortalSessionState | null = null;
let activeCampusId: string | undefined = undefined;
let suppressPopups = false;
let isNetworkOnline = true;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let listenersAttached = false;
let tauriUnlistens: UnlistenFn[] = [];
let inFlightPoll: Promise<void> | null = null;

let currentSnapshot: NotificationStoreSnapshot = {
    notifications: [],
    unreadCount: 0,
    loading: false,
    error: null,
    lastSyncedAt: null,
};

const subscribers = new Set<(snapshot: NotificationStoreSnapshot) => void>();

function emitSnapshot(partial: Partial<NotificationStoreSnapshot>) {
    currentSnapshot = { ...currentSnapshot, ...partial };
    subscribers.forEach((fn) => fn(currentSnapshot));
}

export function subscribeUniPortNotifications(
    listener: (snapshot: NotificationStoreSnapshot) => void
): () => void {
    subscribers.add(listener);
    listener(currentSnapshot);
    return () => {
        subscribers.delete(listener);
    };
}

export function getUniPortNotificationSnapshot(): NotificationStoreSnapshot {
    return currentSnapshot;
}

function getKeys(userId: string) {
    return {
        seenKey: `uniport_notif_seen_v1:${userId}`,
        readKey: `uniport_notif_read_v1:${userId}`,
        seededKey: `uniport_notif_seeded_v1:${userId}`,
    };
}

function getNotifVaultScope(userId: string, campusId?: string): string {
    return `notif:${userId}:${campusId || "default"}`;
}

async function readIdSet(key: string): Promise<Set<string>> {
    try {
        const raw = await unifiedDb.getKv(key);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return new Set(parsed.map((v) => String(v)).filter(Boolean));
        }
    } catch {
        // Ignore corrupt JSON
    }
    return new Set();
}

async function writeIdSet(key: string, set: Set<string>): Promise<void> {
    const capped = Array.from(set).slice(-MAX_PERSISTED_IDS);
    await unifiedDb.setKv(key, JSON.stringify(capped));
}

function getAndroidNativeBridge(): any {
    if (typeof window === "undefined") return null;
    const w = window as any;
    return w.SchMgtNative || null;
}

async function syncNativeBackgroundSession(
    session: PortalSessionState,
    campusId: string | undefined,
    seenIds: string[]
) {
    const notificationsUrl = PORTAL_ENDPOINTS.NOTIFICATIONS(campusId);
    const androidNative = getAndroidNativeBridge();
    if (androidNative && typeof androidNative.syncNotificationSession === "function") {
        try {
            androidNative.syncNotificationSession(
                JSON.stringify({
                    userId: session.user.id,
                    token: session.token,
                    notificationsUrl,
                    seenIds: seenIds.slice(-MAX_PERSISTED_IDS),
                })
            );
        } catch (err) {
            console.warn("[UniPort] Android background sync setup warning:", err);
        }
    }

    if (isTauriRuntime()) {
        try {
            await invoke("set_notification_session", {
                userId: session.user.id,
                token: session.token,
                notificationsUrl,
                seenIds: seenIds.slice(-MAX_PERSISTED_IDS),
            });
        } catch {
            // Non-blocking outside desktop runtime
        }
    }
}

async function pushSeenIdsToNative(ids: string[]) {
    if (ids.length === 0) return;
    const androidNative = getAndroidNativeBridge();
    if (androidNative && typeof androidNative.markNotificationIdsSeen === "function") {
        try {
            androidNative.markNotificationIdsSeen(JSON.stringify(ids));
        } catch {
            // Non-blocking
        }
    }
    if (isTauriRuntime()) {
        try {
            await invoke("mark_notification_ids_seen", { ids });
        } catch {
            // Non-blocking
        }
    }
}

export async function clearNativeBackgroundSession(): Promise<void> {
    const androidNative = getAndroidNativeBridge();
    if (androidNative && typeof androidNative.clearNotificationSession === "function") {
        try {
            androidNative.clearNotificationSession();
        } catch {
            // Ignore
        }
    }
    if (isTauriRuntime()) {
        try {
            await invoke("clear_notification_session");
        } catch {
            // Ignore
        }
    }
}

async function runPollCycle(showSpinner = false): Promise<void> {
    const session = activeSession;
    if (!session || !isNetworkOnline) return;
    if (inFlightPoll) return inFlightPoll;

    const task = (async () => {
        if (showSpinner && currentSnapshot.notifications.length === 0) {
            emitSnapshot({ loading: true, error: null });
        }
        try {
            const url = PORTAL_ENDPOINTS.NOTIFICATIONS(activeCampusId);
            const res = await portalFetch<{
                notifications: PortalNotificationItem[];
                unreadCount?: number;
            }>(url, { token: session.token, campusId: activeCampusId });

            const rawList = Array.isArray(res?.notifications) ? res.notifications : [];
            const { seenKey, readKey, seededKey } = getKeys(session.user.id);
            const [seenSet, localReadSet, seededFlag] = await Promise.all([
                readIdSet(seenKey),
                readIdSet(readKey),
                unifiedDb.getKv(seededKey),
            ]);
            const isSeeded = seededFlag === "1";

            const mergedList: PortalNotificationItem[] = rawList.map((n) => ({
                ...n,
                isRead: Boolean(n.isRead || localReadSet.has(n.id)),
            }));

            const unreadCount = mergedList.filter((n) => !n.isRead).length;
            const nowMs = Date.now();
            emitSnapshot({
                notifications: mergedList,
                unreadCount,
                loading: false,
                error: null,
                lastSyncedAt: nowMs,
            });
            await commitVaultSnapshot(
                getNotifVaultScope(session.user.id, activeCampusId),
                "list",
                mergedList,
                { source: "network", lastSyncedAt: nowMs }
            ).catch(() => {});

            const unseenUnread = mergedList.filter((n) => !n.isRead && !seenSet.has(n.id));

            if (!isSeeded) {
                // First seed: avoid spamming old notifications, except brand-new alerts arriving within 2 mins
                const veryFresh = unseenUnread.filter((n) => {
                    const ts = new Date(n.createdAt).getTime();
                    return Number.isFinite(ts) && nowMs - ts <= INITIAL_RECENT_WINDOW_MS;
                });

                if (!suppressPopups && veryFresh.length > 0) {
                    for (const item of veryFresh.slice(0, 2)) {
                        await dispatchPortalSystemNotification({
                            id: item.id,
                            title: item.title,
                            body: item.body,
                            routeTab: item.routeTab || "notifications",
                        });
                    }
                }

                for (const item of mergedList) {
                    seenSet.add(item.id);
                }
                await Promise.all([
                    writeIdSet(seenKey, seenSet),
                    unifiedDb.setKv(seededKey, "1"),
                ]);
                await pushSeenIdsToNative(mergedList.map((n) => n.id));
            } else if (unseenUnread.length > 0) {
                if (!suppressPopups) {
                    const toPush = unseenUnread.slice(0, 2);
                    for (const item of toPush) {
                        await dispatchPortalSystemNotification({
                            id: item.id,
                            title: item.title,
                            body: item.body,
                            routeTab: item.routeTab || "notifications",
                        });
                    }
                    if (unseenUnread.length > 2) {
                        const extra = unseenUnread.length - 2;
                        await dispatchPortalSystemNotification({
                            id: `uniport_batch_${nowMs}`,
                            title: "SchMgt UniPort",
                            body: `You have ${extra} more new notification${extra === 1 ? "" : "s"}. Open UniPort to view.`,
                            routeTab: "notifications",
                        });
                    }
                }

                const newlySeenIds = unseenUnread.map((n) => n.id);
                for (const id of newlySeenIds) {
                    seenSet.add(id);
                }
                await writeIdSet(seenKey, seenSet);
                await pushSeenIdsToNative(newlySeenIds);
            }
        } catch (err: any) {
            emitSnapshot({
                loading: false,
                error: err?.message || "Failed to refresh notifications.",
            });
        } finally {
            inFlightPoll = null;
        }
    })();

    inFlightPoll = task;
    return task;
}

export async function refreshUniPortNotificationsNow(showSpinner = false): Promise<void> {
    await runPollCycle(showSpinner);
}

export async function markUniPortNotificationRead(
    item: Pick<PortalNotificationItem, "id" | "source">,
    session: PortalSessionState
): Promise<void> {
    const { readKey } = getKeys(session.user.id);
    const localReadSet = await readIdSet(readKey);
    localReadSet.add(item.id);
    await writeIdSet(readKey, localReadSet);

    const updated = currentSnapshot.notifications.map((n) =>
        n.id === item.id ? { ...n, isRead: true } : n
    );
    emitSnapshot({
        notifications: updated,
        unreadCount: updated.filter((n) => !n.isRead).length,
    });
    const notifScope = getNotifVaultScope(session.user.id, activeCampusId);
    await commitVaultSnapshot(notifScope, "list", updated, { source: "ram" }).catch(() => {});

    if (item.source === "DIRECTOR_CIRCULAR" || item.source === "SCHOOL_ANNOUNCEMENT") {
        await uniportSyncEngine
            .enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: activeCampusId || session.activeCampusId || null,
                action: "NOTIFICATION_MARK_READ",
                label: "Mark notification as read",
                payload:
                    item.source === "DIRECTOR_CIRCULAR"
                        ? { action: "MARK_DIRECTOR_READ", announcementId: item.id }
                        : { messageId: item.id },
                token: session.token,
            })
            .catch(() => {});
    }
}

export async function markAllUniPortNotificationsRead(
    session: PortalSessionState
): Promise<void> {
    const { readKey, seenKey } = getKeys(session.user.id);
    const [readSet, seenSet] = await Promise.all([readIdSet(readKey), readIdSet(seenKey)]);
    for (const item of currentSnapshot.notifications) {
        readSet.add(item.id);
        seenSet.add(item.id);
    }
    await Promise.all([writeIdSet(readKey, readSet), writeIdSet(seenKey, seenSet)]);

    const updated = currentSnapshot.notifications.map((n) => ({ ...n, isRead: true }));
    emitSnapshot({
        notifications: updated,
        unreadCount: 0,
    });
    await commitVaultSnapshot(
        getNotifVaultScope(session.user.id, activeCampusId),
        "list",
        updated,
        { source: "ram" }
    ).catch(() => {});
    await pushSeenIdsToNative(Array.from(seenSet));

    if (session.user.role === "PARENT") {
        await uniportSyncEngine
            .enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: activeCampusId || session.activeCampusId || null,
                action: "NOTIFICATION_MARK_ALL_READ",
                label: "Mark all notifications as read",
                payload: { markAll: true },
                token: session.token,
            })
            .catch(() => {});
    }
}

function handleVisibilityOrFocus() {
    if (typeof document !== "undefined" && document.hidden) return;
    void runPollCycle(false);
}

function handleOnlineEvent() {
    isNetworkOnline = true;
    void runPollCycle(false);
}

function attachGlobalListeners() {
    if (listenersAttached || typeof window === "undefined") return;
    listenersAttached = true;

    window.addEventListener("focus", handleVisibilityOrFocus);
    window.addEventListener("online", handleOnlineEvent);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    if (isTauriRuntime()) {
        listen("uniport://notifications-refresh", () => {
            void runPollCycle(false);
        })
            .then((unlisten) => tauriUnlistens.push(unlisten))
            .catch(() => {});

        listen("uniport://open-notifications", () => {
            window.dispatchEvent(
                new CustomEvent(UNIPORT_OPEN_NOTIFICATIONS_EVENT, {
                    detail: { tab: "notifications" },
                })
            );
        })
            .then((unlisten) => tauriUnlistens.push(unlisten))
            .catch(() => {});

        listen<any>("uniport://account-revoked", (event) => {
            const payload = event?.payload || {};
            const code = String(payload?.code || "SESSION_REVOKED").toUpperCase();
            if (
                code === "ACCOUNT_TERMINATED" ||
                code === "ACCOUNT_SUSPENDED" ||
                code === "SESSION_REVOKED"
            ) {
                emitAccountRevoked({
                    code,
                    message:
                        typeof payload?.message === "string" && payload.message.trim()
                            ? payload.message.trim()
                            : "Your portal access has been revoked by school leadership.",
                });
            }
        })
            .then((unlisten) => tauriUnlistens.push(unlisten))
            .catch(() => {});
    }
}

function detachGlobalListeners() {
    if (!listenersAttached || typeof window === "undefined") return;
    listenersAttached = false;

    window.removeEventListener("focus", handleVisibilityOrFocus);
    window.removeEventListener("online", handleOnlineEvent);
    document.removeEventListener("visibilitychange", handleVisibilityOrFocus);

    while (tauriUnlistens.length > 0) {
        const unlisten = tauriUnlistens.pop();
        try {
            unlisten?.();
        } catch {
            // Ignore
        }
    }
}

export async function configureUniPortNotifications(
    session: PortalSessionState | null,
    options: { isOnline: boolean; suppressPopups?: boolean; campusId?: string }
): Promise<void> {
    isNetworkOnline = options.isOnline;
    suppressPopups = Boolean(options.suppressPopups);

    if (!session) {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
        activeSession = null;
        activeCampusId = undefined;
        detachGlobalListeners();
        emitSnapshot({ notifications: [], unreadCount: 0, loading: false, error: null });
        await clearNativeBackgroundSession();
        return;
    }

    const sessionChanged =
        activeSession?.user.id !== session.user.id ||
        activeSession?.token !== session.token ||
        activeCampusId !== (options.campusId || session.activeCampusId || undefined);

    activeSession = session;
    activeCampusId = options.campusId || session.activeCampusId || undefined;

    attachGlobalListeners();

    if (!pollTimer) {
        pollTimer = setInterval(() => {
            void runPollCycle(false);
        }, POLL_INTERVAL_MS);
    }

    if (sessionChanged) {
        void requestSystemNotificationPermission();
        const { seenKey, readKey } = getKeys(session.user.id);
        const [seenSet, localReadSet, cachedList] = await Promise.all([
            readIdSet(seenKey),
            readIdSet(readKey),
            readVaultEntryAsync<PortalNotificationItem[]>(
                getNotifVaultScope(session.user.id, activeCampusId),
                "list"
            ).catch(() => null),
        ]);
        if (cachedList?.data && Array.isArray(cachedList.data)) {
            const hydrated = cachedList.data.map((n) => ({
                ...n,
                isRead: Boolean(n.isRead || localReadSet.has(n.id)),
            }));
            emitSnapshot({
                notifications: hydrated,
                unreadCount: hydrated.filter((n) => !n.isRead).length,
                loading: false,
                error: null,
                lastSyncedAt: cachedList.lastSyncedAt || cachedList.updatedAt,
            });
        }
        await syncNativeBackgroundSession(session, activeCampusId, Array.from(seenSet));

        // If Android launched directly from tapping a background notification, route immediately
        const androidNative = getAndroidNativeBridge();
        if (androidNative && typeof androidNative.consumePendingOpenTab === "function") {
            try {
                const pendingTab = String(androidNative.consumePendingOpenTab() || "").trim();
                if (pendingTab) {
                    window.dispatchEvent(
                        new CustomEvent(UNIPORT_OPEN_NOTIFICATIONS_EVENT, {
                            detail: { tab: pendingTab },
                        })
                    );
                }
            } catch {
                // Ignore
            }
        }

        await runPollCycle(true);
    }
}

