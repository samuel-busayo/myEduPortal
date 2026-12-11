import { calcStdDev, computeLetterGrade } from "./cbtUtils";
import type { BroadsheetMatrixLike, BroadsheetStudentLike } from "./parityHelpers";

/**
 * Shared statistical, formatting, and CSV utilities for the School Director console.
 */

export function computeMedian(values: number[]): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 0) {
        return Number((((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2).toFixed(1));
    }
    return Number((sorted[mid] ?? 0).toFixed(1));
}

export function computeStdDev(values: number[], mean: number): number {
    if (values.length === 0) return 0;
    if (values.length === 1) return 0;
    return calcStdDev(values, mean);
}

export interface DirectorReportCohortStats {
    totalStudents: number;
    gradedCount: number;
    publishedCount: number;
    publishRate: number;
    threshold: number;
    meanPct: number;
    medianPct: number;
    stdDevPct: number;
    highestPct: number;
    lowestPct: number;
    passCount: number;
    failCount: number;
    passRate: number;
    avgAttendanceRate: number | null;
    gradeBreakdown: { grade: string; count: number; share: number }[];
    subjectSummaries: {
        id: string;
        name: string;
        count: number;
        avg: number;
        highest: number;
        lowest: number;
        passRate: number;
    }[];
}

export function computeDirectorReportCohortStats(
    students: any[],
    promotionThreshold = 40
): DirectorReportCohortStats {
    const threshold = promotionThreshold;
    const gradedStudents = students.filter((s) => (s.summary?.totalObtainable ?? 0) > 0);
    const pcts = gradedStudents.map((s) => Number(s.summary?.percentage ?? 0));

    const meanPct = pcts.length
        ? Number((pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1))
        : 0;
    const medianPct = computeMedian(pcts);
    const stdDevPct = computeStdDev(pcts, meanPct);
    const highestPct = pcts.length ? Number(Math.max(...pcts).toFixed(1)) : 0;
    const lowestPct = pcts.length ? Number(Math.min(...pcts).toFixed(1)) : 0;

    const passCount = pcts.filter((p) => p >= threshold).length;
    const failCount = pcts.length - passCount;
    const passRate = pcts.length
        ? Number(((passCount / pcts.length) * 100).toFixed(1))
        : 0;

    const publishedCount = students.filter((s) => Boolean(s.isPublished)).length;
    const publishRate = students.length
        ? Number(((publishedCount / students.length) * 100).toFixed(1))
        : 0;

    const withAttendance = students.filter(
        (s) => s.attendance?.daysOpened > 0 && s.attendance?.daysPresent !== null && s.attendance?.daysPresent !== undefined
    );
    const avgAttendanceRate = withAttendance.length
        ? Number(
            (
                withAttendance.reduce(
                    (acc, s) => acc + (s.attendance.daysPresent / s.attendance.daysOpened) * 100,
                    0
                ) / withAttendance.length
            ).toFixed(1)
        )
        : null;

    const gradeMap = new Map<string, number>();
    gradedStudents.forEach((s) => {
        const g = s.summary?.grade || "—";
        gradeMap.set(g, (gradeMap.get(g) || 0) + 1);
    });
    const gradeBreakdown = Array.from(gradeMap.entries())
        .map(([grade, count]) => ({
            grade,
            count,
            share: gradedStudents.length
                ? Number(((count / gradedStudents.length) * 100).toFixed(1))
                : 0,
        }))
        .sort((a, b) => a.grade.localeCompare(b.grade));

    const subAgg = new Map<string, { name: string; scores: number[] }>();
    students.forEach((sr) => {
        (sr.subjectScores || []).forEach((sub: any) => {
            if (sub.total !== null && sub.total !== undefined) {
                if (!subAgg.has(sub.subjectId)) {
                    subAgg.set(sub.subjectId, { name: sub.subjectName, scores: [] });
                }
                subAgg.get(sub.subjectId)!.scores.push(Number(sub.total));
            }
        });
    });

    const subjectSummaries = Array.from(subAgg.entries())
        .map(([id, entry]) => {
            const avg = entry.scores.length
                ? Number(
                    (entry.scores.reduce((a, b) => a + b, 0) / entry.scores.length).toFixed(1)
                )
                : 0;
            const passed = entry.scores.filter((v) => v >= threshold).length;
            return {
                id,
                name: entry.name,
                count: entry.scores.length,
                avg,
                highest: Math.max(...entry.scores),
                lowest: Math.min(...entry.scores),
                passRate: Number(((passed / entry.scores.length) * 100).toFixed(1)),
            };
        })
        .sort((a, b) => b.avg - a.avg);

    return {
        totalStudents: students.length,
        gradedCount: gradedStudents.length,
        publishedCount,
        publishRate,
        threshold,
        meanPct,
        medianPct,
        stdDevPct,
        highestPct,
        lowestPct,
        passCount,
        failCount,
        passRate,
        avgAttendanceRate,
        gradeBreakdown,
        subjectSummaries,
    };
}

export function buildCsvBlobContent(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
    return [headers, ...rows]
        .map((row) =>
            row
                .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
                .join(",")
        )
        .join("\n");
}

export function triggerCsvDownload(
    filename: string,
    headers: string[],
    rows: Array<Array<string | number | null | undefined>>
) {
    const csvContent = buildCsvBlobContent(headers, rows);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
}

/**
 * Converts Web-compatible Director broadsheet `payloads[]` into UniPort `BroadsheetMatrixLike[]`
 * with competition rankings, totals, averages, and exclusions.
 */
export function mapDirectorBroadsheetPayloads(
    payloads: any[] = [],
    classArms: Array<{ id: string; name: string }> = []
): BroadsheetMatrixLike[] {
    return (payloads || []).map((p: any) => {
        const title = String(p?.classTitle || "");
        const splitIdx = title.indexOf(" - ");
        const armName = splitIdx >= 0 ? title.slice(splitIdx + 3).trim() : "General";
        const matchedArm = classArms.find((a) => a.name.toLowerCase() === armName.toLowerCase());
        const subjects: Array<{ id: string; name: string }> = (p?.subjects || []).map((s: any) => ({
            id: s.id,
            name: s.name,
        }));
        const approvedSubjectIds: string[] = Array.isArray(p?.approvedSubjectIds)
            ? p.approvedSubjectIds
            : [];
        const approvedSet = new Set(approvedSubjectIds);

        const rows: BroadsheetStudentLike[] = (p?.students || []).map((st: any) => {
            const excludedSubjectIds: string[] = (st?.subjectExclusions || []).map(
                (e: any) => e.subjectId
            );
            const scores: BroadsheetStudentLike["scores"] = {};
            let grandTotal = 0;
            let subjectsTaken = 0;

            for (const sub of subjects) {
                const rawScore = p?.scoreMap?.[st.id]?.[sub.id] ?? null;
                scores[sub.id] = { total: rawScore };
                if (
                    rawScore !== null &&
                    rawScore !== undefined &&
                    !excludedSubjectIds.includes(sub.id) &&
                    approvedSet.has(sub.id)
                ) {
                    grandTotal += Number(rawScore);
                    subjectsTaken += 1;
                }
            }

            const average = subjectsTaken > 0 ? grandTotal / subjectsTaken : 0;
            return {
                studentId: st.id,
                admissionNumber: st.admissionNumber || "",
                fullName: [st.lastName, st.firstName, st.middleName].filter(Boolean).join(" "),
                scores,
                excludedSubjectIds,
                grandTotal: Number(grandTotal.toFixed(1)),
                subjectsTaken,
                average: Number(average.toFixed(2)),
                overallGrade: subjectsTaken > 0 ? computeLetterGrade(average) : "-",
                position: null,
            };
        });

        const ranked = rows
            .filter((r) => r.subjectsTaken > 0)
            .sort((a, b) => b.average - a.average);
        let prevAvg: number | null = null;
        let currentRank = 0;
        ranked.forEach((row, idx) => {
            if (prevAvg === null || Math.abs(row.average - prevAvg) > 0.001) {
                currentRank = idx + 1;
                prevAvg = row.average;
            }
            row.position = currentRank;
        });

        return {
            armId: matchedArm?.id ?? (armName === "General" ? null : null),
            armName,
            subjects,
            approvedSubjectIds,
            students: rows,
        };
    });
}

