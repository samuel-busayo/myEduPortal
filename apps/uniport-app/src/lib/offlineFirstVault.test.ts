import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockSnapshots, mockBlobs, mockMutations, mockPortalFetch } = vi.hoisted(() => ({
    mockSnapshots: new Map<string, any>(),
    mockBlobs: new Map<string, any>(),
    mockMutations: new Map<string, any>(),
    mockPortalFetch: vi.fn(),
}));

vi.mock("./runtimePlatform", () => ({
    isTauriRuntime: () => false,
}));

vi.mock("./unifiedDb", () => ({
    unifiedDb: {
        init: vi.fn(async () => undefined),
        saveSnapshot: vi.fn(async (key: string, data: any, meta: any = {}) => {
            const now = Date.now();
            mockSnapshots.set(key, { data, updatedAt: now, ...meta });
            return now;
        }),
        getSnapshot: vi.fn(async (key: string) => mockSnapshots.get(key) ?? null),
        touchSnapshotSynced: vi.fn(async () => undefined),
        enqueueMutation: vi.fn(async (rec: any) => {
            mockMutations.set(rec.mutationId, rec);
        }),
        listMutations: vi.fn(async (userId?: string) => {
            const all = Array.from(mockMutations.values());
            return (userId ? all.filter((m) => m.userId === userId) : all).sort(
                (a, b) => a.createdAt - b.createdAt
            );
        }),
        updateMutationStatus: vi.fn(async (id: string, status: string, error: string | null) => {
            const cur = mockMutations.get(id);
            if (cur) {
                cur.status = status;
                cur.error = error;
            }
        }),
        removeMutation: vi.fn(async (id: string) => {
            mockMutations.delete(id);
        }),
        saveBlob: vi.fn(async (rec: any) => {
            mockBlobs.set(rec.blobId, {
                ...rec,
                createdAt: rec.createdAt ?? Date.now(),
                lastAccessedAt: rec.lastAccessedAt ?? Date.now(),
            });
        }),
        getBlob: vi.fn(async (id: string) => mockBlobs.get(id) ?? null),
        deleteBlob: vi.fn(async (id: string) => {
            mockBlobs.delete(id);
        }),
    },
}));

vi.mock("./portalApi", () => ({
    portalFetch: mockPortalFetch,
}));

import { uniportSyncEngine } from "./offlineSync";
import {
    clearVaultMemoryForScope,
    commitVaultSnapshot,
    mutateVaultSnapshot,
    readVaultEntrySync,
    replaceTempIdsDeep,
    subscribeVaultKey,
    subscribeVaultReconcile,
} from "./portalQueryStore";
import { getOrCacheDocumentBlob } from "./offlineFiles";

describe("UniPort Offline-First Vault & Outbox", () => {
    beforeEach(() => {
        mockSnapshots.clear();
        mockBlobs.clear();
        mockMutations.clear();
        mockPortalFetch.mockReset();
        clearVaultMemoryForScope("admin:u1:sch1");
    });

    it("commits optimistic updates to both RAM and SQLite and notifies key subscribers", async () => {
        const events: any[] = [];
        const unsub = subscribeVaultKey("admin:u1:sch1", "bootstrap", (entry) => {
            events.push(entry?.data);
        });

        await commitVaultSnapshot("admin:u1:sch1", "bootstrap", {
            students: [{ id: "s1", firstName: "Ada" }],
        });

        await mutateVaultSnapshot("admin:u1:sch1", "bootstrap", (prev: any) => ({
            ...prev,
            students: [...(prev?.students || []), { id: "s2", firstName: "Chidi" }],
        }));

        const syncHit = readVaultEntrySync<any>("admin:u1:sch1", "bootstrap");
        expect(syncHit?.data?.students).toHaveLength(2);
        expect(mockSnapshots.get("admin:u1:sch1:bootstrap")?.data?.students).toHaveLength(2);
        expect(events).toHaveLength(2);
        unsub();
    });

    it("resolves causal Temp-IDs deep across dependent payloads", () => {
        const replacements = new Map<string, string>([
            ["offline_exam_1", "exam_real_99"],
            ["offline_stu_2", "stu_real_44"],
        ]);
        const patched = replaceTempIdsDeep(
            {
                examId: "offline_exam_1",
                entries: [{ studentId: "offline_stu_2", score: 18 }],
            },
            replacements
        );
        expect(patched).toEqual({
            examId: "exam_real_99",
            entries: [{ studentId: "stu_real_44", score: 18 }],
        });
    });

    it("caches opened files once and serves offline copies without refetching", async () => {
        const fetcher = vi
            .fn()
            .mockResolvedValue(new Blob(["PDF_CONTENT"], { type: "application/pdf" }));

        const first = await getOrCacheDocumentBlob({
            blobId: "enote:note_1",
            scope: "student:u1",
            fileName: "algebra.pdf",
            mimeType: "application/pdf",
            fetcher,
        });
        expect(first.fromCache).toBe(false);
        expect(fetcher).toHaveBeenCalledTimes(1);

        const second = await getOrCacheDocumentBlob({
            blobId: "enote:note_1",
            scope: "student:u1",
            fileName: "algebra.pdf",
            mimeType: "application/pdf",
            fetcher,
        });
        expect(second.fromCache).toBe(true);
        expect(fetcher).toHaveBeenCalledTimes(1);
    });

    it("blocks child dependent mutations until parent succeeds, resolves Temp-IDs, and emits vault reconcile", async () => {
        const reconcileSpy = vi.fn();
        const unsubRec = subscribeVaultReconcile(reconcileSpy);

        // Simulate offline queueing: 1) Create exam (tempId), 2) Save question depending on (1)
        const now = Date.now();
        mockMutations.set("m_parent", {
            mutationId: "m_parent",
            userId: "u1",
            role: "TEACHER",
            campusId: "sch1",
            action: "CBT_CREATE_EXAM",
            payload: { title: "Offline Quiz" },
            status: "FAILED",
            error: "Transient timeout",
            attempts: 1,
            createdAt: now,
            updatedAt: now,
            clientTempId: "offline_exam_7",
        });
        mockMutations.set("m_child", {
            mutationId: "m_child",
            userId: "u1",
            role: "TEACHER",
            campusId: "sch1",
            action: "CBT_SAVE_QUESTION",
            payload: { examId: "offline_exam_7", body: "2+2?" },
            status: "PENDING",
            error: null,
            attempts: 0,
            createdAt: now + 10,
            updatedAt: now + 10,
            dependsOnMutationId: "m_parent",
        });

        // Regular pending flush should skip child while parent is FAILED
        const skippedRes = await uniportSyncEngine.flush("u1", "tok_1");
        expect(skippedRes.appliedCount).toBe(0);
        expect(mockPortalFetch).not.toHaveBeenCalled();

        // Retry with includeFailed: true runs both in order
        mockPortalFetch.mockResolvedValueOnce({
            results: [
                { mutationId: "m_parent", status: "APPLIED", result: { id: "real_exam_7" } },
                { mutationId: "m_child", status: "APPLIED", result: { id: "real_q_1" } },
            ],
        });

        const retryRes = await uniportSyncEngine.retryAllFailed("u1", "tok_1");
        expect(retryRes.appliedCount).toBe(2);
        expect(mockMutations.size).toBe(0);
        expect(reconcileSpy).toHaveBeenCalledTimes(1);
        unsubRec();
    });
});

