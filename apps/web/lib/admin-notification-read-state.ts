"use client";

const STORAGE_KEY = "schmgt_admin_read_notifications_v1";
export const ADMIN_NOTIF_SYNC_EVENT = "schmgt-admin-notifications-sync";

export function getReadAdminNotificationIds(): Set<string> {
    if (typeof window === "undefined") return new Set();
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return new Set(parsed.filter((item) => typeof item === "string"));
        }
    } catch {
        // Ignore storage read issues
    }
    return new Set();
}

function persistIds(ids: Set<string>) {
    if (typeof window === "undefined") return;
    try {
        // Keep bounded to the most recent 1000 IDs
        const arr = Array.from(ids).slice(-1000);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
        window.dispatchEvent(new CustomEvent(ADMIN_NOTIF_SYNC_EVENT));
    } catch {
        // Ignore storage write issues
    }
}

export function markAdminNotificationRead(id: string) {
    const set = getReadAdminNotificationIds();
    if (!set.has(id)) {
        set.add(id);
        persistIds(set);
    }
}

export function toggleAdminNotificationRead(id: string): boolean {
    const set = getReadAdminNotificationIds();
    let isNowRead = false;
    if (set.has(id)) {
        set.delete(id);
        isNowRead = false;
    } else {
        set.add(id);
        isNowRead = true;
    }
    persistIds(set);
    return isNowRead;
}

export function markAllAdminNotificationsRead(ids: string[]) {
    const set = getReadAdminNotificationIds();
    ids.forEach((id) => set.add(id));
    persistIds(set);
}

