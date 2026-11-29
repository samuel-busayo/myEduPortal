import path from "node:path";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { prisma as db } from "@/lib/db";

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

/**
 * Validates and persists an uploaded school/institution branding logo.
 * Prefers Vercel Blob when BLOB_READ_WRITE_TOKEN is configured, and otherwise
 * stores the image bytes in Postgres (StoredAsset) served via /api/assets/logos/[id]
 * so logos never fail on read-only serverless filesystems or third-party egress caps.
 */
export async function uploadBrandingLogoAsset(
    file: File,
    keyPrefix = "logo"
): Promise<{ url?: string; error?: string }> {
    if (!file || typeof file.arrayBuffer !== "function") {
        return { error: "No logo file provided." };
    }

    const ext = path.extname(file.name || "").toLowerCase();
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
        const safeExt = ext || (mimeType === "image/jpeg" ? ".jpg" : `.${mimeType.split("/")[1]?.replace("+xml", "") || "png"}`);
        const safePrefix = keyPrefix.replace(/[^a-zA-Z0-9_-]/g, "");
        const blob = await put(`logos/${safePrefix}-${Date.now()}${safeExt}`, buffer, {
            access: "public",
            contentType: mimeType,
        });
        return { url: blob.url };
    }

    const asset = await db.storedAsset.create({
        data: {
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
 * returning null instead of crashing if an external URL (e.g. quota-restricted storage) fails.
 */
export async function resolveServerPdfImageSrc(rawUrl?: string | null): Promise<string | null> {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("data:image/")) return trimmed;

    const logoAssetMatch = trimmed.match(/\/api\/assets\/logos\/([a-zA-Z0-9_-]+)/);
    if (logoAssetMatch?.[1]) {
        try {
            const asset = await db.storedAsset.findUnique({
                where: { id: logoAssetMatch[1] },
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

    if (trimmed.startsWith("/uploads/")) {
        const cleanRel = trimmed.replace(/^\/+/, "").split("?")[0] || "";
        const candidates = [
            path.join(/*turbopackIgnore: true*/ process.cwd(), "public", cleanRel),
            path.join(/*turbopackIgnore: true*/ process.cwd(), "apps", "web", "public", cleanRel),
        ];
        for (const candidate of candidates) {
            if (existsSync(candidate)) {
                try {
                    const bytes = await readFile(candidate);
                    const ext = path.extname(candidate).toLowerCase();
                    const mime = EXT_TO_MIME[ext] || "image/png";
                    return `data:${mime};base64,${bytes.toString("base64")}`;
                } catch {
                    return null;
                }
            }
        }
        return null;
    }

    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4500);
        try {
            const res = await fetch(trimmed, { signal: controller.signal });
            if (!res.ok) return null;
            const contentType = (res.headers.get("content-type") || "").split(";")[0]?.trim().toLowerCase() || "";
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

    return null;
}

