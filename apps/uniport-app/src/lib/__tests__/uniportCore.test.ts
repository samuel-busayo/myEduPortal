import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    getStoredAuth,
    getStudentEcosystem,
    loginUnifiedPortal,
    logoutPortalSession,
    normalizeSubdomainInput,
    requestPortalPasswordReset,
    savePortalSession,
    setStudentEcosystem,
    wipeLocalWorkspaceOnTenantPurge,
    type PortalSessionState,
} from "../auth";
import { ENDPOINTS, resolvePortalAssetUrl } from "../config";
import { uniportSyncEngine } from "../offlineSync";
import { portalFetch, subscribeTenantPurged } from "../portalApi";
import {
    commitVaultSnapshot,
    getScopedUiDraft,
    readVaultEntrySync,
    setScopedUiDraft,
} from "../portalQueryStore";
import {
    clearPortalCacheForScope,
    readPortalCache,
    writePortalCache,
} from "../portalCache";
import {
    applyRoleEcosystemOrientation,
    resolveTargetOrientation,
} from "../runtimePlatform";
import { applyThemeMode, readSavedThemeMode } from "../theme";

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

describe("SchMgt UniPort Core Ecosystem", () => {
    beforeEach(() => {
        installMemoryStorage();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        delete (globalThis as any).window;
        delete (globalThis as any).localStorage;
    });

    it("normalizes school codes and resolves branding asset URLs safely", () => {
        expect(normalizeSubdomainInput("itgen")).toBe("itgen");
        expect(normalizeSubdomainInput("https://itgen.schmgtportal.com/login")).toBe("itgen");
        expect(normalizeSubdomainInput("http://royal.localhost:3000/student")).toBe("royal");

        expect(resolvePortalAssetUrl("/api/assets/logos/abc")).toContain("/api/assets/logos/abc");
        expect(resolvePortalAssetUrl("https://itgen.schmgtportal.app/logo.png")).toBe(
            "https://itgen.schmgtportal.com/logo.png"
        );
    });

    it("keeps Student Ecosystem persistence isolated per user and surviving explicit logout", async () => {
        const studentA: PortalSessionState = {
            token: "tok-a",
            user: {
                id: "stu-a",
                name: "Student A",
                email: "a@itgen.edu.ng",
                role: "STUDENT",
                schoolId: "sch-1",
                groupId: null,
            },
            school: {
                schoolId: "sch-1",
                schoolName: "ITGen School",
                subdomain: "itgen",
                themePrimary: "#1e3a5f",
                themeSecondary: "#c8a84b",
            },
            activeCampusId: "sch-1",
            activeClassId: null,
            signedInAt: Date.now(),
        };

        await savePortalSession(studentA);
        expect(await getStudentEcosystem("stu-a")).toBe("PORTAL");

        await setStudentEcosystem("stu-a", "EXAM_ROOM");
        expect(await getStudentEcosystem("stu-a")).toBe("EXAM_ROOM");
        expect(await getStudentEcosystem("stu-b")).toBe("PORTAL");

        // Explicit logout clears session but MUST preserve student ecosystem choice
        await logoutPortalSession();
        expect(await getStudentEcosystem("stu-a")).toBe("EXAM_ROOM");

        // Returning to portal resets explicitly until switched again
        await setStudentEcosystem("stu-a", "PORTAL");
        expect(await getStudentEcosystem("stu-a")).toBe("PORTAL");
    });

    it("keeps Desktop in Landscape across both ecosystems and toggles Android Portrait <-> Landscape", () => {
        // Desktop runtime (Windows UA, no SchMgtNative)
        expect(resolveTargetOrientation("STUDENT", "PORTAL")).toBe("landscape");
        expect(resolveTargetOrientation("STUDENT", "EXAM_ROOM")).toBe("landscape");
        expect(resolveTargetOrientation("ADMIN", "PORTAL")).toBe("landscape");

        // Simulate Android runtime with SchMgtNative bridge
        const orientationSpy = vi.fn();
        (globalThis as any).window.SchMgtNative = {
            setScreenOrientation: orientationSpy,
        };
        Object.defineProperty(globalThis, "navigator", {
            value: { userAgent: "Mozilla/5.0 (Linux; Android 14)", onLine: true },
            configurable: true,
        });

        expect(resolveTargetOrientation("STUDENT", "PORTAL")).toBe("portrait");
        expect(resolveTargetOrientation("TEACHER", "PORTAL")).toBe("portrait");
        expect(resolveTargetOrientation("STUDENT", "EXAM_ROOM")).toBe("landscape");

        applyRoleEcosystemOrientation("STUDENT", "EXAM_ROOM");
        applyRoleEcosystemOrientation("STUDENT", "PORTAL");
        expect(orientationSpy).toHaveBeenNthCalledWith(1, "landscape");
        expect(orientationSpy).toHaveBeenNthCalledWith(2, "portrait");
    });

    it("queues offline staff mutations FIFO and auto-syncs cleanly when connectivity returns", async () => {
        Object.defineProperty(globalThis, "navigator", {
            value: { userAgent: "Windows", onLine: false },
            configurable: true,
        });

        await uniportSyncEngine.enqueueAndMaybeSync({
            userId: "teach-1",
            role: "TEACHER",
            campusId: "sch-1",
            activeClassId: "ct-1",
            action: "SCORE_BULK_SAVE",
            label: "Save Math Scores",
            payload: { subjectId: "sub-1", termId: "t-1", sessionId: "s-1", entries: [] },
        });
        await uniportSyncEngine.enqueueAndMaybeSync({
            userId: "teach-1",
            role: "TEACHER",
            campusId: "sch-1",
            activeClassId: "ct-1",
            action: "STUDENT_REPORT_DATA_UPSERT",
            label: "Save Report Sheet",
            payload: { studentId: "st-1", termId: "t-1", sessionId: "s-1", data: {} },
        });

        const queued = await uniportSyncEngine.getStatus("teach-1");
        expect(queued.pendingCount).toBe(2);
        expect(queued.items.map((i) => i.action)).toEqual([
            "SCORE_BULK_SAVE",
            "STUDENT_REPORT_DATA_UPSERT",
        ]);

        // Reconnect online and verify FIFO replay
        Object.defineProperty(globalThis, "navigator", {
            value: { userAgent: "Windows", onLine: true },
            configurable: true,
        });

        const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
            const parsed = JSON.parse(String(init.body || "{}"));
            return new Response(
                JSON.stringify({
                    results: (parsed.mutations || []).map((m: any) => ({
                        mutationId: m.mutationId,
                        status: "APPLIED",
                    })),
                }),
                { status: 200, headers: { "Content-Type": "application/json" } }
            );
        });
        vi.stubGlobal("fetch", fetchMock);

        const outcome = await uniportSyncEngine.flush("teach-1", "jwt-token");
        expect(outcome.appliedCount).toBe(2);
        expect(outcome.failedCount).toBe(0);

        const after = await uniportSyncEngine.getStatus("teach-1");
        expect(after.pendingCount).toBe(0);
        expect(fetchMock).toHaveBeenCalledWith(ENDPOINTS.PORTAL_SYNC(), expect.any(Object));
    });

    it("isolates portalCache by scope and deduplicates concurrent identical GET fetches", async () => {
        writePortalCache("student:u1", "bootstrap", { name: "Ada" });
        writePortalCache("student:u2", "bootstrap", { name: "Bola" });

        expect(readPortalCache<any>("student:u1", "bootstrap")?.data.name).toBe("Ada");
        clearPortalCacheForScope("student:u1");
        expect(readPortalCache("student:u1", "bootstrap")).toBeNull();
        expect(readPortalCache<any>("student:u2", "bootstrap")?.data.name).toBe("Bola");

        let calls = 0;
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => {
                calls += 1;
                return new Response(JSON.stringify({ ok: true }), { status: 200 });
            })
        );

        const [a, b] = await Promise.all([
            portalFetch("https://schmgtportal.com/api/test", { token: "t1" }),
            portalFetch("https://schmgtportal.com/api/test", { token: "t1" }),
        ]);
        expect(a.ok).toBe(true);
        expect(b.ok).toBe(true);
        expect(calls).toBe(1);

        await Promise.all([
            portalFetch("https://schmgtportal.com/api/test", {
                method: "POST",
                token: "t1",
                body: JSON.stringify({ x: 1 }),
            }),
            portalFetch("https://schmgtportal.com/api/test", {
                method: "POST",
                token: "t1",
                body: JSON.stringify({ x: 2 }),
            }),
        ]);
        expect(calls).toBe(3);
    });

    it("supports Light and merged Neon Dark modes with legacy dark/neon migration", () => {
        const classes = new Set<string>();
        (globalThis as any).document = {
            documentElement: {
                dataset: {},
                classList: {
                    toggle: (name: string, force?: boolean) => {
                        if (force) classes.add(name);
                        else classes.delete(name);
                    },
                },
            },
        };

        applyThemeMode("light");
        expect(readSavedThemeMode()).toBe("light");
        expect(classes.has("dark")).toBe(false);
        expect(classes.has("neon")).toBe(false);

        applyThemeMode("neon-dark");
        expect(readSavedThemeMode()).toBe("neon-dark");
        expect(classes.has("dark")).toBe(true);
        expect(classes.has("neon")).toBe(true);

        // Legacy stored values migrate seamlessly to unified Neon Dark
        (globalThis as any).localStorage.setItem("uniport_theme_mode_v1", "dark");
        expect(readSavedThemeMode()).toBe("neon-dark");
        (globalThis as any).localStorage.setItem("uniport_theme_mode_v1", "neon");
        expect(readSavedThemeMode()).toBe("neon-dark");

        delete (globalThis as any).document;
    });

    it("sends canonical X-Portal-Campus-Id header, normalizes student auth, and exposes reset endpoints", async () => {
        const captured: Array<{ url: string; headers: Headers; body?: string }> = [];
        vi.stubGlobal(
            "fetch",
            vi.fn(async (url: string, init?: RequestInit) => {
                captured.push({
                    url,
                    headers: new Headers(init?.headers || {}),
                    body: init?.body ? String(init.body) : undefined,
                });
                if (url === ENDPOINTS.PORTAL_AUTH()) {
                    return new Response(
                        JSON.stringify({
                            token: "jwt-stu",
                            user: {
                                id: "user-123",
                                name: "Ada Student",
                                email: "ada@itgen.edu.ng",
                                role: "STUDENT",
                                schoolId: "camp-1",
                                groupId: "grp-1",
                                schoolName: "ITGEN Solutions Global",
                                subdomain: "itgen",
                                studentProfile: {
                                    id: "stu-prof-999",
                                    admissionNumber: "STD/26/0009",
                                    classId: "cls-1",
                                    class: "JSS 1 Gold",
                                },
                            },
                        }),
                        { status: 200 }
                    );
                }
                return new Response(
                    JSON.stringify({ success: true, message: "Reset link sent" }),
                    { status: 200 }
                );
            })
        );

        await portalFetch(ENDPOINTS.ADMIN_BOOTSTRAP("camp-1"), {
            token: "tok-admin",
            campusId: "camp-1",
            activeClassId: "ct-9",
        });

        expect(captured[0].headers.get("X-Portal-Campus-Id")).toBe("camp-1");
        expect(captured[0].headers.get("X-Campus-Id")).toBeNull();
        expect(captured[0].headers.get("X-Active-Class-Id")).toBe("ct-9");

        const session = await loginUnifiedPortal({
            subdomain: "itgen",
            identifier: "STD/26/0009",
            password: "secret",
        });
        expect(session.school.schoolName).toBe("ITGEN Solutions Global");
        expect(session.user.studentProfileId).toBe("stu-prof-999");

        const cbtAuth = await getStoredAuth();
        expect(cbtAuth?.student.id).toBe("stu-prof-999");
        expect(cbtAuth?.student.classId).toBe("cls-1");

        expect(ENDPOINTS.exams).toBe("https://my-edu-portal-api.onrender.com/api/cbt/exams");
        expect(ENDPOINTS.studentHistory("stu-prof-999")).toBe(
            "https://my-edu-portal-api.onrender.com/api/cbt/students/stu-prof-999/history"
        );
        expect(ENDPOINTS.FORGOT_PASSWORD()).toBe(
            "https://schmgtportal.com/api/portal/forgot-password"
        );

        const resetRes = await requestPortalPasswordReset("admin@itgen.edu.ng", "itgen");
        expect(resetRes.success).toBe(true);
        expect(captured.some((c) => c.url === ENDPOINTS.FORGOT_PASSWORD())).toBe(true);
    });

    it("emits TENANT_PURGED on HTTP 410 and wipes local UniPort storage and RAM vault", async () => {
        await commitVaultSnapshot("stu-1", "dashboard", { score: 95 });
        setScopedUiDraft("stu-1", "draft_note", { text: "unsaved" });
        localStorage.setItem("uniport_session_v1", JSON.stringify({ token: "tok" }));
        localStorage.setItem("uniport_offline_queue", "[]");
        localStorage.setItem("unrelated_setting", "keep-me");

        expect(readVaultEntrySync("stu-1", "dashboard")?.data).toEqual({ score: 95 });
        expect(getScopedUiDraft("stu-1", "draft_note")).toEqual({ text: "unsaved" });

        let purgedNotice = "";
        const unsub = subscribeTenantPurged((msg) => {
            purgedNotice = msg;
        });

        vi.stubGlobal(
            "fetch",
            vi.fn(async () =>
                new Response(
                    JSON.stringify({
                        code: "TENANT_PURGED",
                        error: "School workspace permanently purged.",
                    }),
                    { status: 410 }
                )
            )
        );

        await expect(
            portalFetch("/api/portal/student/bootstrap", { token: "tok-stu" })
        ).rejects.toThrow(/purged/i);

        unsub();
        expect(purgedNotice).toContain("purged");

        await wipeLocalWorkspaceOnTenantPurge();

        expect(readVaultEntrySync("stu-1", "dashboard")).toBeNull();
        expect(getScopedUiDraft("stu-1", "draft_note")).toBeUndefined();
        expect(localStorage.getItem("uniport_session_v1")).toBeNull();
        expect(localStorage.getItem("uniport_offline_queue")).toBeNull();
        expect(localStorage.getItem("unrelated_setting")).toBe("keep-me");
    });
});

