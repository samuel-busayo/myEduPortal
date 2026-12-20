export const DEFAULT_PRODUCTION_API_URL = "https://schmgtportal.com";
export const DEFAULT_CBT_API_URL = "https://my-edu-portal-api.onrender.com";
const DEV_API_OVERRIDE_KEY = "schmgt_uniport_dev_api_url";

function sanitizeBaseUrl(
    url: string | undefined | null,
    fallback: string = DEFAULT_PRODUCTION_API_URL
): string {
    const raw = (url || "").trim().replace(/\/+$/, "");
    if (!raw) return fallback;
    return raw.replace(/schmgtportal\.app/gi, "schmgtportal.com");
}

export function getDevApiBaseUrlOverride(): string {
    if (typeof window === "undefined") return "";
    try {
        return localStorage.getItem(DEV_API_OVERRIDE_KEY) || "";
    } catch {
        return "";
    }
}

export function setDevApiBaseUrlOverride(url: string): void {
    if (typeof window === "undefined") return;
    try {
        const clean = url.trim().replace(/\/+$/, "");
        if (!clean) {
            localStorage.removeItem(DEV_API_OVERRIDE_KEY);
        } else {
            localStorage.setItem(DEV_API_OVERRIDE_KEY, clean);
        }
    } catch {
        // Ignore storage error
    }
}

export function getPortalBaseUrl(): string {
    const devOverride = import.meta.env.DEV ? getDevApiBaseUrlOverride() : "";
    if (devOverride) return sanitizeBaseUrl(devOverride, DEFAULT_PRODUCTION_API_URL);

    const envUrl =
        import.meta.env.VITE_PORTAL_API_URL || import.meta.env.VITE_PORTAL_BASE_URL;
    if (envUrl && envUrl.trim()) {
        return sanitizeBaseUrl(envUrl, DEFAULT_PRODUCTION_API_URL);
    }
    return DEFAULT_PRODUCTION_API_URL;
}

export function getCbtApiBaseUrl(): string {
    const envUrl =
        import.meta.env.VITE_CBT_API_URL || import.meta.env.VITE_API_BASE_URL;
    if (envUrl && envUrl.trim()) {
        return sanitizeBaseUrl(envUrl, DEFAULT_CBT_API_URL);
    }
    const portalOverride = import.meta.env.DEV ? getDevApiBaseUrlOverride() : "";
    if (portalOverride && portalOverride.includes(":3000")) {
        return portalOverride.replace(":3000", ":3001");
    }
    return DEFAULT_CBT_API_URL;
}

export function getApiBaseUrl(): string {
    return getCbtApiBaseUrl();
}

export const PORTAL_BASE_URL = getPortalBaseUrl();
export const API_BASE_URL = getApiBaseUrl();

export function resolvePortalAssetUrl(url?: string | null): string | null {
    const raw = (url || "").trim();
    if (!raw) return null;
    if (
        raw.startsWith("data:") ||
        raw.startsWith("blob:") ||
        /^https?:\/\//i.test(raw)
    ) {
        return raw.replace(/schmgtportal\.app/gi, "schmgtportal.com");
    }
    const base = getPortalBaseUrl();
    return raw.startsWith("/") ? `${base}${raw}` : `${base}/${raw}`;
}

export const ENDPOINTS = {
    // Public Discovery & Self-Registration
    PROVISION: (subdomain: string) =>
        `${getPortalBaseUrl()}/api/portal/provision/${encodeURIComponent(subdomain.trim().toLowerCase())}`,
    provision: (subdomain: string) =>
        `${getPortalBaseUrl()}/api/portal/provision/${encodeURIComponent(subdomain.trim().toLowerCase())}`,
    REGISTER: () => `${getPortalBaseUrl()}/api/auth/register`,
    REGISTER_SEND_CODE: () => `${getPortalBaseUrl()}/api/auth/register/send-code`,
    REGISTER_PARENT: () => `${getPortalBaseUrl()}/api/auth/register-parent`,
    LOOKUP_PARENT_WARD: (subdomain: string, admissionNumber: string) => {
        const q = new URLSearchParams({
            subdomain: subdomain.trim().toLowerCase(),
            admissionNumber: admissionNumber.trim(),
        });
        return `${getPortalBaseUrl()}/api/auth/register-parent?${q.toString()}`;
    },
    CHECK_SUBDOMAIN: (subdomain: string) =>
        `${getPortalBaseUrl()}/api/auth/register?subdomain=${encodeURIComponent(subdomain.trim().toLowerCase())}`,

    // Unified Auth, Password Reset, WebView Handoff & Offline Mutation Sync
    PORTAL_AUTH: () => `${getPortalBaseUrl()}/api/portal/auth`,
    FORGOT_PASSWORD: () => `${getPortalBaseUrl()}/api/portal/forgot-password`,
    RESET_PASSWORD: () => `${getPortalBaseUrl()}/api/portal/reset-password`,
    PORTAL_HANDOFF: () => `${getPortalBaseUrl()}/api/portal/handoff`,
    PORTAL_SYNC: () => `${getPortalBaseUrl()}/api/portal/sync`,

    // Student Portal
    STUDENT_BOOTSTRAP: () => `${getPortalBaseUrl()}/api/portal/student/bootstrap`,
    STUDENT_REPORT_DETAILS: (studentId: string, termId: string, sessionId: string, campusId?: string) => {
        const q = new URLSearchParams({ studentId, termId, sessionId });
        if (campusId) q.set("campusId", campusId);
        return `${getPortalBaseUrl()}/api/student/reports/details?${q.toString()}`;
    },
    STUDENT_REPORT_BREAKDOWN: (studentId: string, termId: string, sessionId: string, campusId?: string) => {
        const q = new URLSearchParams({ studentId, termId, sessionId });
        if (campusId) q.set("campusId", campusId);
        return `${getPortalBaseUrl()}/api/reports/student?${q.toString()}`;
    },
    EXPORT_REPORT_PDF: () => `${getPortalBaseUrl()}/api/export/report-pdf`,

    // Parent Portal
    PARENT_BOOTSTRAP: () => `${getPortalBaseUrl()}/api/portal/parent/bootstrap`,
    PARENT_MESSAGES_READ: () => `${getPortalBaseUrl()}/api/portal/parent/messages/read`,

    // Teacher & Class Teacher Portal
    TEACHER_BOOTSTRAP: (termId?: string, sessionId?: string) => {
        const q = new URLSearchParams();
        if (termId) q.set("termId", termId);
        if (sessionId) q.set("sessionId", sessionId);
        const qs = q.toString();
        return `${getPortalBaseUrl()}/api/portal/teacher/bootstrap${qs ? `?${qs}` : ""}`;
    },
    TEACHER_REPORTS_SUMMARY: () => `${getPortalBaseUrl()}/api/teacher/reports/summary`,

    // Admin Portal
    ADMIN_BOOTSTRAP: (campusId?: string, termId?: string, sessionId?: string) => {
        const q = new URLSearchParams();
        if (campusId) q.set("campusId", campusId);
        if (termId) q.set("termId", termId);
        if (sessionId) q.set("sessionId", sessionId);
        const qs = q.toString();
        return `${getPortalBaseUrl()}/api/portal/admin/bootstrap${qs ? `?${qs}` : ""}`;
    },
    ADMIN_SCHOOL: () => `${getPortalBaseUrl()}/api/portal/admin/school`,
    ADMIN_ANNOUNCEMENTS: () => `${getPortalBaseUrl()}/api/portal/admin/announcements`,
    ADMIN_PUBLISHING: (campusId?: string) => {
        const q = campusId ? `?campusId=${encodeURIComponent(campusId)}` : "";
        return `${getPortalBaseUrl()}/api/admin/reports/publishing${q}`;
    },
    ADMIN_PUBLISHING_TOGGLE: () => `${getPortalBaseUrl()}/api/admin/reports/publishing/student-toggle`,
    ADMIN_PUBLISHING_STUDENTS: (classId: string, classArmId: string | null, termId: string, sessionId: string, campusId?: string) => {
        const q = new URLSearchParams({
            classId,
            classArmId: classArmId || "null",
            termId,
            sessionId,
        });
        if (campusId) q.set("campusId", campusId);
        return `${getPortalBaseUrl()}/api/admin/reports/publishing/students?${q.toString()}`;
    },
    ADMIN_REPORT_SHEETS_STUDENTS: (classId: string, classArmId: string | null, termId: string, sessionId: string, campusId?: string) => {
        const q = new URLSearchParams({ classId, termId, sessionId });
        if (classArmId) q.set("classArmId", classArmId);
        if (campusId) q.set("schoolId", campusId);
        return `${getPortalBaseUrl()}/api/admin/report-sheets/students?${q.toString()}`;
    },

    // Director Multi-Campus Executive Portal
    DIRECTOR_BOOTSTRAP: () => `${getPortalBaseUrl()}/api/portal/director/bootstrap`,
    DIRECTOR_CAMPUSES: () => `${getPortalBaseUrl()}/api/portal/director/campuses`,
    DIRECTOR_ANNOUNCEMENTS: () => `${getPortalBaseUrl()}/api/portal/director/announcements`,

    // Shared E-Notes
    ENOTES: (subjectId?: string) =>
        `${getPortalBaseUrl()}/api/enotes${subjectId ? `?subjectId=${encodeURIComponent(subjectId)}` : ""}`,
    ENOTE_DOWNLOAD: (noteId: string) =>
        `${getPortalBaseUrl()}/api/enotes/${encodeURIComponent(noteId)}/download`,

    // Pre-Existing CBT Exam Engine Endpoints (isolated & aligned with Render heavy backend / cbt-app)
    CBT_AUTH: () => `${getCbtApiBaseUrl()}/api/cbt/auth`,
    EXAMS: (classId?: string, schoolId?: string) => {
        const q = new URLSearchParams();
        if (classId) q.set("classId", classId);
        if (schoolId) q.set("schoolId", schoolId);
        const qs = q.toString();
        return `${getCbtApiBaseUrl()}/api/cbt/exams${qs ? `?${qs}` : ""}`;
    },
    EXAM_PAPER: (examId: string) =>
        `${getCbtApiBaseUrl()}/api/cbt/exams/${encodeURIComponent(examId)}/full`,
    SUBMIT: () => `${getCbtApiBaseUrl()}/api/cbt/submissions`,
    CBT_EXPORT: () => `${getCbtApiBaseUrl()}/api/cbt/export`,
    get auth() {
        return `${getCbtApiBaseUrl()}/api/cbt/auth`;
    },
    get exams() {
        return `${getCbtApiBaseUrl()}/api/cbt/exams`;
    },
    examDetail: (examId: string) =>
        `${getCbtApiBaseUrl()}/api/cbt/exams/${encodeURIComponent(examId)}/full`,
    get submissions() {
        return `${getCbtApiBaseUrl()}/api/cbt/submissions`;
    },
    get attachmentPresign() {
        return `${getPortalBaseUrl()}/api/cbt/attachments/presigned`;
    },
    studentHistory: (studentId: string) =>
        `${getCbtApiBaseUrl()}/api/cbt/students/${encodeURIComponent(studentId)}/history`,
    get logs() {
        return `${getCbtApiBaseUrl()}/api/cbt/logs`;
    },

    // Dedicated UniPort Auto-Update Manifest
    UNIPORT_VERSION: () => `${getPortalBaseUrl()}/api/uniport/version`,
    get version() {
        return `${getPortalBaseUrl()}/api/uniport/version`;
    },
};
