import { useCallback, useEffect, useRef, useState } from "react";
import { readPortalCache, writePortalCache } from "./portalCache";
import { unifiedDb } from "./unifiedDb";

export interface VaultEntry<T> {
    data: T;
    updatedAt: number;
    lastSyncedAt: number;
    etag?: string | null;
    source: "ram" | "cache" | "sqlite" | "network";
}

type KeyListener = (entry: VaultEntry<any> | null) => void;
type ReconcileListener = (event: { reason: string; reconciledAt: number }) => void;

const ramSnapshots = new Map<string, VaultEntry<any>>();
const keyListeners = new Map<string, Set<KeyListener>>();
const globalReconcileListeners = new Set<ReconcileListener>();
const tempIdMap = new Map<string, string>();
const scopedDraftState = new Map<string, any>();

export function buildVaultSnapshotKey(scope: string, key: string): string {
    return `${scope}:${key}`;
}

function notifyKey(snapshotKey: string, entry: VaultEntry<any> | null): void {
    const subs = keyListeners.get(snapshotKey);
    if (!subs || subs.size === 0) return;
    subs.forEach((cb) => {
        try {
            cb(entry);
        } catch {
            // Isolate listener errors
        }
    });
}

export function subscribeVaultKey<T>(
    scope: string,
    key: string,
    listener: (entry: VaultEntry<T> | null) => void
): () => void {
    const fullKey = buildVaultSnapshotKey(scope, key);
    let set = keyListeners.get(fullKey);
    if (!set) {
        set = new Set();
        keyListeners.set(fullKey, set);
    }
    set.add(listener as KeyListener);
    return () => {
        const s = keyListeners.get(fullKey);
        if (s) {
            s.delete(listener as KeyListener);
            if (s.size === 0) keyListeners.delete(fullKey);
        }
    };
}

export function subscribeVaultReconcile(listener: ReconcileListener): () => void {
    globalReconcileListeners.add(listener);
    return () => {
        globalReconcileListeners.delete(listener);
    };
}

export function emitVaultReconcile(reason: string): void {
    const evt = { reason, reconciledAt: Date.now() };
    globalReconcileListeners.forEach((cb) => {
        try {
            cb(evt);
        } catch {
            // Ignore listener failure
        }
    });
}

export function readVaultEntrySync<T>(scope: string, key: string): VaultEntry<T> | null {
    const fullKey = buildVaultSnapshotKey(scope, key);
    const inRam = ramSnapshots.get(fullKey);
    if (inRam) {
        return inRam as VaultEntry<T>;
    }
    const hot = readPortalCache<T>(scope, key);
    if (hot) {
        const entry: VaultEntry<T> = {
            data: hot.data,
            updatedAt: hot.updatedAt,
            lastSyncedAt: hot.updatedAt,
            source: "cache",
        };
        ramSnapshots.set(fullKey, entry);
        return entry;
    }
    return null;
}

export async function readVaultEntryAsync<T>(
    scope: string,
    key: string
): Promise<VaultEntry<T> | null> {
    const syncHit = readVaultEntrySync<T>(scope, key);
    if (syncHit) return syncHit;

    const fullKey = buildVaultSnapshotKey(scope, key);
    try {
        const snap = await unifiedDb.getSnapshot<T>(fullKey);
        if (!snap) return null;
        const entry: VaultEntry<T> = {
            data: snap.data,
            updatedAt: snap.updatedAt,
            lastSyncedAt: snap.lastSyncedAt ?? snap.updatedAt,
            etag: snap.etag ?? null,
            source: "sqlite",
        };
        ramSnapshots.set(fullKey, entry);
        writePortalCache(scope, key, snap.data);
        return entry;
    } catch {
        return null;
    }
}

export async function commitVaultSnapshot<T>(
    scope: string,
    key: string,
    data: T,
    options: {
        source?: VaultEntry<T>["source"];
        etag?: string | null;
        lastSyncedAt?: number;
    } = {}
): Promise<VaultEntry<T>> {
    const fullKey = buildVaultSnapshotKey(scope, key);
    const now = Date.now();
    const prev = ramSnapshots.get(fullKey);
    const lastSyncedAt =
        options.lastSyncedAt !== undefined
            ? options.lastSyncedAt
            : options.source === "network"
              ? now
              : prev?.lastSyncedAt ?? now;

    const entry: VaultEntry<T> = {
        data,
        updatedAt: now,
        lastSyncedAt,
        etag: options.etag !== undefined ? options.etag : prev?.etag ?? null,
        source: options.source ?? "network",
    };

    ramSnapshots.set(fullKey, entry);
    notifyKey(fullKey, entry);
    writePortalCache(scope, key, data);

    try {
        await unifiedDb.saveSnapshot(fullKey, data, {
            scope,
            resourceKey: key,
            etag: entry.etag ?? null,
            versionTs: now,
            lastSyncedAt,
        });
    } catch {
        // Keep RAM copy intact even if persistence hit transient issue
    }

    return entry;
}

/**
 * Optimistically transforms a cached section payload synchronously in RAM and writes it
 * back to SQLite `offline_snapshots` so offline changes survive tab navigation & restarts.
 */
export async function mutateVaultSnapshot<T>(
    scope: string,
    key: string,
    updater: (prev: T | null) => T | null
): Promise<VaultEntry<T> | null> {
    const existing = await readVaultEntryAsync<T>(scope, key);
    const nextData = updater(existing?.data ?? null);
    if (nextData === null || nextData === undefined) {
        return existing;
    }
    return commitVaultSnapshot(scope, key, nextData, {
        source: existing?.source ?? "ram",
        etag: existing?.etag ?? null,
        lastSyncedAt: existing?.lastSyncedAt ?? Date.now(),
    });
}

export async function touchVaultSnapshotSynced(
    scope: string,
    key: string,
    lastSyncedAt: number = Date.now(),
    etag?: string | null
): Promise<void> {
    const fullKey = buildVaultSnapshotKey(scope, key);
    const prev = ramSnapshots.get(fullKey);
    if (prev) {
        const next: VaultEntry<any> = {
            ...prev,
            lastSyncedAt,
            etag: etag ?? prev.etag ?? null,
        };
        ramSnapshots.set(fullKey, next);
        notifyKey(fullKey, next);
    }
    await unifiedDb.touchSnapshotSynced(fullKey, lastSyncedAt, etag).catch(() => {});
}

export function clearVaultMemoryForScope(scopePrefix: string): void {
    const prefix = `${scopePrefix}:`;
    for (const k of Array.from(ramSnapshots.keys())) {
        if (k === scopePrefix || k.startsWith(prefix)) {
            ramSnapshots.delete(k);
        }
    }
    for (const k of Array.from(scopedDraftState.keys())) {
        if (k.startsWith(prefix)) {
            scopedDraftState.delete(k);
        }
    }
}

export function clearVaultMemoryForUser(userId: string): void {
    const clean = (userId || "").trim();
    if (!clean) return;
    for (const k of Array.from(ramSnapshots.keys())) {
        if (k.includes(clean)) {
            ramSnapshots.delete(k);
        }
    }
    for (const k of Array.from(scopedDraftState.keys())) {
        if (k.includes(clean)) {
            scopedDraftState.delete(k);
        }
    }
}

export function clearAllVaultMemory(): void {
    ramSnapshots.clear();
    tempIdMap.clear();
    scopedDraftState.clear();
}

export function setScopedUiDraft<T>(scope: string, key: string, value: T): void {
    scopedDraftState.set(buildVaultSnapshotKey(scope, key), value);
}

export function getScopedUiDraft<T>(scope: string, key: string): T | undefined {
    return scopedDraftState.get(buildVaultSnapshotKey(scope, key)) as T | undefined;
}

export function registerTempIdResolution(tempId: string, canonicalId: string): void {
    if (!tempId || !canonicalId || tempId === canonicalId) return;
    tempIdMap.set(tempId, canonicalId);
}

export function resolveTempId(id: string | null | undefined): string {
    if (!id) return "";
    return tempIdMap.get(id) || id;
}

export function replaceTempIdsDeep<T>(value: T, replacements: Map<string, string>): T {
    if (!replacements.size || value === null || value === undefined) return value;
    if (typeof value === "string") {
        return (replacements.get(value) ?? value) as unknown as T;
    }
    if (Array.isArray(value)) {
        return value.map((item) => replaceTempIdsDeep(item, replacements)) as unknown as T;
    }
    if (typeof value === "object") {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(value as Record<string, any>)) {
            out[k] = replaceTempIdsDeep(v, replacements);
        }
        return out as T;
    }
    return value;
}

export function isLikelyOfflineNetworkError(err: any): boolean {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
        return true;
    }
    const msg = String(err?.message || "");
    return /unable to reach|failed to fetch|load failed|networkerror|error sending request|timeout|offline/i.test(
        msg
    );
}

export interface UseVaultQueryOptions<T> {
    scope: string;
    key: string;
    fetcher: () => Promise<T>;
    enabled?: boolean;
    staleTimeMs?: number;
    fallbackData?: T | null;
    isOnline?: boolean;
    onFreshData?: (fresh: T) => void;
}

export interface UseVaultQueryResult<T> {
    data: T | null;
    error: string | null;
    isInitialLoading: boolean;
    isBackgroundSyncing: boolean;
    isOfflineUnavailable: boolean;
    isFromCache: boolean;
    lastUpdatedAt: number | null;
    lastSyncedAt: number | null;
    refresh: (force?: boolean) => Promise<void>;
    setOptimistic: (updater: (prev: T | null) => T | null) => Promise<void>;
}

/**
 * WhatsApp-style cache-first reactive query hook backed by RAM + SQLite `offline_snapshots`.
 * - Cached hit: renders immediately (0ms, zero skeleton) and silently refreshes only when online & stale.
 * - Cold miss: sets `isInitialLoading = true` once so caller can show `<SectionSkeleton />`.
 */
export function useVaultQuery<T>({
    scope,
    key,
    fetcher,
    enabled = true,
    staleTimeMs = 45_000,
    fallbackData = null,
    isOnline = true,
    onFreshData,
}: UseVaultQueryOptions<T>): UseVaultQueryResult<T> {
    const syncInitial = enabled ? readVaultEntrySync<T>(scope, key) : null;
    const [entry, setEntry] = useState<VaultEntry<T> | null>(() => syncInitial);
    const [hydratingSqlite, setHydratingSqlite] = useState<boolean>(() => Boolean(enabled && !syncInitial));
    const [isBackgroundSyncing, setIsBackgroundSyncing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isOfflineUnavailable, setIsOfflineUnavailable] = useState(false);

    const fetcherRef = useRef(fetcher);
    fetcherRef.current = fetcher;
    const onFreshRef = useRef(onFreshData);
    onFreshRef.current = onFreshData;
    const lastReconcileTriggerRef = useRef<number>(0);

    const performNetworkFetch = useCallback(
        async (showColdError: boolean) => {
            if (!enabled) return;
            const onlineNow =
                isOnline && (typeof navigator === "undefined" || navigator.onLine !== false);
            if (!onlineNow) {
                if (showColdError) {
                    setIsOfflineUnavailable(true);
                }
                return;
            }
            setIsBackgroundSyncing(true);
            setIsOfflineUnavailable(false);
            try {
                const fresh = await fetcherRef.current();
                const saved = await commitVaultSnapshot(scope, key, fresh, {
                    source: "network",
                    lastSyncedAt: Date.now(),
                });
                setEntry(saved);
                setError(null);
                onFreshRef.current?.(fresh);
            } catch (err: any) {
                if (showColdError) {
                    if (isLikelyOfflineNetworkError(err)) {
                        setIsOfflineUnavailable(true);
                    }
                    setError(err?.message || "Failed to load section data");
                }
            } finally {
                setIsBackgroundSyncing(false);
            }
        },
        [enabled, isOnline, key, scope]
    );

    useEffect(() => {
        if (!enabled) {
            setHydratingSqlite(false);
            return;
        }
        let cancelled = false;
        const syncHit = readVaultEntrySync<T>(scope, key);
        setEntry(syncHit);
        setError(null);
        setIsOfflineUnavailable(false);

        const unsub = subscribeVaultKey<T>(scope, key, (nextEntry) => {
            if (!cancelled && nextEntry) {
                setEntry(nextEntry);
                setError(null);
                setIsOfflineUnavailable(false);
            }
        });

        async function hydrateAndMaybeSync() {
            let resolved = syncHit;
            if (!resolved) {
                setHydratingSqlite(true);
                resolved = await readVaultEntryAsync<T>(scope, key);
                if (cancelled) return;
                if (resolved) {
                    setEntry(resolved);
                }
                setHydratingSqlite(false);
            } else {
                setHydratingSqlite(false);
            }

            if (cancelled) return;

            if (!resolved && fallbackData !== null && fallbackData !== undefined) {
                const seeded: VaultEntry<T> = {
                    data: fallbackData,
                    updatedAt: Date.now(),
                    lastSyncedAt: 0,
                    source: "cache",
                };
                setEntry(seeded);
                void performNetworkFetch(false);
                return;
            }

            if (!resolved) {
                await performNetworkFetch(true);
                return;
            }

            const age = Date.now() - (resolved.lastSyncedAt || 0);
            if (age > staleTimeMs) {
                void performNetworkFetch(false);
            }
        }

        void hydrateAndMaybeSync();

        return () => {
            cancelled = true;
            unsub();
        };
    }, [enabled, key, scope, staleTimeMs, performNetworkFetch]);

    // Auto-reconcile when offline outbox finishes flushing or global sync emits change
    useEffect(() => {
        if (!enabled) return;
        return subscribeVaultReconcile((evt) => {
            if (evt.reconciledAt <= lastReconcileTriggerRef.current) return;
            lastReconcileTriggerRef.current = evt.reconciledAt;
            void performNetworkFetch(false);
        });
    }, [enabled, performNetworkFetch]);

    const refresh = useCallback(
        async (force = false) => {
            if (!enabled) return;
            if (force || !entry) {
                await performNetworkFetch(!entry);
            } else {
                await performNetworkFetch(false);
            }
        },
        [enabled, entry, performNetworkFetch]
    );

    const setOptimistic = useCallback(
        async (updater: (prev: T | null) => T | null) => {
            const updated = await mutateVaultSnapshot<T>(scope, key, updater);
            if (updated) {
                setEntry(updated);
            }
        },
        [key, scope]
    );

    const resolvedData = entry?.data ?? (fallbackData ?? null);
    const hasData = resolvedData !== null && resolvedData !== undefined;
    const isInitialLoading = Boolean(
        enabled && !hasData && (hydratingSqlite || isBackgroundSyncing) && !error && !isOfflineUnavailable
    );

    return {
        data: resolvedData,
        error: hasData ? null : error,
        isInitialLoading,
        isBackgroundSyncing,
        isOfflineUnavailable: hasData ? false : isOfflineUnavailable,
        isFromCache: Boolean(entry && entry.source !== "network"),
        lastUpdatedAt: entry?.updatedAt ?? null,
        lastSyncedAt: entry?.lastSyncedAt ?? null,
        refresh,
        setOptimistic,
    };
}

