export const NDPA_BREACH_WINDOW_HOURS = 72;

export type BreachSeverity = "CRITICAL" | "HIGH" | "MODERATE";
export type BreachTargetScope = "ALL_ACTIVE" | "SELECTED_SCHOOLS";

export const AFFECTED_DATA_CATEGORIES = [
    "Student Identity & Biodata",
    "Staff & Administrator Accounts",
    "Academic Scores & Report Sheets",
    "Student Health & Disciplinary Notes",
    "CBT Papers & Submissions",
    "Fee Bills & Financial Records",
] as const;

export interface BreachNoticeInput {
    severity: BreachSeverity;
    title: string;
    summary: string;
    affectedDataTypes: string[];
    recommendedActions: string;
    discoveredAt: string | Date;
    targetScope: BreachTargetScope;
    selectedSchoolIds?: string[];
}

export function computeNdpcDeadline(discoveredAt: Date): Date {
    return new Date(discoveredAt.getTime() + NDPA_BREACH_WINDOW_HOURS * 60 * 60 * 1000);
}

export function formatNdpaDeadlineCountdown(
    ndpcDeadlineAt: Date,
    now: Date = new Date()
): { remainingHours: number; expired: boolean; label: string } {
    const diffMs = ndpcDeadlineAt.getTime() - now.getTime();
    const expired = diffMs <= 0;
    const remainingHours = Math.max(0, Math.round((diffMs / (60 * 60 * 1000)) * 10) / 10);
    const label = expired
        ? "72h NDPC Window Elapsed"
        : `${remainingHours}h remaining to 72h NDPC deadline`;
    return { remainingHours, expired, label };
}

export function validateBreachNoticeInput(input: BreachNoticeInput):
    | { ok: true; discoveredAtDate: Date; ndpcDeadlineAt: Date; affectedDataTypes: string[] }
    | { ok: false; error: string } {
    const validSeverities: BreachSeverity[] = ["CRITICAL", "HIGH", "MODERATE"];
    if (!validSeverities.includes(input.severity)) {
        return { ok: false, error: "Invalid severity classification." };
    }

    const title = String(input.title || "").trim();
    if (title.length < 5 || title.length > 180) {
        return { ok: false, error: "Incident title must be between 5 and 180 characters." };
    }

    const summary = String(input.summary || "").trim();
    if (summary.length < 15) {
        return { ok: false, error: "Incident summary must clearly describe scope and containment (at least 15 characters)." };
    }

    const actions = String(input.recommendedActions || "").trim();
    if (actions.length < 10) {
        return { ok: false, error: "Recommended remediation actions must be provided." };
    }

    const affectedDataTypes = Array.isArray(input.affectedDataTypes)
        ? Array.from(new Set(input.affectedDataTypes.map((d) => String(d).trim()).filter(Boolean)))
        : [];
    if (affectedDataTypes.length === 0) {
        return { ok: false, error: "Select at least one potentially affected data category." };
    }

    const discoveredAtDate =
        input.discoveredAt instanceof Date
            ? input.discoveredAt
            : new Date(String(input.discoveredAt || ""));
    if (Number.isNaN(discoveredAtDate.getTime())) {
        return { ok: false, error: "Invalid incident discovery date/time." };
    }

    if (
        input.targetScope !== "ALL_ACTIVE" &&
        input.targetScope !== "SELECTED_SCHOOLS"
    ) {
        return { ok: false, error: "Invalid notification target scope." };
    }

    if (
        input.targetScope === "SELECTED_SCHOOLS" &&
        (!Array.isArray(input.selectedSchoolIds) || input.selectedSchoolIds.length === 0)
    ) {
        return { ok: false, error: "Select at least one affected institution when targeting selected schools." };
    }

    return {
        ok: true,
        discoveredAtDate,
        ndpcDeadlineAt: computeNdpcDeadline(discoveredAtDate),
        affectedDataTypes,
    };
}

