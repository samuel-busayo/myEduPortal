export type CurriculumSourceTypeKey =
    | "NATIONAL_OFFICIAL"
    | "STATE_OFFICIAL"
    | "SCHOOL_ADAPTED";

export type SchemeWorkflowStatusKey =
    | "DRAFT"
    | "SUBMITTED_HOD"
    | "RETURNED"
    | "SUBMITTED_ADMIN"
    | "APPROVED"
    | "SUPERSEDED";

export type TeachingDeliveryStatusKey =
    | "NOT_STARTED"
    | "IN_PROGRESS"
    | "TAUGHT"
    | "RESCHEDULED"
    | "SKIPPED_HOLIDAY";

export type LessonDeviationStatusKey =
    | "NONE"
    | "PENDING_HOD"
    | "APPROVED"
    | "REJECTED";

export type NonTeachingBlockType =
    | "HOLIDAY"
    | "MIDTERM_BREAK"
    | "ORIENTATION"
    | "EXAM"
    | "REVISION"
    | "CLOSURE";

export interface NonTeachingBlock {
    id?: string;
    startDate: string; // YYYY-MM-DD or ISO
    endDate: string;   // YYYY-MM-DD or ISO
    label: string;
    type: NonTeachingBlockType;
}

export const CURRICULUM_SOURCE_META: Record<
    CurriculumSourceTypeKey,
    { label: string; shortLabel: string; badgeClass: string; official: boolean }
> = {
    NATIONAL_OFFICIAL: {
        label: "Official National Curriculum",
        shortLabel: "National Official",
        badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
        official: true,
    },
    STATE_OFFICIAL: {
        label: "Official State Curriculum",
        shortLabel: "State Official",
        badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
        official: true,
    },
    SCHOOL_ADAPTED: {
        label: "School-Adapted Syllabus",
        shortLabel: "School Adapted",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
        official: false,
    },
};

export const SCHEME_STATUS_META: Record<
    SchemeWorkflowStatusKey,
    { label: string; badgeClass: string }
> = {
    DRAFT: {
        label: "Draft",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    },
    SUBMITTED_HOD: {
        label: "Pending HOD Review",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    },
    RETURNED: {
        label: "Returned for Revision",
        badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    },
    SUBMITTED_ADMIN: {
        label: "Pending Academic Approval",
        badgeClass: "bg-blue-50 text-blue-700 border-blue-200",
    },
    APPROVED: {
        label: "Approved Plan",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    SUPERSEDED: {
        label: "Superseded",
        badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    },
};

export const DELIVERY_STATUS_META: Record<
    TeachingDeliveryStatusKey,
    { label: string; badgeClass: string }
> = {
    NOT_STARTED: {
        label: "Not Started",
        badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    },
    IN_PROGRESS: {
        label: "In Progress",
        badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    },
    TAUGHT: {
        label: "Taught",
        badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    RESCHEDULED: {
        label: "Rescheduled",
        badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    },
    SKIPPED_HOLIDAY: {
        label: "Skipped (Break / Holiday)",
        badgeClass: "bg-purple-50 text-purple-700 border-purple-200",
    },
};

export type StakeholderDeliveryLabel =
    | "Planned"
    | "Currently Being Taught"
    | "Completed"
    | "Rescheduled";

/**
 * Privacy-preserving projection mapping internal teacher delivery states to safe Student/Parent labels.
 */
export function toStakeholderDeliveryLabel(
    status?: string | null
): StakeholderDeliveryLabel {
    switch (String(status || "").toUpperCase()) {
        case "IN_PROGRESS":
            return "Currently Being Taught";
        case "TAUGHT":
            return "Completed";
        case "RESCHEDULED":
        case "SKIPPED_HOLIDAY":
            return "Rescheduled";
        default:
            return "Planned";
    }
}

export const STAKEHOLDER_DELIVERY_BADGE: Record<
    StakeholderDeliveryLabel,
    string
> = {
    Planned: "bg-slate-100 text-slate-700 border-slate-200",
    "Currently Being Taught": "bg-blue-50 text-blue-700 border-blue-200",
    Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Rescheduled: "bg-amber-50 text-amber-800 border-amber-200",
};

export const NON_TEACHING_BLOCK_LABELS: Record<NonTeachingBlockType, string> = {
    HOLIDAY: "Public Holiday",
    MIDTERM_BREAK: "Mid-Term Break",
    ORIENTATION: "Orientation / Resumption Prep",
    EXAM: "Examination Period",
    REVISION: "Revision Week",
    CLOSURE: "School Closure",
};

