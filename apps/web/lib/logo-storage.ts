import { prisma as db } from "@/lib/db";
import {
    extractStoredAssetIdFromUrl,
    isSafeAssetExternalUrl,
    parseSupabaseStorageRef,
} from "@/lib/private-asset-urls";
import { supabase } from "@/lib/supabase";

const ALLOWED_IMAGE_MIME = new Map<string, string>([
    ["image/png", "image/png"],
    ["image/jpeg", "image/jpeg"],
    ["image/jpg", "image/jpeg"],
    ["image/webp", "image/webp"],
    ["image/gif", "image/gif"],
    ["image/svg+xml", "image/svg+xml"],
]);

const EXT_TO_MIME: Record<string, string> = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
};

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

function getFileExtension(filename: string): string {
    const clean = (filename || "").split(/[?#]/)[0] || "";
    const dotIdx = clean.lastIndexOf(".");
    if (dotIdx <= 0 || dotIdx === clean.length - 1) return "";
    return clean.slice(dotIdx).toLowerCase();
}

/**
 * Validates and persists an uploaded school/institution branding logo.
 * Prefers Vercel Blob when BLOB_READ_WRITE_TOKEN is configured, and otherwise
 * stores the image bytes in Postgres (StoredAsset) served via /api/assets/logos/[id]
 * so logos never fail on read-only serverless filesystems or third-party egress caps.
 */
export async function uploadBrandingLogoAsset(
    file: File,
    keyPrefix = "logo",
    schoolId?: string | null
): Promise<{ url?: string; error?: string }> {
    if (!file || typeof file.arrayBuffer !== "function") {
        return { error: "No logo file provided." };
    }

    const ext = getFileExtension(file.name || "");
    const rawMime = (file.type || "").toLowerCase().trim();
    const mimeType = ALLOWED_IMAGE_MIME.get(rawMime) || EXT_TO_MIME[ext];

    if (!mimeType) {
        return { error: "Logo must be a valid PNG, JPG, WebP, GIF, or SVG image." };
    }

    if (file.size > MAX_LOGO_BYTES) {
        return { error: "Logo size cannot exceed 2MB." };
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    if (buffer.byteLength === 0) {
        return { error: "Uploaded logo file is empty." };
    }

    if (process.env.BLOB_READ_WRITE_TOKEN) {
        const { put } = await import("@vercel/blob");
        const safeExt =
            ext ||
            (mimeType === "image/jpeg"
                ? ".jpg"
                : `.${mimeType.split("/")[1]?.replace("+xml", "") || "png"}`);
        const safePrefix = keyPrefix.replace(/[^a-zA-Z0-9_-]/g, "");
        const blob = await put(`logos/${safePrefix}-${Date.now()}${safeExt}`, buffer, {
            access: "public",
            contentType: mimeType,
        });
        return { url: blob.url };
    }

    const asset = await db.storedAsset.create({
        data: {
            schoolId: schoolId || null,
            assetScope: "PUBLIC_LOGO",
            mimeType,
            data: buffer,
            size: buffer.byteLength,
        },
        select: { id: true },
    });

    return { url: `/api/assets/logos/${asset.id}` };
}

/**
 * Resolves any stored image URL into a safe base64 data URI for server-side PDF rendering,
 * reading private DB assets and private Supabase objects directly while blocking SSRF vectors.
 */
export async function resolveServerPdfImageSrc(
    rawUrl?: string | null,
    originFallback?: string
): Promise<string | null> {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("data:image/")) return trimmed;

    const storedRef = extractStoredAssetIdFromUrl(trimmed);
    if (storedRef) {
        try {
            const asset = await db.storedAsset.findUnique({
                where: { id: storedRef.id },
                select: { data: true, mimeType: true },
            });
            if (asset?.data) {
                const base64 = Buffer.from(asset.data).toString("base64");
                return `data:${asset.mimeType || "image/png"};base64,${base64}`;
            }
        } catch {
            return null;
        }
        return null;
    }

    const storageLoc = parseSupabaseStorageRef(trimmed);
    if (
        storageLoc &&
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
        try {
            const { data, error } = await supabase.storage
                .from(storageLoc.bucket)
                .download(storageLoc.storagePath);
            if (!error && data) {
                const arr = await data.arrayBuffer();
                if (arr.byteLength > 0) {
                    const mimeType =
                        data.type && data.type.startsWith("image/")
                            ? data.type
                            : "image/png";
                    return `data:${mimeType};base64,${Buffer.from(arr).toString("base64")}`;
                }
            }
        } catch {
            // Fall through carefully
        }
        if (trimmed.startsWith("storage://")) {
            return null;
        }
    }

    let fetchUrl: string | null = null;
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        fetchUrl = trimmed;
    } else if (trimmed.startsWith("/") && originFallback) {
        fetchUrl = `${originFallback.replace(/\/+$/, "")}${trimmed}`;
    }

    if (!fetchUrl || !isSafeAssetExternalUrl(fetchUrl, originFallback)) {
        return null;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    try {
        const res = await fetch(fetchUrl, { signal: controller.signal });
        if (!res.ok) return null;
        const contentType =
            (res.headers.get("content-type") || "").split(";")[0]?.trim().toLowerCase() || "";
        if (!contentType.startsWith("image/")) return null;
        const arr = await res.arrayBuffer();
        if (!arr.byteLength) return null;
        return `data:${contentType};base64,${Buffer.from(arr).toString("base64")}`;
    } catch {
        return null;
    } finally {
        clearTimeout(timeoutId);
    }
}
