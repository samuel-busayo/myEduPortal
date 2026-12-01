import fs from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { prisma as db } from "@/lib/db";
import { isProd, uploadENote, deleteENote } from "@/lib/enotes-storage";

export const SERVER_DIRECT_UPLOAD_MAX_BYTES = 4 * 1024 * 1024; // Safe under Vercel 4.5MB serverless body limit

/**
 * Resolves the `apps/web` base directory safely across monorepo root or app-scoped runs.
 */
function resolveWebBaseDir(): string {
    return existsSync(path.join(process.cwd(), "public"))
        ? process.cwd()
        : path.join(process.cwd(), "apps", "web");
}

/**
 * Stores an uploaded document/attachment reliably:
 * - Development: local `public/uploads/...` via `uploadENote`
 * - Production: Vercel Blob (when `BLOB_READ_WRITE_TOKEN` is configured), otherwise
 *   PostgreSQL `StoredAsset` (`/api/assets/files/[id]`) so files remain previewable and
 *   downloadable even when third-party object storage egress quota is exceeded.
 */
export async function storeFileAsset(params: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    schoolFolder: string;
    subFolder: string;
}): Promise<{ fileUrl: string }> {
    const cleanName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "document.bin";
    const mimeType = params.mimeType || "application/octet-stream";

    if (!isProd) {
        const file = new File([new Uint8Array(params.buffer)], cleanName, { type: mimeType });
        const uploaded = await uploadENote(file, params.schoolFolder, params.subFolder);
        return { fileUrl: uploaded.fileUrl };
    }

    if (process.env.BLOB_READ_WRITE_TOKEN) {
        try {
            const { put } = await import("@vercel/blob");
            const key = `portal-files/${params.schoolFolder}/${params.subFolder}/${Date.now()}-${cleanName}`;
            const blob = await put(key, params.buffer, {
                access: "public",
                contentType: mimeType,
                addRandomSuffix: true,
            });
            if (blob?.url) {
                return { fileUrl: blob.url };
            }
        } catch (err) {
            console.warn("[storeFileAsset] Vercel Blob upload failed, falling back to StoredAsset:", err);
        }
    }

    const asset = await db.storedAsset.create({
        data: {
            mimeType,
            data: new Uint8Array(params.buffer),
            size: params.buffer.byteLength,
        },
        select: { id: true },
    });

    return { fileUrl: `/api/assets/files/${asset.id}` };
}

/**
 * Deletes an uploaded document asset from PostgreSQL `StoredAsset`, Vercel Blob, local disk, or Supabase.
 */
export async function deleteStoredFileAsset(fileUrl: string | null | undefined): Promise<void> {
    if (!fileUrl) return;

    if (fileUrl.startsWith("/api/assets/files/") || fileUrl.startsWith("/api/assets/logos/")) {
        const id = fileUrl.split("/").pop()?.split("?")[0]?.trim();
        if (id && /^[a-zA-Z0-9_-]{6,64}$/.test(id)) {
            await db.storedAsset.delete({ where: { id } }).catch(() => {});
        }
        return;
    }

    if (
        fileUrl.includes("blob.vercel-storage.com") &&
        process.env.BLOB_READ_WRITE_TOKEN
    ) {
        try {
            const { del } = await import("@vercel/blob");
            await del(fileUrl);
            return;
        } catch {
            // Fall through safely
        }
    }

    await deleteENote(fileUrl).catch(() => {});
}

export type ResolvedFilePayload =
    | { ok: true; data: Uint8Array; contentType: string; size: number }
    | { ok: false; status: number; error: string };

/**
 * Reads an attachment or E-Note directly from PostgreSQL (`StoredAsset`), local disk (`/uploads/...`),
 * or remote storage URL (`https://...`) without redundant loopback HTTP calls.
 */
export async function resolveStoredFilePayload(
    fileUrl: string,
    fallbackMimeType?: string | null,
    originFallbackUrl?: string
): Promise<ResolvedFilePayload> {
    if (!fileUrl) {
        return { ok: false, status: 404, error: "File URL is missing" };
    }

    if (fileUrl.startsWith("/api/assets/files/") || fileUrl.startsWith("/api/assets/logos/")) {
        const cleanId = fileUrl.split("/").pop()?.split("?")[0]?.trim() || "";
        if (!cleanId || !/^[a-zA-Z0-9_-]{6,64}$/.test(cleanId)) {
            return { ok: false, status: 400, error: "Invalid stored asset identifier" };
        }
        const asset = await db.storedAsset.findUnique({
            where: { id: cleanId },
            select: { data: true, mimeType: true, size: true },
        });
        if (!asset?.data) {
            return { ok: false, status: 404, error: "Stored file asset not found" };
        }
        const bytes = new Uint8Array(asset.data);
        return {
            ok: true,
            data: bytes,
            contentType: asset.mimeType || fallbackMimeType || "application/octet-stream",
            size: asset.size || bytes.byteLength,
        };
    }

    if (fileUrl.startsWith("/uploads/")) {
        const uploadsRoot = path.resolve(resolveWebBaseDir(), "public", "uploads");
        const relativePath = fileUrl.slice("/uploads/".length).split("?")[0] || "";
        const absolutePath = path.resolve(uploadsRoot, relativePath);
        if (absolutePath.startsWith(uploadsRoot + path.sep) && existsSync(absolutePath)) {
            const buf = await fs.readFile(absolutePath);
            const bytes = new Uint8Array(buf);
            return {
                ok: true,
                data: bytes,
                contentType: fallbackMimeType || "application/octet-stream",
                size: bytes.byteLength,
            };
        }
        if (originFallbackUrl) {
            const res = await fetch(`${originFallbackUrl}${fileUrl}`, { cache: "no-store" });
            if (res.ok) {
                const bytes = new Uint8Array(await res.arrayBuffer());
                return {
                    ok: true,
                    data: bytes,
                    contentType: res.headers.get("content-type") || fallbackMimeType || "application/octet-stream",
                    size: bytes.byteLength,
                };
            }
        }
        return { ok: false, status: 404, error: "Local uploaded file not found" };
    }

    const fetchUrl =
        fileUrl.startsWith("/") && originFallbackUrl
            ? `${originFallbackUrl}${fileUrl}`
            : fileUrl;

    try {
        const res = await fetch(fetchUrl, { cache: "no-store" });
        if (!res.ok) {
            if (res.status === 402) {
                return {
                    ok: false,
                    status: 502,
                    error: "External file storage quota temporarily exceeded. Please ask your administrator to re-upload this document.",
                };
            }
            return {
                ok: false,
                status: 502,
                error: `Failed to fetch file from remote storage (HTTP ${res.status})`,
            };
        }
        const bytes = new Uint8Array(await res.arrayBuffer());
        return {
            ok: true,
            data: bytes,
            contentType:
                res.headers.get("content-type") || fallbackMimeType || "application/octet-stream",
            size: bytes.byteLength,
        };
    } catch (error: any) {
        return {
            ok: false,
            status: 502,
            error: error?.message || "Unable to retrieve remote document",
        };
    }
}

