import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import fs from "node:fs";
import path from "node:path";
import { gunzipSync, gzipSync } from "zlib";
import {
    base32Decode,
    base32Encode,
    buildOtpAuthUri,
    decryptTotpSecret,
    encryptTotpSecret,
    generateBackupCodes,
    generateTotpCode,
    generateTotpSecret,
    matchAndConsumeBackupCode,
    signTotpSetupToken,
    verifyTotpCode,
    verifyTotpSetupToken,
} from "./totp";
import { buildCsvDocument, escapeCsvCell } from "./portability-export";
import { decryptBackupPayload, encryptBackupPayload } from "./backup-crypto";

test("TOTP base32 encode/decode roundtrips cleanly and handles formatting tolerance", () => {
    const raw = crypto.randomBytes(20);
    const encoded = base32Encode(raw);
    assert.match(encoded, /^[A-Z2-7]+$/);
    assert.deepEqual(base32Decode(encoded), raw);
    assert.deepEqual(base32Decode(`${encoded.toLowerCase()}====`), raw);
});

test("RFC 6238 TOTP generation, window tolerance, and AES-256-GCM secret storage work reliably", () => {
    const secret = generateTotpSecret();
    const t0 = 1_750_000_000_000;
    const currentCode = generateTotpCode(secret, t0);
    assert.match(currentCode, /^\d{6}$/);

    // Exact timestamp & +-1 step (30s) accepted
    assert.equal(verifyTotpCode(secret, currentCode, t0), true);
    assert.equal(verifyTotpCode(secret, currentCode, t0 + 30_000), true);
    assert.equal(verifyTotpCode(secret, currentCode, t0 - 30_000), true);

    // Outside window (+120s -> 4 steps ahead) and malformed inputs rejected
    assert.equal(verifyTotpCode(secret, currentCode, t0 + 120_000), false);
    assert.equal(verifyTotpCode(secret, "abcdef", t0), false);
    assert.equal(verifyTotpCode(secret, "123", t0), false);

    // Encrypted secret storage
    const encrypted = encryptTotpSecret(secret);
    assert.ok(encrypted.startsWith("totp-v1:"));
    assert.equal(encrypted.includes(secret), false);
    assert.equal(decryptTotpSecret(encrypted), secret);
    assert.equal(decryptTotpSecret(`${encrypted}tamper`), null);

    // otpauth URI shape
    const uri = buildOtpAuthUri({ email: "admin@school.edu.ng", secret });
    assert.ok(uri.startsWith("otpauth://totp/"));
    assert.ok(uri.includes("issuer=SchMgtPortal"));
    assert.ok(uri.includes(`secret=${secret}`));
});

test("TOTP backup codes are single-use and signed setup tokens validate strict binding", () => {
    const { plaintextCodes, hashedCodes } = generateBackupCodes(8);
    assert.equal(plaintextCodes.length, 8);
    assert.equal(hashedCodes.length, 8);

    const chosen = plaintextCodes[3]!;
    assert.match(chosen, /^[A-F0-9]{5}-[A-F0-9]{5}$/);

    // Case-insensitive and dash-tolerant matching consumes one code
    const firstConsume = matchAndConsumeBackupCode(
        chosen.toLowerCase().replace("-", " "),
        hashedCodes
    );
    assert.equal(firstConsume.matched, true);
    assert.equal(firstConsume.remainingHashes.length, 7);

    // Replay of the same backup code must fail
    const replay = matchAndConsumeBackupCode(chosen, firstConsume.remainingHashes);
    assert.equal(replay.matched, false);
    assert.equal(replay.remainingHashes.length, 7);

    // Setup token bound to expected userId
    const secret = generateTotpSecret();
    const token = signTotpSetupToken({ userId: "user-admin-1", secret, ttlSeconds: 300 });
    const ok = verifyTotpSetupToken(token, "user-admin-1");
    assert.equal(ok.valid, true);
    if (ok.valid) {
        assert.equal(ok.secret, secret);
    }

    assert.equal(verifyTotpSetupToken(token, "user-admin-2").valid, false);
    assert.equal(verifyTotpSetupToken(`${token}x`, "user-admin-1").valid, false);

    const expiredToken = signTotpSetupToken({
        userId: "user-admin-1",
        secret,
        ttlSeconds: -10,
    });
    assert.equal(verifyTotpSetupToken(expiredToken, "user-admin-1").valid, false);
});

test("Portability CSV serializer neutralizes spreadsheet formula injection", () => {
    assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
    assert.equal(escapeCsvCell("+SUM(A1:A2)"), `"'+SUM(A1:A2)"`);
    assert.equal(escapeCsvCell("@HYPERLINK"), `"'@HYPERLINK"`);
    assert.equal(escapeCsvCell(`Ada "Oby"`), '"Ada ""Oby"""');

    const csv = buildCsvDocument(
        [
            { key: "name", label: "Student Name" },
            { key: "formula", label: "Note" },
        ],
        [{ name: "Chidi Okeke", formula: "-1+1" }]
    );
    assert.equal(csv, `"Student Name","Note"\r\n"Chidi Okeke","'-1+1"`);
});

test("Cron backup payload encrypts with SMBK1 AES-256-GCM envelope and roundtrips cleanly", () => {
    const sampleJson = Buffer.from(
        JSON.stringify({ platform: "SchMgtPortal", schoolsCount: 42 }),
        "utf8"
    );
    const gz = gzipSync(sampleJson);

    const envelope1 = encryptBackupPayload(gz);
    const envelope2 = encryptBackupPayload(gz);
    assert.equal(envelope1.subarray(0, 5).toString("ascii"), "SMBK1");
    assert.notEqual(envelope1.toString("hex"), envelope2.toString("hex"));

    const decryptedGz = decryptBackupPayload(envelope1);
    assert.ok(decryptedGz, "Expected valid backup decryption");
    const restored = JSON.parse(gunzipSync(decryptedGz!).toString("utf8"));
    assert.equal(restored.schoolsCount, 42);

    // Tampered envelope fails GCM tag verification
    const corrupted = Buffer.from(envelope1);
    corrupted[corrupted.length - 1]! ^= 0xff;
    assert.equal(decryptBackupPayload(corrupted), null);
});

test("Phase 4 Vault Sunset, soft-delete tenant isolation, and TENANT_PURGED guards exist across critical paths", () => {
    const root = path.resolve(process.cwd(), "../..");

    const adminActions = fs.readFileSync(
        path.join(root, "apps/web/app/actions/admin.ts"),
        "utf8"
    );
    assert.match(adminActions, /encryptedPassword:\s*null/);

    const usersHandlers = fs.readFileSync(
        path.join(root, "apps/web/lib/portal-admin/users-handlers.ts"),
        "utf8"
    );
    assert.match(usersHandlers, /createOneTimePasswordSetupLink/);
    assert.match(usersHandlers, /encryptedPassword:\s*null/);

    const oversightQueries = fs.readFileSync(
        path.join(root, "apps/web/lib/portal-director/oversight-queries.ts"),
        "utf8"
    );
    assert.match(oversightQueries, /encryptedPassword:\s*null/);

    const tenantLib = fs.readFileSync(
        path.join(root, "apps/web/lib/tenant.ts"),
        "utf8"
    );
    assert.match(tenantLib, /deletedAt:\s*null/);

    const provisionRoute = fs.readFileSync(
        path.join(root, "apps/web/app/api/portal/provision/[subdomain]/route.ts"),
        "utf8"
    );
    assert.match(provisionRoute, /TENANT_PURGED/);

    const portalToken = fs.readFileSync(
        path.join(root, "apps/web/lib/portal-token.ts"),
        "utf8"
    );
    assert.match(portalToken, /TENANT_PURGED/);

    const uniportApp = fs.readFileSync(
        path.join(root, "apps/uniport-app/src/App.tsx"),
        "utf8"
    );
    assert.match(uniportApp, /subscribeTenantPurged/);
    assert.match(uniportApp, /wipeLocalWorkspaceOnTenantPurge/);
});
