import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    detectVisitorPlatform,
    RECOMMENDED_PLATFORM_LABEL,
} from "./uniport-platform-detect";

describe("detectVisitorPlatform", () => {
    it("detects Android user agents", () => {
        const ua =
            "Mozilla/5.0 (Linux; Android 13; SM-A145F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
        assert.equal(detectVisitorPlatform(ua), "android");
    });

    it("detects Windows 64-bit user agents", () => {
        const ua =
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36";
        assert.equal(detectVisitorPlatform(ua), "x64");
    });

    it("detects legacy 32-bit Windows user agents", () => {
        const ua =
            "Mozilla/5.0 (Windows NT 6.1; Win32; i686) AppleWebKit/537.36 Chrome/109.0.0.0 Safari/537.36";
        assert.equal(detectVisitorPlatform(ua), "x86");
    });

    it("honors Client Hints bitness=32 on frozen Windows UAs", () => {
        const ua =
            "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36";
        assert.equal(
            detectVisitorPlatform(ua, { platform: "Windows", bitness: "32" }),
            "x86"
        );
    });

    it("returns other for macOS, iOS, or empty crawlers", () => {
        const macUa =
            "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15";
        assert.equal(detectVisitorPlatform(macUa), "other");
        assert.equal(detectVisitorPlatform(""), "other");
        assert.ok(RECOMMENDED_PLATFORM_LABEL.other.includes("64-bit"));
    });
});

