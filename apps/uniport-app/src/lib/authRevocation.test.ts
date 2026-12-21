import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    getActivePortalSession,
    getRememberedCredentials,
    isOfflineAuthExpired,
    listSavedPortalAccounts,
    savePortalSession,
    saveRememberedCredentials,
    scrubSavedAccountPassword,
    upsertSavedAccountFromSession,
    wipeRevokedUserWorkspace,
    type PortalSessionState,
} from "./auth";
import { portalFetch, subscribeAccountRevoked } from "./portalApi";
import { commitVaultSnapshot, readVaultEntrySync } from "./portalQueryStore";
import { unifiedDb } from "./unifiedDb";

function installMemoryStorage() {
    const store = new Map<string, string>();
    const localStorageMock = {
        getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
        setItem: (k: string, v: string) => {
            store.set(k, String(v));
        },
        removeItem: (k: string) => {
            store.delete(k);
        },
        clear: () => store.clear(),
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() {
            return store.size;
        },
    };
    (globalThis as any).window = {
        addEventListener: () => {},
        localStorage: localStorageMock,
    };
    (globalThis as any).localStorage = localStorageMock;
    Object.defineProperty(globalThis, "navigator", {
        value: { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", onLine: true },
        configurable: true,
    });
    return store;
}

function makeTeacherSession(userId: string, email: string, maxDays = 0): PortalSessionState {
    const now = Date.now();
    return {
        token: `tok_${userId}`,
        activeCampusId: "sch_1",
        activeClassId: null,
        signedInAt: now,
        lastOnlineVerifiedAt: now,
        user: {
            id: userId,
            name: `Teacher ${userId}`,
            email,
            role: "TEACHER",
            schoolId: "sch_1",
            groupId: null,
        },
        school: {
            schoolId: "sch_1",
            schoolName: "Demo Academy",
            subdomain: "demo",
            themePrimary: "#141f52",
            themeSecondary: "#c8a84b",
            offlineAuthMaxDays: maxDays,
        },
    };
}

describe("UniPort Personnel Revocation & Offline Heartbeat", () => {
    beforeEach(() => {
        installMemoryStorage();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        delete (globalThis as any).window;
        delete (globalThis as any).localStorage;
    });

    it("enforces offlineAuthMaxDays heartbeat expiration cleanly", () => {
        const now = Date.UTC(2026, 11, 20, 12, 0, 0);
        const unlimited = {
            ...makeTeacherSession("u1", "u1@demo.test", 0),
            lastOnlineVerifiedAt: now - 45 * 24 * 60 * 60 * 1000,
        };
        expect(isOfflineAuthExpired(unlimited, now)).toBe(false);

        const withinLimit = {
            ...makeTeacherSession("u1", "u1@demo.test", 7),
            lastOnlineVerifiedAt: now - 6 * 24 * 60 * 60 * 1000,
        };
        expect(isOfflineAuthExpired(withinLimit, now)).toBe(false);

        const expired = {
            ...makeTeacherSession("u1", "u1@demo.test", 7),
            lastOnlineVerifiedAt: now - 8 * 24 * 60 * 60 * 1000,
        };
        expect(isOfflineAuthExpired(expired, now)).toBe(true);
    });

    it("emits subscribeAccountRevoked on 401 ACCOUNT_TERMINATED & SESSION_REVOKED for authenticated requests", async () => {
        const events: Array<{ code: string; message: string }> = [];
        const unsub = subscribeAccountRevoked((evt) => events.push(evt));

        vi.stubGlobal(
            "fetch",
            vi
                .fn()
                .mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            code: "ACCOUNT_TERMINATED",
                            error: "Terminated by HR",
                        }),
                        { status: 401, headers: { "Content-Type": "application/json" } }
                    )
                )
                .mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            code: "SESSION_REVOKED",
                            error: "Forced sign-out triggered",
                        }),
                        { status: 401, headers: { "Content-Type": "application/json" } }
                    )
                )
                .mockResolvedValueOnce(
                    new Response(
                        JSON.stringify({
                            code: "ACCOUNT_TERMINATED",
                            error: "Login blocked",
                        }),
                        { status: 403, headers: { "Content-Type": "application/json" } }
                    )
                )
        );

        await expect(
            portalFetch("https://demo.schmgtportal.com/api/portal/sync/digest", {
                token: "active_jwt",
            })
        ).rejects.toThrow("Terminated by HR");

        await expect(
            portalFetch("https://demo.schmgtportal.com/api/portal/teacher/bootstrap", {
                token: "active_jwt",
            })
        ).rejects.toThrow("Forced sign-out triggered");

        // Unauthenticated login attempt should NOT trigger active-session kickout listener
        await expect(
            portalFetch("https://demo.schmgtportal.com/api/portal/auth", {
                method: "POST",
                body: JSON.stringify({}),
            })
        ).rejects.toThrow("Login blocked");

        expect(events).toEqual([
            { code: "ACCOUNT_TERMINATED", message: "Terminated by HR" },
            { code: "SESSION_REVOKED", message: "Forced sign-out triggered" },
        ]);
        unsub();
    });

    it("wipes revoked user snapshots, mutations, and saved creds while preserving co-tenant accounts", async () => {
        const sess1 = makeTeacherSession("user_tch_1", "one@demo.test");
        const sess2 = makeTeacherSession("user_tch_2", "two@demo.test");

        await savePortalSession(sess1);
        await upsertSavedAccountFromSession(sess1, "one@demo.test", "Secret1!");
        await upsertSavedAccountFromSession(sess2, "two@demo.test", "Secret2!");
        await saveRememberedCredentials("demo", "one@demo.test", "Secret1!");

        await commitVaultSnapshot("teacher:user_tch_1:sch_1", "bootstrap", { owner: "user1" });
        await commitVaultSnapshot("teacher:user_tch_2:sch_1", "bootstrap", { owner: "user2" });

        await unifiedDb.enqueueMutation({
            mutationId: "mut_1",
            userId: "user_tch_1",
            role: "TEACHER",
            action: "SAVE_SCORES",
            payload: {},
            status: "PENDING",
            attempts: 0,
            createdAt: 1,
            updatedAt: 1,
        });
        await unifiedDb.enqueueMutation({
            mutationId: "mut_2",
            userId: "user_tch_2",
            role: "TEACHER",
            action: "SAVE_SCORES",
            payload: {},
            status: "PENDING",
            attempts: 0,
            createdAt: 2,
            updatedAt: 2,
        });

        const { remainingSavedAccounts } = await wipeRevokedUserWorkspace({
            userId: "user_tch_1",
            schoolId: "sch_1",
            subdomain: "demo",
            identifier: "one@demo.test",
            role: "TEACHER",
        });

        expect(await getActivePortalSession()).toBeNull();
        expect(remainingSavedAccounts.map((a) => a.userId)).toEqual(["user_tch_2"]);
        expect(await getRememberedCredentials("demo")).toBeNull();
        expect(readVaultEntrySync("teacher:user_tch_1:sch_1", "bootstrap")).toBeNull();
        expect(await unifiedDb.getSnapshot("teacher:user_tch_1:sch_1:bootstrap")).toBeNull();
        expect(await unifiedDb.listMutations("user_tch_1")).toHaveLength(0);

        // Second user's local offline data remains intact
        expect(readVaultEntrySync("teacher:user_tch_2:sch_1", "bootstrap")?.data).toEqual({
            owner: "user2",
        });
        expect((await unifiedDb.listMutations("user_tch_2")).map((m) => m.mutationId)).toEqual([
            "mut_2",
        ]);
    });

    it("scrubs saved passwords on suspension without erasing user switcher tile", async () => {
        const sess1 = makeTeacherSession("user_susp_1", "susp@demo.test");
        await upsertSavedAccountFromSession(sess1, "susp@demo.test", "MyPass123!");
        await saveRememberedCredentials("demo", "susp@demo.test", "MyPass123!");

        const updated = await scrubSavedAccountPassword({
            userId: "user_susp_1",
            subdomain: "demo",
            identifier: "susp@demo.test",
            removeSavedEntry: false,
        });

        expect(updated).toHaveLength(1);
        expect(await listSavedPortalAccounts()).toHaveLength(1);
        expect(updated[0].rememberedPassword).toBeUndefined();
        expect(updated[0].lastSession).toBeUndefined();
        const creds = await getRememberedCredentials("demo");
        expect(creds?.identifier).toBe("susp@demo.test");
        expect(creds?.password).toBeUndefined();
    });
});
