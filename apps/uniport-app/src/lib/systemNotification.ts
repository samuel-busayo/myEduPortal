import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { AssessmentNotification } from "./sync";

export const CBT_OPEN_NOTIFICATION_CENTER_EVENT = "cbt:open-notification-center";
export const UNIPORT_OPEN_NOTIFICATIONS_EVENT = "uniport:open-notifications";

export interface PortalSystemAlertPayload {
    id: string;
    title: string;
    body: string;
    routeTab?: string;
}

// Track notification IDs already sent to the OS tray during this runtime session
const sentSystemNotificationIds = new Set<string>();

function getAndroidBridge(): any {
    if (typeof window === "undefined") return null;
    const w = window as any;
    return w.SchMgtNative || w.AndroidAntiCheatBridge || w.AndroidAntiCheat || null;
}

/**
 * Requests OS-level notification permission on both Desktop (WebView2/Browser Notification API)
 * and Mobile (Android 13+ POST_NOTIFICATIONS runtime permission).
 */
export async function requestSystemNotificationPermission(): Promise<boolean> {
    try {
        const androidBridge = getAndroidBridge();
        if (androidBridge && typeof androidBridge.requestNotificationPermission === "function") {
            try {
                androidBridge.requestNotificationPermission();
            } catch (e) {
                console.warn("[UniPort] Android notification permission request warning:", e);
            }
            if (typeof androidBridge.hasNotificationPermission === "function") {
                return Boolean(androidBridge.hasNotificationPermission());
            }
            return true;
        }

        if (typeof window !== "undefined" && "Notification" in window) {
            if (Notification.permission === "granted") {
                return true;
            }
            if (Notification.permission !== "denied") {
                const permission = await Notification.requestPermission();
                return permission === "granted";
            }
        }
    } catch (err) {
        console.warn("[UniPort] Error requesting system notification permission:", err);
    }
    return false;
}

/**
 * Checks whether the application window is currently minimized, hidden, or unfocused.
 */
export async function isAppMinimizedOrBackground(): Promise<boolean> {
    try {
        if (typeof document !== "undefined" && (document.hidden || !document.hasFocus())) {
            return true;
        }
        const win = getCurrentWindow();
        const [visible, minimized, focused] = await Promise.all([
            win.isVisible().catch(() => true),
            win.isMinimized().catch(() => false),
            win.isFocused().catch(() => true),
        ]);
        return Boolean(!visible || minimized || !focused);
    } catch {
        return typeof document !== "undefined" ? document.hidden || !document.hasFocus() : false;
    }
}

/**
 * Restores, unminimizes, and focuses the UniPort desktop window and routes to Notifications.
 */
export async function restoreAndOpenNotifications(routeTab = "notifications"): Promise<void> {
    try {
        if (typeof window !== "undefined") window.focus();
        const win = getCurrentWindow();
        await win.unminimize().catch(() => { });
        await win.show().catch(() => { });
        await win.setFocus().catch(() => { });
    } catch (err) {
        console.warn("[UniPort] Could not restore window focus:", err);
    } finally {
        if (typeof window !== "undefined") {
            window.dispatchEvent(
                new CustomEvent(UNIPORT_OPEN_NOTIFICATIONS_EVENT, {
                    detail: { tab: routeTab },
                })
            );
            window.dispatchEvent(new CustomEvent(CBT_OPEN_NOTIFICATION_CENTER_EVENT));
        }
    }
}

/**
 * Backwards-compatible alias used by CBT ExamRoom.
 */
export async function restoreAndFocusCbtWindow(): Promise<void> {
    return restoreAndOpenNotifications("notifications");
}

/**
 * Core OS notification dispatcher used by both CBT alerts and workspace notifications.
 */
export async function dispatchPortalSystemNotification(
    alert: PortalSystemAlertPayload
): Promise<void> {
    const notifKey = alert.id || `uniport_${alert.title}`;
    if (sentSystemNotificationIds.has(notifKey)) {
        return;
    }
    sentSystemNotificationIds.add(notifKey);
    if (sentSystemNotificationIds.size > 600) {
        const firstKey = sentSystemNotificationIds.values().next().value;
        if (firstKey) sentSystemNotificationIds.delete(firstKey);
    }

    const title = alert.title || "SchMgt UniPort";
    const body = alert.body || "You have a new notification.";
    const routeTab = alert.routeTab || "notifications";

    // 1. Android native notification bridge (supports Android NotificationManager & tap-to-open intent)
    const androidBridge = getAndroidBridge();
    if (androidBridge && typeof androidBridge.showSystemNotification === "function") {
        try {
            androidBridge.showSystemNotification(title, body, notifKey, routeTab);
            return;
        } catch (err) {
            console.warn("[UniPort] Android showSystemNotification warning:", err);
        }
    }
    if (androidBridge && typeof androidBridge.sendExamNotification === "function") {
        try {
            androidBridge.sendExamNotification(title, body);
            return;
        } catch (err) {
            console.warn("[UniPort] Android sendExamNotification warning:", err);
        }
    }

    // 2. Desktop / WebView2: Web Notification API + Rust native Windows Toast fallback
    const isBackground = await isAppMinimizedOrBackground();
    let webNotifDispatched = false;

    if (typeof window !== "undefined" && "Notification" in window) {
        try {
            if (Notification.permission === "default") {
                await Notification.requestPermission().catch(() => "default");
            }
            if (Notification.permission === "granted") {
                const osNotif = new Notification(title, {
                    body,
                    icon: "/schmgt_logo.png",
                    tag: notifKey,
                    silent: false,
                });
                osNotif.onclick = () => {
                    osNotif.close();
                    void restoreAndOpenNotifications(routeTab);
                };
                webNotifDispatched = true;
            }
        } catch (webErr) {
            console.warn("[UniPort] Web Notification API warning:", webErr);
        }
    }

    if (!webNotifDispatched || isBackground) {
        try {
            await invoke("send_system_notification", {
                title,
                body,
                onlyIfFallback: webNotifDispatched && !isBackground,
            });
        } catch (rustErr) {
            console.warn("[UniPort] Native Rust toast fallback notice:", rustErr);
        }
    }
}

/**
 * Dispatches a native OS system notification for CBT Assessment alerts.
 */
export async function dispatchSystemNotification(
    notif: AssessmentNotification
): Promise<void> {
    const notifKey = notif.id || `${notif.type}_${notif.examId || ""}_${notif.title}`;
    const title = notif.title || "SchMgtPortal CBT Alert";
    const body =
        notif.type === "RETAKE_RESET" && notif.reason
            ? `${notif.message} — Reason: "${notif.reason}"`
            : notif.message || "You have a new assessment notification.";

    await dispatchPortalSystemNotification({
        id: notifKey,
        title,
        body,
        routeTab: "notifications",
    });
}
