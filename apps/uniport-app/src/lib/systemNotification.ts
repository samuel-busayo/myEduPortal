import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import type { AssessmentNotification } from "./sync";

export const CBT_OPEN_NOTIFICATION_CENTER_EVENT = "cbt:open-notification-center";

// Track notification IDs already sent to the OS tray during this runtime session
const sentSystemNotificationIds = new Set<string>();

/**
 * Requests OS-level notification permission on both Desktop (WebView2/Browser Notification API)
 * and Mobile (Android 13+ POST_NOTIFICATIONS runtime permission).
 */
export async function requestSystemNotificationPermission(): Promise<boolean> {
  try {
    // 1. Android native bridge permission request (if running on Android)
    const androidBridge = (window as any).AndroidAntiCheat;
    if (androidBridge && typeof androidBridge.requestNotificationPermission === "function") {
      try {
        androidBridge.requestNotificationPermission();
      } catch (e) {
        console.warn("[CBT] Android notification permission request warning:", e);
      }
    }

    // 2. Standard Web Notification API (Windows WebView2 / macOS / Linux / Android WebView)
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
    console.warn("[CBT] Error requesting system notification permission:", err);
  }
  return false;
}

/**
 * Checks whether the CBT application window is currently minimized, hidden, or unfocused.
 */
export async function isAppMinimizedOrBackground(): Promise<boolean> {
  try {
    if (typeof document !== "undefined" && (document.hidden || !document.hasFocus())) {
      return true;
    }
    const win = getCurrentWindow();
    const [minimized, focused] = await Promise.all([
      win.isMinimized().catch(() => false),
      win.isFocused().catch(() => true),
    ]);
    return Boolean(minimized || !focused);
  } catch {
    return typeof document !== "undefined" ? document.hidden || !document.hasFocus() : false;
  }
}

/**
 * Unminimizes, brings to front, and focuses the CBT app window when a user clicks a system notification.
 */
export async function restoreAndFocusCbtWindow(): Promise<void> {
  try {
    window.focus();
    const win = getCurrentWindow();
    await win.unminimize().catch(() => {});
    await win.show().catch(() => {});
    await win.setFocus().catch(() => {});
  } catch (err) {
    console.warn("[CBT] Could not restore window focus:", err);
  } finally {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(CBT_OPEN_NOTIFICATION_CENTER_EVENT));
    }
  }
}

/**
 * Dispatches a native OS system notification (Windows Action Center / Toast & Android Notification Shade).
 * Ensures that when the CBT app is minimized or in the background, the PC/Phone system notification picks it up.
 */
export async function dispatchSystemNotification(
  notif: AssessmentNotification
): Promise<void> {
  const notifKey = notif.id || `${notif.type}_${notif.examId || ""}_${notif.title}`;
  if (sentSystemNotificationIds.has(notifKey)) {
    return;
  }
  sentSystemNotificationIds.add(notifKey);

  const title = notif.title || "SchMgtPortal CBT Alert";
  const body =
    notif.type === "RETAKE_RESET" && notif.reason
      ? `${notif.message} — Reason: "${notif.reason}"`
      : notif.message || "You have a new assessment notification.";

  // 1. If running on Android with native bridge, always fire native Android system notification
  const androidBridge = (window as any).AndroidAntiCheat;
  if (androidBridge && typeof androidBridge.showSystemNotification === "function") {
    try {
      androidBridge.showSystemNotification(title, body, notifKey);
      return;
    } catch (androidErr) {
      console.warn("[CBT] Android system notification fallback:", androidErr);
    }
  }

  // 2. Desktop / WebView2: Check if window is minimized/backgrounded, or use Web Notification API + Rust fallback
  const isBackground = await isAppMinimizedOrBackground();

  // Try Web Notification API first if permitted (natively integrates with Windows Action Center and supports click handler)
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
          restoreAndFocusCbtWindow();
        };
        webNotifDispatched = true;
      }
    } catch (webErr) {
      console.warn("[CBT] Web Notification API failed, falling back to native Rust toast:", webErr);
    }
  }

  // 3. If Web Notification was not dispatched (or if minimized on Windows where native toast guarantees delivery),
  // invoke the Rust native Windows toast notification command.
  if (!webNotifDispatched || isBackground) {
    try {
      await invoke("send_system_notification", {
        title,
        body,
        onlyIfFallback: webNotifDispatched,
      });
    } catch (rustErr) {
      console.warn("[CBT] Native Rust notification invoke notice:", rustErr);
    }
  }
}

