export interface ParentAssessmentSubjectStat {
    subjectId: string;
    subjectName: string;
    gradedCount: number;
    totalCount: number;
    wardAveragePct: number | null;
    classAveragePct: number | null;
    highestPct: number | null;
}

export interface ParentAssessmentInsight {
    tone: "positive" | "info" | "warning";
    title: string;
    detail: string;
}

export interface ParentAssessmentSummarizable {
    examId: string;
    title: string;
    subjectId: string;
    subjectName: string;
    isAssignment: boolean;
    attemptStatus:
        | "GRADED"
        | "PENDING_GRADING"
        | "IN_PROGRESS"
        | "REJECTED"
        | "MISSED"
        | "NOT_STARTED";
    wardPercentage: number | null;
    classAveragePct: number | null;
}

export interface ParentAssessmentSummary {
    totalAssessments: number;
    testsExamsCount: number;
    assignmentsCount: number;
    attemptedCount: number;
    gradedCount: number;
    pendingGradingCount: number;
    missedCount: number;
    overallWardAvgPct: number | null;
    overallClassAvgPct: number | null;
    testsExamsAvgPct: number | null;
    assignmentsAvgPct: number | null;
    aboveAverageCount: number;
}

export interface ParentAssessmentComputedStats {
    summary: ParentAssessmentSummary;
    insights: ParentAssessmentInsight[];
    subjectBreakdown: ParentAssessmentSubjectStat[];
}

/**
 * Computes summary KPIs, subject mastery comparisons, and deterministic coaching
 * insights for a slice of parent assessment records (e.g., active term or all terms).
 */
export function summarizeParentAssessments<T extends ParentAssessmentSummarizable>(
    assessments: T[]
): ParentAssessmentComputedStats {
    const gradedItems = assessments.filter((a) => a.attemptStatus === "GRADED");
    const pendingGradingCount = assessments.filter(
        (a) => a.attemptStatus === "PENDING_GRADING"
    ).length;
    const missedCount = assessments.filter((a) => a.attemptStatus === "MISSED").length;
    const attemptedCount = assessments.filter((a) =>
        ["GRADED", "PENDING_GRADING", "IN_PROGRESS"].includes(a.attemptStatus)
    ).length;

    const avgPct = (items: T[]): number | null => {
        const vals = items
            .map((x) => x.wardPercentage)
            .filter((v): v is number => v !== null && v !== undefined);
        if (!vals.length) return null;
        return parseFloat((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
    };

    const classVals = gradedItems
        .map((x) => x.classAveragePct)
        .filter((v): v is number => v !== null && v !== undefined);

    const overallWardAvgPct = avgPct(gradedItems);
    const overallClassAvgPct = classVals.length
        ? parseFloat((classVals.reduce((a, b) => a + b, 0) / classVals.length).toFixed(1))
        : null;

    const testsExamsAvgPct = avgPct(gradedItems.filter((a) => !a.isAssignment));
    const assignmentsAvgPct = avgPct(gradedItems.filter((a) => a.isAssignment));
    const aboveAverageCount = gradedItems.filter(
        (a) =>
            a.wardPercentage !== null &&
            a.classAveragePct !== null &&
            a.wardPercentage >= a.classAveragePct
    ).length;

    const subjectMap = new Map<string, T[]>();
    for (const item of assessments) {
        const list = subjectMap.get(item.subjectId) || [];
        list.push(item);
        subjectMap.set(item.subjectId, list);
    }

    const subjectBreakdown: ParentAssessmentSubjectStat[] = Array.from(subjectMap.entries())
        .map(([subjectId, items]) => {
            const subGraded = items.filter(
                (i) => i.attemptStatus === "GRADED" && i.wardPercentage !== null
            );
            const subClassVals = subGraded
                .map((i) => i.classAveragePct)
                .filter((v): v is number => v !== null);
            const subWardPcts = subGraded.map((i) => i.wardPercentage as number);
            return {
                subjectId,
                subjectName: items[0]?.subjectName || "Subject",
                gradedCount: subGraded.length,
                totalCount: items.length,
                wardAveragePct: subWardPcts.length
                    ? parseFloat(
                          (subWardPcts.reduce((a, b) => a + b, 0) / subWardPcts.length).toFixed(1)
                      )
                    : null,
                classAveragePct: subClassVals.length
                    ? parseFloat(
                          (subClassVals.reduce((a, b) => a + b, 0) / subClassVals.length).toFixed(1)
                      )
                    : null,
                highestPct: subWardPcts.length ? Math.max(...subWardPcts) : null,
            };
        })
        .sort((a, b) => (b.wardAveragePct ?? -1) - (a.wardAveragePct ?? -1));

    const insights: ParentAssessmentInsight[] = [];
    if (overallWardAvgPct !== null && overallClassAvgPct !== null) {
        const delta = parseFloat((overallWardAvgPct - overallClassAvgPct).toFixed(1));
        if (delta >= 5) {
            insights.push({
                tone: "positive",
                title: "Outperforming Class Benchmark",
                detail: `Overall assessment average (${overallWardAvgPct}%) is ${delta}% above the class cohort mean (${overallClassAvgPct}%).`,
            });
        } else if (delta <= -5) {
            insights.push({
                tone: "warning",
                title: "Trailing Class Mean",
                detail: `Overall assessment average (${overallWardAvgPct}%) is ${Math.abs(delta)}% below the class cohort average (${overallClassAvgPct}%).`,
            });
        } else {
            insights.push({
                tone: "info",
                title: "Steady With Class Pace",
                detail: `Overall assessment average (${overallWardAvgPct}%) tracks closely alongside the class benchmark (${overallClassAvgPct}%).`,
            });
        }
    }

    const gradedSubjects = subjectBreakdown.filter((s) => s.wardAveragePct !== null);
    if (gradedSubjects.length > 0) {
        const best = gradedSubjects[0];
        if (best) {
            insights.push({
                tone: "positive",
                title: `Top Subject: ${best.subjectName}`,
                detail: `Averaging ${best.wardAveragePct}% across ${best.gradedCount} graded assessment${best.gradedCount === 1 ? "" : "s"}${
                    best.classAveragePct !== null ? ` (class avg ${best.classAveragePct}%)` : ""
                }.`,
            });
        }
        const lowest = gradedSubjects[gradedSubjects.length - 1];
        if (lowest && gradedSubjects.length > 1 && (lowest.wardAveragePct ?? 100) < 60) {
            insights.push({
                tone: "warning",
                title: `Support Opportunity: ${lowest.subjectName}`,
                detail: `Currently at ${lowest.wardAveragePct}% across graded tests/assignments — focused practice can boost upcoming term marks.`,
            });
        }
    }

    if (pendingGradingCount > 0) {
        insights.push({
            tone: "info",
            title: `${pendingGradingCount} Submission${pendingGradingCount === 1 ? "" : "s"} Awaiting Grading`,
            detail: "Practical/written assessments (CBP/CBE) remain hidden as Pending Grading until the subject teacher finalizes scores.",
        });
    }

    if (missedCount > 0) {
        insights.push({
            tone: "warning",
            title: `${missedCount} Closed Assessment${missedCount === 1 ? "" : "s"} Missed`,
            detail: "Check deadlines early to prevent missing scheduled tests or assignments before the portal window closes.",
        });
    }

    return {
        summary: {
            totalAssessments: assessments.length,
            testsExamsCount: assessments.filter((a) => !a.isAssignment).length,
            assignmentsCount: assessments.filter((a) => a.isAssignment).length,
            attemptedCount,
            gradedCount: gradedItems.length,
            pendingGradingCount,
            missedCount,
            overallWardAvgPct,
            overallClassAvgPct,
            testsExamsAvgPct,
            assignmentsAvgPct,
            aboveAverageCount,
        },
        insights: insights.slice(0, 4),
        subjectBreakdown,
    };
}

