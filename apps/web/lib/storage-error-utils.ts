export const DEFAULT_DIRECT_UPLOAD_LIMIT_BYTES = 4 * 1024 * 1024;
export const VERCEL_BLOB_CLIENT_API_URL = "https://vercel.com/api/blob";
export const VERCEL_BLOB_API_VERSION = "12";

export type UploadContext = "enote" | "announcement" | "cbt" | "general";

const INFRA_QUOTA_PATTERNS: RegExp[] = [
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
  /store.*suspended/i,
  /supabase/i,
  /signed\s+upload\s+url/i,
  /storage\s+presign/i,
  /vercel\s*blob/i,
];

/**
 * Extracts a raw diagnostic error string from unknown thrown values without truncation.
 */
export function extractRawErrorMessage(error: unknown): string {
  if (!error) return "Unknown error";
  if (typeof error === "string") return error;
  if (error instanceof Error) return error.message || error.name || "Error";
  if (typeof error === "object") {
    const obj = error as Record<string, unknown>;
    const candidate = obj.message ?? obj.error ?? obj.error_description ?? obj.msg;
    if (typeof candidate === "string" && candidate.trim()) return candidate;
    try {
      return JSON.stringify(error);
    } catch {
      return "Unserializable error object";
    }
  }
  return String(error);
}

/**
 * Detects third-party provider quota, egress, billing, or internal storage restriction errors
 * that MUST be logged to Control Room and NEVER shown verbatim to school users.
 */
export function isStorageQuotaOrBillingError(rawMessage: string): boolean {
  const normalized = (rawMessage || "").trim();
  if (!normalized) return false;
  return INFRA_QUOTA_PATTERNS.some((pattern) => pattern.test(normalized));
}

const GENERIC_INFRA_FAILURE_PATTERN =
  /prisma|sql|database|econn|etimedout|timeout|networkerror|failed to fetch|fetch failed|unexpected token|xml|http\s*\d{3}|status\s*\d{3}|bucket|signed\s*url|presign|storage\s*error|internal server error/i;

/**
 * Converts any server or storage upload error into a commercially safe user-facing message
 * while preserving legitimate user validation errors when `preserveSafeValidation` is true.
 */
export function sanitizeUploadErrorForClient(params: {
  error?: unknown;
  fileSizeBytes?: number | null;
  maxDirectBytes?: number;
  context?: UploadContext;
  statusCode?: number;
  preserveSafeValidation?: boolean;
}): string {
  const maxDirectBytes = params.maxDirectBytes ?? DEFAULT_DIRECT_UPLOAD_LIMIT_BYTES;
  const raw = extractRawErrorMessage(params.error).trim();
  const isLargeFile =
    typeof params.fileSizeBytes === "number" &&
    Number.isFinite(params.fileSizeBytes) &&
    params.fileSizeBytes > maxDirectBytes;

  const isKnownSafeValidation =
    /exceeds the maximum allowed size|file is empty|no .*file provided|invalid file|unsupported file/i.test(
      raw
    ) && !isStorageQuotaOrBillingError(raw);
  if (isKnownSafeValidation) {
    return raw;
  }

  if (
    params.preserveSafeValidation &&
    raw &&
    !isStorageQuotaOrBillingError(raw) &&
    !GENERIC_INFRA_FAILURE_PATTERN.test(raw)
  ) {
    return raw;
  }

  if (
    isLargeFile &&
    (isStorageQuotaOrBillingError(raw) ||
      (params.statusCode !== undefined && params.statusCode >= 400) ||
      /failed|unavailable|timeout|network|upload/i.test(raw))
  ) {
    return "Large-file upload is temporarily unavailable right now. Please compress the file under 4 MB to upload immediately, or try again shortly.";
  }

  if (isLargeFile) {
    return "Unable to upload files larger than 4 MB right now. Please compress the file under 4 MB or try again in a few minutes.";
  }

  switch (params.context) {
    case "enote":
      return "Unable to upload this E-Note right now. Please try again in a few moments.";
    case "announcement":
      return "Unable to attach this file right now. You can post without the attachment or try again shortly.";
    case "cbt":
      return "Unable to upload your practical attachment right now. Please save your work and retry.";
    default:
      return "Unable to complete your file upload right now. Please try again in a few minutes.";
  }
}
