import { isTauriRuntime } from "./runtimePlatform";

const DB_URL = "sqlite:uniport_portal.db";
const FALLBACK_KV_PREFIX = "uniport_kv:";
const FALLBACK_SNAP_PREFIX = "uniport_snap:";
const FALLBACK_ENTITIES_PREFIX = "uniport_entities_v1:";
const FALLBACK_CURSOR_PREFIX = "uniport_cursor_v1:";
const FALLBACK_MUTATIONS_KEY = "uniport_offline_mutations_v1";

// Web / unit-test fallback memory store for binary blobs (avoids localStorage 5MB quota errors)
const memoryBlobStore = new Map<string, OfflineBlobRecord>();

export type OfflineMutationStatus = "PENDING" | "SYNCING" | "FAILED";
export type OfflineBlobKind = "OUTBOX_UPLOAD" | "CACHED_FILE";

export interface OfflineMutationRecord {
    mutationId: string;
    userId: string;
    role: string;
    campusId?: string | null;
    activeClassId?: string | null;
    action: string;
    label?: string;
    payload: Record<string, any>;
    status: OfflineMutationStatus;
    error?: string | null;
    attempts: number;
    createdAt: number;
    updatedAt: number;
    clientTempId?: string | null;
    dependsOnMutationId?: string | null;
    attachmentBlobIds?: string[];
    snapshotPatches?: Array<{ scope: string; key: string }>;
}

export interface OfflineSnapshotMeta {
    scope?: string;
    resourceKey?: string;
    etag?: string | null;
    versionTs?: number;
    lastSyncedAt?: number;
}

export interface OfflineSnapshotResult<T> {
    data: T;
    updatedAt: number;
    scope?: string | null;
    resourceKey?: string | null;
    etag?: string | null;
    versionTs?: number;
    lastSyncedAt?: number;
}

export interface OfflineSnapshotSummary {
    snapshotKey: string;
    scope: string | null;
    resourceKey: string | null;
    etag: string | null;
    updatedAt: number;
    lastSyncedAt: number;
}

export interface OfflineEntityRecord<T = any> {
    entityKey: string;
    scope: string;
    collection: string;
    entityId: string;
    payload: T;
    updatedAt: number;
    isDeleted: boolean;
}

export interface OfflineBlobRecord {
    blobId: string;
    scope: string;
    kind: OfflineBlobKind;
    mimeType: string;
    fileName: string;
    byteSize: number;
    dataBase64: string;
    pinned: boolean;
    createdAt: number;
    lastAccessedAt: number;
}

export interface OfflineSyncCursor {
    cursorKey: string;
    scope: string;
    resourceKey: string;
    etag?: string | null;
    digest?: string | null;
    lastCheckedAt: number;
    lastChangedAt: number;
}

class UnifiedDatabase {
    private db: any = null;
    private initPromise: Promise<void> | null = null;

    private async ensureTableColumns(
        tableName: string,
        columns: Array<{ name: string; definition: string }>
    ): Promise<void> {
        if (!this.db) return;
        try {
            const infoRows: any[] = await this.db.select(`PRAGMA table_info(${tableName})`);
            const existing = new Set((infoRows || []).map((r) => String(r.name)));
            for (const col of columns) {
                if (!existing.has(col.name)) {
                    await this.db.execute(
                        `ALTER TABLE ${tableName} ADD COLUMN ${col.name} ${col.definition}`
                    );
                }
            }
        } catch (err) {
            console.warn(`[UnifiedDB] Column check warning on ${tableName}:`, err);
        }
    }

    async init(): Promise<void> {
        if (this.db) return;
        if (this.initPromise) return this.initPromise;

        this.initPromise = (async () => {
            if (!isTauriRuntime()) {
                return;
            }
            try {
                const { default: Database } = await import("@tauri-apps/plugin-sql");
                this.db = await Database.load(DB_URL);

                await this.db.execute(`
                    CREATE TABLE IF NOT EXISTS app_kv (
                        key TEXT PRIMARY KEY,
                        value TEXT NOT NULL,
                        updated_at TEXT NOT NULL
                    );
                `);

                await this.db.execute(`
                    CREATE TABLE IF NOT EXISTS offline_snapshots (
                        snapshot_key TEXT PRIMARY KEY,
                        payload TEXT NOT NULL,
                        updated_at INTEGER NOT NULL,
                        scope TEXT,
                        resource_key TEXT,
                        etag TEXT,
                        version_ts INTEGER DEFAULT 0,
                        last_synced_at INTEGER DEFAULT 0
                    );
                `);
                await this.ensureTableColumns("offline_snapshots", [
                    { name: "scope", definition: "TEXT" },
                    { name: "resource_key", definition: "TEXT" },
                    { name: "etag", definition: "TEXT" },
                    { name: "version_ts", definition: "INTEGER DEFAULT 0" },
                    { name: "last_synced_at", definition: "INTEGER DEFAULT 0" },
                ]);

                await this.db.execute(`
                    CREATE TABLE IF NOT EXISTS offline_entities (
                        entity_key TEXT PRIMARY KEY,
                        scope TEXT NOT NULL,
                        collection TEXT NOT NULL,
                        entity_id TEXT NOT NULL,
                        payload TEXT NOT NULL,
                        updated_at INTEGER NOT NULL,
                        is_deleted INTEGER NOT NULL DEFAULT 0
                    );
                `);
                await this.db.execute(`
                    CREATE INDEX IF NOT EXISTS idx_offline_entities_scope_col
                    ON offline_entities (scope, collection, is_deleted);
                `);

                await this.db.execute(`
                    CREATE TABLE IF NOT EXISTS offline_blobs (
                        blob_id TEXT PRIMARY KEY,
                        scope TEXT NOT NULL,
                        kind TEXT NOT NULL,
                        mime_type TEXT NOT NULL,
                        file_name TEXT NOT NULL,
                        byte_size INTEGER NOT NULL DEFAULT 0,
                        data_base64 TEXT NOT NULL,
                        pinned INTEGER NOT NULL DEFAULT 0,
                        created_at INTEGER NOT NULL,
                        last_accessed_at INTEGER NOT NULL
                    );
                `);
                await this.db.execute(`
                    CREATE INDEX IF NOT EXISTS idx_offline_blobs_scope_kind
                    ON offline_blobs (scope, kind, pinned, last_accessed_at);
                `);

                await this.db.execute(`
                    CREATE TABLE IF NOT EXISTS offline_sync_cursors (
                        cursor_key TEXT PRIMARY KEY,
                        scope TEXT NOT NULL,
                        resource_key TEXT NOT NULL,
                        etag TEXT,
                        digest TEXT,
                        last_checked_at INTEGER NOT NULL,
                        last_changed_at INTEGER NOT NULL
                    );
                `);

                await this.db.execute(`
                    CREATE TABLE IF NOT EXISTS offline_mutations (
                        mutation_id TEXT PRIMARY KEY,
                        user_id TEXT NOT NULL,
                        role TEXT NOT NULL,
                        campus_id TEXT,
                        active_class_id TEXT,
                        action TEXT NOT NULL,
                        label TEXT,
                        payload TEXT NOT NULL,
                        status TEXT NOT NULL,
                        error TEXT,
                        attempts INTEGER NOT NULL DEFAULT 0,
                        created_at INTEGER NOT NULL,
                        updated_at INTEGER NOT NULL,
                        client_temp_id TEXT,
                        depends_on_mutation_id TEXT,
                        attachment_blob_ids TEXT,
                        snapshot_patches TEXT
                    );
                `);
                await this.ensureTableColumns("offline_mutations", [
                    { name: "client_temp_id", definition: "TEXT" },
                    { name: "depends_on_mutation_id", definition: "TEXT" },
                    { name: "attachment_blob_ids", definition: "TEXT" },
                    { name: "snapshot_patches", definition: "TEXT" },
                ]);
            } catch (err) {
                console.warn("[UnifiedDB] Falling back to web storage:", err);
                this.db = null;
            }
        })();

        return this.initPromise;
    }

    async setKv(key: string, value: string): Promise<void> {
        await this.init();
        const nowIso = new Date().toISOString();
        if (this.db) {
            await this.db.execute(
                `INSERT INTO app_kv (key, value, updated_at)
                 VALUES ($1, $2, $3)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
                [key, value, nowIso]
            );
            return;
        }
        try {
            localStorage.setItem(`${FALLBACK_KV_PREFIX}${key}`, value);
        } catch {
            // Ignore storage quota
        }
    }

    async getKv(key: string): Promise<string | null> {
        await this.init();
        if (this.db) {
            const rows: any[] = await this.db.select(
                `SELECT value FROM app_kv WHERE key = $1 LIMIT 1`,
                [key]
            );
            return rows?.[0]?.value ?? null;
        }
        try {
            return localStorage.getItem(`${FALLBACK_KV_PREFIX}${key}`);
        } catch {
            return null;
        }
    }

    async deleteKv(key: string): Promise<void> {
        await this.init();
        if (this.db) {
            await this.db.execute(`DELETE FROM app_kv WHERE key = $1`, [key]);
            return;
        }
        try {
            localStorage.removeItem(`${FALLBACK_KV_PREFIX}${key}`);
        } catch {
            // Ignore
        }
    }

    async saveSnapshot<T>(
        snapshotKey: string,
        data: T,
        meta: OfflineSnapshotMeta = {}
    ): Promise<number> {
        await this.init();
        const updatedAt = Date.now();
        const serialized = JSON.stringify(data);
        const derivedSplitIdx = snapshotKey.lastIndexOf(":");
        const scope =
            meta.scope ??
            (derivedSplitIdx > 0 ? snapshotKey.slice(0, derivedSplitIdx) : null);
        const resourceKey =
            meta.resourceKey ??
            (derivedSplitIdx > 0 ? snapshotKey.slice(derivedSplitIdx + 1) : snapshotKey);
        const versionTs = meta.versionTs ?? updatedAt;
        const lastSyncedAt = meta.lastSyncedAt ?? updatedAt;

        if (this.db) {
            await this.db.execute(
                `INSERT INTO offline_snapshots (
                    snapshot_key, payload, updated_at, scope, resource_key, etag, version_ts, last_synced_at
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                 ON CONFLICT(snapshot_key) DO UPDATE SET
                    payload = excluded.payload,
                    updated_at = excluded.updated_at,
                    scope = COALESCE(excluded.scope, offline_snapshots.scope),
                    resource_key = COALESCE(excluded.resource_key, offline_snapshots.resource_key),
                    etag = COALESCE(excluded.etag, offline_snapshots.etag),
                    version_ts = excluded.version_ts,
                    last_synced_at = CASE
                        WHEN excluded.last_synced_at > 0 THEN excluded.last_synced_at
                        ELSE offline_snapshots.last_synced_at
                    END`,
                [
                    snapshotKey,
                    serialized,
                    updatedAt,
                    scope,
                    resourceKey,
                    meta.etag ?? null,
                    versionTs,
                    lastSyncedAt,
                ]
            );
            return updatedAt;
        }
        try {
            localStorage.setItem(
                `${FALLBACK_SNAP_PREFIX}${snapshotKey}`,
                JSON.stringify({
                    payload: data,
                    updatedAt,
                    scope,
                    resourceKey,
                    etag: meta.etag ?? null,
                    versionTs,
                    lastSyncedAt,
                })
            );
        } catch {
            // Ignore storage quota in fallback
        }
        return updatedAt;
    }

    async touchSnapshotSynced(
        snapshotKey: string,
        lastSyncedAt: number = Date.now(),
        etag?: string | null
    ): Promise<void> {
        await this.init();
        if (this.db) {
            await this.db.execute(
                `UPDATE offline_snapshots
                 SET last_synced_at = $1,
                     etag = COALESCE($2, etag)
                 WHERE snapshot_key = $3`,
                [lastSyncedAt, etag ?? null, snapshotKey]
            );
            return;
        }
        try {
            const raw = localStorage.getItem(`${FALLBACK_SNAP_PREFIX}${snapshotKey}`);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            localStorage.setItem(
                `${FALLBACK_SNAP_PREFIX}${snapshotKey}`,
                JSON.stringify({
                    ...parsed,
                    lastSyncedAt,
                    etag: etag ?? parsed.etag ?? null,
                })
            );
        } catch {
            // Ignore
        }
    }

    async getSnapshot<T>(
        snapshotKey: string
    ): Promise<OfflineSnapshotResult<T> | null> {
        await this.init();
        if (this.db) {
            const rows: any[] = await this.db.select(
                `SELECT payload, updated_at, scope, resource_key, etag, version_ts, last_synced_at
                 FROM offline_snapshots WHERE snapshot_key = $1 LIMIT 1`,
                [snapshotKey]
            );
            if (!rows || rows.length === 0) return null;
            try {
                return {
                    data: JSON.parse(rows[0].payload) as T,
                    updatedAt: Number(rows[0].updated_at || Date.now()),
                    scope: rows[0].scope ?? null,
                    resourceKey: rows[0].resource_key ?? null,
                    etag: rows[0].etag ?? null,
                    versionTs: Number(rows[0].version_ts || rows[0].updated_at || Date.now()),
                    lastSyncedAt: Number(rows[0].last_synced_at || rows[0].updated_at || Date.now()),
                };
            } catch {
                return null;
            }
        }
        try {
            const raw = localStorage.getItem(`${FALLBACK_SNAP_PREFIX}${snapshotKey}`);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return {
                data: parsed.payload as T,
                updatedAt: Number(parsed.updatedAt || Date.now()),
                scope: parsed.scope ?? null,
                resourceKey: parsed.resourceKey ?? null,
                etag: parsed.etag ?? null,
                versionTs: Number(parsed.versionTs || parsed.updatedAt || Date.now()),
                lastSyncedAt: Number(parsed.lastSyncedAt || parsed.updatedAt || Date.now()),
            };
        } catch {
            return null;
        }
    }

    async listSnapshotsForScope(scopePrefix: string): Promise<OfflineSnapshotSummary[]> {
        await this.init();
        if (this.db) {
            const rows: any[] = await this.db.select(
                `SELECT snapshot_key, scope, resource_key, etag, updated_at, last_synced_at
                 FROM offline_snapshots
                 WHERE snapshot_key LIKE $1 OR scope LIKE $1
                 ORDER BY updated_at DESC`,
                [`${scopePrefix}%`]
            );
            return (rows || []).map((r) => ({
                snapshotKey: String(r.snapshot_key),
                scope: r.scope ?? null,
                resourceKey: r.resource_key ?? null,
                etag: r.etag ?? null,
                updatedAt: Number(r.updated_at || 0),
                lastSyncedAt: Number(r.last_synced_at || r.updated_at || 0),
            }));
        }

        const out: OfflineSnapshotSummary[] = [];
        try {
            const targetPrefix = `${FALLBACK_SNAP_PREFIX}${scopePrefix}`;
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (!k || !k.startsWith(targetPrefix)) continue;
                const snapshotKey = k.slice(FALLBACK_SNAP_PREFIX.length);
                const raw = localStorage.getItem(k);
                if (!raw) continue;
                const parsed = JSON.parse(raw);
                out.push({
                    snapshotKey,
                    scope: parsed.scope ?? null,
                    resourceKey: parsed.resourceKey ?? null,
                    etag: parsed.etag ?? null,
                    updatedAt: Number(parsed.updatedAt || 0),
                    lastSyncedAt: Number(parsed.lastSyncedAt || parsed.updatedAt || 0),
                });
            }
        } catch {
            // Ignore
        }
        return out.sort((a, b) => b.updatedAt - a.updatedAt);
    }

    async upsertEntities<T = any>(
        scope: string,
        collection: string,
        items: Array<{ id: string; payload: T; updatedAt?: number; isDeleted?: boolean }>
    ): Promise<void> {
        if (!items.length) return;
        await this.init();
        const now = Date.now();
        if (this.db) {
            for (const item of items) {
                const entityKey = `${scope}:${collection}:${item.id}`;
                await this.db.execute(
                    `INSERT INTO offline_entities (entity_key, scope, collection, entity_id, payload, updated_at, is_deleted)
                     VALUES ($1, $2, $3, $4, $5, $6, $7)
                     ON CONFLICT(entity_key) DO UPDATE SET
                        payload = excluded.payload,
                        updated_at = excluded.updated_at,
                        is_deleted = excluded.is_deleted`,
                    [
                        entityKey,
                        scope,
                        collection,
                        item.id,
                        JSON.stringify(item.payload ?? {}),
                        item.updatedAt ?? now,
                        item.isDeleted ? 1 : 0,
                    ]
                );
            }
            return;
        }
        try {
            const storageKey = `${FALLBACK_ENTITIES_PREFIX}${scope}:${collection}`;
            const raw = localStorage.getItem(storageKey);
            const map: Record<string, OfflineEntityRecord<T>> = raw ? JSON.parse(raw) : {};
            for (const item of items) {
                map[item.id] = {
                    entityKey: `${scope}:${collection}:${item.id}`,
                    scope,
                    collection,
                    entityId: item.id,
                    payload: item.payload,
                    updatedAt: item.updatedAt ?? now,
                    isDeleted: Boolean(item.isDeleted),
                };
            }
            localStorage.setItem(storageKey, JSON.stringify(map));
        } catch {
            // Ignore quota
        }
    }

    async listEntities<T = any>(scope: string, collection: string): Promise<T[]> {
        await this.init();
        if (this.db) {
            const rows: any[] = await this.db.select(
                `SELECT payload FROM offline_entities
                 WHERE scope = $1 AND collection = $2 AND is_deleted = 0
                 ORDER BY updated_at DESC`,
                [scope, collection]
            );
            const out: T[] = [];
            for (const row of rows || []) {
                try {
                    out.push(JSON.parse(row.payload) as T);
                } catch {
                    // Skip corrupt row
                }
            }
            return out;
        }
        try {
            const storageKey = `${FALLBACK_ENTITIES_PREFIX}${scope}:${collection}`;
            const raw = localStorage.getItem(storageKey);
            if (!raw) return [];
            const map: Record<string, OfflineEntityRecord<T>> = JSON.parse(raw);
            return Object.values(map)
                .filter((e) => !e.isDeleted)
                .sort((a, b) => b.updatedAt - a.updatedAt)
                .map((e) => e.payload);
        } catch {
            return [];
        }
    }

    async saveBlob(record: Omit<OfflineBlobRecord, "createdAt" | "lastAccessedAt"> & {
        createdAt?: number;
        lastAccessedAt?: number;
    }): Promise<void> {
        await this.init();
        const now = Date.now();
        const createdAt = record.createdAt ?? now;
        const lastAccessedAt = record.lastAccessedAt ?? now;
        if (this.db) {
            await this.db.execute(
                `INSERT INTO offline_blobs (
                    blob_id, scope, kind, mime_type, file_name, byte_size, data_base64, pinned, created_at, last_accessed_at
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 ON CONFLICT(blob_id) DO UPDATE SET
                    mime_type = excluded.mime_type,
                    file_name = excluded.file_name,
                    byte_size = excluded.byte_size,
                    data_base64 = excluded.data_base64,
                    pinned = CASE WHEN excluded.pinned = 1 THEN 1 ELSE offline_blobs.pinned END,
                    last_accessed_at = excluded.last_accessed_at`,
                [
                    record.blobId,
                    record.scope,
                    record.kind,
                    record.mimeType,
                    record.fileName,
                    record.byteSize,
                    record.dataBase64,
                    record.pinned ? 1 : 0,
                    createdAt,
                    lastAccessedAt,
                ]
            );
            return;
        }
        memoryBlobStore.set(record.blobId, {
            ...record,
            createdAt,
            lastAccessedAt,
        });
    }

    async getBlob(blobId: string): Promise<OfflineBlobRecord | null> {
        await this.init();
        const now = Date.now();
        if (this.db) {
            const rows: any[] = await this.db.select(
                `SELECT * FROM offline_blobs WHERE blob_id = $1 LIMIT 1`,
                [blobId]
            );
            if (!rows || rows.length === 0) return null;
            const r = rows[0];
            void this.db.execute(
                `UPDATE offline_blobs SET last_accessed_at = $1 WHERE blob_id = $2`,
                [now, blobId]
            ).catch(() => {});
            return {
                blobId: String(r.blob_id),
                scope: String(r.scope),
                kind: r.kind as OfflineBlobKind,
                mimeType: String(r.mime_type),
                fileName: String(r.file_name),
                byteSize: Number(r.byte_size || 0),
                dataBase64: String(r.data_base64),
                pinned: Number(r.pinned || 0) === 1,
                createdAt: Number(r.created_at || 0),
                lastAccessedAt: now,
            };
        }
        const entry = memoryBlobStore.get(blobId) || null;
        if (entry) {
            entry.lastAccessedAt = now;
        }
        return entry;
    }

    async hasBlob(blobId: string): Promise<boolean> {
        await this.init();
        if (this.db) {
            const rows: any[] = await this.db.select(
                `SELECT blob_id FROM offline_blobs WHERE blob_id = $1 LIMIT 1`,
                [blobId]
            );
            return Boolean(rows && rows.length > 0);
        }
        return memoryBlobStore.has(blobId);
    }

    async listCachedBlobIds(scope?: string): Promise<Array<{ blobId: string; pinned: boolean; byteSize: number; fileName: string }>> {
        await this.init();
        if (this.db) {
            const rows: any[] = scope
                ? await this.db.select(
                    `SELECT blob_id, pinned, byte_size, file_name FROM offline_blobs WHERE scope = $1 AND kind = 'CACHED_FILE'`,
                    [scope]
                )
                : await this.db.select(
                    `SELECT blob_id, pinned, byte_size, file_name FROM offline_blobs WHERE kind = 'CACHED_FILE'`
                );
            return (rows || []).map((r) => ({
                blobId: String(r.blob_id),
                pinned: Number(r.pinned || 0) === 1,
                byteSize: Number(r.byte_size || 0),
                fileName: String(r.file_name || ""),
            }));
        }
        return Array.from(memoryBlobStore.values())
            .filter((b) => b.kind === "CACHED_FILE" && (!scope || b.scope === scope))
            .map((b) => ({
                blobId: b.blobId,
                pinned: b.pinned,
                byteSize: b.byteSize,
                fileName: b.fileName,
            }));
    }

    async setBlobPinned(blobId: string, pinned: boolean): Promise<void> {
        await this.init();
        if (this.db) {
            await this.db.execute(
                `UPDATE offline_blobs SET pinned = $1, last_accessed_at = $2 WHERE blob_id = $3`,
                [pinned ? 1 : 0, Date.now(), blobId]
            );
            return;
        }
        const entry = memoryBlobStore.get(blobId);
        if (entry) {
            entry.pinned = pinned;
            entry.lastAccessedAt = Date.now();
        }
    }

    async deleteBlob(blobId: string): Promise<void> {
        await this.init();
        if (this.db) {
            await this.db.execute(`DELETE FROM offline_blobs WHERE blob_id = $1`, [blobId]);
            return;
        }
        memoryBlobStore.delete(blobId);
    }

    async pruneCachedBlobs(
        maxTotalBytes: number = 150 * 1024 * 1024,
        maxAgeMs: number = 30 * 24 * 60 * 60 * 1000
    ): Promise<number> {
        await this.init();
        const cutoff = Date.now() - maxAgeMs;
        let removed = 0;

        if (this.db) {
            await this.db.execute(
                `DELETE FROM offline_blobs
                 WHERE kind = 'CACHED_FILE' AND pinned = 0 AND last_accessed_at < $1`,
                [cutoff]
            );
            const rows: any[] = await this.db.select(
                `SELECT blob_id, byte_size FROM offline_blobs
                 WHERE kind = 'CACHED_FILE' AND pinned = 0
                 ORDER BY last_accessed_at DESC`
            );
            let running = 0;
            for (const row of rows || []) {
                running += Number(row.byte_size || 0);
                if (running > maxTotalBytes) {
                    await this.db.execute(`DELETE FROM offline_blobs WHERE blob_id = $1`, [
                        row.blob_id,
                    ]);
                    removed += 1;
                }
            }
            return removed;
        }

        const cached = Array.from(memoryBlobStore.values())
            .filter((b) => b.kind === "CACHED_FILE" && !b.pinned)
            .sort((a, b) => b.lastAccessedAt - a.lastAccessedAt);
        let running = 0;
        for (const item of cached) {
            if (item.lastAccessedAt < cutoff) {
                memoryBlobStore.delete(item.blobId);
                removed += 1;
                continue;
            }
            running += item.byteSize;
            if (running > maxTotalBytes) {
                memoryBlobStore.delete(item.blobId);
                removed += 1;
            }
        }
        return removed;
    }

    async saveCursor(cursor: OfflineSyncCursor): Promise<void> {
        await this.init();
        if (this.db) {
            await this.db.execute(
                `INSERT INTO offline_sync_cursors (
                    cursor_key, scope, resource_key, etag, digest, last_checked_at, last_changed_at
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                 ON CONFLICT(cursor_key) DO UPDATE SET
                    etag = COALESCE(excluded.etag, offline_sync_cursors.etag),
                    digest = COALESCE(excluded.digest, offline_sync_cursors.digest),
                    last_checked_at = excluded.last_checked_at,
                    last_changed_at = excluded.last_changed_at`,
                [
                    cursor.cursorKey,
                    cursor.scope,
                    cursor.resourceKey,
                    cursor.etag ?? null,
                    cursor.digest ?? null,
                    cursor.lastCheckedAt,
                    cursor.lastChangedAt,
                ]
            );
            return;
        }
        try {
            localStorage.setItem(
                `${FALLBACK_CURSOR_PREFIX}${cursor.cursorKey}`,
                JSON.stringify(cursor)
            );
        } catch {
            // Ignore
        }
    }

    async getCursor(cursorKey: string): Promise<OfflineSyncCursor | null> {
        await this.init();
        if (this.db) {
            const rows: any[] = await this.db.select(
                `SELECT * FROM offline_sync_cursors WHERE cursor_key = $1 LIMIT 1`,
                [cursorKey]
            );
            if (!rows || rows.length === 0) return null;
            const r = rows[0];
            return {
                cursorKey: String(r.cursor_key),
                scope: String(r.scope),
                resourceKey: String(r.resource_key),
                etag: r.etag ?? null,
                digest: r.digest ?? null,
                lastCheckedAt: Number(r.last_checked_at || 0),
                lastChangedAt: Number(r.last_changed_at || 0),
            };
        }
        try {
            const raw = localStorage.getItem(`${FALLBACK_CURSOR_PREFIX}${cursorKey}`);
            return raw ? (JSON.parse(raw) as OfflineSyncCursor) : null;
        } catch {
            return null;
        }
    }

    async enqueueMutation(record: OfflineMutationRecord): Promise<void> {
        await this.init();
        if (this.db) {
            await this.db.execute(
                `INSERT INTO offline_mutations (
                    mutation_id, user_id, role, campus_id, active_class_id,
                    action, label, payload, status, error, attempts, created_at, updated_at,
                    client_temp_id, depends_on_mutation_id, attachment_blob_ids, snapshot_patches
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
                 ON CONFLICT(mutation_id) DO UPDATE SET
                    payload = excluded.payload,
                    status = excluded.status,
                    error = excluded.error,
                    attempts = excluded.attempts,
                    updated_at = excluded.updated_at,
                    client_temp_id = COALESCE(excluded.client_temp_id, offline_mutations.client_temp_id),
                    depends_on_mutation_id = COALESCE(excluded.depends_on_mutation_id, offline_mutations.depends_on_mutation_id),
                    attachment_blob_ids = COALESCE(excluded.attachment_blob_ids, offline_mutations.attachment_blob_ids),
                    snapshot_patches = COALESCE(excluded.snapshot_patches, offline_mutations.snapshot_patches)`,
                [
                    record.mutationId,
                    record.userId,
                    record.role,
                    record.campusId ?? null,
                    record.activeClassId ?? null,
                    record.action,
                    record.label ?? null,
                    JSON.stringify(record.payload),
                    record.status,
                    record.error ?? null,
                    record.attempts,
                    record.createdAt,
                    record.updatedAt,
                    record.clientTempId ?? null,
                    record.dependsOnMutationId ?? null,
                    record.attachmentBlobIds ? JSON.stringify(record.attachmentBlobIds) : null,
                    record.snapshotPatches ? JSON.stringify(record.snapshotPatches) : null,
                ]
            );
            return;
        }

        const list = await this.listMutations();
        const idx = list.findIndex((m) => m.mutationId === record.mutationId);
        if (idx >= 0) {
            list[idx] = record;
        } else {
            list.push(record);
        }
        try {
            localStorage.setItem(FALLBACK_MUTATIONS_KEY, JSON.stringify(list));
        } catch {
            // Ignore
        }
    }

    async listMutations(userId?: string): Promise<OfflineMutationRecord[]> {
        await this.init();
        if (this.db) {
            const rows: any[] = userId
                ? await this.db.select(
                    `SELECT * FROM offline_mutations WHERE user_id = $1 ORDER BY created_at ASC`,
                    [userId]
                )
                : await this.db.select(
                    `SELECT * FROM offline_mutations ORDER BY created_at ASC`
                );
            return (rows || []).map((r) => ({
                mutationId: r.mutation_id,
                userId: r.user_id,
                role: r.role,
                campusId: r.campus_id,
                activeClassId: r.active_class_id,
                action: r.action,
                label: r.label,
                payload: JSON.parse(r.payload || "{}"),
                status: r.status as OfflineMutationStatus,
                error: r.error,
                attempts: Number(r.attempts || 0),
                createdAt: Number(r.created_at || 0),
                updatedAt: Number(r.updated_at || 0),
                clientTempId: r.client_temp_id ?? null,
                dependsOnMutationId: r.depends_on_mutation_id ?? null,
                attachmentBlobIds: r.attachment_blob_ids
                    ? JSON.parse(r.attachment_blob_ids)
                    : undefined,
                snapshotPatches: r.snapshot_patches
                    ? JSON.parse(r.snapshot_patches)
                    : undefined,
            }));
        }

        try {
            const raw = localStorage.getItem(FALLBACK_MUTATIONS_KEY);
            const list: OfflineMutationRecord[] = raw ? JSON.parse(raw) : [];
            const filtered = userId ? list.filter((m) => m.userId === userId) : list;
            return [...filtered].sort((a, b) => a.createdAt - b.createdAt);
        } catch {
            return [];
        }
    }

    async updateMutationStatus(
        mutationId: string,
        status: OfflineMutationStatus,
        error: string | null = null,
        incrementAttempt = false
    ): Promise<void> {
        await this.init();
        const now = Date.now();
        if (this.db) {
            await this.db.execute(
                `UPDATE offline_mutations
                 SET status = $1,
                     error = $2,
                     attempts = CASE WHEN $3 = 1 THEN attempts + 1 ELSE attempts END,
                     updated_at = $4
                 WHERE mutation_id = $5`,
                [status, error, incrementAttempt ? 1 : 0, now, mutationId]
            );
            return;
        }
        const list = await this.listMutations();
        const target = list.find((m) => m.mutationId === mutationId);
        if (target) {
            target.status = status;
            target.error = error;
            if (incrementAttempt) target.attempts += 1;
            target.updatedAt = now;
            localStorage.setItem(FALLBACK_MUTATIONS_KEY, JSON.stringify(list));
        }
    }

    async removeMutation(mutationId: string): Promise<void> {
        await this.init();
        if (this.db) {
            await this.db.execute(
                `DELETE FROM offline_mutations WHERE mutation_id = $1`,
                [mutationId]
            );
            return;
        }
        const list = (await this.listMutations()).filter(
            (m) => m.mutationId !== mutationId
        );
        localStorage.setItem(FALLBACK_MUTATIONS_KEY, JSON.stringify(list));
    }

    /**
     * Erases all cached snapshots, queued mutations, blobs, cursors, and KV flags scoped to a
     * specific revoked/terminated user without clobbering other co-tenant users on a shared device.
     */
    async wipeUserScopedLocalData(userId: string): Promise<void> {
        const cleanUserId = String(userId || "").trim();
        if (!cleanUserId) return;
        await this.init();

        const likePattern = `%${cleanUserId}%`;
        for (const [blobId, rec] of Array.from(memoryBlobStore.entries())) {
            if (rec.scope.includes(cleanUserId) || blobId.includes(cleanUserId)) {
                memoryBlobStore.delete(blobId);
            }
        }

        if (this.db) {
            await this.db
                .execute(
                    `DELETE FROM offline_mutations WHERE user_id = $1`,
                    [cleanUserId]
                )
                .catch(() => {});
            await this.db
                .execute(
                    `DELETE FROM offline_snapshots WHERE snapshot_key LIKE $1 OR scope LIKE $1`,
                    [likePattern]
                )
                .catch(() => {});
            await this.db
                .execute(`DELETE FROM offline_entities WHERE scope LIKE $1 OR entity_key LIKE $1`, [
                    likePattern,
                ])
                .catch(() => {});
            await this.db
                .execute(`DELETE FROM offline_blobs WHERE scope LIKE $1 OR blob_id LIKE $1`, [
                    likePattern,
                ])
                .catch(() => {});
            await this.db
                .execute(
                    `DELETE FROM offline_sync_cursors WHERE scope LIKE $1 OR cursor_key LIKE $1`,
                    [likePattern]
                )
                .catch(() => {});
            await this.db
                .execute(`DELETE FROM app_kv WHERE key LIKE $1`, [likePattern])
                .catch(() => {});
        }

        try {
            const keys: string[] = [];
            for (let i = 0; i < localStorage.length; i += 1) {
                const k = localStorage.key(i);
                if (k && k.startsWith("uniport_") && k.includes(cleanUserId)) {
                    keys.push(k);
                }
            }
            keys.forEach((k) => localStorage.removeItem(k));

            const rawMutations = localStorage.getItem(FALLBACK_MUTATIONS_KEY);
            if (rawMutations) {
                const parsed = JSON.parse(rawMutations);
                if (Array.isArray(parsed)) {
                    const remaining = parsed.filter((m: any) => m?.userId !== cleanUserId);
                    localStorage.setItem(FALLBACK_MUTATIONS_KEY, JSON.stringify(remaining));
                }
            }
        } catch {
            // Ignore web storage errors
        }
    }

    /**
     * Completely erases local SQLite tables and fallback web storage on tenant purge (NDPA offboarding).
     */
    async wipeAllLocalData(): Promise<void> {
        await this.init();
        memoryBlobStore.clear();
        if (this.db) {
            for (const table of [
                "offline_snapshots",
                "offline_entities",
                "offline_blobs",
                "offline_sync_cursors",
                "offline_mutations",
                "app_kv",
            ]) {
                await this.db.execute(`DELETE FROM ${table}`).catch(() => {});
            }
        }
        try {
            const keys: string[] = [];
            for (let i = 0; i < localStorage.length; i += 1) {
                const k = localStorage.key(i);
                if (k && k.startsWith("uniport_")) keys.push(k);
            }
            keys.forEach((k) => localStorage.removeItem(k));
        } catch {
            // Ignore web storage restrictions
        }
    }
}

export const unifiedDb = new UnifiedDatabase();

