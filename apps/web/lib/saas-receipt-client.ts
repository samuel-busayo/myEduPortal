export const CLIENT_RECEIPT_MAX_BYTES = 4 * 1024 * 1024;
const CLIENT_COMPRESS_THRESHOLD_BYTES = 900 * 1024;
const CLIENT_MAX_DIMENSION = 1600;

export interface PreparedReceiptFile {
    file: File;
    wasOptimized: boolean;
    originalSize: number;
    finalSize: number;
    isImage: boolean;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Could not decode image receipt."));
        img.src = src;
    });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
    return new Promise((resolve) => {
        canvas.toBlob((blob) => resolve(blob), mime, quality);
    });
}

/**
 * Validates and compresses large camera/screenshot payment receipts cleanly below
 * Vercel's 4.5 MB request limit before uploading via FormData.
 */
export async function prepareReceiptFileForUpload(rawFile: File): Promise<PreparedReceiptFile> {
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
        throw new Error("Please select a PNG, JPG, WEBP screenshot/photo or a PDF payment receipt.");
    }

    if (isPdf) {
        if (rawFile.size > CLIENT_RECEIPT_MAX_BYTES) {
            throw new Error("PDF receipt must be 4 MB or smaller.");
        }
        return {
            file: rawFile,
            wasOptimized: false,
            originalSize: rawFile.size,
            finalSize: rawFile.size,
            isImage: false,
        };
    }

    if (rawFile.size <= CLIENT_COMPRESS_THRESHOLD_BYTES || typeof document === "undefined") {
        if (rawFile.size > CLIENT_RECEIPT_MAX_BYTES) {
            throw new Error("Image receipt must be 4 MB or smaller.");
        }
        return {
            file: rawFile,
            wasOptimized: false,
            originalSize: rawFile.size,
            finalSize: rawFile.size,
            isImage: true,
        };
    }

    const objectUrl = URL.createObjectURL(rawFile);
    try {
        const img = await loadImageElement(objectUrl);
        const scale = Math.min(1, CLIENT_MAX_DIMENSION / Math.max(img.width || 1, img.height || 1));
        const targetW = Math.max(1, Math.round((img.width || 1) * scale));
        const targetH = Math.max(1, Math.round((img.height || 1) * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
            if (rawFile.size > CLIENT_RECEIPT_MAX_BYTES) {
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
        let blob = await canvasToBlob(canvas, outMime, 0.85);
        if (blob && blob.size > CLIENT_RECEIPT_MAX_BYTES) {
            blob = await canvasToBlob(canvas, "image/jpeg", 0.72);
        }

        if (blob && blob.size < rawFile.size && blob.size <= CLIENT_RECEIPT_MAX_BYTES) {
            const baseName = rawFile.name.replace(/\.[^.]+$/, "") || "receipt";
            const compressed = new File([blob], `${baseName}.${outExt}`, { type: outMime });
            return {
                file: compressed,
                wasOptimized: true,
                originalSize: rawFile.size,
                finalSize: compressed.size,
                isImage: true,
            };
        }

        if (rawFile.size > CLIENT_RECEIPT_MAX_BYTES) {
            throw new Error("Compressed receipt still exceeds 4 MB. Try cropping the screenshot.");
        }
        return {
            file: rawFile,
            wasOptimized: false,
            originalSize: rawFile.size,
            finalSize: rawFile.size,
            isImage: true,
        };
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

