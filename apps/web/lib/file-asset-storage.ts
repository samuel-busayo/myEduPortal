import fs from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { prisma as db } from "@/lib/db";
import { isProd, uploadENote, deleteENote } from "@/lib/enotes-storage";
import {
    extractStoredAssetIdFromUrl,
    isSafeAssetExternalUrl,
    parseSupabaseStorageRef,
} from "@/lib/private-asset-urls";
import { supabase } from "@/lib/supabase";

export const SERVER_DIRECT_UPLOAD_MAX_BYTES = 4 * 1024 * 1024; // Safe under Vercel 4.5MB serverless body limit

/**
 * Resolves the `apps/web` base directory safely across monorepo root or app-scoped runs.
 */
function resolveWebBaseDir(): string {
    return existsSync(path.join(process.cwd(), "public"))
        ? process.cwd()
        : path.join(process.cwd(), "apps", "web");
}

function inferSchoolIdFromFolder(schoolFolder: string, explicitSchoolId?: string | null): string | null {
    if (explicitSchoolId) return explicitSchoolId;
    const clean = (schoolFolder || "").trim();
    if (!clean || clean.startsWith("director-")) return null;
    return /^[a-zA-Z0-9_-]{6,64}$/.test(clean) ? clean : null;
}

/**
 * Stores an uploaded document/attachment reliably and privately:
 * - Development: local `public/uploads/...` via `uploadENote`
 * - Production: private PostgreSQL `StoredAsset` (`/api/assets/files/[id]`) gated by auth/signed tokens,
 *   keeping sensitive school files off unauthenticated public CDN stores.
 */
export async function storeFileAsset(params: {
    buffer: Buffer;
    fileName: string;
    mimeType: string;
    schoolFolder: string;
    subFolder: string;
    schoolId?: string | null;
}): Promise<{ fileUrl: string }> {
    const cleanName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "document.bin";
    const mimeType = params.mimeType || "application/octet-stream";

    if (!isProd) {
        const file = new File([new Uint8Array(params.buffer)], cleanName, { type: mimeType });
        const uploaded = await uploadENote(file, params.schoolFolder, params.subFolder);
        return { fileUrl: uploaded.fileUrl };
    }

    const asset = await db.storedAsset.create({
        data: {
            schoolId: inferSchoolIdFromFolder(params.schoolFolder, params.schoolId),
            assetScope: "PRIVATE",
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

    const storedRef = extractStoredAssetIdFromUrl(fileUrl);
    if (storedRef) {
        await db.storedAsset.delete({ where: { id: storedRef.id } }).catch(() => {});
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
 * Reads an attachment or E-Note directly from PostgreSQL (`StoredAsset`), private Supabase Storage,
 * local disk (`/uploads/...`), or allowlisted remote storage URL (`https://...`).
 */
export async function resolveStoredFilePayload(
    fileUrl: string,
    fallbackMimeType?: string | null,
    originFallbackUrl?: string
): Promise<ResolvedFilePayload> {
    if (!fileUrl) {
        return { ok: false, status: 404, error: "File URL is missing" };
    }

    const storedRef = extractStoredAssetIdFromUrl(fileUrl);
    if (storedRef) {
        const asset = await db.storedAsset.findUnique({
            where: { id: storedRef.id },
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

    const storageLoc = parseSupabaseStorageRef(fileUrl);
    if (
        storageLoc &&
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
        const { data, error } = await supabase.storage
            .from(storageLoc.bucket)
            .download(storageLoc.storagePath);
        if (error || !data) {
            const errMsg = String(error?.message || "");
            if (errMsg.includes("exceed_egress_quota") || errMsg.includes("402")) {
                return {
                    ok: false,
                    status: 502,
                    error: "External file storage quota temporarily exceeded. Please ask your administrator to re-upload this document.",
                };
            }
            return {
                ok: false,
                status: 502,
                error: "Failed to fetch file from remote storage",
            };
        }
        const bytes = new Uint8Array(await data.arrayBuffer());
        return {
            ok: true,
            data: bytes,
            contentType:
                data.type && data.type !== "application/octet-stream"
                    ? data.type
                    : fallbackMimeType || "application/octet-stream",
            size: bytes.byteLength,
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
            ? `${originFallbackUrl.replace(/\/+$/, "")}${fileUrl}`
            : fileUrl;

    if (!isSafeAssetExternalUrl(fetchUrl, originFallbackUrl)) {
        return { ok: false, status: 400, error: "Disallowed or unsafe external asset URL" };
    }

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

