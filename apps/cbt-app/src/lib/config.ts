/**
 * Centralized environment configuration for the CBT Desktop Engine.
 *
 * Dev mode  → Vite sets `import.meta.env.DEV = true` (tauri dev)
 *             → Uses local API server (localhost:3001)
 *
 * Prod mode → Vite sets `import.meta.env.PROD = true` (tauri build)
 *             → Uses production API and portal (schmgtportal.com)
 *
 * The VITE_API_BASE_URL env variable can override the default in either mode.
 * Set it in .env.development or .env.production as needed.
 */

const DEV_API    = "http://localhost:3001";
const PROD_API   = "https://my-edu-portal-api.onrender.com";

const DEV_PORTAL  = "http://localhost:3000";
const PROD_PORTAL = "https://schmgtportal.com";

/** Base URL of the portal API (no trailing slash) */
export const API_BASE_URL: string =
    (import.meta.env.VITE_API_BASE_URL as string) ||
    (import.meta.env.DEV ? DEV_API : PROD_API);

/** Base URL of the web portal (used for download links and asset resolution) */
export const PORTAL_BASE_URL: string =
    (import.meta.env.VITE_PORTAL_BASE_URL as string) ||
    (import.meta.env.DEV ? DEV_PORTAL : PROD_PORTAL);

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
    return `${PORTAL_BASE_URL}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

/** Pre-built endpoint constants */
export const ENDPOINTS = {
    auth:           `${API_BASE_URL}/api/cbt/auth`,
    provision:      (subdomain: string) => `${API_BASE_URL}/api/cbt/provision/${subdomain}`,
    exams:          `${API_BASE_URL}/api/cbt/exams`,
    examDetail:     (examId: string)    => `${API_BASE_URL}/api/cbt/exams/${examId}/full`,
    submissions:       `${API_BASE_URL}/api/cbt/submissions`,
    attachmentPresign: `${PORTAL_BASE_URL}/api/cbt/attachments/presigned`,
    studentHistory: (studentId: string) => `${API_BASE_URL}/api/cbt/students/${studentId}/history`,
    logs:           `${API_BASE_URL}/api/cbt/logs`,
    version:        `${API_BASE_URL}/api/cbt/version`,
} as const;

if (import.meta.env.DEV) {
    console.info(`[CBT] Running in DEV mode → API: ${API_BASE_URL}`);
} else {
    console.info(`[CBT] Running in PRODUCTION mode → API: ${API_BASE_URL}`);
}
