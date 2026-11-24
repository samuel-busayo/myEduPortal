import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { supabase } from "./supabase";
import { createSignedENotePath, getPublicUrlFromPath, isProd } from "./enotes-storage";

const BUCKET = "e-notes";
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
    "image/webp": ".webp",
    "image/gif": ".gif",
    "application/zip": ".zip",
    "application/x-zip-compressed": ".zip",
};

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
        const signed = await createSignedENotePath(
            params.schoolId,
            folder,
            params.fileName
        );
        const publicUrl = getPublicUrlFromPath(signed.storagePath);
        return {
            provider: "supabase",
            storagePath: signed.storagePath,
            signedUrl: signed.signedUrl,
            publicUrl,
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
            .from(BUCKET)
            .upload(storagePath, params.buffer, {
                contentType: params.mimeType || "application/octet-stream",
                upsert: false,
            });
        if (error) {
            console.error("[cbt-storage] Supabase upload error:", error.message);
            return null;
        }
        const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
        return data.publicUrl;
    }

    if (!isProd) {
        const uploadDir = path.join(
            process.cwd(),
            "public",
            "uploads",
            "e-notes",
            params.schoolId,
            folder
        );
        await fs.mkdir(uploadDir, { recursive: true });
        const localName = `${uuid}-${safeName}`;
        await fs.writeFile(path.join(uploadDir, localName), params.buffer);
        return `/uploads/e-notes/${params.schoolId}/${folder}/${localName}`;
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
async function offloadEmbeddedPresentationImages(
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

