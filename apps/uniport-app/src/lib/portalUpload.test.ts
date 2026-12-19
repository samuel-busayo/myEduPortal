import { describe, expect, it } from "vitest";
import { sanitizeClientUploadError } from "./portalUpload";

describe("sanitizeClientUploadError", () => {
    it("redacts Supabase egress quota and plan upgrade messages for large files", () => {
        const raw =
            "Failed to create signed upload URL: Service for this project is restricted due to the following violations: exceed_egress_quota. The project owner must upgrade their plan or remove spend caps to restore service.";

        const sanitized = sanitizeClientUploadError({
            error: new Error(raw),
            fileSizeBytes: 8.39 * 1024 * 1024,
            context: "enote",
        });

        expect(sanitized).not.toMatch(/supabase|exceed_egress_quota|quota|spend cap|upgrade|signed upload/i);
        expect(sanitized).toContain("4 MB");
    });

    it("redacts provider messages cleanly for small <= 4 MB files", () => {
        const sanitized = sanitizeClientUploadError({
            error: new Error("Vercel Blob store suspended or billing 402 error"),
            fileSizeBytes: 1.5 * 1024 * 1024,
            context: "announcement",
        });

        expect(sanitized).not.toMatch(/vercel|blob|billing|402/i);
        expect(sanitized).toContain("attach this file right now");
    });

    it("preserves legitimate user validation errors", () => {
        const sanitized = sanitizeClientUploadError({
            error: new Error("Select a subject and at least one class arm first."),
            fileSizeBytes: 1024,
            context: "enote",
        });

        expect(sanitized).toBe("Select a subject and at least one class arm first.");
    });
});

