export type UniPortImagePreset = "passport" | "logo" | "signature";

export interface OptimizedUniPortImage {
    dataUrl: string;
    mimeType: string;
    fileName: string;
    originalBytes: number;
    optimizedBytes: number;
}

const MAX_RAW_CLIENT_BYTES = 30 * 1024 * 1024;

const PRESET_LIMITS: Record<
    UniPortImagePreset,
    { maxWidth: number; maxHeight: number; targetMaxBytes: number; qualities: number[] }
> = {
    passport: { maxWidth: 480, maxHeight: 480, targetMaxBytes: 120 * 1024, qualities: [0.82, 0.72, 0.62, 0.52] },
    logo: { maxWidth: 512, maxHeight: 512, targetMaxBytes: 320 * 1024, qualities: [0.86, 0.76, 0.66] },
    signature: { maxWidth: 480, maxHeight: 180, targetMaxBytes: 140 * 1024, qualities: [0.86, 0.76] },
};

function blobToDataUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === "string") resolve(reader.result);
            else reject(new Error("Could not encode image."));
        };
        reader.onerror = () => reject(new Error("Could not read image."));
        reader.readAsDataURL(blob);
    });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality?: number): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("Canvas image encoding failed."))),
            mimeType,
            quality
        );
    });
}

function loadImage(url: string): Promise<HTMLImageElement> {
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

export async function optimizeUniPortImageFile(
    file: File,
    preset: UniPortImagePreset
): Promise<OptimizedUniPortImage> {
    const isImageMime = file.type.startsWith("image/");
    const lowerName = (file.name || "").toLowerCase();
    const isImageExt = /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(lowerName);
    if (!isImageMime && !isImageExt) {
        throw new Error("Please select a valid image file.");
    }
    if (file.size > MAX_RAW_CLIENT_BYTES) {
        throw new Error("Image file exceeds 30 MB maximum limit.");
    }

    if (file.type === "image/svg+xml" || lowerName.endsWith(".svg")) {
        if (preset !== "logo") {
            throw new Error("SVG files are supported only for school crests/logos.");
        }
        if (file.size > 512 * 1024) {
            throw new Error("SVG logo exceeds 512 KB limit.");
        }
        const dataUrl = await blobToDataUrl(file);
        return {
            dataUrl,
            mimeType: "image/svg+xml",
            fileName: file.name || "logo.svg",
            originalBytes: file.size,
            optimizedBytes: file.size,
        };
    }

    const cfg = PRESET_LIMITS[preset];
    const objUrl = URL.createObjectURL(file);
    try {
        const img = await loadImage(objUrl);
        const scale = Math.min(1, cfg.maxWidth / (img.width || 1), cfg.maxHeight / (img.height || 1));
        const width = Math.max(1, Math.round((img.width || 1) * scale));
        const height = Math.max(1, Math.round((img.height || 1) * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas context unavailable.");

        if (preset === "passport") {
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, width, height);
        }
        ctx.drawImage(img, 0, 0, width, height);

        const baseName = (file.name || preset).replace(/\.[^.]+$/, "");

        if (preset === "signature") {
            const blob = await canvasToBlob(canvas, "image/png");
            return {
                dataUrl: await blobToDataUrl(blob),
                mimeType: "image/png",
                fileName: `${baseName}.png`,
                originalBytes: file.size,
                optimizedBytes: blob.size,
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
            return {
                dataUrl: await blobToDataUrl(bestBlob),
                mimeType: bestMime,
                fileName: `${baseName}.${bestExt}`,
                originalBytes: file.size,
                optimizedBytes: bestBlob.size,
            };
        }

        let bestBlob = await canvasToBlob(canvas, "image/jpeg", cfg.qualities[0]);
        for (let i = 1; i < cfg.qualities.length && bestBlob.size > cfg.targetMaxBytes; i += 1) {
            bestBlob = await canvasToBlob(canvas, "image/jpeg", cfg.qualities[i]);
        }
        return {
            dataUrl: await blobToDataUrl(bestBlob),
            mimeType: "image/jpeg",
            fileName: `${baseName}.jpg`,
            originalBytes: file.size,
            optimizedBytes: bestBlob.size,
        };
    } finally {
        URL.revokeObjectURL(objUrl);
    }
}

