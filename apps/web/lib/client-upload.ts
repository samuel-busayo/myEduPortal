"use client";

import {
  UploadContext,
  extractRawErrorMessage,
  sanitizeUploadErrorForClient,
} from "@/lib/storage-error-utils";

export interface PresignedClientSlot {
  storagePath: string;
  signedUrl: string;
  signedHeaders?: Record<string, string>;
  pathname?: string;
  clientToken?: string;
}

function reportDirectUploadFailureAsync(params: {
  route: string;
  provider: string;
  context: UploadContext;
  fileName: string;
  fileSizeBytes: number;
  rawError: string;
  statusCode?: number;
}) {
  void fetch("/api/portal/storage-alert", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  }).catch(() => {});
}

/**
 * Executes a presigned client upload cleanly across Vercel Blob failover,
 * local serverless fallback, or Supabase Storage while preventing provider error leaks.
 */
export async function uploadFileViaPresignedSlot(params: {
  provider: string;
  slot: PresignedClientSlot;
  file: File;
  context: UploadContext;
  route: string;
}): Promise<string> {
  const { provider, slot, file, context, route } = params;
  const contentType = file.type || "application/octet-stream";

  if (provider === "vercel-blob" && slot.clientToken && slot.pathname) {
    try {
      const { put } = await import("@vercel/blob/client");
      const blob = await put(slot.pathname, file, {
        access: "public",
        token: slot.clientToken,
        contentType,
        multipart: file.size > 4 * 1024 * 1024,
      });
      if (!blob?.url) {
        throw new Error("Backup storage did not return a file URL.");
      }
      return blob.url;
    } catch (error: unknown) {
      const rawError = extractRawErrorMessage(error);
      reportDirectUploadFailureAsync({
        route,
        provider: "vercel-blob",
        context,
        fileName: file.name,
        fileSizeBytes: file.size,
        rawError,
      });
      throw new Error(
        sanitizeUploadErrorForClient({
          error: rawError,
          fileSizeBytes: file.size,
          context,
        })
      );
    }
  }

  let uploadRes: Response;
  try {
    uploadRes = await fetch(slot.signedUrl, {
      method: "PUT",
      body: file,
      headers: {
        "Content-Type": contentType,
        ...(slot.signedHeaders || {}),
      },
    });
  } catch (netErr: unknown) {
    throw new Error(
      sanitizeUploadErrorForClient({
        error: extractRawErrorMessage(netErr),
        fileSizeBytes: file.size,
        context,
      })
    );
  }

  if (!uploadRes.ok) {
    const rawText = await uploadRes.text().catch(() => "");
    if (provider !== "local") {
      reportDirectUploadFailureAsync({
        route,
        provider: provider || "supabase",
        context,
        fileName: file.name,
        fileSizeBytes: file.size,
        rawError: rawText || `PUT failed with HTTP ${uploadRes.status}`,
        statusCode: uploadRes.status,
      });
    }
    throw new Error(
      sanitizeUploadErrorForClient({
        error: rawText || `HTTP ${uploadRes.status}`,
        fileSizeBytes: file.size,
        context,
        statusCode: uploadRes.status,
      })
    );
  }

  if (provider === "local" || provider === "vercel-blob") {
    const json = await uploadRes.json().catch(() => null);
    if (json?.storagePath) return json.storagePath;
    if (json?.url) return json.url;
  }

  return slot.storagePath;
}

