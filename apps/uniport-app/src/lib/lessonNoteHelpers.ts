import DOMPurify from "dompurify";
import katex from "katex";

export type LessonNoteSectionKind = "text" | "presentation_table";

export interface LessonNoteSectionDef {
    key: string;
    label: string;
    kind: LessonNoteSectionKind;
    enabled: boolean;
    required: boolean;
    order: number;
    placeholder?: string;
    helpText?: string;
}

export interface PresentationTableRow {
    id: string;
    step: string;
    durationMinutes: number;
    teacherActivity: string;
    studentActivity: string;
    learningPoints: string;
}

export interface LessonNoteContentPayload {
    sections: Record<string, string>;
    presentationRows: PresentationTableRow[];
    diagrams?: Array<{ url: string; caption?: string; sectionKey?: string }>;
}

export interface LessonNoteRecord {
    id: string;
    schoolId: string;
    teacherId: string;
    teacherName: string;
    sessionId: string;
    sessionName: string;
    termId: string;
    termName: string;
    classId: string;
    className: string;
    classArmId?: string | null;
    classArmName?: string | null;
    targetArmIds?: string[];
    subjectId: string;
    subjectName: string;
    departmentId?: string | null;
    departmentName?: string | null;
    templateId?: string | null;
    weekNumber: number;
    lessonDate?: string | null;
    durationMinutes: number;
    periodLabel?: string | null;
    topic: string;
    subtopic?: string | null;
    content: LessonNoteContentPayload;
    status: string;
    currentVersion: number;
    submittedAt?: string | null;
    approvedAt?: string | null;
    createdAt?: string;
    updatedAt?: string;
    schemeWeekId?: string | null;
    schemeVersionAtLink?: number | null;
    plannedTopicSnapshot?: string | null;
    deviationStatus?: string | null;
    deviationReason?: string | null;
    schemeVersionChanged?: boolean;
    latestSchemeVersion?: number | null;
    reviews?: Array<{
        id: string;
        reviewerName: string;
        reviewerRoleLabel: string;
        action: string;
        comment?: string | null;
        versionNumber: number;
        createdAt: string;
    }>;
    _localQueued?: boolean;
}

export const BLOOM_VERBS = [
    "Define",
    "State",
    "Identify",
    "List",
    "Explain",
    "Describe",
    "Calculate",
    "Solve",
    "Differentiate",
    "Demonstrate",
    "Construct",
    "Analyze",
    "Evaluate",
] as const;

export function createDefaultPresentationRows(): PresentationTableRow[] {
    return [
        {
            id: "step-1",
            step: "Step 1: Introduction & Set Induction",
            durationMinutes: 5,
            teacherActivity: "",
            studentActivity: "",
            learningPoints: "",
        },
        {
            id: "step-2",
            step: "Step 2: Concept Explanation",
            durationMinutes: 15,
            teacherActivity: "",
            studentActivity: "",
            learningPoints: "",
        },
        {
            id: "step-3",
            step: "Step 3: Guided Practice",
            durationMinutes: 12,
            teacherActivity: "",
            studentActivity: "",
            learningPoints: "",
        },
        {
            id: "step-4",
            step: "Step 4: Evaluation & Wrap-up",
            durationMinutes: 8,
            teacherActivity: "",
            studentActivity: "",
            learningPoints: "",
        },
    ];
}

export function sumPresentationDuration(rows: PresentationTableRow[]): number {
    return rows.reduce(
        (sum, r) => sum + Math.max(0, Number(r.durationMinutes || 0)),
        0
    );
}

export function hasRichTextContent(html: string | undefined | null): boolean {
    if (!html) return false;
    const text = html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim();
    if (text.length > 0) return true;
    return /<img[^>]+src=|data-value=|data-formula=/i.test(html);
}

export function validateLessonNoteForSubmit(
    topic: string,
    content: LessonNoteContentPayload,
    sections: LessonNoteSectionDef[]
): string[] {
    const missing: string[] = [];
    if (!topic.trim()) missing.push("Topic");

    for (const sec of sections) {
        if (!sec.enabled || !sec.required) continue;
        if (sec.kind === "presentation_table") {
            const hasContent = (content.presentationRows || []).some(
                (r) =>
                    r.teacherActivity.trim().length > 0 ||
                    r.studentActivity.trim().length > 0 ||
                    r.learningPoints.trim().length > 0
            );
            if (!hasContent) missing.push(sec.label);
        } else {
            if (!hasRichTextContent(content.sections?.[sec.key])) {
                missing.push(sec.label);
            }
        }
    }
    return missing;
}

export function renderSafeLessonNoteHtml(rawHtml: string | undefined | null): string {
    if (!rawHtml) return "<p class='text-slate-400 italic'>—</p>";
    const hydrated = rawHtml.replace(
        /<span[^>]*data-(?:formula|value)="([^"]*)"[^>]*>[\s\S]*?<\/span>/gi,
        (_m, encodedLatex) => {
            try {
                const latex = encodedLatex
                    .replace(/&quot;/g, '"')
                    .replace(/&amp;/g, "&")
                    .replace(/&lt;/g, "<")
                    .replace(/&gt;/g, ">");
                return `<span class="inline-block px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800">${katex.renderToString(
                    latex,
                    { throwOnError: false, displayMode: false }
                )}</span>`;
            } catch {
                return `<code>${encodedLatex}</code>`;
            }
        }
    );
    if (typeof (DOMPurify as any)?.sanitize === "function" && typeof window !== "undefined") {
        return (DOMPurify as any).sanitize(hydrated, {
            ADD_ATTR: ["target", "rel", "colspan", "rowspan"],
        });
    }
    return hydrated
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, "")
        .replace(/javascript:/gi, "");
}

export function getStatusBadgeStyle(status: string): { label: string; cls: string } {
    switch (status) {
        case "APPROVED":
            return {
                label: "Approved",
                cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
            };
        case "SUBMITTED_HOD":
            return {
                label: "With HOD",
                cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
            };
        case "SUBMITTED_ADMIN":
            return {
                label: "With Principal",
                cls: "bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
            };
        case "RETURNED":
            return {
                label: "Returned",
                cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
            };
        default:
            return {
                label: "Draft",
                cls: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
            };
    }
}

export function saveLocalDraftRecovery(
    userId: string,
    draftKey: string,
    payload: unknown
): void {
    if (typeof window === "undefined") return;
    try {
        window.localStorage.setItem(
            `schmgt_uniport_ln_recovery_${userId}_${draftKey}`,
            JSON.stringify({ savedAt: Date.now(), payload })
        );
    } catch {
        // Ignore storage quota overflow
    }
}

export function readLocalDraftRecovery<T>(
    userId: string,
    draftKey: string
): { savedAt: number; payload: T } | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = window.localStorage.getItem(
            `schmgt_uniport_ln_recovery_${userId}_${draftKey}`
        );
        if (!raw) return null;
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

export function clearLocalDraftRecovery(userId: string, draftKey: string): void {
    if (typeof window === "undefined") return;
    try {
        window.localStorage.removeItem(
            `schmgt_uniport_ln_recovery_${userId}_${draftKey}`
        );
    } catch {
        // Ignore
    }
}
