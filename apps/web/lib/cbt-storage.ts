import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { supabase } from "./supabase";
import { isProd } from "./enotes-storage";

export const CBT_BUCKET = "cbt-attachments";
export const QUESTION_ASSETS_BUCKET = "institutional-assets";
const LEGACY_CBT_BUCKET = "e-notes";
const KNOWN_CBT_BUCKETS = new Set([CBT_BUCKET, "cbt-attachments", LEGACY_CBT_BUCKET]);
export const MAX_CBT_ATTACHMENT_BYTES = 15 * 1024 * 1024; // 15 MB ceiling for 10 MB client limit

export function hasSupabaseStorageConfig(): boolean {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
    return Boolean(
        url &&
        !url.includes("placeholder.supabase.co") &&
        key &&
        key !== "placeholder-key"
    );
}

const MIME_TO_EXT: Record<string, string> = {
    "application/pdf": ".pdf",
    "application/msword": ".doc",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/vnd.ms-excel": ".xls",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
    "application/vnd.ms-powerpoint": ".ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    "text/plain": ".txt",
    "text/csv": ".csv",
    "image/png": ".png",
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/webp": ".webp",
    "image/gif": ".gif",
    "image/svg+xml": ".svg",
    "application/zip": ".zip",
    "application/x-zip-compressed": ".zip",
};

export function inferMimeTypeFromFileName(fileName: string): string {
    const ext = path.extname(fileName || "").toLowerCase();
    for (const [mime, mappedExt] of Object.entries(MIME_TO_EXT)) {
        if (mappedExt === ext) return mime;
    }
    return "application/octet-stream";
}

export function parseDataUrl(
    dataUrl: string
): { mimeType: string; buffer: Buffer } | null {
    if (!dataUrl || !dataUrl.startsWith("data:")) return null;
    const commaIdx = dataUrl.indexOf(",");
    if (commaIdx === -1) return null;

    const header = dataUrl.slice(5, commaIdx);
    const isBase64 = header.includes(";base64");
    const mimeType = header.split(";")[0] || "application/octet-stream";
    const rawPayload = dataUrl.slice(commaIdx + 1);

    try {
        const buffer = isBase64
            ? Buffer.from(rawPayload, "base64")
            : Buffer.from(decodeURIComponent(rawPayload), "utf-8");
        return { mimeType, buffer };
    } catch {
        return null;
    }
}

function ensureSafeFileName(fileName: string, mimeType: string): string {
    const trimmed = (fileName || "").trim();
    const safe = (trimmed || "practical-work").replace(/[^a-zA-Z0-9._-]/g, "_");
    if (path.extname(safe)) return safe;
    const ext = MIME_TO_EXT[mimeType.toLowerCase()] || "";
    return `${safe}${ext}`;
}

function getCbtStorageReferenceUrl(storagePath: string, bucket = CBT_BUCKET): string {
    const { data } = supabase.storage.from(bucket).getPublicUrl(storagePath);
    return data.publicUrl;
}

function safeDecodeStoragePath(rawPath: string): string {
    try {
        return rawPath
            .split("/")
            .map((seg) => decodeURIComponent(seg))
            .join("/");
    } catch {
        return rawPath;
    }
}

export function parseSupabaseStorageLocation(
    rawUrl: string | null | undefined
): { bucket: string; storagePath: string } | null {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.startsWith("data:")) return null;

    if (trimmed.startsWith("storage://")) {
        const withoutScheme = trimmed.slice("storage://".length);
        const slashIdx = withoutScheme.indexOf("/");
        if (slashIdx <= 0) return null;
        const bucket = withoutScheme.slice(0, slashIdx);
        const storagePath = safeDecodeStoragePath(withoutScheme.slice(slashIdx + 1));
        if (!KNOWN_CBT_BUCKETS.has(bucket) || !storagePath) return null;
        return { bucket, storagePath };
    }

    const objectMatch = trimmed.match(
        /\/storage\/v1\/object\/(?:public|authenticated|sign)\/([^/?#]+)\/([^?#]+)/i
    );
    if (objectMatch) {
        const [, bucket, rawPath] = objectMatch;
        const storagePath = rawPath ? safeDecodeStoragePath(rawPath) : "";
        if (bucket && KNOWN_CBT_BUCKETS.has(bucket) && storagePath) {
            return { bucket, storagePath };
        }
    }

    // Raw relative path generated for CBT bucket (`{schoolId}/cbt-{examId}/...`)
    if (/^[a-zA-Z0-9_-]+\/cbt-[a-zA-Z0-9_-]+\/.+$/.test(trimmed)) {
        return { bucket: CBT_BUCKET, storagePath: trimmed };
    }

    return null;
}

export async function downloadCbtStorageObject(
    rawUrl: string
): Promise<{
    buffer: Buffer;
    mimeType: string;
    bucket: string;
    storagePath: string;
} | null> {
    const loc = parseSupabaseStorageLocation(rawUrl);
    if (!loc || !hasSupabaseStorageConfig()) return null;

    const { data, error } = await supabase.storage
        .from(loc.bucket)
        .download(loc.storagePath);

    if (error || !data) {
        console.error(
            `[cbt-storage] Supabase private download error (${loc.bucket}/${loc.storagePath}):`,
            error?.message
        );
        return null;
    }

    const arrayBuffer = await data.arrayBuffer();
    const mimeType =
        (data.type && data.type !== "application/octet-stream"
            ? data.type
            : inferMimeTypeFromFileName(loc.storagePath)) || "application/octet-stream";

    return {
        buffer: Buffer.from(arrayBuffer),
        mimeType,
        bucket: loc.bucket,
        storagePath: loc.storagePath,
    };
}

export async function createSignedCbtAttachmentUpload(params: {
    schoolId: string;
    examId: string;
    fileName: string;
}): Promise<{
    provider: "supabase" | "local";
    storagePath: string;
    signedUrl: string;
    publicUrl: string;
}> {
    const folder = `cbt-${params.examId}`;
    if (hasSupabaseStorageConfig()) {
        const uuid = randomUUID();
        const safeName = ensureSafeFileName(params.fileName, "");
        const storagePath = `${params.schoolId}/${folder}/${uuid}-${safeName}`;

        const { data, error } = await supabase.storage
            .from(CBT_BUCKET)
            .createSignedUploadUrl(storagePath);

        if (error || !data) {
            throw new Error(
                `Failed to create signed upload URL for ${CBT_BUCKET}: ${error?.message}`
            );
        }

        return {
            provider: "supabase",
            storagePath,
            signedUrl: data.signedUrl,
            publicUrl: getCbtStorageReferenceUrl(storagePath),
        };
    }

    return {
        provider: "local",
        storagePath: "local",
        signedUrl: `/api/cbt/attachments/local-upload?schoolId=${encodeURIComponent(
            params.schoolId
        )}&examId=${encodeURIComponent(params.examId)}&fileName=${encodeURIComponent(
            params.fileName
        )}`,
        publicUrl: "",
    };
}

export async function uploadCbtAttachmentBuffer(params: {
    buffer: Buffer;
    mimeType: string;
    fileName: string;
    schoolId: string;
    examId: string;
}): Promise<string | null> {
    const safeName = ensureSafeFileName(params.fileName, params.mimeType);
    const uuid = randomUUID();
    const folder = `cbt-${params.examId}`;
    const storagePath = `${params.schoolId}/${folder}/${uuid}-${safeName}`;

    if (hasSupabaseStorageConfig()) {
        const { error } = await supabase.storage
            .from(CBT_BUCKET)
            .upload(storagePath, params.buffer, {
                contentType: params.mimeType || "application/octet-stream",
                cacheControl: "31536000",
                upsert: false,
            });
        if (!error) {
            return getCbtStorageReferenceUrl(storagePath);
        }
        console.error("[cbt-storage] Supabase upload error:", error.message);
        try {
            const { storeFileAsset } = await import("./file-asset-storage");
            const {
                reportSystemAlert,
                extractRawErrorMessage,
                isStorageQuotaOrBillingError,
            } = await import("./storage-alerts");
            const stored = await storeFileAsset({
                buffer: params.buffer,
                fileName: params.fileName,
                mimeType: params.mimeType || "application/octet-stream",
                schoolFolder: params.schoolId,
                subFolder: folder,
            });
            const rawErr = extractRawErrorMessage(error);
            void reportSystemAlert({
                severity: "WARNING",
                category: isStorageQuotaOrBillingError(rawErr)
                    ? "STORAGE_QUOTA"
                    : "STORAGE_FAILOVER",
                provider: "supabase",
                title: "CBT attachment failed over to backup storage",
                message: `Primary storage rejected CBT attachment "${params.fileName}"; file was stored via backup asset storage.`,
                rawError: rawErr,
                route: "cbt-storage.uploadCbtAttachmentBuffer",
                schoolId: params.schoolId,
                metadata: {
                    examId: params.examId,
                    fileName: params.fileName,
                    fileSizeBytes: params.buffer.byteLength,
                },
            });
            return stored.fileUrl;
        } catch (fallbackErr) {
            console.error("[cbt-storage] Backup asset failover failed:", fallbackErr);
            return null;
        }
    }

    if (isProd) {
        try {
            const { storeFileAsset } = await import("./file-asset-storage");
            const stored = await storeFileAsset({
                buffer: params.buffer,
                fileName: params.fileName,
                mimeType: params.mimeType || "application/octet-stream",
                schoolFolder: params.schoolId,
                subFolder: folder,
            });
            return stored.fileUrl;
        } catch (err) {
            console.error("[cbt-storage] Fallback upload error:", err);
            return null;
        }
    }

    if (!isProd) {
        const uploadDir = path.join(
            process.cwd(),
            "public",
            "uploads",
            "cbt-attachments",
            params.schoolId,
            folder
        );
        await fs.mkdir(uploadDir, { recursive: true });
        const localName = `${uuid}-${safeName}`;
        await fs.writeFile(path.join(uploadDir, localName), params.buffer);
        return `/uploads/cbt-attachments/${params.schoolId}/${folder}/${localName}`;
    }

    return null;
}

/**
 * Strips any duplicated multi-megabyte `fileAttachment.dataUrl` from `openAnswer` JSON
 * while preserving the attachment's metadata (`name`, `size`, `type`, `uploadedAt`).
 */
export function deduplicateOpenAnswerAttachment(
    openAnswer: string | null | undefined,
    replacementUrl?: string | null
): {
    cleanedOpenAnswer: string | null;
    extractedDataUrl: string | null;
    extractedFileName: string | null;
} {
    if (!openAnswer) {
        return {
            cleanedOpenAnswer: null,
            extractedDataUrl: null,
            extractedFileName: null,
        };
    }

    const trimmed = openAnswer.trim();
    if (!trimmed.startsWith("{")) {
        return {
            cleanedOpenAnswer: openAnswer,
            extractedDataUrl: null,
            extractedFileName: null,
        };
    }

    try {
        const parsed = JSON.parse(trimmed);
        if (
            parsed &&
            typeof parsed === "object" &&
            parsed.__multiTool &&
            parsed.fileAttachment &&
            typeof parsed.fileAttachment === "object"
        ) {
            const rawDataUrl =
                typeof parsed.fileAttachment.dataUrl === "string"
                    ? parsed.fileAttachment.dataUrl
                    : "";
            const extractedDataUrl = rawDataUrl.startsWith("data:") ? rawDataUrl : null;
            const extractedFileName =
                typeof parsed.fileAttachment.name === "string"
                    ? parsed.fileAttachment.name
                    : null;

            const safeReplacement =
                replacementUrl && !replacementUrl.startsWith("data:")
                    ? replacementUrl
                    : !rawDataUrl.startsWith("data:")
                        ? rawDataUrl
                        : "";

            const cleanedObj = {
                ...parsed,
                fileAttachment: {
                    ...parsed.fileAttachment,
                    dataUrl: safeReplacement,
                },
            };

            return {
                cleanedOpenAnswer: JSON.stringify(cleanedObj),
                extractedDataUrl,
                extractedFileName,
            };
        }
    } catch {
        // Leave non-JSON or malformed content untouched
    }

    return {
        cleanedOpenAnswer: openAnswer,
        extractedDataUrl: null,
        extractedFileName: null,
    };
}

/**
 * Offloads embedded slide Base64 images inside presentation JSON when storage is available.
 */
export async function offloadEmbeddedPresentationImages(
    openAnswer: string | null,
    context: { schoolId: string; examId: string }
): Promise<string | null> {
    if (!openAnswer || !openAnswer.includes("data:image/")) return openAnswer;
    if (!hasSupabaseStorageConfig() && isProd) return openAnswer;

    try {
        const outer = JSON.parse(openAnswer);
        if (!outer || typeof outer !== "object") return openAnswer;

        let changed = false;

        if (outer.__multiTool && typeof outer.presentation === "string" && outer.presentation.includes("data:image/")) {
            const pres = JSON.parse(outer.presentation);
            if (pres && Array.isArray(pres.slides)) {
                for (const slide of pres.slides) {
                    if (!Array.isArray(slide?.elements)) continue;
                    for (const el of slide.elements) {
                        if (el?.type === "image" && typeof el.content === "string" && el.content.startsWith("data:image/") && el.content.length > 8192) {
                            const decoded = parseDataUrl(el.content);
                            if (decoded) {
                                const url = await uploadCbtAttachmentBuffer({
                                    buffer: decoded.buffer,
                                    mimeType: decoded.mimeType,
                                    fileName: `slide-image${MIME_TO_EXT[decoded.mimeType] || ".png"}`,
                                    schoolId: context.schoolId,
                                    examId: context.examId,
                                });
                                if (url) {
                                    el.content = url;
                                    changed = true;
                                }
                            }
                        }
                    }
                }
                if (changed) {
                    outer.presentation = JSON.stringify(pres);
                    return JSON.stringify(outer);
                }
            }
        }
    } catch {
        // Keep original on parse failure
    }

    return openAnswer;
}

/**
 * Replaces private Supabase Storage references embedded inside presentation JSON
 * with short-lived signed read URLs for authorized viewers.
 */
export async function signEmbeddedCbtMediaUrls(
    openAnswer: string | null,
    expiresInSeconds = 3600
): Promise<string | null> {
    if (!openAnswer || !hasSupabaseStorageConfig()) return openAnswer;
    if (
        !openAnswer.includes("/storage/v1/object/") &&
        !openAnswer.includes("storage://")
    ) {
        return openAnswer;
    }

    try {
        const outer = JSON.parse(openAnswer);
        if (
            !outer ||
            typeof outer !== "object" ||
            !outer.__multiTool ||
            typeof outer.presentation !== "string"
        ) {
            return openAnswer;
        }

        const pres = JSON.parse(outer.presentation);
        if (!pres || !Array.isArray(pres.slides)) return openAnswer;

        let changed = false;
        for (const slide of pres.slides) {
            if (!Array.isArray(slide?.elements)) continue;
            for (const el of slide.elements) {
                if (el?.type !== "image" || typeof el.content !== "string") continue;
                const loc = parseSupabaseStorageLocation(el.content);
                if (!loc || loc.bucket === LEGACY_CBT_BUCKET) continue;

                const { data, error } = await supabase.storage
                    .from(loc.bucket)
                    .createSignedUrl(loc.storagePath, expiresInSeconds);
                if (!error && data?.signedUrl) {
                    el.content = data.signedUrl;
                    changed = true;
                }
            }
        }

        if (changed) {
            outer.presentation = JSON.stringify(pres);
            return JSON.stringify(outer);
        }
    } catch {
        // Preserve existing JSON if presentation parsing fails
    }

    return openAnswer;
}

/**
 * Server-side bridge for CBP and CBE answers:
 * 1. Eliminates the 2x Base64 duplication between `openAnswer` and `fileUploadUrl`.
 * 2. Uploads any incoming `data:...` attachment to object storage outside the DB transaction.
 */
export async function sanitizeIncomingCbtAnswer(
    ans: {
        openAnswer?: string | null;
        fileUploadUrl?: string | null;
        fileUploadName?: string | null;
    },
    context: { schoolId: string; examId: string }
): Promise<{
    openAnswer: string | null;
    fileUploadUrl: string | null;
    fileUploadName: string | null;
}> {
    const initialDedup = deduplicateOpenAnswerAttachment(ans.openAnswer ?? null);
    let finalFileUrl = ans.fileUploadUrl || initialDedup.extractedDataUrl || null;
    const finalFileName =
        ans.fileUploadName || initialDedup.extractedFileName || (finalFileUrl ? "practical-attachment" : null);

    if (finalFileUrl && finalFileUrl.startsWith("data:")) {
        const decoded = parseDataUrl(finalFileUrl);
        if (decoded) {
            const uploadedUrl = await uploadCbtAttachmentBuffer({
                buffer: decoded.buffer,
                mimeType: decoded.mimeType,
                fileName: finalFileName || "practical-attachment",
                schoolId: context.schoolId,
                examId: context.examId,
            });
            if (uploadedUrl) {
                finalFileUrl = uploadedUrl;
            }
        }
    }

    const { cleanedOpenAnswer } = deduplicateOpenAnswerAttachment(
        initialDedup.cleanedOpenAnswer,
        finalFileUrl
    );

    const finalOpenAnswer = await offloadEmbeddedPresentationImages(
        cleanedOpenAnswer,
        context
    );

    return {
        openAnswer: finalOpenAnswer,
        fileUploadUrl: finalFileUrl,
        fileUploadName: finalFileName,
    };
}

/**
 * Offloads `<img src="data:image/...">` payloads embedded in Question/Option rich HTML
 * into the public `institutional-assets` bucket so browsers and CBT clients cache them via CDN
 * instead of transferring Base64 blobs out of PostgreSQL on every exam fetch.
 */
export async function offloadInlineHtmlImages(
    html: string | null | undefined,
    context: { schoolId: string; examId: string }
): Promise<string> {
    if (!html || !html.includes("data:image/")) return html || "";
    if (!hasSupabaseStorageConfig()) return html;

    const imgRegex = /\bsrc\s*=\s*(["'])(data:image\/[^"']+)\1/gi;
    const matches = [...html.matchAll(imgRegex)];
    if (!matches.length) return html;

    const uploadedMap = new Map<string, string>();
    for (const match of matches) {
        const dataUri = match[2];
        if (!dataUri || uploadedMap.has(dataUri)) continue;
        const decoded = parseDataUrl(dataUri);
        if (!decoded || decoded.buffer.byteLength === 0) continue;

        const ext = MIME_TO_EXT[decoded.mimeType.toLowerCase()] || ".png";
        const storagePath = `cbt-questions/${context.schoolId}/exam-${context.examId}/${randomUUID()}${ext}`;
        const { error } = await supabase.storage
            .from(QUESTION_ASSETS_BUCKET)
            .upload(storagePath, decoded.buffer, {
                contentType: decoded.mimeType || "image/png",
                cacheControl: "31536000",
                upsert: false,
            });
        if (error) {
            console.error("[cbt-storage] Inline question image upload error:", error.message);
            try {
                const { storeFileAsset } = await import("./file-asset-storage");
                const {
                    reportSystemAlert,
                    extractRawErrorMessage,
                    isStorageQuotaOrBillingError,
                } = await import("./storage-alerts");
                const stored = await storeFileAsset({
                    buffer: decoded.buffer,
                    fileName: `question-image${ext}`,
                    mimeType: decoded.mimeType || "image/png",
                    schoolFolder: context.schoolId,
                    subFolder: `cbt-questions-${context.examId}`,
                });
                uploadedMap.set(dataUri, stored.fileUrl);
                const rawErr = extractRawErrorMessage(error);
                void reportSystemAlert({
                    severity: "WARNING",
                    category: isStorageQuotaOrBillingError(rawErr)
                        ? "STORAGE_QUOTA"
                        : "STORAGE_FAILOVER",
                    provider: "supabase",
                    title: "Question media failed over to backup storage",
                    message: "Inline CBT question image failed over from primary storage to backup asset storage.",
                    rawError: rawErr,
                    route: "cbt-storage.offloadInlineHtmlImages",
                    schoolId: context.schoolId,
                    metadata: { examId: context.examId, sizeBytes: decoded.buffer.byteLength },
                });
            } catch {
                // Keep inline image untouched if backup storage also fails
            }
            continue;
        }
        const { data } = supabase.storage
            .from(QUESTION_ASSETS_BUCKET)
            .getPublicUrl(storagePath);
        if (data?.publicUrl) {
            uploadedMap.set(dataUri, data.publicUrl);
        }
    }

    if (!uploadedMap.size) return html;
    return html.replace(imgRegex, (full, quote: string, dataUri: string) => {
        const publicUrl = uploadedMap.get(dataUri);
        return publicUrl ? `src=${quote}${publicUrl}${quote}` : full;
    });
}

