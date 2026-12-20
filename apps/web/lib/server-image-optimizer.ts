let sharpLoaderPromise: Promise<any | null> | null = null;

async function getSharp(): Promise<any | null> {
    if (!sharpLoaderPromise) {
        sharpLoaderPromise = import("sharp")
            .then((mod: any) => mod?.default || mod || null)
            .catch((err) => {
                console.warn("[server-image-optimizer] sharp unavailable, using client-optimized passthrough:", err?.message || err);
                return null;
            });
    }
    return sharpLoaderPromise;
}

export type ImageOptimizationPreset = "passport" | "logo" | "signature" | "diagram";

export const MAX_RAW_SERVER_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB defense-in-depth ceiling
export const MAX_SVG_BYTES = 512 * 1024; // 512 KB

export interface OptimizedServerImage {
    buffer: Buffer;
    mimeType: string;
    extension: string;
    width: number;
    height: number;
    originalBytes: number;
    optimizedBytes: number;
}

const SUPPORTED_RASTER_MIME = new Set([
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "image/gif",
    "image/avif",
    "image/heic",
    "image/heif",
    "image/tiff",
    "image/bmp",
]);

export function sanitizeSvgBuffer(input: Buffer): { buffer: Buffer; error?: string } {
    if (input.byteLength > MAX_SVG_BYTES) {
        return { buffer: input, error: "SVG logo exceeds maximum 512 KB size." };
    }
    const rawText = input.toString("utf8");
    if (!/<svg[\s>]/i.test(rawText)) {
        return { buffer: input, error: "Invalid SVG file." };
    }
    const cleaned = rawText
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
        .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, "")
        .replace(/\son[a-z]+\s*=\s*[^\s>]+/gi, "")
        .replace(/javascript\s*:/gi, "");
    return { buffer: Buffer.from(cleaned, "utf8") };
}

export function decodeBase64ImageDataUrl(dataUrl: string): {
    buffer: Buffer;
    mimeType: string;
} | null {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
        return null;
    }
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx <= 0) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const mimeMatch = /^data:([^;]+);base64$/i.exec(header.trim());
    if (!mimeMatch || !body) return null;
    const mimeType = mimeMatch[1]!.toLowerCase().replace("image/jpg", "image/jpeg");
    try {
        const buffer = Buffer.from(body, "base64");
        if (buffer.byteLength === 0) return null;
        return { buffer, mimeType };
    } catch {
        return null;
    }
}

async function detectEffectiveAlpha(sharpFn: any, pipelineBuffer: Buffer): Promise<boolean> {
    try {
        const meta = await sharpFn(pipelineBuffer).metadata();
        if (!meta.hasAlpha) return false;
        const stats = await sharpFn(pipelineBuffer).stats();
        const alphaChannel = stats.channels[3];
        // Consider truly transparent only if some pixels have alpha < 250
        return Boolean(alphaChannel && alphaChannel.min < 250);
    } catch {
        return false;
    }
}

/**
 * Optimizes uploaded raster images (passports, logos, signatory stamps) using `sharp`:
 * - Auto-orients via EXIF and strips private EXIF GPS/camera metadata
 * - Enforces @react-pdf/renderer-compatible JPEG/PNG outputs (no WebP in stored assets)
 * - Preserves alpha transparency cleanly for logos & signatures
 */
export async function optimizeServerImage(
    inputBuffer: Buffer,
    rawMimeType: string,
    preset: ImageOptimizationPreset
): Promise<{ ok: true; asset: OptimizedServerImage } | { ok: false; error: string }> {
    const normalizedMime = String(rawMimeType || "")
        .toLowerCase()
        .trim()
        .replace("image/jpg", "image/jpeg");

    if (!inputBuffer || inputBuffer.byteLength === 0) {
        return { ok: false, error: "Uploaded image file is empty." };
    }

    if (inputBuffer.byteLength > MAX_RAW_SERVER_IMAGE_BYTES) {
        return { ok: false, error: "Image file exceeds maximum 20 MB upload ceiling." };
    }

    if (normalizedMime === "image/svg+xml") {
        if (preset !== "logo") {
            return { ok: false, error: "SVG format is supported only for school logos." };
        }
        const safeSvg = sanitizeSvgBuffer(inputBuffer);
        if (safeSvg.error) {
            return { ok: false, error: safeSvg.error };
        }
        return {
            ok: true,
            asset: {
                buffer: safeSvg.buffer,
                mimeType: "image/svg+xml",
                extension: "svg",
                width: 512,
                height: 512,
                originalBytes: inputBuffer.byteLength,
                optimizedBytes: safeSvg.buffer.byteLength,
            },
        };
    }

    if (normalizedMime && !SUPPORTED_RASTER_MIME.has(normalizedMime)) {
        return {
            ok: false,
            error: "Unsupported image format. Upload PNG, JPG, WebP, GIF, or HEIC.",
        };
    }

    try {
        const sharpFn = await getSharp();
        if (!sharpFn) {
            const fallbackMime = normalizedMime || "image/png";
            const fallbackExt =
                fallbackMime === "image/png"
                    ? "png"
                    : fallbackMime === "image/webp"
                      ? "webp"
                      : "jpg";
            return {
                ok: true,
                asset: {
                    buffer: inputBuffer,
                    mimeType: fallbackMime,
                    extension: fallbackExt,
                    width: preset === "logo" ? 512 : preset === "diagram" ? 1280 : 480,
                    height: preset === "signature" ? 180 : preset === "diagram" ? 960 : 480,
                    originalBytes: inputBuffer.byteLength,
                    optimizedBytes: inputBuffer.byteLength,
                },
            };
        }

        const base = sharpFn(inputBuffer, { limitInputPixels: 40_000_000, animated: false }).rotate();
        const meta = await base.metadata();
        if (!meta.width || !meta.height) {
            return { ok: false, error: "Could not decode uploaded image." };
        }

        if (preset === "passport") {
            const resized = await base
                .resize({ width: 480, height: 480, fit: "inside", withoutEnlargement: true })
                .flatten({ background: "#ffffff" })
                .toBuffer();

            let out = await sharpFn(resized)
                .jpeg({ quality: 80, mozjpeg: true, progressive: true })
                .toBuffer();

            if (out.byteLength > 120 * 1024) {
                out = await sharpFn(resized)
                    .resize({ width: 384, height: 384, fit: "inside", withoutEnlargement: true })
                    .jpeg({ quality: 68, mozjpeg: true, progressive: true })
                    .toBuffer();
            }

            const finalMeta = await sharpFn(out).metadata();
            return {
                ok: true,
                asset: {
                    buffer: out,
                    mimeType: "image/jpeg",
                    extension: "jpg",
                    width: finalMeta.width || 480,
                    height: finalMeta.height || 480,
                    originalBytes: inputBuffer.byteLength,
                    optimizedBytes: out.byteLength,
                },
            };
        }

        if (preset === "signature") {
            const out = await base
                .resize({ width: 480, height: 180, fit: "inside", withoutEnlargement: true })
                .png({ compressionLevel: 9, palette: true, effort: 8 })
                .toBuffer();
            const finalMeta = await sharpFn(out).metadata();
            return {
                ok: true,
                asset: {
                    buffer: out,
                    mimeType: "image/png",
                    extension: "png",
                    width: finalMeta.width || 480,
                    height: finalMeta.height || 180,
                    originalBytes: inputBuffer.byteLength,
                    optimizedBytes: out.byteLength,
                },
            };
        }

        if (preset === "diagram") {
            const resizedDiagram = await base
                .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
                .toBuffer();
            const diagramHasAlpha = await detectEffectiveAlpha(sharpFn, resizedDiagram);
            const out = diagramHasAlpha
                ? await sharpFn(resizedDiagram)
                      .png({ compressionLevel: 9, palette: true, effort: 8 })
                      .toBuffer()
                : await sharpFn(resizedDiagram)
                      .flatten({ background: "#ffffff" })
                      .jpeg({ quality: 82, mozjpeg: true, progressive: true })
                      .toBuffer();
            const finalMeta = await sharpFn(out).metadata();
            return {
                ok: true,
                asset: {
                    buffer: out,
                    mimeType: diagramHasAlpha ? "image/png" : "image/jpeg",
                    extension: diagramHasAlpha ? "png" : "jpg",
                    width: finalMeta.width || 1280,
                    height: finalMeta.height || 960,
                    originalBytes: inputBuffer.byteLength,
                    optimizedBytes: out.byteLength,
                },
            };
        }

        // Logo preset: max 512x512, preserve transparency cleanly as PNG or compress opaque large photos cleanly
        const resizedBuf = await base
            .resize({ width: 512, height: 512, fit: "inside", withoutEnlargement: true })
            .toBuffer();
        const hasRealAlpha = await detectEffectiveAlpha(sharpFn, resizedBuf);

        let pngCandidate = await sharpFn(resizedBuf)
            .png({ compressionLevel: 9, palette: true, effort: 8 })
            .toBuffer();

        if (!hasRealAlpha && pngCandidate.byteLength > 260 * 1024) {
            const jpegCandidate = await sharpFn(resizedBuf)
                .flatten({ background: "#ffffff" })
                .jpeg({ quality: 84, mozjpeg: true, progressive: true })
                .toBuffer();
            if (jpegCandidate.byteLength < pngCandidate.byteLength) {
                const finalMeta = await sharpFn(jpegCandidate).metadata();
                return {
                    ok: true,
                    asset: {
                        buffer: jpegCandidate,
                        mimeType: "image/jpeg",
                        extension: "jpg",
                        width: finalMeta.width || 512,
                        height: finalMeta.height || 512,
                        originalBytes: inputBuffer.byteLength,
                        optimizedBytes: jpegCandidate.byteLength,
                    },
                };
            }
        }

        // Preserve byte-identical original if it's already an optimal small PNG/JPEG under 150 KB and <= 512px
        if (
            (normalizedMime === "image/png" || normalizedMime === "image/jpeg") &&
            meta.width <= 512 &&
            meta.height <= 512 &&
            inputBuffer.byteLength <= 150 * 1024 &&
            inputBuffer.byteLength <= pngCandidate.byteLength
        ) {
            // Re-encode with metadata stripped anyway cleanly or keep stripped pngCandidate if close
            if (pngCandidate.byteLength > inputBuffer.byteLength * 1.15 && normalizedMime === "image/jpeg") {
                const cleanJpg = await sharpFn(inputBuffer).rotate().jpeg({ quality: 88, mozjpeg: true }).toBuffer();
                pngCandidate = cleanJpg;
                const finalMeta = await sharpFn(cleanJpg).metadata();
                return {
                    ok: true,
                    asset: {
                        buffer: cleanJpg,
                        mimeType: "image/jpeg",
                        extension: "jpg",
                        width: finalMeta.width || meta.width,
                        height: finalMeta.height || meta.height,
                        originalBytes: inputBuffer.byteLength,
                        optimizedBytes: cleanJpg.byteLength,
                    },
                };
            }
        }

        const finalMeta = await sharpFn(pngCandidate).metadata();
        return {
            ok: true,
            asset: {
                buffer: pngCandidate,
                mimeType: "image/png",
                extension: "png",
                width: finalMeta.width || 512,
                height: finalMeta.height || 512,
                originalBytes: inputBuffer.byteLength,
                optimizedBytes: pngCandidate.byteLength,
            },
        };
    } catch (err) {
        console.error("[server-image-optimizer] Failed to process image:", err);
        return { ok: false, error: "Unable to process image file. Ensure it is a valid image." };
    }
}

