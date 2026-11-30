import { isTauriRuntime } from "./runtimePlatform";

const DB_URL = "sqlite:uniport_portal.db";
const FALLBACK_KV_PREFIX = "uniport_kv:";
const FALLBACK_SNAP_PREFIX = "uniport_snap:";
const FALLBACK_MUTATIONS_KEY = "uniport_offline_mutations_v1";

export type OfflineMutationStatus = "PENDING" | "SYNCING" | "FAILED";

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
}

class UnifiedDatabase {
    private db: any = null;
    private initPromise: Promise<void> | null = null;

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
                        updated_at INTEGER NOT NULL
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
                        updated_at INTEGER NOT NULL
                    );
                `);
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

    async saveSnapshot<T>(snapshotKey: string, data: T): Promise<number> {
        await this.init();
        const updatedAt = Date.now();
        const serialized = JSON.stringify(data);
        if (this.db) {
            await this.db.execute(
                `INSERT INTO offline_snapshots (snapshot_key, payload, updated_at)
                 VALUES ($1, $2, $3)
                 ON CONFLICT(snapshot_key) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at`,
                [snapshotKey, serialized, updatedAt]
            );
            return updatedAt;
        }
        try {
            localStorage.setItem(
                `${FALLBACK_SNAP_PREFIX}${snapshotKey}`,
                JSON.stringify({ payload: data, updatedAt })
            );
        } catch {
            // Ignore
        }
        return updatedAt;
    }

    async getSnapshot<T>(
        snapshotKey: string
    ): Promise<{ data: T; updatedAt: number } | null> {
        await this.init();
        if (this.db) {
            const rows: any[] = await this.db.select(
                `SELECT payload, updated_at FROM offline_snapshots WHERE snapshot_key = $1 LIMIT 1`,
                [snapshotKey]
            );
            if (!rows || rows.length === 0) return null;
            try {
                return {
                    data: JSON.parse(rows[0].payload) as T,
                    updatedAt: Number(rows[0].updated_at || Date.now()),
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
            };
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
                    action, label, payload, status, error, attempts, created_at, updated_at
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
                 ON CONFLICT(mutation_id) DO UPDATE SET
                    payload = excluded.payload,
                    status = excluded.status,
                    error = excluded.error,
                    attempts = excluded.attempts,
                    updated_at = excluded.updated_at`,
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
}

export const unifiedDb = new UnifiedDatabase();

