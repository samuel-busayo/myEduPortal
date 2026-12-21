import { beforeEach, describe, expect, it } from "vitest";
import {
    beginForegroundLoad,
    endForegroundLoad,
    getLoadingTrackerSnapshot,
    resetLoadingTrackerForTest,
    subscribeLoadingTracker,
    triggerNavigationLoading,
    withForegroundLoad,
} from "./loadingTracker";

describe("loadingTracker", () => {
    beforeEach(() => {
        resetLoadingTrackerForTest();
    });

    it("tracks concurrent foreground loads by reference count", () => {
        expect(getLoadingTrackerSnapshot().activeCount).toBe(0);

        beginForegroundLoad("s1", "Loading Admin Workspace");
        beginForegroundLoad("s2", "Loading Broadsheet");
        expect(getLoadingTrackerSnapshot()).toMatchObject({
            activeCount: 2,
            activeLabel: "Loading Broadsheet",
        });

        endForegroundLoad("s2");
        expect(getLoadingTrackerSnapshot()).toMatchObject({
            activeCount: 1,
            activeLabel: "Loading Admin Workspace",
        });

        endForegroundLoad("s1");
        expect(getLoadingTrackerSnapshot()).toMatchObject({
            activeCount: 0,
            activeLabel: null,
        });
    });

    it("cleans up foreground load even when promise rejects", async () => {
        await expect(
            withForegroundLoad("Loading Script", async () => {
                expect(getLoadingTrackerSnapshot().activeCount).toBe(1);
                throw new Error("boom");
            })
        ).rejects.toThrow("boom");

        expect(getLoadingTrackerSnapshot().activeCount).toBe(0);
    });

    it("notifies subscribers on navigation transitions", () => {
        const seen: number[] = [];
        const unsub = subscribeLoadingTracker((snap) => {
            seen.push(snap.navTick);
        });

        triggerNavigationLoading("Assessment Hub");
        triggerNavigationLoading("Report Cards");
        unsub();

        expect(seen).toEqual([0, 1, 2]);
        expect(getLoadingTrackerSnapshot().navLabel).toBe("Report Cards");
    });
});

