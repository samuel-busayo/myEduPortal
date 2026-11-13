"use client";

const STORAGE_KEY = "schmgt_student_read_notifications_v1";
export const STUDENT_NOTIF_SYNC_EVENT = "schmgt-student-notifications-sync";

export function getReadStudentNotificationIds(): Set<string> {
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
        const arr = Array.from(ids).slice(-1000);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
        window.dispatchEvent(new CustomEvent(STUDENT_NOTIF_SYNC_EVENT));
    } catch {
        // Ignore storage write issues
    }
}

export function markStudentNotificationRead(id: string) {
    const set = getReadStudentNotificationIds();
    if (!set.has(id)) {
        set.add(id);
        persistIds(set);
    }
}

export function toggleStudentNotificationRead(id: string): boolean {
    const set = getReadStudentNotificationIds();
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

export function markAllStudentNotificationsRead(ids: string[]) {
    const set = getReadStudentNotificationIds();
    ids.forEach((id) => set.add(id));
    persistIds(set);
}

