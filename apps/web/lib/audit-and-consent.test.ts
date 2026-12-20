import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
    extractRequestMeta,
    sanitizeAuditMetadata,
    serializeAuditLogsCsv,
} from "./audit-log";
import {
    DEFAULT_STUDENT_CONSENT,
    normalizeConsentFlagsInput,
} from "./parental-consent";

test("sanitizeAuditMetadata strips sensitive credentials, tokens, and medical free-text", () => {
    const cleaned = sanitizeAuditMetadata({
        studentId: "stu_123",
        classId: "cls_1",
        count: 42,
        password: "SecretPassword123",
        hashedPassword: "$2b$10$abc",
        encryptedPassword: "enc:abc",
        pin: "1234",
        jwtSecret: "topsecret",
        sessionToken: "tok_xyz",
        authorization: "Bearer abc",
        allergies: "Severe peanut allergy",
        medicalConditions: "Asthma",
        summary: "Fight on playground",
        passportDataUrl: "data:image/png;base64,AAAA",
        nested: {
            token: "nested-secret",
            noteCount: 3,
        },
        longString: "x".repeat(600),
        tags: Array.from({ length: 30 }, (_, i) => `t${i}`),
    }) as Record<string, any>;

    assert.equal(cleaned.studentId, "stu_123");
    assert.equal(cleaned.classId, "cls_1");
    assert.equal(cleaned.count, 42);
    for (const forbidden of [
        "password",
        "hashedPassword",
        "encryptedPassword",
        "pin",
        "jwtSecret",
        "sessionToken",
        "authorization",
        "allergies",
        "medicalConditions",
        "summary",
        "passportDataUrl",
    ]) {
        assert.equal(forbidden in cleaned, false, `Expected ${forbidden} to be stripped`);
    }
    assert.equal("token" in cleaned.nested, false);
    assert.equal(cleaned.nested.noteCount, 3);
    assert.equal(cleaned.longString.length, 500);
    assert.ok(cleaned.longString.endsWith("..."));
    assert.equal(cleaned.tags.length, 25);
});

test("extractRequestMeta extracts client IP and truncates oversized User-Agent", () => {
    const headers = new Headers({
        "x-forwarded-for": "197.210.55.12, 10.0.0.1",
        "x-real-ip": "172.16.0.5",
        "user-agent": "A".repeat(400),
    });
    const meta = extractRequestMeta(headers);
    assert.equal(meta.ipAddress, "197.210.55.12");
    assert.equal(meta.userAgent?.length, 300);

    const fallbackMeta = extractRequestMeta(new Headers({ "x-real-ip": "102.89.1.4" }));
    assert.equal(fallbackMeta.ipAddress, "102.89.1.4");
    assert.equal(fallbackMeta.userAgent, null);

    // NextAuth v4 RequestInternal passes headers as a plain JS object (not a Web Headers instance)
    const plainReqMeta = extractRequestMeta({
        headers: {
            "x-forwarded-for": "41.58.12.9, 10.0.0.2",
            "User-Agent": "Mozilla/5.0 NextAuthTest",
        },
    });
    assert.equal(plainReqMeta.ipAddress, "41.58.12.9");
    assert.equal(plainReqMeta.userAgent, "Mozilla/5.0 NextAuthTest");

    const plainMapMeta = extractRequestMeta({
        "X-Real-IP": "102.89.4.2",
        "User-Agent": "CustomClient/1.0",
    });
    assert.equal(plainMapMeta.ipAddress, "102.89.4.2");
    assert.equal(plainMapMeta.userAgent, "CustomClient/1.0");
    assert.deepEqual(extractRequestMeta(undefined), { ipAddress: null, userAgent: null });
});

test("serializeAuditLogsCsv neutralizes spreadsheet formula injection", () => {
    const csv = serializeAuditLogsCsv([
        {
            id: "aud_1",
            createdAt: "2026-12-20T01:00:00.000Z",
            action: "=CMD()",
            resourceType: "+SUM(A1)",
            resourceId: "-2+3",
            actorName: "@evil",
            actorEmail: "admin@school.ng",
            actorRole: "ADMIN",
            schoolId: "sch_1",
            ipAddress: "127.0.0.1",
            metadata: { note: "ok" },
        },
    ]);

    const lines = csv.split("\r\n");
    assert.equal(lines.length, 2);
    const headerLine = lines[0] || "";
    const rowLine = lines[1] || "";
    assert.ok(headerLine.startsWith("Timestamp (UTC),Audit ID,Action"));
    assert.ok(rowLine.includes("\"'=CMD()\""));
    assert.ok(rowLine.includes("\"'+SUM(A1)\""));
    assert.ok(rowLine.includes("\"'-2+3\""));
    assert.ok(rowLine.includes("\"'@evil\""));
    assert.ok(rowLine.includes("\"\"ok\"\""));
});

test("normalizeConsentFlagsInput safely coerces consent toggles and preserves defaults", () => {
    assert.deepEqual(normalizeConsentFlagsInput({}), DEFAULT_STUDENT_CONSENT);
    assert.deepEqual(
        normalizeConsentFlagsInput({
            consentCoreProcessing: "true",
            consentMediaPublicity: "yes",
            consentThirdPartyEdtech: "0",
            consentAcademicAnalytics: false,
        }),
        {
            consentCoreProcessing: true,
            consentMediaPublicity: true,
            consentThirdPartyEdtech: false,
            consentAcademicAnalytics: false,
        }
    );
});

test("Schema and immutable trigger keep AuditLog free of cascading FK updates", () => {
    const root = path.resolve(process.cwd(), "../..");
    const schema = fs.readFileSync(
        path.join(root, "packages/db/prisma/schema.prisma"),
        "utf8"
    );
    const auditModelMatch = schema.match(/model AuditLog \{[\s\S]*?\n\}/);
    assert.ok(auditModelMatch, "AuditLog model must exist in schema.prisma");
    assert.equal(
        auditModelMatch![0].includes("@relation"),
        false,
        "AuditLog must not define FK relations that could trigger CASCADE/SET NULL UPDATEs"
    );
    assert.ok(schema.includes("model ParentalConsentEvent {"));
    assert.ok(schema.includes("consentMediaPublicity"));
    assert.ok(schema.includes("consentThirdPartyEdtech"));

    const triggerScript = fs.readFileSync(
        path.join(root, "packages/db/scripts/apply-immutable-audit-trigger.mjs"),
        "utf8"
    );
    assert.ok(triggerScript.includes("BEFORE UPDATE OR DELETE ON public.\"AuditLog\""));
    assert.ok(triggerScript.includes("42501"));
});
