import { describe, expect, it } from "vitest";
import {
    compareSemver,
    estimateEtaSeconds,
    formatByteSize,
    formatEtaDuration,
    formatTransferSpeed,
    smoothTransferSpeed,
} from "./updateUtils";

describe("updateUtils", () => {
    it("compares semantic versions accurately", () => {
        expect(compareSemver("0.1.9", "0.1.7")).toBe(1);
        expect(compareSemver("0.2.0", "0.1.9")).toBe(1);
        expect(compareSemver("0.1.1", "0.1.1")).toBe(0);
        expect(compareSemver("0.1.0", "0.1.1")).toBe(-1);
    });

    it("formats byte sizes, transfer speeds, and ETA cleanly like OMR UX", () => {
        expect(formatByteSize(15_938_355)).toBe("15.2 MB");
        expect(formatByteSize(10_485_760)).toBe("10.0 MB");
        expect(formatByteSize(512 * 1024)).toBe("512 KB");

        expect(formatTransferSpeed(826 * 1024)).toBe("826 KB/s");
        expect(formatTransferSpeed(2.5 * 1024 * 1024)).toBe("2.50 MB/s");
        expect(formatTransferSpeed(0)).toBe("");

        expect(formatEtaDuration(6)).toBe("~6s left");
        expect(formatEtaDuration(95)).toBe("~1m 35s left");
        expect(formatEtaDuration(0)).toBe("");
    });

    it("smooths transfer speed EMA and computes remaining ETA accurately", () => {
        const smoothed = smoothTransferSpeed(800_000, 1_000_000, 0.35);
        expect(smoothed).toBe(870_000);
        expect(estimateEtaSeconds(10 * 1024 * 1024, 15.2 * 1024 * 1024, 826 * 1024)).toBe(6);
        expect(estimateEtaSeconds(15 * 1024 * 1024, 15 * 1024 * 1024, 826 * 1024)).toBe(0);
    });
});

