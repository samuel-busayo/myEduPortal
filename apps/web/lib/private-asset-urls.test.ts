import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
    extractStoredAssetIdFromUrl,
    isSafeAssetExternalUrl,
    parseSupabaseStorageRef,
    signAssetAccessToken,
    verifyAssetAccessToken,
} from "./private-asset-urls";

describe("private-asset-urls security helpers", () => {
    it("extracts asset ids and ignores query tokens safely", () => {
        assert.deepEqual(
            extractStoredAssetIdFromUrl("/api/assets/files/cm123456789?st=abc.def"),
            { kind: "files", id: "cm123456789" }
        );
        assert.deepEqual(
            extractStoredAssetIdFromUrl("https://school.schmgtportal.com/api/assets/logos/cm987654321"),
            { kind: "logos", id: "cm987654321" }
        );
        assert.equal(extractStoredAssetIdFromUrl("/api/assets/files/../etc/passwd"), null);
    });

    it("parses storage:// references and Supabase object URLs safely", () => {
        assert.deepEqual(
            parseSupabaseStorageRef("storage://student-passports/school1/stu1/avatar.png"),
            { bucket: "student-passports", storagePath: "school1/stu1/avatar.png" }
        );
        assert.deepEqual(
            parseSupabaseStorageRef(
                "https://proj.supabase.co/storage/v1/object/public/e-notes/school1/sub1/note.pdf"
            ),
            { bucket: "e-notes", storagePath: "school1/sub1/note.pdf" }
        );
        assert.equal(parseSupabaseStorageRef("data:image/png;base64,AAA"), null);
        assert.equal(parseSupabaseStorageRef("storage://unknown-bucket/foo/bar"), null);
    });

    it("signs and verifies asset access tokens bound to assetId", () => {
        process.env.NEXTAUTH_SECRET = process.env.NEXTAUTH_SECRET || "unit-test-secret-key-0123456789";
        const token = signAssetAccessToken("asset_abc123", "school_1", 300);
        assert.deepEqual(verifyAssetAccessToken(token, "asset_abc123"), { schoolId: "school_1" });
        assert.equal(verifyAssetAccessToken(token, "asset_other"), null);
        assert.equal(verifyAssetAccessToken(`${token}x`, "asset_abc123"), null);
    });

    it("blocks SSRF private/internal URLs and allows trusted origins", () => {
        process.env.NEXT_PUBLIC_SUPABASE_URL = "https://exampleproj.supabase.co";
        assert.equal(
            isSafeAssetExternalUrl("https://exampleproj.supabase.co/storage/v1/object/sign/a/b"),
            true
        );
        assert.equal(
            isSafeAssetExternalUrl("https://school.schmgtportal.com/logo.png"),
            true
        );
        assert.equal(
            isSafeAssetExternalUrl("https://store.public.blob.vercel-storage.com/img.png"),
            true
        );
        assert.equal(
            isSafeAssetExternalUrl("http://localhost:3000/api/assets/logos/cm123456", "http://localhost:3000"),
            true
        );

        assert.equal(isSafeAssetExternalUrl("http://127.0.0.1:8080/secret"), false);
        assert.equal(isSafeAssetExternalUrl("http://169.254.169.254/latest/meta-data/"), false);
        assert.equal(isSafeAssetExternalUrl("https://10.0.0.1/internal"), false);
        assert.equal(isSafeAssetExternalUrl("https://192.168.1.50/admin"), false);
        assert.equal(isSafeAssetExternalUrl("https://localhost:3000/api/secret"), false);
        assert.equal(isSafeAssetExternalUrl("https://evil.example.com/steal.png"), false);
        assert.equal(isSafeAssetExternalUrl("file:///etc/passwd"), false);
    });
});

