const STORAGE_KEY = "schmgt_teacher_read_notifications_v1";
export const TEACHER_NOTIF_SYNC_EVENT = "schmgt:teacher-notifications-sync";

export function getReadTeacherNotificationIds(): Set<string> {
    if (typeof window === "undefined") return new Set();
    try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return new Set();
        return new Set(parsed.filter((x) => typeof x === "string"));
    } catch {
        return new Set();
    }
}

function saveReadTeacherNotificationIds(ids: Set<string>) {
    if (typeof window === "undefined") return;
    try {
        const arr = Array.from(ids).slice(-500);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
        window.dispatchEvent(new CustomEvent(TEACHER_NOTIF_SYNC_EVENT));
    } catch {
        // Ignore storage quota errors
    }
}

export function markTeacherNotificationRead(id: string) {
    const set = getReadTeacherNotificationIds();
    if (!set.has(id)) {
        set.add(id);
        saveReadTeacherNotificationIds(set);
    }
}

export function toggleTeacherNotificationRead(id: string): boolean {
    const set = getReadTeacherNotificationIds();
    let nowRead = false;
    if (set.has(id)) {
        set.delete(id);
        nowRead = false;
    } else {
        set.add(id);
        nowRead = true;
    }
    saveReadTeacherNotificationIds(set);
    return nowRead;
}

export function markAllTeacherNotificationsRead(ids: string[]) {
    const set = getReadTeacherNotificationIds();
    for (const id of ids) {
        set.add(id);
    }
    saveReadTeacherNotificationIds(set);
}

