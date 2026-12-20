import test from "node:test";
import assert from "node:assert/strict";
import { decryptWelfareText, encryptWelfareText } from "./welfare-crypto";

test("welfare-crypto encrypts and decrypts sensitive medical/conduct strings cleanly", () => {
    const sample = "Severe peanut allergy — carry EpiPen in clinic cabinet #2";
    const encrypted = encryptWelfareText(sample);

    assert.ok(encrypted, "Expected non-null encrypted payload");
    assert.ok(encrypted!.startsWith("welfare-v1:"), "Expected versioned prefix");
    assert.notEqual(encrypted, sample, "Ciphertext must not expose plaintext");
    assert.equal(decryptWelfareText(encrypted), sample);
});

test("welfare-crypto handles empty strings and legacy unprefixed text safely", () => {
    assert.equal(encryptWelfareText("   "), null);
    assert.equal(encryptWelfareText(null), null);
    assert.equal(decryptWelfareText("Legacy plain remark"), "Legacy plain remark");
    assert.equal(decryptWelfareText("welfare-v1:bad:payload"), null);
});

