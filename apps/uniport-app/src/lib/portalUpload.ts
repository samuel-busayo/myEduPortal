import { runtimeFetch } from "./portalApi";
import { PORTAL_ENDPOINTS, resolveAbsolutePortalUrl } from "./portalEndpoints";

export type ClientUploadContext = "enote" | "announcement" | "cbt" | "general";

const DIRECT_UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;

const INFRA_PATTERNS: RegExp[] = [
    /exceed_egress_quota/i,
    /exceed_storage_size_quota/i,
    /egress_quota/i,
    /quota/i,
    /spend\s*caps?/i,
    /spend_cap/i,
    /upgrade\s+(their|your)\s+plan/i,
    /service\s+for\s+this\s+project\s+is\s+restricted/i,
    /project\s+is\s+restricted/i,
    /billing/i,
    /payment\s+required/i,
    /\b402\b/,
    /plan\s+limit/i,
    /bandwidth/i,
    /over_quota/i,
    /supabase/i,
    /signed\s+upload\s+url/i,
    /storage\s+presign/i,
    /vercel\s*blob/i,
    /prisma|sql|database|econn|etimedout|timeout|networkerror|failed to fetch|fetch failed|unexpected token|xml|bucket|signed\s*url|presign|storage\s*error|internal server error/i,
];

/**
 * Ensures third-party storage errors or provider quota text never surface in school-facing UIs.
 */
export function sanitizeClientUploadError(params: {
    error: unknown;
    fileSizeBytes?: number | null;
    context?: ClientUploadContext;
}): string {
    const raw =
        params.error instanceof Error
            ? params.error.message
            : typeof params.error === "string"
                ? params.error
                : "Upload failed";
    const trimmed = raw.trim();
    const isLarge =
        typeof params.fileSizeBytes === "number" &&
        Number.isFinite(params.fileSizeBytes) &&
        params.fileSizeBytes > DIRECT_UPLOAD_LIMIT_BYTES;

    const leaksInfra = INFRA_PATTERNS.some((pattern) => pattern.test(trimmed));

    if (!leaksInfra && trimmed && !/failed to upload|http \d{3}/i.test(trimmed)) {
        return trimmed;
    }

    if (isLarge) {
        return "Large-file upload is temporarily unavailable right now. Please compress the file under 4 MB to upload immediately, or try again shortly.";
    }

    switch (params.context) {
        case "enote":
            return "Unable to upload this E-Note right now. Please try again in a few moments.";
        case "announcement":
            return "Unable to attach this file right now. You can publish without the attachment or try again shortly.";
        case "cbt":
            return "Unable to upload your practical attachment right now. Please retry.";
        default:
            return "Unable to complete file upload right now. Please try again in a few minutes.";
    }
}

export interface PresignedUploadSlot {
    storagePath: string;
    signedUrl: string;
    signedHeaders?: Record<string, string>;
}

/**
 * Executes a direct PUT to a presigned storage URL (supporting Vercel Blob failover headers,
 * Supabase signed PUT, or authenticated local fallback) and sanitizes any client-visible failure.
 */
export async function uploadFileWithPresignedSlot(params: {
    provider?: string;
    slot: PresignedUploadSlot;
    file: File;
    token: string;
    campusId?: string;
    context: ClientUploadContext;
    route: string;
}): Promise<string> {
    const { provider, slot, file, token, context, route } = params;
    const putUrl = resolveAbsolutePortalUrl(slot.signedUrl);
    const isLocalRoute = slot.signedUrl.startsWith("/") || putUrl.includes("/local-upload");

    let putRes: Response;
    try {
        putRes = await runtimeFetch(putUrl, {
            method: "PUT",
            headers: {
                "Content-Type": file.type || "application/octet-stream",
                ...(slot.signedHeaders || {}),
                ...(isLocalRoute ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: file,
        });
    } catch (netErr) {
        throw new Error(
            sanitizeClientUploadError({
                error: netErr,
                fileSizeBytes: file.size,
                context,
            })
        );
    }

    if (!putRes.ok) {
        const rawErrText = await putRes.text().catch(() => "");
        if (provider !== "local" && token) {
            void runtimeFetch(PORTAL_ENDPOINTS.STORAGE_ALERT(), {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                    ...(params.campusId ? { "X-Campus-Id": params.campusId } : {}),
                },
                body: JSON.stringify({
                    route,
                    provider: provider || "supabase",
                    context,
                    fileName: file.name,
                    fileSizeBytes: file.size,
                    statusCode: putRes.status,
                    rawError: rawErrText || `PUT failed with HTTP ${putRes.status}`,
                }),
            }).catch(() => { });
        }
        throw new Error(
            sanitizeClientUploadError({
                error: rawErrText || `HTTP ${putRes.status}`,
                fileSizeBytes: file.size,
                context,
            })
        );
    }

    if (putRes.headers.get("content-type")?.includes("application/json")) {
        const json = await putRes.json().catch(() => null);
        if (json?.storagePath) return String(json.storagePath);
        if (json?.url) return String(json.url);
    }

    return slot.storagePath;
}
