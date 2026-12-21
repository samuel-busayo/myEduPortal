import crypto from "crypto";
import { hasAnyAdminScope, normalizeAdminPermissions } from "./admin-rbac";

export const APPROVAL_WINDOW_HOURS = 72;
export const FREE_TRIAL_DAYS = 30;
export const OTP_EXPIRY_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;

export function computeApprovalDeadline(registeredAt: Date): Date {
    return new Date(registeredAt.getTime() + APPROVAL_WINDOW_HOURS * 60 * 60 * 1000);
}

export function computeTrialEndsAt(approvedAt: Date): Date {
    return new Date(approvedAt.getTime() + FREE_TRIAL_DAYS * 24 * 60 * 60 * 1000);
}

export function isApprovalWindowExpired(
    approvalStatus: string | null | undefined,
    approvalDeadlineAt: Date | string | null | undefined,
    now: Date = new Date()
): boolean {
    if (approvalStatus !== "PENDING" || !approvalDeadlineAt) return false;
    const deadlineMs =
        approvalDeadlineAt instanceof Date
            ? approvalDeadlineAt.getTime()
            : new Date(approvalDeadlineAt).getTime();
    if (!Number.isFinite(deadlineMs)) return false;
    return now.getTime() > deadlineMs;
}

export function computeOtpHash(
    schoolEmail: string,
    subdomain: string,
    code: string,
    secret: string
): string {
    const payload = `${schoolEmail.trim().toLowerCase()}|${subdomain.trim().toLowerCase()}|${code.trim()}`;
    return crypto.createHmac("sha256", secret).update(payload).digest("hex");
}

export function verifyOtpHash(
    schoolEmail: string,
    subdomain: string,
    submittedCode: string,
    storedHash: string,
    secret: string
): boolean {
    const expected = computeOtpHash(schoolEmail, subdomain, submittedCode, secret);
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(String(storedHash || ""), "hex");
    if (a.length === 0 || a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
}

export function calculateSaaSInvoiceAmount(input: {
    pricingMode: "PER_STUDENT" | "FLAT_FEE" | string;
    activeStudentCount: number;
    ratePerStudent: number;
    customAmount?: number | null;
}): number {
    if (input.pricingMode === "FLAT_FEE") {
        const flat = Number(input.customAmount ?? 0);
        return Number.isFinite(flat) && flat > 0 ? Math.round(flat * 100) / 100 : 0;
    }
    const students = Math.max(0, Math.floor(Number(input.activeStudentCount) || 0));
    const rate = Math.max(0, Number(input.ratePerStudent) || 0);
    return Math.round(students * rate * 100) / 100;
}

/**
 * Enforces the user rule:
 * "school users that should have that billing status/badge should be School Director,
 *  in the absence of School Director, then School Admin."
 *
 * - Multi-campus (`groupId != null`): ONLY School Director (`DIRECTOR`) sees SaaS billing.
 *   Campus Admins in multi-campus networks stay scoped out.
 * - Single-campus (`groupId == null`): ONLY Single-Campus `ADMIN` with `FULL_ADMIN` scope sees billing.
 */
export function canUserAccessBilling(input: {
    role?: string | null;
    groupId?: string | null;
    adminPermissions?: unknown;
    adminPermissionScope?: unknown;
}): boolean {
    const role = String(input.role || "").trim().toUpperCase();
    if (role === "DIRECTOR") return true;
    if (role !== "ADMIN") return false;
    if (input.groupId) return false;
    const perms = normalizeAdminPermissions(
        input.adminPermissions,
        input.adminPermissionScope
    );
    return hasAnyAdminScope(
        {
            role,
            adminPermissions: perms,
            adminPermissionScope: perms[0] || null,
        },
        ["FULL_ADMIN"]
    );
}

export interface BillingBadgeSummary {
    label: string;
    tone: "emerald" | "amber" | "rose" | "blue" | "slate";
    detail: string;
}

export function formatBillingBadgeSummary(input: {
    status?: string | null;
    approvalStatus?: string | null;
    subscriptionStatus?: string | null;
    approvalDeadlineAt?: Date | string | null;
    trialEndsAt?: Date | string | null;
    subscriptionEndsAt?: Date | string | null;
    trialForfeited?: boolean;
    hasOverdueInvoice?: boolean;
    hasPendingInvoice?: boolean;
    now?: Date;
}): BillingBadgeSummary {
    const now = input.now || new Date();

    if (input.status === "SUSPENDED" || input.subscriptionStatus === "SUSPENDED") {
        return {
            label: input.trialForfeited ? "Suspended · Trial Forfeited" : "Billing Suspended",
            tone: "rose",
            detail: input.trialForfeited
                ? "72h verification deadline elapsed. Contact Control Room or settle an invoice to activate."
                : "Portal access suspended pending billing or platform review.",
        };
    }

    if (input.approvalStatus === "PENDING" || input.subscriptionStatus === "PENDING_APPROVAL") {
        const deadlineMs = input.approvalDeadlineAt
            ? new Date(input.approvalDeadlineAt).getTime()
            : NaN;
        const hoursLeft = Number.isFinite(deadlineMs)
            ? Math.max(0, Math.ceil((deadlineMs - now.getTime()) / (60 * 60 * 1000)))
            : null;
        return {
            label: hoursLeft !== null ? `Pending Approval · ${hoursLeft}h` : "Pending Approval",
            tone: "amber",
            detail:
                hoursLeft !== null
                    ? `Awaiting SuperAdmin onboarding verification (${hoursLeft}h remaining before trial forfeiture).`
                    : "Awaiting SuperAdmin onboarding verification to unlock your 30-day free trial.",
        };
    }

    if (input.hasOverdueInvoice || input.subscriptionStatus === "PAST_DUE") {
        return {
            label: "Payment Overdue",
            tone: "rose",
            detail: "An issued termly invoice is past due. Submit payment reference on Subscription & Invoices.",
        };
    }

    if (input.subscriptionStatus === "GRACE_PERIOD") {
        return {
            label: "Grace Period",
            tone: "amber",
            detail: "Please settle your pending term invoice before access is restricted.",
        };
    }

    if (input.subscriptionStatus === "TRIALING" || (input.trialEndsAt && input.subscriptionStatus !== "ACTIVE")) {
        const endsMs = input.trialEndsAt ? new Date(input.trialEndsAt).getTime() : NaN;
        const daysLeft = Number.isFinite(endsMs)
            ? Math.ceil((endsMs - now.getTime()) / (24 * 60 * 60 * 1000))
            : null;
        if (daysLeft !== null && daysLeft <= 0) {
            return {
                label: "Trial Ended",
                tone: "amber",
                detail: "Your 30-day free trial has ended. Review your term invoice to continue uninterrupted access.",
            };
        }
        return {
            label: daysLeft !== null ? `Free Trial · ${daysLeft}d left` : "Free Trial",
            tone: daysLeft !== null && daysLeft <= 5 ? "amber" : "blue",
            detail:
                daysLeft !== null
                    ? `${daysLeft} day(s) remaining in your 1-month institutional trial.`
                    : "Active 1-month free institutional trial.",
        };
    }

    if (input.hasPendingInvoice) {
        return {
            label: "Invoice Due",
            tone: "amber",
            detail: "An active subscription invoice awaits payment confirmation.",
        };
    }

    if (input.subscriptionEndsAt) {
        const endDate = new Date(input.subscriptionEndsAt);
        const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000));
        return {
            label: daysLeft > 0 ? `Active · ${daysLeft}d` : "Renewal Due",
            tone: daysLeft <= 7 ? "amber" : "emerald",
            detail: `Subscription valid through ${endDate.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}.`,
        };
    }

    return {
        label: "Active Plan",
        tone: "emerald",
        detail: "Institutional workspace active in good standing.",
    };
}

export type ChurnRiskLevel =
    | "PENDING_APPROVAL"
    | "SUSPENDED"
    | "STALLED_SETUP"
    | "CHURN_RISK"
    | "LOW_ACTIVITY"
    | "HEALTHY";

export function assessSchoolChurnRisk(input: {
    status: string;
    approvalStatus?: string | null;
    studentsCount: number;
    teachersCount: number;
    lastActivityAt?: Date | string | null;
    createdAt: Date | string;
    now?: Date;
}): { level: ChurnRiskLevel; label: string; tone: "emerald" | "amber" | "rose" | "slate" } {
    const now = input.now || new Date();
    if (input.status === "SUSPENDED") {
        return { level: "SUSPENDED", label: "Suspended", tone: "rose" };
    }
    if (input.approvalStatus === "PENDING") {
        return { level: "PENDING_APPROVAL", label: "Pending Approval", tone: "amber" };
    }

    const createdMs = new Date(input.createdAt).getTime();
    const ageDays = Number.isFinite(createdMs)
        ? (now.getTime() - createdMs) / (24 * 60 * 60 * 1000)
        : 0;

    if (ageDays > 7 && input.studentsCount === 0 && input.teachersCount === 0) {
        return { level: "STALLED_SETUP", label: "Stalled Setup", tone: "amber" };
    }

    const lastActMs = input.lastActivityAt ? new Date(input.lastActivityAt).getTime() : NaN;
    if (!Number.isFinite(lastActMs)) {
        if (ageDays > 14 && (input.studentsCount > 0 || input.teachersCount > 0)) {
            return { level: "CHURN_RISK", label: "No Recorded Logins", tone: "rose" };
        }
        return ageDays <= 7
            ? { level: "HEALTHY", label: "New Tenant", tone: "emerald" }
            : { level: "LOW_ACTIVITY", label: "Low Activity", tone: "slate" };
    }

    const inactiveDays = (now.getTime() - lastActMs) / (24 * 60 * 60 * 1000);
    if (inactiveDays >= 14 && (input.studentsCount > 0 || input.teachersCount > 0)) {
        return { level: "CHURN_RISK", label: "Churn Risk (14d+ idle)", tone: "rose" };
    }
    if (inactiveDays >= 7) {
        return { level: "LOW_ACTIVITY", label: "Quiet (7d+ idle)", tone: "amber" };
    }
    return { level: "HEALTHY", label: "Healthy", tone: "emerald" };
}

export const SAAS_RECEIPT_MAX_BYTES = 4 * 1024 * 1024; // Safe under Vercel 4.5MB body cap
export const SAAS_RECEIPT_ACCEPT_ATTR =
    ".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf";

export type NormalizedProofStatus = "NONE" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export function sanitizeReceiptFileName(raw: string | null | undefined, fallbackExt = "bin"): string {
    const cleaned = String(raw || "")
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 96);
    if (!cleaned) return `payment-receipt.${fallbackExt}`;
    return cleaned;
}

export function detectReceiptMimeFromBytes(bytes: Uint8Array): string | null {
    if (!bytes || bytes.length < 4) return null;

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
    ) {
        return "image/png";
    }

    // JPEG: FF D8 FF
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
        return "image/jpeg";
    }

    // WEBP: RIFF....WEBP
    if (
        bytes.length >= 12 &&
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
    ) {
        return "image/webp";
    }

    // PDF: %PDF-
    if (
        bytes.length >= 5 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46 &&
        bytes[4] === 0x2d
    ) {
        return "application/pdf";
    }

    return null;
}

export function validateSaaSReceiptPayload(input: {
    bytes: Uint8Array;
    fileName?: string | null;
}):
    | { ok: true; mimeType: string; safeFileName: string; fileSize: number }
    | { ok: false; error: string } {
    if (!input.bytes || input.bytes.byteLength === 0) {
        return { ok: false, error: "Uploaded payment receipt file is empty." };
    }
    if (input.bytes.byteLength > SAAS_RECEIPT_MAX_BYTES) {
        return {
            ok: false,
            error: "Payment receipt must be 4 MB or smaller. Compress large images or upload a PDF/screenshot.",
        };
    }

    const mimeType = detectReceiptMimeFromBytes(input.bytes);
    if (!mimeType) {
        return {
            ok: false,
            error: "Unsupported receipt format. Please upload a PNG, JPG, WEBP image or a PDF document.",
        };
    }

    const extMap: Record<string, string> = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/webp": "webp",
        "application/pdf": "pdf",
    };
    const ext = extMap[mimeType] || "bin";
    const safeFileName = sanitizeReceiptFileName(input.fileName, ext);

    return {
        ok: true,
        mimeType,
        safeFileName,
        fileSize: input.bytes.byteLength,
    };
}

export function formatReceiptFileSize(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function resolveEffectiveProofStatus(input: {
    status: string;
    paymentProofStatus?: string | null;
    paymentReference?: string | null;
    submittedProofNote?: string | null;
    receiptStoragePath?: string | null;
    submittedAt?: string | Date | null;
}): NormalizedProofStatus {
    if (input.status === "PAID") return "APPROVED";
    if (
        input.paymentProofStatus === "PENDING_REVIEW" ||
        input.paymentProofStatus === "APPROVED" ||
        input.paymentProofStatus === "REJECTED"
    ) {
        return input.paymentProofStatus;
    }
    if (
        input.submittedAt ||
        input.paymentReference ||
        input.submittedProofNote ||
        input.receiptStoragePath
    ) {
        return "PENDING_REVIEW";
    }
    return "NONE";
}

export function formatPaymentProofStatusBadge(input: {
    status: string;
    paymentProofStatus?: string | null;
    paymentReference?: string | null;
    submittedProofNote?: string | null;
    receiptStoragePath?: string | null;
    submittedAt?: string | Date | null;
    proofRejectionReason?: string | null;
}): {
    status: NormalizedProofStatus;
    label: string;
    tone: "slate" | "blue" | "emerald" | "rose";
    detail: string;
} {
    const resolved = resolveEffectiveProofStatus(input);
    if (resolved === "APPROVED") {
        return {
            status: "APPROVED",
            label: "Verified & Paid",
            tone: "emerald",
            detail: "Payment verified by SuperAdmin. Institutional plan is active.",
        };
    }
    if (resolved === "PENDING_REVIEW") {
        return {
            status: "PENDING_REVIEW",
            label: "Awaiting SuperAdmin Approval",
            tone: "blue",
            detail: "Receipt and payment details submitted. Waiting for SuperAdmin verification.",
        };
    }
    if (resolved === "REJECTED") {
        return {
            status: "REJECTED",
            label: "Receipt Declined · Re-upload",
            tone: "rose",
            detail: input.proofRejectionReason
                ? `Declined: ${input.proofRejectionReason}`
                : "Submitted receipt could not be verified. Please upload a valid payment receipt.",
        };
    }
    return {
        status: "NONE",
        label: "Awaiting Payment",
        tone: "slate",
        detail: "Transfer invoice total and upload your payment receipt to activate your plan.",
    };
}

