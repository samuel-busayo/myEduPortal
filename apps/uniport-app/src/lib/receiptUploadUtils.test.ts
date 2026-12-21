import { describe, it, expect } from "vitest";
import {
    formatReceiptBytes,
    prepareUniPortReceiptForUpload,
    resolveUniPortProofBadge,
    UNIPORT_RECEIPT_MAX_BYTES,
} from "./receiptUploadUtils";

describe("receiptUploadUtils", () => {
    it("formats receipt file sizes accurately", () => {
        expect(formatReceiptBytes(0)).toBe("");
        expect(formatReceiptBytes(512)).toBe("512 B");
        expect(formatReceiptBytes(2048)).toBe("2.0 KB");
        expect(formatReceiptBytes(1024 * 1024 * 2)).toBe("2.00 MB");
    });

    it("resolves proof status badges cleanly for unpaid, pending, rejected, and paid states", () => {
        expect(resolveUniPortProofBadge({ status: "ISSUED", paymentProofStatus: "NONE" }).proofStatus).toBe("NONE");
        expect(
            resolveUniPortProofBadge({ status: "ISSUED", paymentProofStatus: "PENDING_REVIEW", hasReceipt: true }).tone
        ).toBe("blue");

        const declined = resolveUniPortProofBadge({
            status: "ISSUED",
            paymentProofStatus: "REJECTED",
            proofRejectionReason: "Receipt cropped",
        });
        expect(declined.proofStatus).toBe("REJECTED");
        expect(declined.tone).toBe("rose");
        expect(declined.detail).toContain("Receipt cropped");

        expect(resolveUniPortProofBadge({ status: "PAID", paymentProofStatus: "APPROVED" }).tone).toBe("emerald");
    });

    it("rejects unsupported receipt extensions and oversized PDFs", async () => {
        const exe = new File(["MZ"], "malware.exe", { type: "application/x-msdownload" });
        await expect(prepareUniPortReceiptForUpload(exe)).rejects.toThrow(/PNG, JPG, WEBP/i);

        const bigPdf = new File([new Uint8Array(UNIPORT_RECEIPT_MAX_BYTES + 5)], "big.pdf", {
            type: "application/pdf",
        });
        await expect(prepareUniPortReceiptForUpload(bigPdf)).rejects.toThrow(/4 MB/i);

        const validPdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "receipt.pdf", {
            type: "application/pdf",
        });
        const prepared = await prepareUniPortReceiptForUpload(validPdf);
        expect(prepared.isImage).toBe(false);
        expect(prepared.finalSize).toBe(4);
    });
});

