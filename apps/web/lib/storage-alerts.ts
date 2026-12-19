import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { prisma } from "@/lib/db";
import { SERVER_DIRECT_UPLOAD_MAX_BYTES } from "@/lib/file-asset-storage";
import {
  UploadContext,
  VERCEL_BLOB_API_VERSION,
  VERCEL_BLOB_CLIENT_API_URL,
  extractRawErrorMessage,
  isStorageQuotaOrBillingError,
  sanitizeUploadErrorForClient,
} from "@/lib/storage-error-utils";

export {
  extractRawErrorMessage,
  isStorageQuotaOrBillingError,
  sanitizeUploadErrorForClient,
};

export type SystemAlertSeverity = "CRITICAL" | "WARNING" | "INFO";
export type SystemAlertCategory =
  | "STORAGE_QUOTA"
  | "STORAGE_FAILOVER"
  | "STORAGE_ERROR"
  | "EMAIL_ERROR"
  | "SYSTEM";

export interface ReportSystemAlertInput {
  severity?: SystemAlertSeverity;
  category: SystemAlertCategory;
  provider?: string;
  title: string;
  message: string;
  rawError?: unknown;
  route?: string;
  schoolId?: string | null;
  schoolName?: string | null;
  userId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface VercelBlobDirectSlot {
  provider: "vercel-blob";
  storagePath: string;
  signedUrl: string;
  signedHeaders: Record<string, string>;
  pathname: string;
  clientToken: string;
}

const ALERT_DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Persists an internal infrastructure or provider incident for SuperAdmin visibility in Control Room.
 * Aggregates repeated identical OPEN alerts within 24 hours so high-volume retries increment `occurrences`.
 */
export async function reportSystemAlert(input: ReportSystemAlertInput): Promise<void> {
  const rawError = input.rawError ? extractRawErrorMessage(input.rawError) : null;
  console.error(
    `[ControlRoomAlert:${input.severity || "CRITICAL"}] ${input.category} (${input.provider || "unknown"}): ${input.title}`,
    {
      route: input.route,
      schoolId: input.schoolId,
      rawError,
      metadata: input.metadata,
    }
  );

  try {
    let resolvedSchoolName = input.schoolName || null;
    if (!resolvedSchoolName && input.schoolId) {
      const school = await prisma.school
        .findUnique({
          where: { id: input.schoolId },
          select: { name: true, campusName: true },
        })
        .catch(() => null);
      if (school) {
        resolvedSchoolName = school.campusName
          ? `${school.name} (${school.campusName})`
          : school.name;
      }
    }

    const cutoff = new Date(Date.now() - ALERT_DEDUP_WINDOW_MS);
    const metadataJson = input.metadata ? JSON.stringify(input.metadata) : null;

    const existingOpen = await prisma.systemAlert.findFirst({
      where: {
        status: "OPEN",
        category: input.category,
        provider: input.provider || null,
        title: input.title,
        lastSeenAt: { gte: cutoff },
      },
      orderBy: { lastSeenAt: "desc" },
      select: { id: true },
    });

    if (existingOpen) {
      await prisma.systemAlert.update({
        where: { id: existingOpen.id },
        data: {
          occurrences: { increment: 1 },
          lastSeenAt: new Date(),
          rawError: rawError || undefined,
          route: input.route || undefined,
          schoolId: input.schoolId || undefined,
          schoolName: resolvedSchoolName || undefined,
          userId: input.userId || undefined,
          metadataJson: metadataJson || undefined,
        },
      });
      return;
    }

    await prisma.systemAlert.create({
      data: {
        severity: input.severity || "CRITICAL",
        category: input.category,
        provider: input.provider || null,
        title: input.title,
        message: input.message,
        rawError,
        route: input.route || null,
        schoolId: input.schoolId || null,
        schoolName: resolvedSchoolName,
        userId: input.userId || null,
        metadataJson,
        status: "OPEN",
      },
    });
  } catch (dbErr) {
    console.error("[ControlRoomAlert] Failed to persist SystemAlert record:", dbErr);
  }
}

/**
 * Generates a scoped short-lived Vercel Blob client-upload slot so files over Vercel's 4.5 MB
 * serverless payload ceiling can bypass Supabase when Supabase is restricted or over quota.
 */
export async function createVercelBlobDirectSlot(params: {
  folder: string;
  fileName: string;
  maxSizeBytes?: number;
}): Promise<VercelBlobDirectSlot | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return null;
  }

  const safeFolder = params.folder.replace(/^\/+|\/+$/g, "").replace(/[^a-zA-Z0-9/_-]/g, "_");
  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_") || "upload.bin";
  const pathname = `portal-files/${safeFolder}/${Date.now()}-${safeName}`;

  const clientToken = await generateClientTokenFromReadWriteToken({
    pathname,
    maximumSizeInBytes: params.maxSizeBytes ?? 55 * 1024 * 1024,
    addRandomSuffix: true,
    validUntil: Date.now() + 15 * 60 * 1000,
  });

  return {
    provider: "vercel-blob",
    storagePath: "",
    signedUrl: `${VERCEL_BLOB_CLIENT_API_URL}/?pathname=${encodeURIComponent(pathname)}`,
    signedHeaders: {
      authorization: `Bearer ${clientToken}`,
      "x-api-version": VERCEL_BLOB_API_VERSION,
      "x-vercel-blob-access": "public",
    },
    pathname,
    clientToken,
  };
}

/**
 * Handles a storage failure during presigned upload initialization or buffer upload:
 * 1. Logs a Control Room SystemAlert with full technical context.
 * 2. Returns a sanitized client-safe error message with zero internal provider disclosures.
 */
export async function reportAndSanitizeStorageFailure(params: {
  error: unknown;
  provider?: string;
  route: string;
  context: UploadContext;
  schoolId?: string | null;
  userId?: string | null;
  fileName?: string | null;
  fileSizeBytes?: number | null;
  failoverSucceeded?: boolean;
  failoverProvider?: string | null;
  extraMetadata?: Record<string, unknown>;
}): Promise<string> {
  const rawError = extractRawErrorMessage(params.error);
  const isQuota = isStorageQuotaOrBillingError(rawError);

  const severity: SystemAlertSeverity = params.failoverSucceeded
    ? "WARNING"
    : isQuota
      ? "CRITICAL"
      : "WARNING";

  const category: SystemAlertCategory = isQuota
    ? "STORAGE_QUOTA"
    : params.failoverSucceeded
      ? "STORAGE_FAILOVER"
      : "STORAGE_ERROR";

  const title = isQuota
    ? params.failoverSucceeded
      ? `Primary storage quota exceeded — failover to ${params.failoverProvider || "backup"} active`
      : "Primary storage quota / billing restriction blocking uploads"
    : params.failoverSucceeded
      ? `Primary storage failed — failover to ${params.failoverProvider || "backup"} active`
      : "Storage upload initialization failed";

  const message = params.failoverSucceeded
    ? `Primary storage rejected an upload on ${params.route}, and traffic was automatically routed to ${params.failoverProvider || "backup storage"}. Please inspect your primary storage plan or egress quota.`
    : `A file upload on ${params.route} failed because primary storage returned an error. Users received a generic fallback message without provider details.`;

  await reportSystemAlert({
    severity,
    category,
    provider: params.provider || "supabase",
    title,
    message,
    rawError,
    route: params.route,
    schoolId: params.schoolId,
    userId: params.userId,
    metadata: {
      context: params.context,
      fileName: params.fileName || undefined,
      fileSizeBytes: params.fileSizeBytes ?? undefined,
      failoverSucceeded: Boolean(params.failoverSucceeded),
      failoverProvider: params.failoverProvider || undefined,
      ...(params.extraMetadata || {}),
    },
  });

  return sanitizeUploadErrorForClient({
    error: rawError,
    fileSizeBytes: params.fileSizeBytes,
    maxDirectBytes: SERVER_DIRECT_UPLOAD_MAX_BYTES,
    context: params.context,
  });
}

export interface SignedUploadSlotResult {
  provider: "supabase" | "vercel-blob";
  storagePath: string;
  signedUrl: string;
  signedHeaders?: Record<string, string>;
  pathname?: string;
  clientToken?: string;
  publicUrl?: string;
}

/**
 * Shared batch presigner for multi-file uploaders: attempts primary presigners,
 * optionally fails over to Vercel Blob client uploads when supported, and alerts Control Room
 * without exposing raw provider errors to end-users.
 */
export async function presignBatchWithFailover(params: {
  route: string;
  context: UploadContext;
  schoolId?: string | null;
  userId?: string | null;
  blobFolder: string;
  files: Array<{ name: string; size?: number | null }>;
  maxBlobBytes?: number;
  supportsBlobFailover?: boolean;
  createPrimarySlot: (fileName: string) => Promise<{
    storagePath: string;
    signedUrl: string;
    publicUrl?: string;
  }>;
}): Promise<
  | { ok: true; provider: "supabase" | "vercel-blob"; urls: SignedUploadSlotResult[] }
  | { ok: false; error: string; status: number }
> {
  const maxFileSize = params.files.reduce(
    (max, f) => Math.max(max, typeof f.size === "number" ? f.size : 0),
    0
  );
  const fileNames = params.files.map((f) => f.name).join(", ");

  try {
    const primaryResults = await Promise.all(
      params.files.map((f) => params.createPrimarySlot(f.name))
    );
    return {
      ok: true,
      provider: "supabase",
      urls: primaryResults.map((slot) => ({
        provider: "supabase",
        storagePath: slot.storagePath,
        signedUrl: slot.signedUrl,
        ...(slot.publicUrl !== undefined ? { publicUrl: slot.publicUrl } : {}),
      })),
    };
  } catch (error: unknown) {
    if (params.supportsBlobFailover && process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        const blobSlots = await Promise.all(
          params.files.map((f) =>
            createVercelBlobDirectSlot({
              folder: params.blobFolder,
              fileName: f.name,
              maxSizeBytes: params.maxBlobBytes ?? 55 * 1024 * 1024,
            })
          )
        );
        if (blobSlots.every((slot): slot is VercelBlobDirectSlot => Boolean(slot))) {
          await reportAndSanitizeStorageFailure({
            error,
            provider: "supabase",
            route: params.route,
            context: params.context,
            schoolId: params.schoolId,
            userId: params.userId,
            fileName: fileNames,
            fileSizeBytes: maxFileSize || null,
            failoverSucceeded: true,
            failoverProvider: "vercel-blob",
          });
          return {
            ok: true,
            provider: "vercel-blob",
            urls: blobSlots,
          };
        }
      } catch (blobErr: unknown) {
        await reportAndSanitizeStorageFailure({
          error: blobErr,
          provider: "vercel-blob",
          route: params.route,
          context: params.context,
          schoolId: params.schoolId,
          userId: params.userId,
          fileName: fileNames,
          fileSizeBytes: maxFileSize || null,
          failoverSucceeded: false,
        });
      }
    }

    const safeMessage = await reportAndSanitizeStorageFailure({
      error,
      provider: "supabase",
      route: params.route,
      context: params.context,
      schoolId: params.schoolId,
      userId: params.userId,
      fileName: fileNames,
      fileSizeBytes: maxFileSize || null,
      failoverSucceeded: false,
    });
    return { ok: false, error: safeMessage, status: 503 };
  }
}
