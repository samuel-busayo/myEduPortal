import {
    LessonNoteContentPayload,
    PresentationTableRow,
    cloneDefaultPresentationRows,
    normalizeTemplateSections,
} from "./constants";
import {
    hasMeaningfulHtmlContent,
    sanitizeLessonNoteHtml,
} from "./sanitize";

export function sanitizePresentationRows(rawRows: unknown): PresentationTableRow[] {
    if (!Array.isArray(rawRows) || rawRows.length === 0) {
        return cloneDefaultPresentationRows();
    }
    const cleanRows: PresentationTableRow[] = [];
    for (let i = 0; i < Math.min(rawRows.length, 20); i++) {
        const row = rawRows[i];
        if (!row || typeof row !== "object") continue;
        const obj = row as Record<string, unknown>;
        const id =
            String(obj.id || `step-${i + 1}`)
                .trim()
                .replace(/[^a-zA-Z0-9_-]/g, "")
                .slice(0, 40) || `step-${i + 1}`;
        const step = String(obj.step || `Step ${i + 1}`).trim().slice(0, 140);
        const durationMinutes = Math.max(
            0,
            Math.min(240, Math.round(Number(obj.durationMinutes ?? 0) || 0))
        );
        cleanRows.push({
            id,
            step,
            durationMinutes,
            teacherActivity: sanitizeLessonNoteHtml(String(obj.teacherActivity || "")),
            studentActivity: sanitizeLessonNoteHtml(String(obj.studentActivity || "")),
            learningPoints: sanitizeLessonNoteHtml(String(obj.learningPoints || "")),
        });
    }
    return cleanRows.length > 0 ? cleanRows : cloneDefaultPresentationRows();
}

export function sanitizeLessonNoteContent(raw: unknown): LessonNoteContentPayload {
    const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const rawSections =
        obj.sections && typeof obj.sections === "object"
            ? (obj.sections as Record<string, unknown>)
            : {};

    const cleanSections: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawSections)) {
        const key = String(k || "").trim();
        if (!/^[a-zA-Z0-9_-]{2,64}$/.test(key)) continue;
        cleanSections[key] = sanitizeLessonNoteHtml(v);
    }

    const rawDiagrams = Array.isArray(obj.diagrams) ? obj.diagrams : [];
    const diagrams: Array<{ url: string; caption?: string; sectionKey?: string }> = [];
    for (const d of rawDiagrams.slice(0, 20)) {
        if (!d || typeof d !== "object") continue;
        const item = d as Record<string, unknown>;
        const url = String(item.url || "").trim();
        if (
            !url.startsWith("/api/assets/files/") &&
            !url.startsWith("/uploads/") &&
            !/^https:\/\//i.test(url)
        ) {
            continue;
        }
        diagrams.push({
            url,
            caption: item.caption ? String(item.caption).trim().slice(0, 180) : undefined,
            sectionKey: item.sectionKey ? String(item.sectionKey).trim().slice(0, 64) : undefined,
        });
    }

    return {
        sections: cleanSections,
        presentationRows: sanitizePresentationRows(obj.presentationRows),
        diagrams,
        legacySeparatePresentation: Boolean(obj.legacySeparatePresentation),
    };
}

export function validateRequiredSectionsForSubmission(
    content: LessonNoteContentPayload,
    templateSectionsRaw: unknown
): string[] {
    const sections = normalizeTemplateSections(templateSectionsRaw);
    const missing: string[] = [];

    for (const sec of sections) {
        if (!sec.enabled || !sec.required) continue;
        if (sec.kind === "presentation_table") {
            const hasAnyRowContent = content.presentationRows.some(
                (r) =>
                    hasMeaningfulHtmlContent(r.teacherActivity) ||
                    hasMeaningfulHtmlContent(r.studentActivity) ||
                    hasMeaningfulHtmlContent(r.learningPoints)
            );
            if (!hasAnyRowContent) {
                missing.push(sec.label);
            }
        } else {
            const html = content.sections[sec.key] || "";
            if (!hasMeaningfulHtmlContent(html)) {
                missing.push(sec.label);
            }
        }
    }

    return missing;
}

export function resolveSubmitTargetStatus(params: {
    approvalMode: "DIRECT_TO_ADMIN" | "HOD_THEN_ADMIN" | "HOD_FINAL";
    subjectHodTeacherId?: string | null;
    authorTeacherId: string;
}): "SUBMITTED_HOD" | "SUBMITTED_ADMIN" {
    if (params.approvalMode === "DIRECT_TO_ADMIN") {
        return "SUBMITTED_ADMIN";
    }
    if (!params.subjectHodTeacherId || params.subjectHodTeacherId === params.authorTeacherId) {
        return "SUBMITTED_ADMIN";
    }
    return "SUBMITTED_HOD";
}

export function computeNextWorkflowStatus(params: {
    currentStatus: string;
    approvalMode: "DIRECT_TO_ADMIN" | "HOD_THEN_ADMIN" | "HOD_FINAL";
    action: "APPROVE" | "RETURN" | "REOPEN";
    actorIsHod: boolean;
    actorIsAdmin: boolean;
}):
    | { ok: true; nextStatus: "APPROVED" | "SUBMITTED_ADMIN" | "RETURNED" }
    | { ok: false; error: string } {
    const { currentStatus, approvalMode, action, actorIsHod, actorIsAdmin } = params;

    if (action === "REOPEN") {
        if (!actorIsAdmin) {
            return { ok: false, error: "Only Principal / Academics Admin can reopen an approved note." };
        }
        if (currentStatus !== "APPROVED") {
            return { ok: false, error: "Only approved lesson notes can be reopened for revision." };
        }
        return { ok: true, nextStatus: "RETURNED" };
    }

    if (action === "RETURN") {
        if (currentStatus === "SUBMITTED_HOD") {
            if (!actorIsHod && !actorIsAdmin) {
                return { ok: false, error: "Not authorized to review this departmental lesson note." };
            }
            return { ok: true, nextStatus: "RETURNED" };
        }
        if (currentStatus === "SUBMITTED_ADMIN") {
            if (!actorIsAdmin) {
                return { ok: false, error: "Only Principal / Academics Admin can return a note at this stage." };
            }
            return { ok: true, nextStatus: "RETURNED" };
        }
        return { ok: false, error: `Cannot return a lesson note in ${currentStatus} state.` };
    }

    if (currentStatus === "SUBMITTED_HOD") {
        if (!actorIsHod && !actorIsAdmin) {
            return { ok: false, error: "Not authorized to approve this departmental lesson note." };
        }
        if (actorIsHod && !actorIsAdmin && approvalMode === "HOD_THEN_ADMIN") {
            return { ok: true, nextStatus: "SUBMITTED_ADMIN" };
        }
        return { ok: true, nextStatus: "APPROVED" };
    }

    if (currentStatus === "SUBMITTED_ADMIN") {
        if (!actorIsAdmin) {
            return { ok: false, error: "Only Principal / Academics Admin can grant final approval." };
        }
        return { ok: true, nextStatus: "APPROVED" };
    }

    return { ok: false, error: `Cannot approve a lesson note in ${currentStatus} state.` };
}

