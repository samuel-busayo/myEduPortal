import { prisma as db } from "@/lib/db";
import { calculateGrade, type GradingSystem } from "@/lib/grading";

export interface BroadsheetSubjectCol {
    id: string;
    name: string;
}

export interface BroadsheetStudentRow {
    studentId: string;
    admissionNumber: string;
    fullName: string;
    scores: Record<
        string,
        { ca: number | null; exam: number | null; total: number | null; grade: string } | null
    >;
    excludedSubjectIds: string[];
    grandTotal: number;
    subjectsTaken: number;
    average: number;
    overallGrade: string;
    position: number | null;
}

export interface BroadsheetArmMatrixData {
    armId: string | null;
    armName: string;
    subjects: BroadsheetSubjectCol[];
    approvedSubjectIds: string[];
    students: BroadsheetStudentRow[];
}

export interface CompiledBroadsheetResponse {
    schoolName: string;
    themePrimary: string;
    classId: string;
    className: string;
    sessionId: string;
    sessionName: string;
    termId: string;
    termName: string;
    termTitle: string;
    pendingSubmissionsCount: number;
    matrices: BroadsheetArmMatrixData[];
}

/**
 * Compiles one or all arms of a class broadsheet for a given term & session,
 * de-duplicating subject aliases across arms, applying per-student exclusions,
 * and computing arm-scoped rankings and grades using the school's active grading rules.
 */
export async function compileClassBroadsheet(params: {
    schoolId: string;
    classId: string;
    armId?: string | null;
    sessionId?: string | null;
    termId?: string | null;
}): Promise<CompiledBroadsheetResponse | { error: string }> {
    const { schoolId, classId } = params;

    const [school, cls, sessions, reportSettings, gradingSystems] = await Promise.all([
        db.school.findUnique({
            where: { id: schoolId },
            select: { name: true, themePrimary: true },
        }),
        db.class.findFirst({
            where: { id: classId, schoolId },
            include: { arms: { orderBy: { name: "asc" } } },
        }),
        db.academicSession.findMany({
            where: { schoolId },
            include: { terms: { orderBy: { startDate: "asc" } } },
            orderBy: { startDate: "desc" },
        }),
        db.reportSettings.findUnique({ where: { schoolId } }),
        db.gradingSystem.findMany({
            where: { schoolId },
            include: { rules: { orderBy: { minScore: "desc" } } },
        }),
    ]);

    if (!cls) {
        return { error: "Selected class not found." };
    }

    const defaultSes = sessions.find((s) => s.isActive) ?? sessions[0] ?? null;
    const targetSession = params.sessionId
        ? sessions.find((s) => s.id === params.sessionId) ?? defaultSes
        : defaultSes;
    if (!targetSession) {
        return { error: "No academic session found." };
    }

    const targetTerm = params.termId
        ? targetSession.terms.find((t) => t.id === params.termId) ??
          targetSession.terms.find((t) => t.isActive) ??
          targetSession.terms[0]
        : targetSession.terms.find((t) => t.isActive) ?? targetSession.terms[0];
    if (!targetTerm) {
        return { error: "No academic term found for this session." };
    }

    const preferredGrading: GradingSystem | null =
        gradingSystems.find((g) => g.id === reportSettings?.gradingSystemId) ??
        gradingSystems.find((g) => g.isDefault) ??
        gradingSystems[0] ??
        null;

    const cleanArmFilter = params.armId && params.armId !== "all" ? params.armId : null;
    const armsToRender: Array<{ id: string | null; name: string }> = cleanArmFilter
        ? cls.arms.filter((a) => a.id === cleanArmFilter).map((a) => ({ id: a.id, name: a.name }))
        : cls.arms.length > 0
          ? cls.arms.map((a) => ({ id: a.id, name: a.name }))
          : [{ id: null, name: "General" }];

    if (armsToRender.length === 0) {
        armsToRender.push({ id: null, name: "General" });
    }

    const [rawStudents, rawSubjects, rawApprovedSubmissions, pendingSubmissionsCount] = await Promise.all([
        db.studentProfile.findMany({
            where: {
                schoolId,
                classId: cls.id,
                status: "ACTIVE",
                ...(cleanArmFilter ? { classArmId: cleanArmFilter } : {}),
            },
            select: {
                id: true,
                admissionNumber: true,
                firstName: true,
                lastName: true,
                middleName: true,
                classArmId: true,
                subjectExclusions: { select: { subjectId: true } },
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
        db.subject.findMany({
            where: { classId: cls.id, status: "ACTIVE" },
            orderBy: { name: "asc" },
        }),
        db.scoreSubmission.findMany({
            where: {
                classId: cls.id,
                sessionId: targetSession.id,
                termId: targetTerm.id,
                status: "APPROVED",
            },
            select: { subjectId: true, classArmId: true },
        }),
        db.scoreSubmission.count({
            where: {
                classId: cls.id,
                sessionId: targetSession.id,
                termId: targetTerm.id,
                status: "PENDING",
            },
        }),
    ]);

    const studentIds = rawStudents.map((s) => s.id);
    const rawScores = studentIds.length
        ? await db.score.findMany({
              where: {
                  studentId: { in: studentIds },
                  sessionId: targetSession.id,
                  termId: targetTerm.id,
              },
              select: {
                  studentId: true,
                  subjectId: true,
                  caScore: true,
                  examScore: true,
                  totalScore: true,
              },
          })
        : [];

    const matrices: BroadsheetArmMatrixData[] = armsToRender.map((arm) => {
        const armStudents =
            arm.id === null && cls.arms.length === 0
                ? rawStudents
                : arm.id
                  ? rawStudents.filter((st) => st.classArmId === arm.id)
                  : rawStudents;

        const armSubjectsRaw = rawSubjects.filter(
            (sub) => !sub.classArmId || (arm.id && sub.classArmId === arm.id)
        );

        const canonicalCols: BroadsheetSubjectCol[] = [];
        const aliasMap = new Map<string, string>();
        const seenNames = new Map<string, string>();

        for (const sub of armSubjectsRaw) {
            const norm = sub.name.trim().toLowerCase();
            if (!seenNames.has(norm)) {
                seenNames.set(norm, sub.id);
                canonicalCols.push({ id: sub.id, name: sub.name });
                aliasMap.set(sub.id, sub.id);
            } else {
                aliasMap.set(sub.id, seenNames.get(norm)!);
            }
        }

        const armSubmissions =
            arm.id === null && cls.arms.length === 0
                ? rawApprovedSubmissions
                : arm.id
                  ? rawApprovedSubmissions.filter((sub) => !sub.classArmId || sub.classArmId === arm.id)
                  : rawApprovedSubmissions;

        const approvedSubjectIds = Array.from(
            new Set(armSubmissions.map((sub) => aliasMap.get(sub.subjectId) || sub.subjectId))
        );
        const approvedSet = new Set(approvedSubjectIds);

        const scoreByStudent = new Map<string, Map<string, typeof rawScores[number]>>();
        for (const sc of rawScores) {
            const canonicalSub = aliasMap.get(sc.subjectId) || sc.subjectId;
            if (!approvedSet.has(canonicalSub)) continue;
            if (!scoreByStudent.has(sc.studentId)) {
                scoreByStudent.set(sc.studentId, new Map());
            }
            const inner = scoreByStudent.get(sc.studentId)!;
            const prev = inner.get(canonicalSub);
            if (!prev || (prev.totalScore || 0) < (sc.totalScore || 0)) {
                inner.set(canonicalSub, sc);
            }
        }

        const unsortedRows: BroadsheetStudentRow[] = armStudents.map((st) => {
            const excludedSet = new Set(
                st.subjectExclusions.map((e) => aliasMap.get(e.subjectId) || e.subjectId)
            );
            const studentScoresMap = scoreByStudent.get(st.id) ?? new Map();

            const scoresObj: BroadsheetStudentRow["scores"] = {};
            let grandTotal = 0;
            let subjectsTaken = 0;

            for (const col of canonicalCols) {
                if (excludedSet.has(col.id) || !approvedSet.has(col.id)) {
                    scoresObj[col.id] = null;
                    continue;
                }
                const sc = studentScoresMap.get(col.id);
                if (sc && (sc.totalScore !== null || sc.caScore !== null || sc.examScore !== null)) {
                    const total = sc.totalScore ?? (sc.caScore ?? 0) + (sc.examScore ?? 0);
                    const { grade } = calculateGrade(total, preferredGrading);
                    scoresObj[col.id] = {
                        ca: sc.caScore,
                        exam: sc.examScore,
                        total,
                        grade,
                    };
                    grandTotal += total;
                    subjectsTaken += 1;
                } else {
                    scoresObj[col.id] = null;
                }
            }

            const average = subjectsTaken > 0 ? parseFloat((grandTotal / subjectsTaken).toFixed(2)) : 0;
            const { grade: overallGrade } = calculateGrade(average, preferredGrading);

            return {
                studentId: st.id,
                admissionNumber: st.admissionNumber,
                fullName: [st.lastName, st.firstName, st.middleName].filter(Boolean).join(" "),
                scores: scoresObj,
                excludedSubjectIds: Array.from(excludedSet),
                grandTotal: parseFloat(grandTotal.toFixed(1)),
                subjectsTaken,
                average,
                overallGrade,
                position: null,
            };
        });

        const sortedForRank = [...unsortedRows]
            .filter((r) => r.subjectsTaken > 0)
            .sort((a, b) => b.average - a.average);
        const rankById = new Map<string, number>();
        let lastAvg: number | null = null;
        let currentRank = 0;
        sortedForRank.forEach((r, idx) => {
            if (lastAvg === null || r.average < lastAvg) {
                currentRank = idx + 1;
                lastAvg = r.average;
            }
            rankById.set(r.studentId, currentRank);
        });

        const rankedRows = unsortedRows.map((r) => ({
            ...r,
            position: rankById.get(r.studentId) ?? null,
        }));

        return {
            armId: arm.id,
            armName: arm.name,
            subjects: canonicalCols,
            approvedSubjectIds,
            students: rankedRows,
        };
    });

    return {
        schoolName: school?.name || "Institution",
        themePrimary: school?.themePrimary || "#141f52",
        classId: cls.id,
        className: cls.name,
        sessionId: targetSession.id,
        sessionName: targetSession.name,
        termId: targetTerm.id,
        termName: targetTerm.name,
        termTitle: `${targetTerm.name} • ${targetSession.name}`,
        pendingSubmissionsCount,
        matrices,
    };
}

