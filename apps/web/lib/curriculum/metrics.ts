export type PacingHealthStatus =
    | "PENDING_COMMENCEMENT"
    | "AHEAD"
    | "ON_TRACK"
    | "SLIGHTLY_BEHIND"
    | "CRITICALLY_BEHIND";

export interface SubjectComplianceInput {
    schemeId: string;
    subjectId: string;
    subjectName: string;
    classId: string;
    className: string;
    departmentId?: string | null;
    departmentName?: string | null;
    hasHod: boolean;
    schemeStatus: string;
    submittedAt?: string | Date | null;
    plannedTeachingWeeks: number;
    verifiedActiveWeeksToDate: number;
    weekOneVerified: boolean;
    preparedWeekNumbers: number[];
    submittedNoteCount: number;
    approvedNoteCount: number;
    taughtWeekCount: number;
}

export interface SubjectComplianceSummary {
    schemeId: string;
    subjectId: string;
    subjectName: string;
    classId: string;
    className: string;
    departmentId: string | null;
    departmentName: string | null;
    hasHod: boolean;
    schemeStatus: string;
    awaitingApprovalOver48h: boolean;
    preparationCoveragePct: number;
    approvalReadinessPct: number;
    deliveryCoveragePct: number;
    preparedCount: number;
    expectedActiveWeeks: number;
    approvedCount: number;
    submittedCount: number;
    taughtCount: number;
    weekDelta: number;
    pacingStatus: PacingHealthStatus;
}

export function classifyPacingHealth(params: {
    weekOneVerified: boolean;
    expectedActiveWeeks: number;
    taughtCount: number;
}): { weekDelta: number; pacingStatus: PacingHealthStatus } {
    if (!params.weekOneVerified || params.expectedActiveWeeks <= 0) {
        return { weekDelta: 0, pacingStatus: "PENDING_COMMENCEMENT" };
    }
    const delta = params.taughtCount - params.expectedActiveWeeks;
    if (delta > 0) return { weekDelta: delta, pacingStatus: "AHEAD" };
    if (delta === 0) return { weekDelta: 0, pacingStatus: "ON_TRACK" };
    if (delta === -1) return { weekDelta: delta, pacingStatus: "SLIGHTLY_BEHIND" };
    return { weekDelta: delta, pacingStatus: "CRITICALLY_BEHIND" };
}

export function computeSubjectSchemeCompliance(
    input: SubjectComplianceInput,
    nowMs = Date.now()
): SubjectComplianceSummary {
    const uniquePrepared = new Set(
        input.preparedWeekNumbers.filter((n) => Number.isFinite(n) && n >= 1)
    );
    const expectedDenominator = input.weekOneVerified
        ? Math.max(1, input.verifiedActiveWeeksToDate)
        : Math.max(1, input.plannedTeachingWeeks);

    const preparationCoveragePct = Math.min(
        100,
        Math.round((uniquePrepared.size / expectedDenominator) * 100)
    );

    const totalSubmittedPool = Math.max(
        input.submittedNoteCount,
        input.approvedNoteCount
    );
    const approvalReadinessPct =
        totalSubmittedPool > 0
            ? Math.min(
                  100,
                  Math.round((input.approvedNoteCount / totalSubmittedPool) * 100)
              )
            : 0;

    const deliveryDenominator = input.weekOneVerified
        ? Math.max(1, input.verifiedActiveWeeksToDate)
        : 0;
    const taughtCount = Math.max(0, Number(input.taughtWeekCount || 0));
    const deliveryCoveragePct =
        deliveryDenominator > 0
            ? Math.min(
                  100,
                  Math.round((taughtCount / deliveryDenominator) * 100)
              )
            : 0;

    const { weekDelta, pacingStatus } = classifyPacingHealth({
        weekOneVerified: input.weekOneVerified,
        expectedActiveWeeks: input.verifiedActiveWeeksToDate,
        taughtCount,
    });

    const submittedMs = input.submittedAt
        ? new Date(input.submittedAt).getTime()
        : 0;
    const awaitingApprovalOver48h =
        (input.schemeStatus === "SUBMITTED_HOD" ||
            input.schemeStatus === "SUBMITTED_ADMIN") &&
        submittedMs > 0 &&
        nowMs - submittedMs > 48 * 3600 * 1000;

    return {
        schemeId: input.schemeId,
        subjectId: input.subjectId,
        subjectName: input.subjectName,
        classId: input.classId,
        className: input.className,
        departmentId: input.departmentId || null,
        departmentName: input.departmentName || null,
        hasHod: input.hasHod,
        schemeStatus: input.schemeStatus,
        awaitingApprovalOver48h,
        preparationCoveragePct,
        approvalReadinessPct,
        deliveryCoveragePct,
        preparedCount: uniquePrepared.size,
        expectedActiveWeeks: input.verifiedActiveWeeksToDate,
        approvedCount: input.approvedNoteCount,
        submittedCount: input.submittedNoteCount,
        taughtCount,
        weekDelta,
        pacingStatus,
    };
}

export function aggregateComplianceSummaries(
    items: SubjectComplianceSummary[]
): {
    totalSchemes: number;
    approvedSchemes: number;
    publishedSchemes: number;
    awaitingOver48hCount: number;
    missingHodCount: number;
    avgPreparationPct: number;
    avgApprovalPct: number;
    avgDeliveryPct: number;
} {
    const count = items.length;
    if (count === 0) {
        return {
            totalSchemes: 0,
            approvedSchemes: 0,
            publishedSchemes: 0,
            awaitingOver48hCount: 0,
            missingHodCount: 0,
            avgPreparationPct: 0,
            avgApprovalPct: 0,
            avgDeliveryPct: 0,
        };
    }

    const avg = (sel: (x: SubjectComplianceSummary) => number) =>
        Math.round(items.reduce((s, item) => s + sel(item), 0) / count);

    return {
        totalSchemes: count,
        approvedSchemes: items.filter((i) => i.schemeStatus === "APPROVED").length,
        publishedSchemes: 0,
        awaitingOver48hCount: items.filter((i) => i.awaitingApprovalOver48h).length,
        missingHodCount: items.filter((i) => !i.hasHod).length,
        avgPreparationPct: avg((i) => i.preparationCoveragePct),
        avgApprovalPct: avg((i) => i.approvalReadinessPct),
        avgDeliveryPct: avg((i) => i.deliveryCoveragePct),
    };
}
