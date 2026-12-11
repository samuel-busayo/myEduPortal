import { isTauriRuntime } from "./runtime";

/**
 * Centralized environment configuration for the CBT Engine (Native Tauri + Web Portal).
 *
 * - Native Tauri (Windows/Android): Uses VITE_API_BASE_URL / Render API + Portal URLs.
 * - Web Browser (`/cbt-app/`): Always targets same-origin `/api/cbt/web/*` Portal routes
 *   for zero CORS friction and seamless portal SSO + offline browser vault fallback.
 */

const DEV_API = "http://localhost:3001";
const PROD_API = "https://my-edu-portal-api.onrender.com";

const DEV_PORTAL = "http://localhost:3000";
const PROD_PORTAL = "https://schmgtportal.com";

const WEB_ORIGIN =
  typeof window !== "undefined" && window.location?.origin
    ? window.location.origin
    : "";

const NATIVE_API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string) ||
  (import.meta.env.DEV ? DEV_API : PROD_API);

const NATIVE_PORTAL_BASE =
  (import.meta.env.VITE_PORTAL_BASE_URL as string) ||
  (import.meta.env.DEV ? DEV_PORTAL : PROD_PORTAL);

/** Base URL of the portal API (no trailing slash) */
export const API_BASE_URL: string = isTauriRuntime()
  ? NATIVE_API_BASE
  : WEB_ORIGIN;

/** Base URL of the web portal (used for download links and asset resolution) */
export const PORTAL_BASE_URL: string = isTauriRuntime()
  ? NATIVE_PORTAL_BASE
  : WEB_ORIGIN;

/** Resolve a portal-relative or absolute asset path safely */
export function resolvePortalAssetUrl(url?: string | null): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:")
  ) {
    return trimmed;
  }
  const normalized = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  if (!isTauriRuntime()) {
    return PORTAL_BASE_URL ? `${PORTAL_BASE_URL}${normalized}` : normalized;
  }
  return `${PORTAL_BASE_URL}${normalized}`;
}

/** Pre-built endpoint constants */
export const ENDPOINTS = {
  session: "/api/cbt/web/session",
  auth: isTauriRuntime() ? `${API_BASE_URL}/api/cbt/auth` : "/api/cbt/web/auth",
  provision: (subdomain: string) =>
    isTauriRuntime()
      ? `${API_BASE_URL}/api/cbt/provision/${subdomain}`
      : `/api/cbt/web/provision/${encodeURIComponent(subdomain)}`,
  exams: isTauriRuntime() ? `${API_BASE_URL}/api/cbt/exams` : "/api/cbt/web/exams",
  examDetail: (examId: string) =>
    isTauriRuntime()
      ? `${API_BASE_URL}/api/cbt/exams/${examId}/full`
      : `/api/cbt/web/exams?examId=${encodeURIComponent(examId)}`,
  submissions: isTauriRuntime()
    ? `${API_BASE_URL}/api/cbt/submissions`
    : "/api/cbt/web/submissions",
  resets: (studentId: string) =>
    isTauriRuntime()
      ? `${API_BASE_URL}/api/cbt/resets/${studentId}`
      : `/api/cbt/web/resets/${encodeURIComponent(studentId)}`,
  attachmentPresign: isTauriRuntime()
    ? `${PORTAL_BASE_URL}/api/cbt/attachments/presigned`
    : "/api/cbt/web/attachments/presigned",
  attachmentUploadFallback: "/api/cbt/web/attachments/upload",
  studentHistory: (studentId: string) =>
    isTauriRuntime()
      ? `${API_BASE_URL}/api/cbt/students/${studentId}/history`
      : `/api/cbt/web/history?studentId=${encodeURIComponent(studentId)}`,
  logs: isTauriRuntime() ? `${API_BASE_URL}/api/cbt/logs` : "/api/cbt/web/logs",
  version: `${API_BASE_URL}/api/cbt/version`,
} as const;

if (import.meta.env.DEV) {
  console.info(
    `[CBT] Running in DEV (${isTauriRuntime() ? "Tauri" : "Web"}) mode → API: ${API_BASE_URL || "same-origin"}`
  );
} else {
  console.info(
    `[CBT] Running in PRODUCTION (${isTauriRuntime() ? "Tauri" : "Web"}) mode → API: ${API_BASE_URL || "same-origin"}`
  );
}
