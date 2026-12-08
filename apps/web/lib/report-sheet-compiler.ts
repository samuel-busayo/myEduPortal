import {
    resolveManagementCommentsForStudent,
    type CommentCategoryWithTemplates,
} from "./management-comments";
import type { GradingRuleItem, SubjectScore } from "./report-sheet-types";

export interface RawScoreRow {
    studentId: string;
    subjectId: string;
    termId: string;
    caScore: number | null;
    examScore: number | null;
    totalScore: number | null;
}

export interface CompileReportSheetsInput {
    students: any[];
    rawSubjects: any[];
    allScores: RawScoreRow[];
    reportDataList: any[];
    sharedAttendance: { daysOpened?: number | null } | null;
    allTerms: Array<{ id: string; name?: string | null }>;
    termId: string;
    sessionId: string;
    classArmId?: string | null;
    gradingRules: GradingRuleItem[];
    promotionThreshold: number;
    principalCommentsEnabled: boolean;
    activeCommentCategories: CommentCategoryWithTemplates[];
    subjectExclusions: Array<{ studentId: string; subjectId: string }>;
    publishStatuses: Array<{ studentId: string; isPublished: boolean }>;
    targetStudentId?: string;
}

function round1(val: number): number {
    return Math.round(val * 10) / 10;
}

export function buildGradeLookup(gradingRules: GradingRuleItem[]) {
    const sorted = [...gradingRules].sort((a, b) => b.minScore - a.minScore);
    return function getGradeAndRemark(
        score: number | null | undefined
    ): { grade: string; remark: string } {
        if (score === null || score === undefined || sorted.length === 0) {
            return { grade: "—", remark: "—" };
        }
        for (const rule of sorted) {
            if (score >= rule.minScore && score <= rule.maxScore) {
                return { grade: rule.grade, remark: rule.remark };
            }
        }
        const lowestRule = sorted[sorted.length - 1];
        return {
            grade: lowestRule?.grade ?? "F",
            remark: lowestRule?.remark ?? "FAIL",
        };
    };
}

function indexBestScoresForTerm(
    allScores: RawScoreRow[],
    termId: string | undefined,
    subjectAliasMap: Map<string, string>
): Map<string, Map<string, RawScoreRow>> {
    const map = new Map<string, Map<string, RawScoreRow>>();
    if (!termId) return map;

    for (const score of allScores) {
        if (score.termId !== termId) continue;
        if (!map.has(score.studentId)) {
            map.set(score.studentId, new Map());
        }
        const canonicalSubId = subjectAliasMap.get(score.subjectId) ?? score.subjectId;
        const studentMap = map.get(score.studentId)!;
        const existing = studentMap.get(canonicalSubId);
        if (!existing || (existing.totalScore ?? 0) < (score.totalScore ?? 0)) {
            studentMap.set(canonicalSubId, score);
        }
    }
    return map;
}

function computeAverageTermScore(
    studentSubjects: any[],
    scoreMap: Map<string, RawScoreRow> | undefined
): number | null {
    if (!scoreMap) return null;
    let sum = 0;
    let count = 0;
    for (const subject of studentSubjects) {
        const sc = scoreMap.get(subject.id);
        if (sc?.totalScore !== null && sc?.totalScore !== undefined) {
            sum += sc.totalScore;
            count += 1;
        }
    }
    return count > 0 ? round1(sum / count) : null;
}

export function compileReportSheets(input: CompileReportSheetsInput) {
    const {
        students,
        rawSubjects,
        allScores,
        reportDataList,
        sharedAttendance,
        allTerms,
        termId,
        sessionId,
        classArmId,
        gradingRules,
        promotionThreshold,
        principalCommentsEnabled,
        activeCommentCategories,
        subjectExclusions,
        publishStatuses,
        targetStudentId,
    } = input;

    // 1. Deduplicate subjects by normalized name
    const subjects: any[] = [];
    const subjectAliasMap = new Map<string, string>();
    const seenSubjectNames = new Map<string, string>();

    for (const sub of rawSubjects) {
        const normName = String(sub.name || "").trim().toLowerCase();
        if (!seenSubjectNames.has(normName)) {
            seenSubjectNames.set(normName, sub.id);
            subjects.push(sub);
            subjectAliasMap.set(sub.id, sub.id);
        } else {
            subjectAliasMap.set(sub.id, seenSubjectNames.get(normName)!);
        }
    }

    // 2. Determine Third Term & prior terms in this session
    const termIndex = allTerms.findIndex((t) => t.id === termId);
    const isThirdTerm = termIndex === 2;
    const term1Id = isThirdTerm ? allTerms[0]?.id : undefined;
    const term2Id = isThirdTerm ? allTerms[1]?.id : undefined;

    const sortedGradingRules = [...gradingRules].sort((a, b) => b.minScore - a.minScore);
    const getGradeAndRemark = buildGradeLookup(sortedGradingRules);

    // 3. Index per-term scores
    const currentScoresByStudent = indexBestScoresForTerm(allScores, termId, subjectAliasMap);
    const term1ScoresByStudent = indexBestScoresForTerm(allScores, term1Id, subjectAliasMap);
    const term2ScoresByStudent = indexBestScoresForTerm(allScores, term2Id, subjectAliasMap);

    const reportDataByStudent = new Map<string, any>();
    for (const rd of reportDataList) {
        reportDataByStudent.set(rd.studentId, rd);
    }

    const exclusionsByStudent = new Map<string, Set<string>>();
    for (const ex of subjectExclusions) {
        if (!exclusionsByStudent.has(ex.studentId)) {
            exclusionsByStudent.set(ex.studentId, new Set());
        }
        exclusionsByStudent
            .get(ex.studentId)!
            .add(subjectAliasMap.get(ex.subjectId) ?? ex.subjectId);
    }

    const publishStatusMap = new Map<string, boolean>();
    for (const ps of publishStatuses) {
        publishStatusMap.set(ps.studentId, ps.isPublished);
    }

    // 4. Subject class averages (current term + cumulative session average in 3rd Term)
    const subjectCurrentTotals = new Map<string, { sum: number; count: number }>();
    const subjectCumulativeTotals = new Map<string, { sum: number; count: number }>();

    for (const st of students) {
        const excluded = exclusionsByStudent.get(st.id) ?? new Set<string>();
        const curMap = currentScoresByStudent.get(st.id);
        const t1Map = term1ScoresByStudent.get(st.id);
        const t2Map = term2ScoresByStudent.get(st.id);

        for (const subject of subjects) {
            if (excluded.has(subject.id)) continue;

            const curScore = curMap?.get(subject.id)?.totalScore ?? null;
            if (curScore !== null && curScore !== undefined) {
                const entry = subjectCurrentTotals.get(subject.id) ?? { sum: 0, count: 0 };
                entry.sum += curScore;
                entry.count += 1;
                subjectCurrentTotals.set(subject.id, entry);
            }

            if (isThirdTerm) {
                const t1 = t1Map?.get(subject.id)?.totalScore ?? null;
                const t2 = t2Map?.get(subject.id)?.totalScore ?? null;
                const avail = [t1, t2, curScore].filter(
                    (v): v is number => v !== null && v !== undefined
                );
                if (avail.length > 0) {
                    const cumSubAvg = avail.reduce((a, b) => a + b, 0) / avail.length;
                    const cEntry = subjectCumulativeTotals.get(subject.id) ?? {
                        sum: 0,
                        count: 0,
                    };
                    cEntry.sum += cumSubAvg;
                    cEntry.count += 1;
                    subjectCumulativeTotals.set(subject.id, cEntry);
                }
            }
        }
    }

    // 5. Compute overall totals & rankings across students
    const studentTotals = students.map((st) => {
        const excluded = exclusionsByStudent.get(st.id) ?? new Set<string>();
        const curMap = currentScoresByStudent.get(st.id);
        const t1Map = term1ScoresByStudent.get(st.id);
        const t2Map = term2ScoresByStudent.get(st.id);

        let total = 0;
        let count = 0;
        let annualSum = 0;
        let annualCount = 0;

        for (const subject of subjects) {
            if (excluded.has(subject.id)) continue;
            const sc = curMap?.get(subject.id);
            const curVal = sc?.totalScore ?? null;
            if (curVal !== null && curVal !== undefined) {
                total += curVal;
                count += 1;
            }
            if (isThirdTerm) {
                const t1Val = t1Map?.get(subject.id)?.totalScore ?? null;
                const t2Val = t2Map?.get(subject.id)?.totalScore ?? null;
                const avail = [t1Val, t2Val, curVal].filter(
                    (v): v is number => v !== null && v !== undefined
                );
                if (avail.length > 0) {
                    annualSum += avail.reduce((a, b) => a + b, 0) / avail.length;
                    annualCount += 1;
                }
            }
        }

        const currentAvg = count > 0 ? total / count : 0;
        const annualAvg = isThirdTerm
            ? annualCount > 0
                ? annualSum / annualCount
                : currentAvg
            : currentAvg;

        return {
            id: st.id,
            total,
            count,
            avg: currentAvg,
            rankingMetric: isThirdTerm ? annualAvg : currentAvg,
        };
    });

    const armStudents = classArmId
        ? students.filter((s) => s.classArmId === classArmId)
        : students;
    const armStudentIds = new Set(armStudents.map((s) => s.id));
    const armTotals = studentTotals.filter((t) => armStudentIds.has(t.id));
    const armRanked = [...armTotals].sort((a, b) => b.rankingMetric - a.rankingMetric);
    const armRankMap = new Map(armRanked.map((r, i) => [r.id, i + 1]));

    // 6. Compile final report records
    const baseTargets = classArmId ? armStudents : students;
    const targetStudents = targetStudentId
        ? baseTargets.filter((s) => s.id === targetStudentId)
        : baseTargets;

    const compiled = targetStudents.map((student) => {
        const curMap = currentScoresByStudent.get(student.id) ?? new Map();
        const t1Map = term1ScoresByStudent.get(student.id);
        const t2Map = term2ScoresByStudent.get(student.id);
        const rd = reportDataByStudent.get(student.id);
        const excluded = exclusionsByStudent.get(student.id) ?? new Set<string>();

        const studentSubjects = subjects.filter((sub) => !excluded.has(sub.id));

        const subjectScores: SubjectScore[] = studentSubjects.map((subject) => {
            const score = curMap.get(subject.id);
            const total = score?.totalScore ?? null;
            const ca = score?.caScore ?? null;
            const exam = score?.examScore ?? null;
            const { grade, remark } = getGradeAndRemark(total);
            const curAvgEntry = subjectCurrentTotals.get(subject.id);
            const classAvg = curAvgEntry
                ? round1(curAvgEntry.sum / curAvgEntry.count)
                : null;

            const base: SubjectScore = {
                subjectId: subject.id,
                subjectName: subject.name,
                ca: ca !== null ? round1(ca) : null,
                exam: exam !== null ? round1(exam) : null,
                total: total !== null ? round1(total) : null,
                grade,
                remark,
                classAvg,
            };

            if (isThirdTerm) {
                const rawT1 = t1Map?.get(subject.id)?.totalScore ?? null;
                const rawT2 = t2Map?.get(subject.id)?.totalScore ?? null;
                const firstTermTotal = rawT1 !== null ? round1(rawT1) : null;
                const secondTermTotal = rawT2 !== null ? round1(rawT2) : null;
                const avail = [firstTermTotal, secondTermTotal, base.total].filter(
                    (v): v is number => v !== null && v !== undefined
                );
                const cumulativeTotal =
                    avail.length > 0
                        ? round1(avail.reduce((acc, v) => acc + v, 0))
                        : null;
                const cumulativeAverage =
                    cumulativeTotal !== null ? round1(cumulativeTotal / avail.length) : null;
                const cumLookup = getGradeAndRemark(cumulativeAverage);
                const cumAvgEntry = subjectCumulativeTotals.get(subject.id);
                const cumulativeClassAvg = cumAvgEntry
                    ? round1(cumAvgEntry.sum / cumAvgEntry.count)
                    : classAvg;

                base.firstTermTotal = firstTermTotal;
                base.secondTermTotal = secondTermTotal;
                base.cumulativeTotal = cumulativeTotal;
                base.cumulativeAverage = cumulativeAverage;
                base.cumulativeGrade = cumLookup.grade;
                base.cumulativeRemark = cumLookup.remark;
                base.cumulativeClassAvg = cumulativeClassAvg;
                base.termsCounted = avail.length;
            }

            return base;
        });

        const totEntry = studentTotals.find((t) => t.id === student.id);
        const totalObtained = totEntry?.total ?? 0;
        const totalObtainable = (totEntry?.count ?? 0) * 100;
        const percentage =
            totalObtainable > 0 ? round1((totalObtained / totalObtainable) * 100) : 0;

        let firstTermAverage: number | null = null;
        let secondTermAverage: number | null = null;
        let annualAverage: number | null = null;
        let annualGrade: string | null = null;

        if (isThirdTerm) {
            firstTermAverage = computeAverageTermScore(studentSubjects, t1Map);
            secondTermAverage = computeAverageTermScore(studentSubjects, t2Map);

            const subjectCumAvgs = subjectScores
                .map((s) => s.cumulativeAverage)
                .filter((v): v is number => v !== null && v !== undefined);
            annualAverage =
                subjectCumAvgs.length > 0
                    ? round1(
                          subjectCumAvgs.reduce((acc, v) => acc + v, 0) /
                              subjectCumAvgs.length
                      )
                    : percentage;
            annualGrade = getGradeAndRemark(annualAverage).grade;
        }

        const evalPercentage = isThirdTerm ? annualAverage ?? percentage : percentage;
        const overallGrade = isThirdTerm
            ? annualGrade ?? getGradeAndRemark(percentage).grade
            : getGradeAndRemark(percentage).grade;
        const isPromoted = isThirdTerm && evalPercentage >= promotionThreshold;

        const daysOpened = sharedAttendance?.daysOpened ?? 0;
        const daysPresent = rd?.daysPresent ?? null;
        const daysAbsent =
            daysOpened && daysPresent !== null && daysPresent !== undefined
                ? Math.max(0, daysOpened - daysPresent)
                : null;

        return {
            student: {
                id: student.id,
                firstName: student.firstName,
                lastName: student.lastName,
                middleName: student.middleName,
                admissionNumber: student.admissionNumber,
                gender: student.gender,
                dateOfBirth: student.dateOfBirth,
                passportPhoto: student.passportPhoto,
                className: student.class?.name ?? null,
                classArmName: student.classArm?.name ?? null,
            },
            isPublished: publishStatusMap.get(student.id) ?? false,
            subjectScores,
            attendance: {
                daysOpened,
                daysPresent,
                daysAbsent,
            },
            psychomotor: {
                psyNeatness: rd?.psyNeatness ?? null,
                psyPoliteness: rd?.psyPoliteness ?? null,
                psyPunctuality: rd?.psyPunctuality ?? null,
                psyCreativity: rd?.psyCreativity ?? null,
                psySports: rd?.psySports ?? null,
                psyHandwriting: rd?.psyHandwriting ?? null,
                psyVerbalFluency: rd?.psyVerbalFluency ?? null,
            },
            affective: {
                affAttentiveness: rd?.affAttentiveness ?? null,
                affHonesty: rd?.affHonesty ?? null,
                affCooperation: rd?.affCooperation ?? null,
                affPerseverance: rd?.affPerseverance ?? null,
            },
            clubs: rd?.clubs ?? [],
            prefectRoles: rd?.prefectRoles ?? [],
            classPosition: rd?.classPosition ?? null,
            teacherComment: rd?.teacherComment ?? null,
            managementComments: resolveManagementCommentsForStudent({
                categories: activeCommentCategories,
                percentage: evalPercentage,
                studentId: student.id,
                termId,
                sessionId,
                principalCommentsEnabled,
            }),
            summary: {
                totalObtainable,
                totalObtained: round1(totalObtained),
                percentage,
                grade: overallGrade,
                classPosition: armRankMap.get(student.id) ?? null,
                classSize: armStudents.length,
                isThirdTerm,
                isPromoted,
                ...(isThirdTerm
                    ? {
                          firstTermAverage,
                          secondTermAverage,
                          thirdTermAverage: percentage,
                          annualAverage,
                          annualGrade,
                      }
                    : {}),
            },
        };
    });

    return {
        compiled,
        isThirdTerm,
        gradingRules: sortedGradingRules,
    };
}

