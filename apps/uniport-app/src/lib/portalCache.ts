const MAX_CACHE_BYTES = 900 * 1024;
const CACHE_PREFIX = "uniport_cache_v1:";

export interface CachedPortalEntry<T> {
    data: T;
    updatedAt: number;
}

function makeScopedKey(scope: string, key: string): string {
    const safeScope = (scope || "anon").replace(/[^a-zA-Z0-9:_-]/g, "_");
    return `${CACHE_PREFIX}${safeScope}:${key}`;
}

export function readPortalCache<T>(scope: string, key: string): CachedPortalEntry<T> | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = localStorage.getItem(makeScopedKey(scope, key));
        if (!raw) return null;
        return JSON.parse(raw) as CachedPortalEntry<T>;
    } catch {
        return null;
    }
}

export function writePortalCache<T>(scope: string, key: string, data: T): boolean {
    if (typeof window === "undefined") return false;
    try {
        const entry: CachedPortalEntry<T> = { data, updatedAt: Date.now() };
        const serialized = JSON.stringify(entry);
        if (serialized.length > MAX_CACHE_BYTES) {
            return false;
        }
        localStorage.setItem(makeScopedKey(scope, key), serialized);
        return true;
    } catch {
        return false;
    }
}

export function clearPortalCacheForScope(scope: string): void {
    if (typeof window === "undefined") return;
    try {
        const prefix = `${CACHE_PREFIX}${(scope || "anon").replace(/[^a-zA-Z0-9:_-]/g, "_")}:`;
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(prefix)) keys.push(k);
        }
        keys.forEach((k) => localStorage.removeItem(k));
    } catch {
        // Ignore
    }
}

export function clearPortalCacheForUser(userId: string): void {
    const clean = (userId || "").trim();
    if (!clean || typeof window === "undefined") return;
    try {
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(CACHE_PREFIX) && k.includes(clean)) {
                keys.push(k);
            }
        }
        keys.forEach((k) => localStorage.removeItem(k));
    } catch {
        // Ignore
    }
}

