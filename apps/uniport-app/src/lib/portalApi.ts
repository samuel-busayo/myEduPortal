import pkg from "../../package.json";
import { readPortalCache } from "./portalCache";
import { isAndroidRuntime, isTauriRuntime } from "./runtimePlatform";
import {
    commitVaultSnapshot,
    readVaultEntrySync,
    touchVaultSnapshotSynced,
} from "./portalQueryStore";
import { unifiedDb } from "./unifiedDb";

const inflightGets = new Map<string, Promise<any>>();
const tenantPurgedListeners = new Set<(message: string) => void>();

export type AccountRevokedReasonCode =
    | "ACCOUNT_TERMINATED"
    | "ACCOUNT_SUSPENDED"
    | "SESSION_REVOKED";

export interface AccountRevokedPayload {
    code: AccountRevokedReasonCode;
    message: string;
}

const accountRevokedListeners = new Set<(payload: AccountRevokedPayload) => void>();
const onlineAuthVerifiedListeners = new Set<() => void>();
let lastVerifiedNotifyAt = 0;

export function subscribeAccountRevoked(
    listener: (payload: AccountRevokedPayload) => void
): () => void {
    accountRevokedListeners.add(listener);
    return () => {
        accountRevokedListeners.delete(listener);
    };
}

export function emitAccountRevoked(payload: AccountRevokedPayload): void {
    accountRevokedListeners.forEach((cb) => {
        try {
            cb(payload);
        } catch {
            // Isolate listener error
        }
    });
}

export function subscribeOnlineAuthVerified(listener: () => void): () => void {
    onlineAuthVerifiedListeners.add(listener);
    return () => {
        onlineAuthVerifiedListeners.delete(listener);
    };
}

function emitOnlineAuthVerified(): void {
    const now = Date.now();
    if (now - lastVerifiedNotifyAt < 60_000) return;
    lastVerifiedNotifyAt = now;
    onlineAuthVerifiedListeners.forEach((cb) => {
        try {
            cb();
        } catch {
            // Isolate listener error
        }
    });
}

function parseRevocationCode(raw: any): AccountRevokedReasonCode | null {
    const upper = String(raw || "").trim().toUpperCase();
    if (
        upper === "ACCOUNT_TERMINATED" ||
        upper === "ACCOUNT_SUSPENDED" ||
        upper === "SESSION_REVOKED"
    ) {
        return upper;
    }
    return null;
}

export function subscribeTenantPurged(
    listener: (message: string) => void
): () => void {
    tenantPurgedListeners.add(listener);
    return () => {
        tenantPurgedListeners.delete(listener);
    };
}

export function emitTenantPurged(message: string): void {
    tenantPurgedListeners.forEach((cb) => {
        try {
            cb(message);
        } catch {
            // Isolate listener error
        }
    });
}

type FetchFn = typeof globalThis.fetch;
let cachedTauriFetch: FetchFn | null = null;

/**
 * Resolves Tauri native HTTP (Rust reqwest via @tauri-apps/plugin-http) when running inside
 * Windows desktop or Android app shells, bypassing WebView CORS/origin blocks.
 * Falls back cleanly to globalThis.fetch in browser dev mode and Vitest unit tests.
 */
export async function runtimeFetch(
    url: string,
    init: RequestInit & { connectTimeout?: number } = {}
): Promise<Response> {
    if (isTauriRuntime()) {
        try {
            if (!cachedTauriFetch) {
                const mod = await import("@tauri-apps/plugin-http");
                cachedTauriFetch = mod.fetch as unknown as FetchFn;
            }
            if (cachedTauriFetch) {
                const { connectTimeout, ...rest } = init;
                return await cachedTauriFetch(url, {
                    ...rest,
                    connectTimeout: connectTimeout ?? 25000,
                } as any);
            }
        } catch (pluginErr) {
            console.warn("[runtimeFetch] Tauri HTTP plugin unavailable, falling back to browser fetch:", pluginErr);
        }
    }
    const { connectTimeout: _ignored, ...browserInit } = init;
    const method = (browserInit.method || "GET").toUpperCase();
    return globalThis.fetch(url, {
        ...browserInit,
        ...(method === "GET" && browserInit.cache === undefined ? { cache: "no-store" as RequestCache } : {}),
    });
}

function normalizeNetworkError(err: any): Error {
    const rawMsg = String(err?.message || "");
    if (
        !rawMsg ||
        /failed to fetch|load failed|networkerror|error sending request/i.test(rawMsg)
    ) {
        return new Error(
            "Unable to reach the SchMgtPortal server. Check your internet connection and tap Retry."
        );
    }
    return err instanceof Error ? err : new Error(rawMsg);
}

function buildPortalHeaders(options: PortalFetchOptions): {
    headers: Headers;
    method: string;
    rest: Omit<PortalFetchOptions, "token" | "campusId" | "activeClassId" | "headers">;
} {
    const method = (options.method || "GET").toUpperCase();
    const { token, campusId, activeClassId, headers: rawHeaders, ...rest } = options;

    const headers = new Headers(rawHeaders || {});
    if (method === "GET" && !headers.has("Cache-Control")) {
        headers.set("Cache-Control", "no-cache");
    }
    if (!headers.has("X-UniPort-Version") && pkg?.version) {
        headers.set("X-UniPort-Version", String(pkg.version));
    }
    if (!headers.has("X-UniPort-Platform")) {
        headers.set(
            "X-UniPort-Platform",
            isAndroidRuntime()
                ? "UNIPORT_ANDROID"
                : isTauriRuntime()
                  ? "UNIPORT_WIN"
                  : "UNIPORT_WEB"
        );
    }
    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }
    if (campusId) {
        headers.set("X-Portal-Campus-Id", campusId);
    }
    if (activeClassId) {
        headers.set("X-Active-Class-Id", activeClassId);
    }
    if (rest.body && typeof rest.body === "string" && !headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
    }

    return { headers, method, rest };
}

export interface PortalFetchOptions extends RequestInit {
    token?: string | null;
    campusId?: string | null;
    activeClassId?: string | null;
}

export async function portalFetch<T = any>(
    url: string,
    options: PortalFetchOptions = {}
): Promise<T> {
    const { headers, method, rest } = buildPortalHeaders(options);

    const dedupKey =
        method === "GET"
            ? `${url}::${options.token || ""}::${options.campusId || ""}::${options.activeClassId || ""}`
            : null;

    if (dedupKey && inflightGets.has(dedupKey)) {
        return inflightGets.get(dedupKey)!;
    }

    const promise = (async () => {
        let res: Response;
        try {
            res = await runtimeFetch(url, {
                ...rest,
                method,
                headers,
            });
        } catch (netErr: any) {
            throw normalizeNetworkError(netErr);
        }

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
            if (res.status === 410 || data?.code === "TENANT_PURGED") {
                emitTenantPurged(errMsg);
            }
            const revCode = parseRevocationCode(data?.code);
            if (options.token && revCode) {
                emitAccountRevoked({ code: revCode, message: errMsg });
            }
            const err: any = new Error(errMsg);
            err.status = res.status;
            err.code = data?.code;
            err.data = data;
            throw err;
        }

        if (options.token) {
            emitOnlineAuthVerified();
        }
        return data as T;
    })();

    if (dedupKey) {
        inflightGets.set(dedupKey, promise);
        promise
            .finally(() => {
                inflightGets.delete(dedupKey);
            })
            .catch(() => { });
    }

    return promise;
}

export async function portalFetchBlob(
    url: string,
    options: PortalFetchOptions = {}
): Promise<Blob> {
    const { headers, method, rest } = buildPortalHeaders(options);

    let res: Response;
    try {
        res = await runtimeFetch(url, { ...rest, method, headers });
    } catch (netErr: any) {
        throw normalizeNetworkError(netErr);
    }

    if (!res.ok) {
        let errText = `Download failed (HTTP ${res.status})`;
        try {
            const j = await res.json();
            if (j?.error) errText = j.error;
            if (res.status === 410 || j?.code === "TENANT_PURGED") {
                emitTenantPurged(errText);
            }
            const revCode = parseRevocationCode(j?.code);
            if (options.token && revCode) {
                emitAccountRevoked({ code: revCode, message: errText });
            }
        } catch {
            if (res.status === 410) emitTenantPurged(errText);
        }
        throw new Error(errText);
    }

    if (options.token) {
        emitOnlineAuthVerified();
    }
    const buf = await res.arrayBuffer();
    const mimeType = res.headers.get("content-type") || "application/octet-stream";
    return new Blob([buf], { type: mimeType });
}

export interface StaleWhileRevalidateResult<T> {
    data: T;
    source: "ram" | "cache" | "sqlite" | "network";
    updatedAt: number;
}

/**
 * Persists a fresh or optimistic snapshot to RAM store, fast localStorage cache (when <=900KB),
 * and SQLite offline_snapshots, notifying all subscribed views immediately.
 */
export async function persistPortalSnapshot<T>(
    scope: string,
    key: string,
    data: T
): Promise<number> {
    const entry = await commitVaultSnapshot(scope, key, data, {
        source: "ram",
    });
    return entry.updatedAt;
}

/**
 * Stale-While-Revalidate fetcher backed by RAM + localStorage cache + persistent SQLite offline vault.
 */
export async function portalFetchWithVault<T>(
    scope: string,
    key: string,
    url: string,
    options: PortalFetchOptions = {},
    onBackgroundRefresh?: (fresh: T) => void
): Promise<StaleWhileRevalidateResult<T>> {
    const snapshotKey = `${scope}:${key}`;
    const ramOrHot = readVaultEntrySync<T>(scope, key);
    const hot = ramOrHot || readPortalCache<T>(scope, key);
    let snap: { data: T; updatedAt: number; etag?: string | null } | null = null;
    if (!hot) {
        try {
            snap = await unifiedDb.getSnapshot<T>(snapshotKey);
        } catch {
            snap = null;
        }
    }
    const initial = hot || snap;

    if (initial) {
        // Seed RAM store if loaded from SQLite
        if (!ramOrHot && snap) {
            await commitVaultSnapshot(scope, key, snap.data, {
                source: "sqlite",
                etag: snap.etag ?? null,
                lastSyncedAt: snap.updatedAt,
            });
        }
        // Trigger background refresh when online
        if (typeof navigator === "undefined" || navigator.onLine !== false) {
            portalFetch<T>(url, options)
                .then(async (fresh) => {
                    await commitVaultSnapshot(scope, key, fresh, {
                        source: "network",
                        lastSyncedAt: Date.now(),
                    });
                    onBackgroundRefresh?.(fresh);
                })
                .catch(() => {
                    // Keep working offline transparently
                    void touchVaultSnapshotSynced(scope, key, Date.now()).catch(() => { });
                });
        }
        return {
            data: initial.data,
            source: ramOrHot ? ramOrHot.source : hot ? "cache" : "sqlite",
            updatedAt: initial.updatedAt,
        };
    }

    const fresh = await portalFetch<T>(url, options);
    const committed = await commitVaultSnapshot(scope, key, fresh, {
        source: "network",
        lastSyncedAt: Date.now(),
    });
    return {
        data: committed.data,
        source: "network",
        updatedAt: committed.updatedAt,
    };
}
