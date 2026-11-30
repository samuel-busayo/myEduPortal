import { ENDPOINTS } from "./config";
import { portalFetch } from "./portalApi";
import { unifiedDb, type OfflineMutationRecord } from "./unifiedDb";

export interface SyncStatusSnapshot {
    pendingCount: number;
    failedCount: number;
    isSyncing: boolean;
    lastSyncedAt: number | null;
    lastError: string | null;
    items: OfflineMutationRecord[];
}

export interface QueuedMutationInput {
    userId: string;
    role: string;
    campusId?: string | null;
    activeClassId?: string | null;
    action: string;
    label?: string;
    payload: Record<string, any>;
    token?: string | null;
}

type SyncListener = (snapshot: SyncStatusSnapshot) => void;

class UniPortSyncEngine {
    private listeners = new Set<SyncListener>();
    private isFlushing = false;
    private lastSyncedAt: number | null = null;
    private lastError: string | null = null;
    private currentToken: string | null = null;
    private currentUserId: string | null = null;
    private autoListenerAttached = false;

    attachSession(userId: string | null, token: string | null): void {
        this.currentUserId = userId;
        this.currentToken = token;
        if (typeof window !== "undefined" && !this.autoListenerAttached) {
            this.autoListenerAttached = true;
            window.addEventListener("online", () => {
                if (this.currentUserId && this.currentToken) {
                    void this.flush(this.currentUserId, this.currentToken);
                }
            });
        }
        void this.notify(userId || undefined);
    }

    subscribe(listener: SyncListener): () => void {
        this.listeners.add(listener);
        void this.getStatus(this.currentUserId || undefined).then(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    async getStatus(userId?: string): Promise<SyncStatusSnapshot> {
        const items = await unifiedDb.listMutations(userId);
        return {
            pendingCount: items.filter((i) => i.status === "PENDING" || i.status === "SYNCING").length,
            failedCount: items.filter((i) => i.status === "FAILED").length,
            isSyncing: this.isFlushing,
            lastSyncedAt: this.lastSyncedAt,
            lastError: this.lastError,
            items,
        };
    }

    private async notify(userId?: string): Promise<void> {
        const snap = await this.getStatus(userId);
        this.listeners.forEach((cb) => cb(snap));
    }

    private generateMutationId(): string {
        if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
            return crypto.randomUUID();
        }
        return `mut_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    }

    /**
     * Enqueues a mutation into local SQLite outbox immediately (offline-safe).
     * If browser/device is online and token is provided, triggers immediate background flush.
     */
    async enqueueAndMaybeSync(input: QueuedMutationInput): Promise<{
        queued: boolean;
        syncedImmediately: boolean;
        mutation: OfflineMutationRecord;
    }> {
        const now = Date.now();
        const record: OfflineMutationRecord = {
            mutationId: this.generateMutationId(),
            userId: input.userId,
            role: input.role,
            campusId: input.campusId ?? null,
            activeClassId: input.activeClassId ?? null,
            action: input.action,
            label: input.label || input.action,
            payload: input.payload,
            status: "PENDING",
            error: null,
            attempts: 0,
            createdAt: now,
            updatedAt: now,
        };

        await unifiedDb.enqueueMutation(record);
        await this.notify(input.userId);

        const online = typeof navigator === "undefined" ? true : navigator.onLine !== false;
        const token = input.token || this.currentToken;
        if (online && token) {
            const res = await this.flush(input.userId, token);
            return {
                queued: true,
                syncedImmediately: res.appliedCount > 0 && res.failedCount === 0,
                mutation: record,
            };
        }

        return {
            queued: true,
            syncedImmediately: false,
            mutation: record,
        };
    }

    async flush(
        userId: string,
        token: string,
        options: { includeFailed?: boolean } = {}
    ): Promise<{ appliedCount: number; failedCount: number }> {
        if (this.isFlushing) {
            return { appliedCount: 0, failedCount: 0 };
        }
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
            return { appliedCount: 0, failedCount: 0 };
        }

        const all = await unifiedDb.listMutations(userId);
        const batch = all.filter((m) =>
            options.includeFailed
                ? m.status === "PENDING" || m.status === "FAILED"
                : m.status === "PENDING"
        );
        if (batch.length === 0) {
            return { appliedCount: 0, failedCount: 0 };
        }

        this.isFlushing = true;
        this.lastError = null;
        await this.notify(userId);

        let appliedCount = 0;
        let failedCount = 0;

        try {
            for (const m of batch) {
                await unifiedDb.updateMutationStatus(m.mutationId, "SYNCING", null, true);
            }
            await this.notify(userId);

            const res = await portalFetch<{
                results: Array<{
                    mutationId: string;
                    status: "APPLIED" | "ALREADY_APPLIED" | "FAILED";
                    error?: string;
                }>;
            }>(ENDPOINTS.PORTAL_SYNC(), {
                method: "POST",
                token,
                body: JSON.stringify({
                    mutations: batch.map((m) => ({
                        mutationId: m.mutationId,
                        action: m.action,
                        payload: m.payload,
                        campusId: m.campusId || undefined,
                        activeClassId: m.activeClassId || undefined,
                        clientCreatedAt: m.createdAt,
                    })),
                }),
            });

            const resultMap = new Map(
                (res?.results || []).map((r) => [r.mutationId, r])
            );

            for (const m of batch) {
                const outcome = resultMap.get(m.mutationId);
                if (!outcome) {
                    await unifiedDb.updateMutationStatus(
                        m.mutationId,
                        "PENDING",
                        "No acknowledgement returned from sync server",
                        false
                    );
                    continue;
                }
                if (outcome.status === "APPLIED" || outcome.status === "ALREADY_APPLIED") {
                    await unifiedDb.removeMutation(m.mutationId);
                    appliedCount += 1;
                } else {
                    await unifiedDb.updateMutationStatus(
                        m.mutationId,
                        "FAILED",
                        outcome.error || "Sync rejected by server",
                        false
                    );
                    failedCount += 1;
                }
            }

            this.lastSyncedAt = Date.now();
        } catch (err: any) {
            this.lastError = err?.message || "Sync interrupted";
            // Restore SYNCING items cleanly back to PENDING so automatic reconnect retries later
            for (const m of batch) {
                await unifiedDb.updateMutationStatus(m.mutationId, "PENDING", null, false);
            }
        } finally {
            this.isFlushing = false;
            await this.notify(userId);
        }

        return { appliedCount, failedCount };
    }

    async discardMutation(mutationId: string, userId?: string): Promise<void> {
        await unifiedDb.removeMutation(mutationId);
        await this.notify(userId || this.currentUserId || undefined);
    }

    async retryAllFailed(userId: string, token: string): Promise<{ appliedCount: number; failedCount: number }> {
        return this.flush(userId, token, { includeFailed: true });
    }
}

export const uniportSyncEngine = new UniPortSyncEngine();

