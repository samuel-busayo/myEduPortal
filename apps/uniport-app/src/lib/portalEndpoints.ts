import { ENDPOINTS } from "./config";

export const PORTAL_ORIGIN: string = (() => {
    try {
        return new URL(ENDPOINTS.DIRECTOR_BOOTSTRAP()).origin;
    } catch {
        return "";
    }
})();

function qs(params?: Record<string, string | undefined | null>): string {
    if (!params) return "";
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && String(v).trim() !== "") {
            sp.set(k, String(v));
        }
    }
    const str = sp.toString();
    return str ? `?${str}` : "";
}

/**
 * Extended REST endpoint builders for full Web Portal <-> UniPort parity.
 * Reuses `PORTAL_ORIGIN` resolved automatically from `config.ts`.
 */
export const PORTAL_ENDPOINTS = {
    ...ENDPOINTS,
    SYNC_DIGEST: (campusId?: string, digest?: string) =>
        `${PORTAL_ORIGIN}/api/portal/sync/digest${qs({ campusId, digest })}`,
    PROFILE: () => `${PORTAL_ORIGIN}/api/portal/profile`,
    NOTIFICATIONS: (campusId?: string) =>
        `${PORTAL_ORIGIN}/api/portal/notifications${qs({ campusId })}`,
    PARENT_LINK_CHILD: (admissionNumber?: string) =>
        `${PORTAL_ORIGIN}/api/portal/parent/link-child${qs({ admissionNumber })}`,
    PARENT_PERFORMANCE: (studentId: string) =>
        `${PORTAL_ORIGIN}/api/portal/parent/performance${qs({ studentId })}`,
    PARENT_CONSENTS: (studentId?: string) =>
        `${PORTAL_ORIGIN}/api/portal/parent/consents${qs({ studentId })}`,
    STUDENT_ASSESSMENTS: (submissionId?: string) =>
        `${PORTAL_ORIGIN}/api/portal/student/assessments${qs({ submissionId })}`,
    TEACHER_ACTIONS: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/teacher/actions${qs(params)}`,
    TEACHER_REPORTS_SUMMARY: () => `${PORTAL_ORIGIN}/api/teacher/reports/summary`,
    CBT_ACTIONS: (params?: { campusId?: string; examId?: string; submissionId?: string }) =>
        `${PORTAL_ORIGIN}/api/portal/cbt/actions${qs(params)}`,
    CBT_PAPER: (examId: string, campusId?: string) =>
        `${PORTAL_ORIGIN}/api/cbt/exams/${encodeURIComponent(examId)}/paper${qs({ campusId })}`,
    CBT_EXPORT: (examId: string, classArmId?: string, campusId?: string) =>
        `${PORTAL_ORIGIN}/api/cbt/export${qs({ examId, classArmId, campusId })}`,
    CBT_SAMPLE_DOWNLOAD: (format: "txt" | "docx", type: "cbt" | "cbp" | "cbe") =>
        `${PORTAL_ORIGIN}/api/cbt/sample-download${qs({ format, type })}`,
    ADMIN_ACTIONS: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/admin/actions${qs(params)}`,
    ADMIN_PERSONNEL_IMPACT: (userId: string, campusId?: string) =>
        `${PORTAL_ORIGIN}/api/portal/admin/actions${qs({ view: "personnel_impact", userId, campusId })}`,
    DIRECTOR_ACTIONS: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/director/actions${qs(params)}`,
    DIRECTOR_PERSONNEL_IMPACT: (userId: string) =>
        `${PORTAL_ORIGIN}/api/portal/director/actions${qs({ view: "personnel_impact", userId })}`,
    ENOTES: (params?: { subjectId?: string; studentId?: string; campusId?: string }) =>
        `${PORTAL_ORIGIN}/api/enotes${qs(params)}`,
    ENOTE_PRESIGNED: () => `${PORTAL_ORIGIN}/api/enotes/presigned`,
    ENOTE_DELETE: (noteId: string) =>
        `${PORTAL_ORIGIN}/api/enotes/${encodeURIComponent(noteId)}`,
    ENOTE_DOWNLOAD_INLINE: (noteId: string) =>
        `${PORTAL_ORIGIN}/api/enotes/${encodeURIComponent(noteId)}/download?inline=1`,
    ENOTE_DOWNLOAD_FILE: (noteId: string) =>
        `${PORTAL_ORIGIN}/api/enotes/${encodeURIComponent(noteId)}/download`,
    LESSON_NOTES: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/lesson-notes${qs(params)}`,
    LESSON_NOTE_BY_ID: (id: string, campusId?: string) =>
        `${PORTAL_ORIGIN}/api/portal/lesson-notes/${encodeURIComponent(id)}${qs({ campusId })}`,
    LESSON_NOTE_UPLOAD_DIAGRAM: (campusId?: string) =>
        `${PORTAL_ORIGIN}/api/portal/lesson-notes/upload-diagram${qs({ campusId })}`,
    EXPORT_LESSON_NOTE_PDF: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/export/lesson-note-pdf${qs(params)}`,
    EXPORT_LESSON_NOTE_DOCX: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/export/lesson-note-docx${qs(params)}`,
    EXPORT_LESSON_NOTE_COMPLIANCE: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/export/lesson-note-compliance${qs(params)}`,
    CURRICULUM: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/curriculum${qs(params)}`,
    CURRICULUM_REFERENCE_UPLOAD: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/curriculum/reference-upload${qs(params)}`,
    CURRICULUM_DOWNLOAD: (frameworkId: string, params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/curriculum/${encodeURIComponent(frameworkId)}/download${qs(params)}`,
    STUDENT_CURRICULUM: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/student/curriculum${qs(params)}`,
    PARENT_CURRICULUM: (params?: Record<string, string | undefined | null>) =>
        `${PORTAL_ORIGIN}/api/portal/parent/curriculum${qs(params)}`,
    ANNOUNCEMENT_PRESIGNED: () => `${PORTAL_ORIGIN}/api/announcements/presigned`,
    ANNOUNCEMENT_DOWNLOAD: (id: string, inline = false) =>
        `${PORTAL_ORIGIN}/api/announcements/${encodeURIComponent(id)}/download${inline ? "?inline=1" : ""}`,
    DIRECTOR_ANNOUNCEMENT_PRESIGNED: () =>
        `${PORTAL_ORIGIN}/api/director/announcements/presigned`,
    DIRECTOR_ANNOUNCEMENT_DOWNLOAD: (id: string, inline = false) =>
        `${PORTAL_ORIGIN}/api/director/announcements/${encodeURIComponent(id)}/download${inline ? "?inline=1" : ""}`,
    STORAGE_ALERT: () => `${PORTAL_ORIGIN}/api/portal/storage-alert`,
    CBT_ANSWER_DOWNLOAD: (answerId: string, inline = false) =>
        `${PORTAL_ORIGIN}/api/cbt/answers/${encodeURIComponent(answerId)}/download${inline ? "?inline=1" : ""}`,
    EXPORT_BILL_PDF: () => `${PORTAL_ORIGIN}/api/export/bill-pdf`,
    EXPORT_BROADSHEET_PDF: () => `${PORTAL_ORIGIN}/api/export/broadsheet-pdf`,
    EXPORT_STUDENTS_PDF: () => `${PORTAL_ORIGIN}/api/export/students-pdf`,
    EXPORT_TEACHERS_PDF: () => `${PORTAL_ORIGIN}/api/export/teachers-pdf`,
    GRADING_SYSTEMS: (campusId?: string) =>
        `${PORTAL_ORIGIN}/api/admin/reports/grading-systems${qs({ campusId })}`,
    GRADING_SYSTEM_BY_ID: (id: string) =>
        `${PORTAL_ORIGIN}/api/admin/reports/grading-systems/${encodeURIComponent(id)}`,
    REPORT_STUDENT_TOGGLE: () =>
        `${PORTAL_ORIGIN}/api/admin/reports/publishing/student-toggle`,
    BILLING: () => `${PORTAL_ORIGIN}/api/portal/billing`,
    BILLING_RECEIPT: (invoiceId: string, download = false) =>
        `${PORTAL_ORIGIN}/api/portal/billing/${encodeURIComponent(invoiceId)}/receipt${download ? "?download=1" : ""}`,
};

export function resolveAbsolutePortalUrl(rawUrl: string): string {
    if (!rawUrl) return rawUrl;
    if (rawUrl.startsWith("http://") || rawUrl.startsWith("https://")) {
        return rawUrl;
    }
    return rawUrl.startsWith("/") ? `${PORTAL_ORIGIN}${rawUrl}` : `${PORTAL_ORIGIN}/${rawUrl}`;
}

