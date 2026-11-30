import { readPortalCache, writePortalCache } from "./portalCache";
import { unifiedDb } from "./unifiedDb";

const inflightGets = new Map<string, Promise<any>>();

export interface PortalFetchOptions extends RequestInit {
    token?: string | null;
    campusId?: string | null;
    activeClassId?: string | null;
}

export async function portalFetch<T = any>(
    url: string,
    options: PortalFetchOptions = {}
): Promise<T> {
    const method = (options.method || "GET").toUpperCase();
    const { token, campusId, activeClassId, headers: rawHeaders, ...rest } = options;

    const headers = new Headers(rawHeaders || {});
    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }
    if (campusId) {
        headers.set("X-Campus-Id", campusId);
    }
    if (activeClassId) {
        headers.set("X-Active-Class-Id", activeClassId);
    }
    if (rest.body && typeof rest.body === "string" && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    const dedupKey =
        method === "GET"
            ? `${url}::${token || ""}::${campusId || ""}::${activeClassId || ""}`
            : null;

    if (dedupKey && inflightGets.has(dedupKey)) {
        return inflightGets.get(dedupKey)!;
    }

    const promise = (async () => {
        const res = await fetch(url, {
            ...rest,
            method,
            headers,
        });

        const text = await res.text();
        let data: any = null;
        try {
            data = text ? JSON.parse(text) : {};
        } catch {
            data = { rawText: text };
        }

        if (!res.ok) {
            const errMsg =
                data?.error || data?.message || `Request failed (HTTP ${res.status})`;
            const err: any = new Error(errMsg);
            err.status = res.status;
            throw err;
        }

        return data as T;
    })();

    if (dedupKey) {
        inflightGets.set(dedupKey, promise);
        promise.finally(() => {
            inflightGets.delete(dedupKey);
        });
    }

    return promise;
}

export async function portalFetchBlob(
    url: string,
    options: PortalFetchOptions = {}
): Promise<Blob> {
    const { token, campusId, activeClassId, headers: rawHeaders, ...rest } = options;
    const headers = new Headers(rawHeaders || {});
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (campusId) headers.set("X-Campus-Id", campusId);
    if (activeClassId) headers.set("X-Active-Class-Id", activeClassId);
    if (rest.body && typeof rest.body === "string" && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    const res = await fetch(url, { ...rest, headers });
    if (!res.ok) {
        let errText = `Download failed (HTTP ${res.status})`;
        try {
            const j = await res.json();
            if (j?.error) errText = j.error;
        } catch {
            // Keep HTTP status
        }
        throw new Error(errText);
    }
    return res.blob();
}

export interface StaleWhileRevalidateResult<T> {
    data: T;
    source: "cache" | "sqlite" | "network";
    updatedAt: number;
}

/**
 * Stale-While-Revalidate fetcher backed by hot localStorage cache + persistent SQLite offline vault.
 */
export async function portalFetchWithVault<T>(
    scope: string,
    key: string,
    url: string,
    options: PortalFetchOptions = {},
    onBackgroundRefresh?: (fresh: T) => void
): Promise<StaleWhileRevalidateResult<T>> {
    const snapshotKey = `${scope}:${key}`;
    const hot = readPortalCache<T>(scope, key);
    const snap = hot ? null : await unifiedDb.getSnapshot<T>(snapshotKey);
    const initial = hot || snap;

    if (initial) {
        // Trigger background refresh when online
        if (typeof navigator === "undefined" || navigator.onLine !== false) {
            portalFetch<T>(url, options)
                .then(async (fresh) => {
                    writePortalCache(scope, key, fresh);
                    await unifiedDb.saveSnapshot(snapshotKey, fresh);
                    onBackgroundRefresh?.(fresh);
                })
                .catch(() => {
                    // Keep working offline transparently
                });
        }
        return {
            data: initial.data,
            source: hot ? "cache" : "sqlite",
            updatedAt: initial.updatedAt,
        };
    }

    const fresh = await portalFetch<T>(url, options);
    writePortalCache(scope, key, fresh);
    const updatedAt = await unifiedDb.saveSnapshot(snapshotKey, fresh);
    return {
        data: fresh,
        source: "network",
        updatedAt,
    };
}

