import {
    STAKEHOLDER_DELIVERY_BADGE,
    toStakeholderDeliveryLabel,
    type SchemeWorkflowStatusKey,
    type StakeholderDeliveryLabel,
} from "./constants";
import type { ComputedTermSchedule } from "./calendar";

export function resolveSchemeSubmitTarget(params: {
    hasDepartmentHod: boolean;
    authoredByHOD: boolean;
    authoredByAdmin: boolean;
}): "SUBMITTED_HOD" | "SUBMITTED_ADMIN" {
    if (params.authoredByAdmin || params.authoredByHOD || !params.hasDepartmentHod) {
        return "SUBMITTED_ADMIN";
    }
    return "SUBMITTED_HOD";
}

export function computeNextSchemeReviewStatus(params: {
    currentStatus: SchemeWorkflowStatusKey;
    action: "APPROVE" | "RETURN";
}): SchemeWorkflowStatusKey {
    if (params.action === "RETURN") {
        return "RETURNED";
    }
    if (params.currentStatus === "SUBMITTED_HOD") {
        return "SUBMITTED_ADMIN";
    }
    if (params.currentStatus === "SUBMITTED_ADMIN") {
        return "APPROVED";
    }
    return params.currentStatus;
}

export function canEditSchemeInPlace(status: string): boolean {
    return status === "DRAFT" || status === "RETURNED";
}

export interface StakeholderSchemeProjection {
    schemeId: string;
    subjectId: string;
    subjectName: string;
    classId: string;
    className: string;
    sessionName: string;
    termName: string;
    currentVersion: number;
    weekOneVerified: boolean;
    weeks: Array<{
        id: string;
        weekNumber: number;
        topic: string;
        subtopic: string | null;
        learningObjectives: string[];
        effectiveStartDate: string | null;
        effectiveEndDate: string | null;
        deliveryLabel: StakeholderDeliveryLabel;
        deliveryBadgeClass: string;
    }>;
}

/**
 * Strict stakeholder firewall projection for Students and Parents:
 * - Excludes unapproved or unpublished schemes completely
 * - Excludes internal SchemeReview comments, author IDs, acting flags, LessonNote drafts, and teacher compliance rates
 */
export function projectPublishedSchemeForStakeholder(params: {
    scheme: {
        id: string;
        status: string;
        publishedToStudents?: boolean;
        publishedToParents?: boolean;
        currentVersion: number;
        subjectId: string;
        subjectName: string;
        classId: string;
        className: string;
        sessionName: string;
        termName: string;
        weeks: Array<{
            id: string;
            weekNumber: number;
            topic: string;
            subtopic?: string | null;
            learningObjectivesJson?: unknown;
            deliveryStatus?: string | null;
        }>;
    };
    audience: "STUDENT" | "PARENT";
    schedule?: ComputedTermSchedule | null;
}): StakeholderSchemeProjection | null {
    const { scheme, audience, schedule } = params;
    if (scheme.status !== "APPROVED") return null;
    if (audience === "STUDENT" && !scheme.publishedToStudents) return null;
    if (audience === "PARENT" && !scheme.publishedToParents) return null;

    const weekDateMap = new Map(
        (schedule?.weeks || []).map((w) => [w.weekNumber, w])
    );

    return {
        schemeId: scheme.id,
        subjectId: scheme.subjectId,
        subjectName: scheme.subjectName,
        classId: scheme.classId,
        className: scheme.className,
        sessionName: scheme.sessionName,
        termName: scheme.termName,
        currentVersion: scheme.currentVersion,
        weekOneVerified: Boolean(schedule?.weekOneVerified),
        weeks: [...scheme.weeks]
            .sort((a, b) => a.weekNumber - b.weekNumber)
            .map((wk) => {
                const eff = weekDateMap.get(wk.weekNumber);
                const label = toStakeholderDeliveryLabel(wk.deliveryStatus);
                return {
                    id: wk.id,
                    weekNumber: wk.weekNumber,
                    topic: wk.topic,
                    subtopic: wk.subtopic || null,
                    learningObjectives: Array.isArray(wk.learningObjectivesJson)
                        ? wk.learningObjectivesJson
                              .map((x) => String(x || "").trim())
                              .filter(Boolean)
                        : [],
                    effectiveStartDate: eff?.effectiveStartDate || null,
                    effectiveEndDate: eff?.effectiveEndDate || null,
                    deliveryLabel: label,
                    deliveryBadgeClass: STAKEHOLDER_DELIVERY_BADGE[label],
                };
            }),
    };
}

