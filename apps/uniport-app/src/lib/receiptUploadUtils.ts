export const UNIPORT_RECEIPT_MAX_BYTES = 4 * 1024 * 1024;
const COMPRESS_THRESHOLD_BYTES = 900 * 1024;
const MAX_RECEIPT_DIM = 1600;

export const UNIPORT_RECEIPT_ACCEPT_ATTR =
    ".png,.jpg,.jpeg,.webp,.pdf,image/png,image/jpeg,image/webp,application/pdf";

export type ReceiptProofStatus = "NONE" | "PENDING_REVIEW" | "APPROVED" | "REJECTED";

export interface PreparedUniPortReceipt {
    file: File;
    wasOptimized: boolean;
    originalSize: number;
    finalSize: number;
    isImage: boolean;
}

export function formatReceiptBytes(bytes?: number | null): string {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function resolveUniPortProofBadge(input: {
    status: string;
    paymentProofStatus?: string | null;
    paymentReference?: string | null;
    submittedProofNote?: string | null;
    hasReceipt?: boolean;
    submittedAt?: string | null;
    proofRejectionReason?: string | null;
}): {
    proofStatus: ReceiptProofStatus;
    label: string;
    tone: "slate" | "blue" | "emerald" | "rose";
    detail: string;
} {
    if (input.status === "PAID" || input.paymentProofStatus === "APPROVED") {
        return {
            proofStatus: "APPROVED",
            label: "Verified & Plan Active",
            tone: "emerald",
            detail: "Approved by SuperAdmin. Institutional subscription is active.",
        };
    }
    if (input.paymentProofStatus === "REJECTED") {
        return {
            proofStatus: "REJECTED",
            label: "Receipt Declined · Re-upload",
            tone: "rose",
            detail: input.proofRejectionReason
                ? `Declined: ${input.proofRejectionReason}`
                : "Submitted receipt could not be verified. Please attach a valid receipt.",
        };
    }
    if (
        input.paymentProofStatus === "PENDING_REVIEW" ||
        input.submittedAt ||
        input.paymentReference ||
        input.submittedProofNote ||
        input.hasReceipt
    ) {
        return {
            proofStatus: "PENDING_REVIEW",
            label: "Awaiting SuperAdmin Approval",
            tone: "blue",
            detail: "Receipt uploaded. Plan activates once verified by SuperAdmin.",
        };
    }
    return {
        proofStatus: "NONE",
        label: "Awaiting Payment",
        tone: "slate",
        detail: "Complete transfer to the settlement account and attach your receipt.",
    };
}

function loadImg(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Could not read receipt image."));
        img.src = src;
    });
}

function toBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
    return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), mime, quality);
    });
}

export async function prepareUniPortReceiptForUpload(rawFile: File): Promise<PreparedUniPortReceipt> {
    if (!rawFile || rawFile.size <= 0) {
        throw new Error("Selected receipt file is empty.");
    }

    const mime = (rawFile.type || "").toLowerCase();
    const isPdf = mime === "application/pdf" || /\.pdf$/i.test(rawFile.name);
    const isImage =
        mime === "image/png" ||
        mime === "image/jpeg" ||
        mime === "image/jpg" ||
        mime === "image/webp" ||
        /\.(png|jpe?g|webp)$/i.test(rawFile.name);

    if (!isPdf && !isImage) {
        throw new Error("Attach a PNG, JPG, WEBP screenshot/photo or a PDF payment receipt.");
    }

    if (isPdf) {
        if (rawFile.size > UNIPORT_RECEIPT_MAX_BYTES) {
            throw new Error("PDF receipt exceeds 4 MB limit.");
        }
        return {
            file: rawFile,
            wasOptimized: false,
            originalSize: rawFile.size,
            finalSize: rawFile.size,
            isImage: false,
        };
    }

    if (rawFile.size <= COMPRESS_THRESHOLD_BYTES || typeof document === "undefined") {
        if (rawFile.size > UNIPORT_RECEIPT_MAX_BYTES) {
            throw new Error("Image receipt exceeds 4 MB limit.");
        }
        return {
            file: rawFile,
            wasOptimized: false,
            originalSize: rawFile.size,
            finalSize: rawFile.size,
            isImage: true,
        };
    }

    const url = URL.createObjectURL(rawFile);
    try {
        const img = await loadImg(url);
        const scale = Math.min(1, MAX_RECEIPT_DIM / Math.max(img.width || 1, img.height || 1));
        const targetW = Math.max(1, Math.round((img.width || 1) * scale));
        const targetH = Math.max(1, Math.round((img.height || 1) * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            if (rawFile.size > UNIPORT_RECEIPT_MAX_BYTES) {
                throw new Error("Receipt image exceeds 4 MB limit.");
            }
            return {
                file: rawFile,
                wasOptimized: false,
                originalSize: rawFile.size,
                finalSize: rawFile.size,
                isImage: true,
            };
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);

        const outMime = mime === "image/webp" ? "image/webp" : "image/jpeg";
        const outExt = outMime === "image/webp" ? "webp" : "jpg";
        let blob = await toBlob(canvas, outMime, 0.85);
        if (blob && blob.size > UNIPORT_RECEIPT_MAX_BYTES) {
            blob = await toBlob(canvas, "image/jpeg", 0.72);
        }

        if (blob && blob.size < rawFile.size && blob.size <= UNIPORT_RECEIPT_MAX_BYTES) {
            const base = rawFile.name.replace(/\.[^.]+$/, "") || "receipt";
            const compressed = new File([blob], `${base}.${outExt}`, { type: outMime });
            return {
                file: compressed,
                wasOptimized: true,
                originalSize: rawFile.size,
                finalSize: compressed.size,
                isImage: true,
            };
        }

        if (rawFile.size > UNIPORT_RECEIPT_MAX_BYTES) {
            throw new Error("Receipt image exceeds 4 MB limit.");
        }
        return {
            file: rawFile,
            wasOptimized: false,
            originalSize: rawFile.size,
            finalSize: rawFile.size,
            isImage: true,
        };
    } finally {
        URL.revokeObjectURL(url);
    }
}

