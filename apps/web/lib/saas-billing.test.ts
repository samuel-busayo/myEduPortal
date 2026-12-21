import test from "node:test";
import assert from "node:assert/strict";
import {
    assessSchoolChurnRisk,
    calculateSaaSInvoiceAmount,
    canUserAccessBilling,
    computeApprovalDeadline,
    computeOtpHash,
    computeTrialEndsAt,
    detectReceiptMimeFromBytes,
    formatBillingBadgeSummary,
    formatPaymentProofStatusBadge,
    formatReceiptFileSize,
    isApprovalWindowExpired,
    SAAS_RECEIPT_MAX_BYTES,
    validateSaaSReceiptPayload,
    verifyOtpHash,
} from "./saas-billing";

test("computeApprovalDeadline adds 72 hours and detects expiry accurately", () => {
    const start = new Date("2026-12-20T00:00:00.000Z");
    const deadline = computeApprovalDeadline(start);
    assert.equal(deadline.toISOString(), "2026-12-23T00:00:00.000Z");

    assert.equal(
        isApprovalWindowExpired("PENDING", deadline, new Date("2026-12-22T23:59:59.000Z")),
        false
    );
    assert.equal(
        isApprovalWindowExpired("PENDING", deadline, new Date("2026-12-23T00:00:01.000Z")),
        true
    );
    assert.equal(
        isApprovalWindowExpired("APPROVED", deadline, new Date("2026-12-25T00:00:00.000Z")),
        false
    );
});

test("computeTrialEndsAt awards exactly 30 days on approval", () => {
    const approvedAt = new Date("2026-12-20T08:00:00.000Z");
    const trialEnd = computeTrialEndsAt(approvedAt);
    assert.equal(
        Math.round((trialEnd.getTime() - approvedAt.getTime()) / (24 * 60 * 60 * 1000)),
        30
    );
});

test("OTP hash verification binds schoolEmail and subdomain case-insensitively", () => {
    const secret = "test-secret-for-otp-hmac";
    const hash = computeOtpHash("School@Example.com", "demo-high", "482910", secret);
    assert.equal(verifyOtpHash("school@example.com", "DEMO-HIGH", "482910", hash, secret), true);
    assert.equal(verifyOtpHash("other@example.com", "demo-high", "482910", hash, secret), false);
    assert.equal(verifyOtpHash("school@example.com", "demo-high", "000000", hash, secret), false);
});

test("canUserAccessBilling restricts Multi-Campus billing to Director and Single-Campus to Full Admin", () => {
    assert.equal(canUserAccessBilling({ role: "DIRECTOR", groupId: "grp_1" }), true);
    assert.equal(
        canUserAccessBilling({
            role: "ADMIN",
            groupId: "grp_1",
            adminPermissions: ["FULL_ADMIN"],
        }),
        false
    );
    assert.equal(
        canUserAccessBilling({
            role: "ADMIN",
            groupId: null,
            adminPermissions: ["FULL_ADMIN"],
        }),
        true
    );
    assert.equal(
        canUserAccessBilling({
            role: "ADMIN",
            groupId: null,
            adminPermissions: ["FINANCE_BILLS"],
        }),
        false
    );
    assert.equal(canUserAccessBilling({ role: "TEACHER", groupId: null }), false);
    assert.equal(canUserAccessBilling({ role: "PARENT", groupId: null }), false);
    assert.equal(canUserAccessBilling({ role: "STUDENT", groupId: null }), false);
});

test("calculateSaaSInvoiceAmount supports PER_STUDENT and FLAT_FEE cleanly", () => {
    assert.equal(
        calculateSaaSInvoiceAmount({
            pricingMode: "PER_STUDENT",
            activeStudentCount: 412,
            ratePerStudent: 1500,
        }),
        618000
    );
    assert.equal(
        calculateSaaSInvoiceAmount({
            pricingMode: "FLAT_FEE",
            activeStudentCount: 412,
            ratePerStudent: 1500,
            customAmount: 250000,
        }),
        250000
    );
});

test("formatBillingBadgeSummary and assessSchoolChurnRisk handle all lifecycle stages", () => {
    const now = new Date("2026-12-20T12:00:00.000Z");
    const pendingBadge = formatBillingBadgeSummary({
        status: "ACTIVE",
        approvalStatus: "PENDING",
        subscriptionStatus: "PENDING_APPROVAL",
        approvalDeadlineAt: new Date("2026-12-22T12:00:00.000Z"),
        now,
    });
    assert.equal(pendingBadge.tone, "amber");
    assert.match(pendingBadge.label, /Pending Approval · 48h/);

    const forfeitedBadge = formatBillingBadgeSummary({
        status: "SUSPENDED",
        subscriptionStatus: "SUSPENDED",
        trialForfeited: true,
        now,
    });
    assert.equal(forfeitedBadge.tone, "rose");
    assert.match(forfeitedBadge.label, /Trial Forfeited/);

    const stalled = assessSchoolChurnRisk({
        status: "ACTIVE",
        approvalStatus: "APPROVED",
        studentsCount: 0,
        teachersCount: 0,
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
        now,
    });
    assert.equal(stalled.level, "STALLED_SETUP");

    const churn = assessSchoolChurnRisk({
        status: "ACTIVE",
        approvalStatus: "APPROVED",
        studentsCount: 150,
        teachersCount: 12,
        lastActivityAt: new Date("2026-11-20T00:00:00.000Z"),
        createdAt: new Date("2026-09-01T00:00:00.000Z"),
        now,
    });
    assert.equal(churn.level, "CHURN_RISK");
});

test("validateSaaSReceiptPayload validates magic bytes and size cap cleanly", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01]);
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
    const spoofedExe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00]); // MZ executable header
    const oversized = new Uint8Array(SAAS_RECEIPT_MAX_BYTES + 1);
    oversized.set(pngBytes, 0);

    const pngRes = validateSaaSReceiptPayload({ bytes: pngBytes, fileName: "receipt transfer!!.png" });
    assert.equal(pngRes.ok, true);
    if (pngRes.ok) {
        assert.equal(pngRes.mimeType, "image/png");
        assert.equal(pngRes.safeFileName, "receipt_transfer__.png");
    }

    assert.equal(detectReceiptMimeFromBytes(pdfBytes), "application/pdf");
    assert.equal(validateSaaSReceiptPayload({ bytes: spoofedExe, fileName: "fake.png" }).ok, false);
    assert.equal(validateSaaSReceiptPayload({ bytes: oversized, fileName: "big.png" }).ok, false);
    assert.equal(formatReceiptFileSize(1536), "1.5 KB");
});

test("formatPaymentProofStatusBadge accurately distinguishes pending, rejected, and paid proofs", () => {
    const pending = formatPaymentProofStatusBadge({
        status: "ISSUED",
        paymentProofStatus: "PENDING_REVIEW",
    });
    assert.equal(pending.status, "PENDING_REVIEW");
    assert.equal(pending.tone, "blue");

    const rejected = formatPaymentProofStatusBadge({
        status: "ISSUED",
        paymentProofStatus: "REJECTED",
        proofRejectionReason: "Receipt image cropped before reference ID",
    });
    assert.equal(rejected.status, "REJECTED");
    assert.equal(rejected.tone, "rose");
    assert.match(rejected.detail, /cropped before reference ID/);

    const paid = formatPaymentProofStatusBadge({
        status: "PAID",
        paymentProofStatus: "APPROVED",
    });
    assert.equal(paid.status, "APPROVED");
    assert.equal(paid.tone, "emerald");
});

