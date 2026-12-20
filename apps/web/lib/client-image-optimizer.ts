export type ClientImagePreset = "passport" | "logo" | "signature";

export interface OptimizedClientImageResult {
    file: File;
    dataUrl: string;
    mimeType: string;
    originalBytes: number;
    optimizedBytes: number;
    wasCompressed: boolean;
}

const MAX_RAW_CLIENT_BYTES = 30 * 1024 * 1024; // 30 MB safety limit

const PRESET_CONFIG: Record<
    ClientImagePreset,
    { maxWidth: number; maxHeight: number; targetMaxBytes: number; qualities: number[] }
> = {
    passport: {
        maxWidth: 480,
        maxHeight: 480,
        targetMaxBytes: 120 * 1024,
        qualities: [0.82, 0.72, 0.62, 0.52],
    },
    logo: {
        maxWidth: 512,
        maxHeight: 512,
        targetMaxBytes: 320 * 1024,
        qualities: [0.86, 0.76, 0.66],
    },
    signature: {
        maxWidth: 480,
        maxHeight: 180,
        targetMaxBytes: 140 * 1024,
        qualities: [0.86, 0.76],
    },
};

function fileToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === "string") resolve(reader.result);
            else reject(new Error("Could not encode optimized image."));
        };
        reader.onerror = () => reject(new Error("Could not read optimized image."));
        reader.readAsDataURL(blob);
    });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => {
                if (blob) resolve(blob);
                else reject(new Error("Failed to compress image canvas."));
            },
            mimeType,
            quality
        );
    });
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new window.Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Could not decode selected image file."));
        img.src = url;
    });
}

function canvasHasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number): boolean {
    try {
        const data = ctx.getImageData(0, 0, width, height).data;
        for (let i = 3; i < data.length; i += 4) {
            if ((data[i] ?? 255) < 250) return true;
        }
        return false;
    } catch {
        return false;
    }
}

/**
 * Accepts any oversized image asset selected by a school user, resizes & re-encodes
 * in-browser to web/PDF-optimal PNG or JPEG before upload so multi-megabyte phone/camera
 * photos upload smoothly on low bandwidth and never trigger 2 MB / serverless body limits.
 */
export async function optimizeClientImageFile(
    file: File,
    preset: ClientImagePreset
): Promise<OptimizedClientImageResult> {
    const isImageMime = file.type.startsWith("image/");
    const lowerName = (file.name || "").toLowerCase();
    const isImageExt = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(lowerName);
    if (!isImageMime && !isImageExt) {
        throw new Error("Please select a valid image file (JPG, PNG, WEBP, GIF, or SVG).");
    }

    if (file.size > MAX_RAW_CLIENT_BYTES) {
        throw new Error("Image file exceeds maximum 30 MB browser limit.");
    }

    // SVG logos pass cleanly directly when valid (max 512 KB)
    if (file.type === "image/svg+xml" || lowerName.endsWith(".svg")) {
        if (preset !== "logo") {
            throw new Error("SVG files are supported only for school logos.");
        }
        if (file.size > 512 * 1024) {
            throw new Error("SVG logo exceeds 512 KB maximum size.");
        }
        const dataUrl = await fileToDataUrl(file);
        return {
            file,
            dataUrl,
            mimeType: "image/svg+xml",
            originalBytes: file.size,
            optimizedBytes: file.size,
            wasCompressed: false,
        };
    }

    const cfg = PRESET_CONFIG[preset];
    const objectUrl = URL.createObjectURL(file);

    try {
        const img = await loadHtmlImage(objectUrl);
        const scale = Math.min(1, cfg.maxWidth / (img.width || 1), cfg.maxHeight / (img.height || 1));
        const width = Math.max(1, Math.round((img.width || 1) * scale));
        const height = Math.max(1, Math.round((img.height || 1) * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Browser image canvas unavailable.");

        if (preset === "passport") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);

        const baseName = (file.name || preset).replace(/\.[^.]+$/, "");

        if (preset === "signature") {
            const blob = await canvasToBlob(canvas, "image/png");
            const dataUrl = await fileToDataUrl(blob);
            const outFile = new File([blob], `${baseName}.png`, { type: "image/png" });
            return {
                file: outFile,
                dataUrl,
                mimeType: "image/png",
                originalBytes: file.size,
                optimizedBytes: outFile.size,
                wasCompressed: outFile.size < file.size,
            };
        }

        if (preset === "logo") {
            const keepAlpha = canvasHasTransparency(ctx, width, height);
            let bestBlob = await canvasToBlob(canvas, "image/png");
            let bestMime = "image/png";
            let bestExt = "png";

            if (!keepAlpha && bestBlob.size > cfg.targetMaxBytes) {
                for (const q of cfg.qualities) {
                    const jpgBlob = await canvasToBlob(canvas, "image/jpeg", q);
                    if (jpgBlob.size < bestBlob.size) {
                        bestBlob = jpgBlob;
                        bestMime = "image/jpeg";
                        bestExt = "jpg";
                    }
                    if (bestBlob.size <= cfg.targetMaxBytes) break;
                }
            }

            const dataUrl = await fileToDataUrl(bestBlob);
            const outFile = new File([bestBlob], `${baseName}.${bestExt}`, { type: bestMime });
            return {
                file: outFile,
                dataUrl,
                mimeType: bestMime,
                originalBytes: file.size,
                optimizedBytes: outFile.size,
                wasCompressed: outFile.size < file.size,
            };
        }

        // Passport preset: JPEG step-down until under targetMaxBytes
        let bestBlob = await canvasToBlob(canvas, "image/jpeg", cfg.qualities[0]);
        for (let i = 1; i < cfg.qualities.length && bestBlob.size > cfg.targetMaxBytes; i += 1) {
            bestBlob = await canvasToBlob(canvas, "image/jpeg", cfg.qualities[i]);
        }

        const dataUrl = await fileToDataUrl(bestBlob);
        const outFile = new File([bestBlob], `${baseName}.jpg`, { type: "image/jpeg" });
        return {
            file: outFile,
            dataUrl,
            mimeType: "image/jpeg",
            originalBytes: file.size,
            optimizedBytes: outFile.size,
            wasCompressed: outFile.size < file.size,
        };
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

