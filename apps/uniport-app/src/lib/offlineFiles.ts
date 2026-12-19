import { portalFetch } from "./portalApi";
import { PORTAL_ENDPOINTS } from "./portalEndpoints";
import {
    uploadFileWithPresignedSlot,
    type ClientUploadContext,
} from "./portalUpload";
import { unifiedDb, type OfflineBlobKind } from "./unifiedDb";

const MAX_CACHEABLE_DOCUMENT_BYTES = 25 * 1024 * 1024; // 25 MB safety cap per cached file

export function uint8ArrayToBase64(bytes: Uint8Array): string {
    const chunkSize = 0x8000;
    const parts: string[] = [];
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, i + chunkSize);
        parts.push(String.fromCharCode(...chunk));
    }
    return btoa(parts.join(""));
}

export function base64ToUint8Array(base64: string): Uint8Array {
    const clean = base64.includes(",") ? base64.split(",")[1] || "" : base64;
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export async function blobToBase64(blob: Blob): Promise<string> {
    const buf = await blob.arrayBuffer();
    return uint8ArrayToBase64(new Uint8Array(buf));
}

export function offlineBlobToBlob(dataBase64: string, mimeType: string): Blob {
    const bytes = base64ToUint8Array(dataBase64);
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    return new Blob([ab], { type: mimeType || "application/octet-stream" });
}

export async function stageFileInOfflineBlobs(params: {
    blobId?: string;
    scope: string;
    file: Blob & { name?: string };
    fileName?: string;
    mimeType?: string;
    kind?: OfflineBlobKind;
    pinned?: boolean;
}): Promise<{ blobId: string; fileName: string; mimeType: string; byteSize: number }> {
    const blobId =
        params.blobId ||
        `blob_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const fileName = params.fileName || params.file.name || "attachment";
    const mimeType = params.mimeType || params.file.type || "application/octet-stream";
    const dataBase64 = await blobToBase64(params.file);
    await unifiedDb.saveBlob({
        blobId,
        scope: params.scope,
        kind: params.kind ?? "OUTBOX_UPLOAD",
        mimeType,
        fileName,
        byteSize: params.file.size,
        dataBase64,
        pinned: Boolean(params.pinned),
    });
    return {
        blobId,
        fileName,
        mimeType,
        byteSize: params.file.size,
    };
}

/**
 * Fetches or reads a cached file from SQLite `offline_blobs`.
 * Automatically caches files cleanly on first open so they remain readable offline.
 */
export async function getOrCacheDocumentBlob(params: {
    blobId: string;
    scope: string;
    fileName: string;
    mimeType: string;
    fetcher: () => Promise<Blob>;
    pinned?: boolean;
}): Promise<{ blob: Blob; fromCache: boolean }> {
    const cached = await unifiedDb.getBlob(params.blobId);
    if (cached) {
        if (params.pinned && !cached.pinned) {
            await unifiedDb.setBlobPinned(params.blobId, true);
        }
        return {
            blob: offlineBlobToBlob(cached.dataBase64, cached.mimeType || params.mimeType),
            fromCache: true,
        };
    }

    const blob = await params.fetcher();
    if (blob.size > 0 && blob.size <= MAX_CACHEABLE_DOCUMENT_BYTES) {
        try {
            const dataBase64 = await blobToBase64(blob);
            await unifiedDb.saveBlob({
                blobId: params.blobId,
                scope: params.scope,
                kind: "CACHED_FILE",
                mimeType: blob.type || params.mimeType || "application/octet-stream",
                fileName: params.fileName,
                byteSize: blob.size,
                dataBase64,
                pinned: Boolean(params.pinned),
            });
            void unifiedDb.pruneCachedBlobs().catch(() => {});
        } catch {
            // Do not fail viewing if offline storage write encounters a cap
        }
    }

    return { blob, fromCache: false };
}

/**
 * Uploads a previously staged offline attachment using existing presigned-PUT + Vercel Blob
 * failover logic so queued E-Notes and announcements sync transparently once online.
 */
export async function uploadStagedBlobViaPresign(params: {
    blobId: string;
    context: ClientUploadContext;
    presignUrl: string;
    token: string;
    campusId?: string | null;
    route: string;
}): Promise<{ storagePath: string; fileName: string; fileType: string; fileSize: number }> {
    const rec = await unifiedDb.getBlob(params.blobId);
    if (!rec) {
        throw new Error("Queued attachment could not be found in offline storage");
    }

    const blob = offlineBlobToBlob(rec.dataBase64, rec.mimeType);
    const file = new File([blob], rec.fileName, { type: rec.mimeType });

    const presignData = await portalFetch<{
        provider?: string;
        storagePath: string;
        signedUrl: string;
        signedHeaders?: Record<string, string>;
    }>(params.presignUrl, {
        method: "POST",
        token: params.token,
        campusId: params.campusId || undefined,
        body: JSON.stringify({
            fileName: rec.fileName,
            fileType: rec.mimeType,
            fileSize: rec.byteSize,
            supportsBlobFailover: true,
        }),
    });

    const storagePath = await uploadFileWithPresignedSlot({
        provider: presignData.provider,
        slot: {
            storagePath: presignData.storagePath,
            signedUrl: presignData.signedUrl,
            signedHeaders: presignData.signedHeaders,
        },
        file,
        token: params.token,
        campusId: params.campusId || undefined,
        context: params.context,
        route: params.route,
    });

    return {
        storagePath,
        fileName: rec.fileName,
        fileType: rec.mimeType,
        fileSize: rec.byteSize,
    };
}

export function resolvePresignEndpointForBlobAction(action: string): {
    url: string;
    context: ClientUploadContext;
    route: string;
} | null {
    switch (action) {
        case "ENOTE_CREATE":
            return {
                url: PORTAL_ENDPOINTS.ENOTE_PRESIGNED(),
                context: "enote",
                route: "/uniport/enotes/offline-sync",
            };
        case "ANNOUNCEMENT_CREATE":
            return {
                url: PORTAL_ENDPOINTS.ANNOUNCEMENT_PRESIGNED(),
                context: "announcement",
                route: "/uniport/announcements/offline-sync",
            };
        case "DIRECTOR_ANNOUNCEMENT_CREATE":
            return {
                url: PORTAL_ENDPOINTS.DIRECTOR_ANNOUNCEMENT_PRESIGNED(),
                context: "announcement",
                route: "/uniport/director/announcements/offline-sync",
            };
        default:
            return null;
    }
}

