import { ENDPOINTS } from "./config";
import { portalFetch } from "./portalApi";
import {
    emitVaultReconcile,
    registerTempIdResolution,
    replaceTempIdsDeep,
    resolveTempId,
} from "./portalQueryStore";
import {
    resolvePresignEndpointForBlobAction,
    uploadStagedBlobViaPresign,
} from "./offlineFiles";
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
    clientTempId?: string | null;
    dependsOnMutationId?: string | null;
    attachmentBlobIds?: string[];
    snapshotPatches?: Array<{ scope: string; key: string }>;
}

type SyncListener = (snapshot: SyncStatusSnapshot) => void;
type SyncCompleteListener = (result: { appliedCount: number; failedCount: number }) => void;

class UniPortSyncEngine {
    private listeners = new Set<SyncListener>();
    private completeListeners = new Set<SyncCompleteListener>();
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

    subscribeComplete(listener: SyncCompleteListener): () => void {
        this.completeListeners.add(listener);
        return () => {
            this.completeListeners.delete(listener);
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
            clientTempId: input.clientTempId ?? null,
            dependsOnMutationId: input.dependsOnMutationId ?? null,
            attachmentBlobIds: input.attachmentBlobIds,
            snapshotPatches: input.snapshotPatches,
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

    private async prepareBlobUploadsForBatch(
        batch: OfflineMutationRecord[],
        token: string
    ): Promise<{
        readyBatch: OfflineMutationRecord[];
        uploadFailedIds: Set<string>;
    }> {
        const readyBatch: OfflineMutationRecord[] = [];
        const uploadFailedIds = new Set<string>();
        const uploadedBlobResults = new Map<
            string,
            { storagePath: string; fileName: string; fileType: string; fileSize: number }
        >();

        for (const item of batch) {
            const blobIds = item.attachmentBlobIds || [];
            if (blobIds.length === 0) {
                readyBatch.push(item);
                continue;
            }

            const presignMeta = resolvePresignEndpointForBlobAction(item.action);
            if (!presignMeta) {
                readyBatch.push(item);
                continue;
            }

            try {
                const resolvedPayload = { ...item.payload };
                if (Array.isArray(resolvedPayload.notes)) {
                    const nextNotes: any[] = [];
                    for (const f of resolvedPayload.notes) {
                        if (f?.stagedBlobId && !f?.storagePath) {
                            let uploaded = uploadedBlobResults.get(f.stagedBlobId);
                            if (!uploaded) {
                                uploaded = await uploadStagedBlobViaPresign({
                                    blobId: f.stagedBlobId,
                                    context: presignMeta.context,
                                    presignUrl: presignMeta.url,
                                    token,
                                    campusId: item.campusId,
                                    route: presignMeta.route,
                                });
                                uploadedBlobResults.set(f.stagedBlobId, uploaded);
                            }
                            nextNotes.push({
                                title: f.title,
                                description: f.description,
                                storagePath: uploaded.storagePath,
                                fileUrl: uploaded.storagePath,
                                fileName: uploaded.fileName,
                                mimeType: uploaded.fileType,
                                fileType: uploaded.fileType,
                                fileSize: uploaded.fileSize,
                            });
                        } else {
                            nextNotes.push(f);
                        }
                    }
                    resolvedPayload.notes = nextNotes;
                } else if (resolvedPayload.stagedBlobId && !resolvedPayload.fileUrl) {
                    const bid = String(resolvedPayload.stagedBlobId);
                    let uploaded = uploadedBlobResults.get(bid);
                    if (!uploaded) {
                        uploaded = await uploadStagedBlobViaPresign({
                            blobId: bid,
                            context: presignMeta.context,
                            presignUrl: presignMeta.url,
                            token,
                            campusId: item.campusId,
                            route: presignMeta.route,
                        });
                        uploadedBlobResults.set(bid, uploaded);
                    }
                    resolvedPayload.fileUrl = uploaded.storagePath;
                    resolvedPayload.fileName = uploaded.fileName;
                    resolvedPayload.fileType = uploaded.fileType;
                    resolvedPayload.fileSize = uploaded.fileSize;
                    if (
                        item.action === "ANNOUNCEMENT_CREATE" ||
                        item.action === "DIRECTOR_ANNOUNCEMENT_CREATE"
                    ) {
                        resolvedPayload.attachment = {
                            storagePath: uploaded.storagePath,
                            fileUrl: uploaded.storagePath,
                            fileName: uploaded.fileName,
                            fileSize: uploaded.fileSize,
                            mimeType: uploaded.fileType,
                        };
                    }
                }

                const updatedItem: OfflineMutationRecord = {
                    ...item,
                    payload: resolvedPayload,
                };
                await unifiedDb.enqueueMutation(updatedItem);
                readyBatch.push(updatedItem);
            } catch (uploadErr: any) {
                uploadFailedIds.add(item.mutationId);
                await unifiedDb.updateMutationStatus(
                    item.mutationId,
                    "PENDING",
                    uploadErr?.message || "Attachment upload deferred until stable connection",
                    true
                );
            }
        }

        return { readyBatch, uploadFailedIds };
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
        const failedParentIds = new Set(
            all.filter((m) => m.status === "FAILED").map((m) => m.mutationId)
        );

        const candidateBatch = all.filter((m) => {
            if (!options.includeFailed && m.dependsOnMutationId && failedParentIds.has(m.dependsOnMutationId)) {
                return false;
            }
            return options.includeFailed
                ? m.status === "PENDING" || m.status === "FAILED"
                : m.status === "PENDING";
        });
        if (candidateBatch.length === 0) {
            return { appliedCount: 0, failedCount: 0 };
        }

        this.isFlushing = true;
        this.lastError = null;
        await this.notify(userId);

        let appliedCount = 0;
        let failedCount = 0;
        let processedBatch: OfflineMutationRecord[] = [];

        try {
            const { readyBatch } = await this.prepareBlobUploadsForBatch(candidateBatch, token);
            processedBatch = readyBatch;

            if (readyBatch.length === 0) {
                return { appliedCount: 0, failedCount: 0 };
            }

            const localReplacements = new Map<string, string>();
            for (const m of readyBatch) {
                await unifiedDb.updateMutationStatus(m.mutationId, "SYNCING", null, true);
                if (m.clientTempId) {
                    const resolved = resolveTempId(m.clientTempId);
                    if (resolved && resolved !== m.clientTempId) {
                        localReplacements.set(m.clientTempId, resolved);
                    }
                }
            }
            await this.notify(userId);

            const res = await portalFetch<{
                results: Array<{
                    mutationId: string;
                    status: "APPLIED" | "ALREADY_APPLIED" | "FAILED";
                    error?: string;
                    result?: any;
                }>;
            }>(ENDPOINTS.PORTAL_SYNC(), {
                method: "POST",
                token,
                body: JSON.stringify({
                    mutations: readyBatch.map((m) => ({
                        mutationId: m.mutationId,
                        action: m.action,
                        payload:
                            localReplacements.size > 0
                                ? replaceTempIdsDeep(m.payload, localReplacements)
                                : m.payload,
                        campusId: m.campusId || undefined,
                        activeClassId: m.activeClassId || undefined,
                        clientCreatedAt: m.createdAt,
                        clientTempId: m.clientTempId || undefined,
                    })),
                }),
            });

            const resultMap = new Map(
                (res?.results || []).map((r) => [r.mutationId, r])
            );

            for (const m of readyBatch) {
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
                    const canonicalId = outcome.result?.id;
                    if (m.clientTempId && typeof canonicalId === "string" && canonicalId) {
                        registerTempIdResolution(m.clientTempId, canonicalId);
                    }
                    if (m.attachmentBlobIds && m.attachmentBlobIds.length > 0) {
                        for (const bid of m.attachmentBlobIds) {
                            await unifiedDb.deleteBlob(bid).catch(() => {});
                        }
                    }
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
            if (err?.code === "ACCOUNT_TERMINATED") {
                this.lastError = err?.message || "Account terminated";
                return { appliedCount, failedCount };
            }
            this.lastError = err?.message || "Sync interrupted";
            for (const m of processedBatch) {
                await unifiedDb.updateMutationStatus(m.mutationId, "PENDING", null, false);
            }
        } finally {
            this.isFlushing = false;
            await this.notify(userId);
        }

        if (appliedCount > 0) {
            emitVaultReconcile("outbox_flushed");
            this.completeListeners.forEach((cb) => {
                try {
                    cb({ appliedCount, failedCount });
                } catch {
                    // Ignore listener errors
                }
            });
        }

        return { appliedCount, failedCount };
    }

    async discardMutation(mutationId: string, userId?: string): Promise<void> {
        const list = await unifiedDb.listMutations(userId || this.currentUserId || undefined);
        const target = list.find((m) => m.mutationId === mutationId);
        if (target?.attachmentBlobIds?.length) {
            for (const bid of target.attachmentBlobIds) {
                await unifiedDb.deleteBlob(bid).catch(() => {});
            }
        }
        await unifiedDb.removeMutation(mutationId);
        await this.notify(userId || this.currentUserId || undefined);
        emitVaultReconcile("mutation_discarded");
    }

    async retryAllFailed(userId: string, token: string): Promise<{ appliedCount: number; failedCount: number }> {
        return this.flush(userId, token, { includeFailed: true });
    }
}

export const uniportSyncEngine = new UniPortSyncEngine();

