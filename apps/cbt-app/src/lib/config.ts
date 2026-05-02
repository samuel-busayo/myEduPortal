/**
 * Centralized environment configuration for the CBT Desktop Engine.
 *
 * Dev mode  → Vite sets `import.meta.env.DEV = true` (tauri dev)
 *             → Uses local API server (localhost:3001)
 *
 * Prod mode → Vite sets `import.meta.env.PROD = true` (tauri build)
 *             → Uses production API (api.schmgtportal.app)
 *
 * The VITE_API_BASE_URL env variable can override the default in either mode.
 * Set it in .env.development or .env.production as needed.
 */

const DEV_API  = "http://localhost:3001";
const PROD_API = "https://my-edu-portal-api.onrender.com";

/** Base URL of the portal API (no trailing slash) */
export const API_BASE_URL: string =
    (import.meta.env.VITE_API_BASE_URL as string) ||
    (import.meta.env.DEV ? DEV_API : PROD_API);

/** Pre-built endpoint constants */
export const ENDPOINTS = {
    auth:         `${API_BASE_URL}/api/cbt/auth`,
    provision:    (subdomain: string) => `${API_BASE_URL}/api/cbt/provision/${subdomain}`,
    exams:        `${API_BASE_URL}/api/cbt/exams`,
    examDetail:   (examId: string)    => `${API_BASE_URL}/api/cbt/exams/${examId}/full`,
    submissions:  `${API_BASE_URL}/api/cbt/submissions`,
    logs:         `${API_BASE_URL}/api/cbt/logs`,
} as const;

if (import.meta.env.DEV) {
    console.info(`[CBT] Running in DEV mode → API: ${API_BASE_URL}`);
} else {
    console.info(`[CBT] Running in PRODUCTION mode → API: ${API_BASE_URL}`);
}
