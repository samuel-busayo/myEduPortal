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
    diagrams?: Array<{
        url: string;
        caption?: string;
        sectionKey?: string;
    }>;
    legacySeparatePresentation?: boolean;
}

export const BLOOM_OBJECTIVE_VERBS = [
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

export const DEFAULT_PRESENTATION_ROWS: PresentationTableRow[] = [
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
        step: "Step 2: Concept Explanation & Demonstration",
        durationMinutes: 15,
        teacherActivity: "",
        studentActivity: "",
        learningPoints: "",
    },
    {
        id: "step-3",
        step: "Step 3: Guided Practice & Examples",
        durationMinutes: 12,
        teacherActivity: "",
        studentActivity: "",
        learningPoints: "",
    },
    {
        id: "step-4",
        step: "Step 4: Evaluation & Board Summary",
        durationMinutes: 8,
        teacherActivity: "",
        studentActivity: "",
        learningPoints: "",
    },
];

export function cloneDefaultPresentationRows(): PresentationTableRow[] {
    return DEFAULT_PRESENTATION_ROWS.map((row) => ({ ...row }));
}

export function getDefaultTemplateSections(
    useStructuredPresentationTable = true
): LessonNoteSectionDef[] {
    return [
        {
            key: "instructionalObjectives",
            label: "Instructional / Behavioural Objectives",
            kind: "text",
            enabled: true,
            required: true,
            order: 1,
            placeholder: "By the end of the lesson, students should be able to: 1. ... 2. ...",
            helpText: "State measurable outcomes aligned with Nigerian curriculum standards.",
        },
        {
            key: "previousKnowledge",
            label: "Previous Knowledge / Entry Behaviour",
            kind: "text",
            enabled: true,
            required: true,
            order: 2,
            placeholder: "Students have previously learned...",
        },
        {
            key: "instructionalMaterials",
            label: "Instructional Materials / Teaching Aids",
            kind: "text",
            enabled: true,
            required: true,
            order: 3,
            placeholder: "Chart, textbook, chalkboard/whiteboard, laboratory apparatus, flashcards...",
        },
        {
            key: "introduction",
            label: "Introduction / Set Induction",
            kind: "text",
            enabled: true,
            required: true,
            order: 4,
            placeholder: "Teacher awakens students' interest by revising the previous topic or asking probing questions...",
        },
        {
            key: "presentationTable",
            label: "Lesson Presentation Table (5-Column Nigerian Standard)",
            kind: "presentation_table",
            enabled: useStructuredPresentationTable,
            required: useStructuredPresentationTable,
            order: 5,
            helpText: "Step | Time (min) | Teacher's Activity | Students' Activity | Learning Points",
        },
        {
            key: "lessonPresentation",
            label: "Lesson Presentation Steps",
            kind: "text",
            enabled: !useStructuredPresentationTable,
            required: !useStructuredPresentationTable,
            order: 6,
            placeholder: "Outline step-by-step instructional delivery...",
        },
        {
            key: "teacherActivities",
            label: "Teacher's Activities",
            kind: "text",
            enabled: !useStructuredPresentationTable,
            required: !useStructuredPresentationTable,
            order: 7,
            placeholder: "Demonstrations, explanations, questioning, facilitation...",
        },
        {
            key: "studentActivities",
            label: "Students' Activities",
            kind: "text",
            enabled: !useStructuredPresentationTable,
            required: !useStructuredPresentationTable,
            order: 8,
            placeholder: "Observations, group work, solving practice problems, note taking...",
        },
        {
            key: "lessonContent",
            label: "Detailed Lesson Content & Board Summary",
            kind: "text",
            enabled: true,
            required: true,
            order: 9,
            placeholder: "Full instructional notes, definitions, derivations, worked examples, formulas, and diagrams...",
        },
        {
            key: "evaluation",
            label: "Evaluation / Class Questions",
            kind: "text",
            enabled: true,
            required: true,
            order: 10,
            placeholder: "List 3-5 formative questions to verify students achieved each objective...",
        },
        {
            key: "summary",
            label: "Summary / Conclusion",
            kind: "text",
            enabled: true,
            required: true,
            order: 11,
            placeholder: "Key recap points, correction of misconceptions, and board summary wrap-up...",
        },
        {
            key: "assignment",
            label: "Assignment / Home Task",
            kind: "text",
            enabled: true,
            required: true,
            order: 12,
            placeholder: "Take-home exercises, textbook page references, or preparatory reading...",
        },
        {
            key: "teacherReflection",
            label: "Teacher's Reflection (Post-Lesson Remark)",
            kind: "text",
            enabled: true,
            required: false,
            order: 13,
            placeholder: "Optional: Note pacing adjustments, student mastery level, or topics needing reinforcement...",
        },
    ];
}

export function normalizeTemplateSections(raw: unknown): LessonNoteSectionDef[] {
    const defaults = getDefaultTemplateSections(true);
    if (!Array.isArray(raw) || raw.length === 0) return defaults;

    const byKey = new Map(defaults.map((d) => [d.key, d]));
    const seen = new Set<string>();
    const normalized: LessonNoteSectionDef[] = [];

    for (let i = 0; i < raw.length; i++) {
        const entry = raw[i];
        if (!entry || typeof entry !== "object") continue;
        const obj = entry as Record<string, unknown>;
        const rawKey = String(obj.key || "").trim();
        if (!rawKey || !/^[a-zA-Z0-9_-]{2,64}$/.test(rawKey) || seen.has(rawKey)) continue;
        seen.add(rawKey);
        const base = byKey.get(rawKey);
        const kind: LessonNoteSectionKind =
            obj.kind === "presentation_table" || base?.kind === "presentation_table"
                ? "presentation_table"
                : "text";
        normalized.push({
            key: rawKey,
            label: String(obj.label || base?.label || rawKey).trim().slice(0, 120),
            kind,
            enabled: typeof obj.enabled === "boolean" ? obj.enabled : base?.enabled ?? true,
            required: typeof obj.required === "boolean" ? obj.required : base?.required ?? false,
            order: Number.isFinite(Number(obj.order)) ? Number(obj.order) : i + 1,
            placeholder:
                typeof obj.placeholder === "string"
                    ? obj.placeholder.slice(0, 300)
                    : base?.placeholder,
            helpText:
                typeof obj.helpText === "string"
                    ? obj.helpText.slice(0, 300)
                    : base?.helpText,
        });
    }

    for (const def of defaults) {
        if (!seen.has(def.key)) {
            normalized.push({ ...def, order: normalized.length + 1 });
        }
    }

    return normalized.sort((a, b) => a.order - b.order);
}

export const LESSON_NOTE_STATUS_META: Record<
    string,
    { label: string; toneClass: string; badgeText: string }
> = {
    DRAFT: {
        label: "Draft",
        toneClass: "bg-slate-100 text-slate-700 border-slate-200",
        badgeText: "DRAFT",
    },
    SUBMITTED_HOD: {
        label: "Submitted to HOD",
        toneClass: "bg-amber-50 text-amber-800 border-amber-200",
        badgeText: "WITH HOD",
    },
    RETURNED: {
        label: "Returned for Revision",
        toneClass: "bg-rose-50 text-rose-700 border-rose-200",
        badgeText: "RETURNED",
    },
    SUBMITTED_ADMIN: {
        label: "Submitted to Principal / Admin",
        toneClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
        badgeText: "WITH PRINCIPAL",
    },
    APPROVED: {
        label: "Approved",
        toneClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
        badgeText: "APPROVED",
    },
};

