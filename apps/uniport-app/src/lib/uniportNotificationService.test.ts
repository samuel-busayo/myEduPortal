import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PortalSessionState } from "./auth";

const { mockPortalFetch, mockDispatchNotif, mockRequestPerm, kvMemory } = vi.hoisted(() => ({
    mockPortalFetch: vi.fn(),
    mockDispatchNotif: vi.fn().mockResolvedValue(undefined),
    mockRequestPerm: vi.fn().mockResolvedValue(true),
    kvMemory: new Map<string, string>(),
}));

vi.mock("./portalApi", () => ({
    portalFetch: mockPortalFetch,
    emitAccountRevoked: vi.fn(),
}));

vi.mock("./systemNotification", () => ({
    UNIPORT_OPEN_NOTIFICATIONS_EVENT: "uniport:open-notifications",
    dispatchPortalSystemNotification: mockDispatchNotif,
    requestSystemNotificationPermission: mockRequestPerm,
}));

vi.mock("./unifiedDb", () => ({
    unifiedDb: {
        getKv: vi.fn(async (key: string) => kvMemory.get(key) ?? null),
        setKv: vi.fn(async (key: string, val: string) => {
            kvMemory.set(key, val);
        }),
        saveSnapshot: vi.fn(async () => Date.now()),
        getSnapshot: vi.fn(async () => null),
        listMutations: vi.fn(async () => []),
        enqueueMutation: vi.fn(async () => undefined),
        updateMutationStatus: vi.fn(async () => undefined),
        removeMutation: vi.fn(async () => undefined),
    },
}));

vi.mock("./runtimePlatform", () => ({
    isTauriRuntime: () => false,
}));

import {
    configureUniPortNotifications,
    getUniPortNotificationSnapshot,
    markAllUniPortNotificationsRead,
    markUniPortNotificationRead,
    refreshUniPortNotificationsNow,
} from "./uniportNotificationService";

const MOCK_SESSION: PortalSessionState = {
    token: "test_token_123",
    activeCampusId: null,
    activeClassId: null,
    signedInAt: Date.now(),
    user: {
        id: "user_1",
        name: "Test User",
        email: "user@school.test",
        role: "TEACHER",
        schoolId: "sch_1",
        groupId: null,
    },
    school: {
        schoolId: "sch_1",
        schoolName: "Greenfield Academy",
        subdomain: "greenfield",
        themePrimary: "#1d4ed8",
        themeSecondary: "#0ea5e9",
    },
};

describe("uniportNotificationService", () => {
    beforeEach(() => {
        kvMemory.clear();
        mockPortalFetch.mockReset();
        mockDispatchNotif.mockClear();
        mockRequestPerm.mockClear();
    });

    afterEach(async () => {
        await configureUniPortNotifications(null, { isOnline: true });
    });

    it("seeds old historical unread items quietly without flooding, then pushes newly arrived items once", async () => {
        const oldIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        mockPortalFetch.mockResolvedValueOnce({
            notifications: [
                {
                    id: "old_1",
                    source: "SCHOOL_ANNOUNCEMENT",
                    title: "Old Term Memo",
                    body: "Archive",
                    isRead: false,
                    createdAt: oldIso,
                },
            ],
        });

        await configureUniPortNotifications(MOCK_SESSION, { isOnline: true });
        expect(mockDispatchNotif).not.toHaveBeenCalled();
        expect(getUniPortNotificationSnapshot().unreadCount).toBe(1);

        // Next poll receives a new notification -> should push once
        mockPortalFetch.mockResolvedValueOnce({
            notifications: [
                {
                    id: "new_1",
                    source: "ACADEMIC_EVENT",
                    title: "Scores Approved",
                    body: "Mathematics JSS1 scores approved.",
                    routeTab: "scores",
                    isRead: false,
                    createdAt: new Date().toISOString(),
                },
                {
                    id: "old_1",
                    source: "SCHOOL_ANNOUNCEMENT",
                    title: "Old Term Memo",
                    body: "Archive",
                    isRead: false,
                    createdAt: oldIso,
                },
            ],
        });

        await refreshUniPortNotificationsNow(false);
        expect(mockDispatchNotif).toHaveBeenCalledTimes(1);
        expect(mockDispatchNotif).toHaveBeenCalledWith(
            expect.objectContaining({ id: "new_1", title: "Scores Approved" })
        );

        // Repeated poll with same IDs should NOT push duplicates
        mockPortalFetch.mockResolvedValueOnce({
            notifications: [
                {
                    id: "new_1",
                    source: "ACADEMIC_EVENT",
                    title: "Scores Approved",
                    body: "Mathematics JSS1 scores approved.",
                    isRead: false,
                    createdAt: new Date().toISOString(),
                },
            ],
        });
        await refreshUniPortNotificationsNow(false);
        expect(mockDispatchNotif).toHaveBeenCalledTimes(1);
    });

    it("caps burst alerts (>2 new items) to 2 individual pushes plus a batch summary push", async () => {
        kvMemory.set("uniport_notif_seeded_v1:user_1", "1");
        kvMemory.set("uniport_notif_seen_v1:user_1", JSON.stringify([]));

        const now = new Date().toISOString();
        mockPortalFetch.mockResolvedValueOnce({
            notifications: [
                { id: "b1", source: "SCHOOL_ANNOUNCEMENT", title: "N1", body: "B1", isRead: false, createdAt: now },
                { id: "b2", source: "SCHOOL_ANNOUNCEMENT", title: "N2", body: "B2", isRead: false, createdAt: now },
                { id: "b3", source: "SCHOOL_ANNOUNCEMENT", title: "N3", body: "B3", isRead: false, createdAt: now },
                { id: "b4", source: "SCHOOL_ANNOUNCEMENT", title: "N4", body: "B4", isRead: false, createdAt: now },
            ],
        });

        await configureUniPortNotifications(MOCK_SESSION, { isOnline: true });
        expect(mockDispatchNotif).toHaveBeenCalledTimes(3);
        expect(mockDispatchNotif.mock.calls[2][0].body).toContain("2 more new notifications");
    });

    it("persists single and bulk read states locally cleanly", async () => {
        kvMemory.set("uniport_notif_seeded_v1:user_1", "1");
        const now = new Date().toISOString();
        mockPortalFetch.mockResolvedValue({
            notifications: [
                { id: "m1", source: "SCHOOL_ANNOUNCEMENT", title: "T1", body: "B1", isRead: false, createdAt: now },
                { id: "m2", source: "ACADEMIC_EVENT", title: "T2", body: "B2", isRead: false, createdAt: now },
            ],
        });

        await configureUniPortNotifications(MOCK_SESSION, { isOnline: true });
        expect(getUniPortNotificationSnapshot().unreadCount).toBe(2);

        await markUniPortNotificationRead({ id: "m1", source: "SCHOOL_ANNOUNCEMENT" }, MOCK_SESSION);
        expect(getUniPortNotificationSnapshot().unreadCount).toBe(1);

        await markAllUniPortNotificationsRead(MOCK_SESSION);
        expect(getUniPortNotificationSnapshot().unreadCount).toBe(0);
    });
});

