import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { NextResponse } from "next/server";

/**
 * GET /api/admin/report-sheets/students
 * Query: classId, classArmId (optional), termId, sessionId
 *
 * Returns all students with full compiled report data for the report sheet view.
 */
export async function GET(request: Request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        const user = session.user as any;
        if (!["ADMIN", "SUPERADMIN", "DIRECTOR"].includes(user.role)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

        const { searchParams } = new URL(request.url);
        const classId = searchParams.get("classId");
        const classArmId = searchParams.get("classArmId") || null;
        const termId = searchParams.get("termId");
        const sessionId = searchParams.get("sessionId");
        const requestedSchoolId = searchParams.get("schoolId");

        if (!classId || !termId || !sessionId) {
            return NextResponse.json({ error: "classId, termId, and sessionId are required" }, { status: 400 });
        }

        let schoolId = user.schoolId;
        if (user.role === "DIRECTOR") {
            if (!requestedSchoolId) {
                return NextResponse.json({ error: "schoolId is required for Director access" }, { status: 400 });
            }
            const directorProfile = await (prisma as any).directorProfile.findUnique({
                where: { userId: user.id },
                select: { groupId: true },
            });
            if (!directorProfile) {
                return NextResponse.json({ error: "Director profile not found" }, { status: 403 });
            }
            const campus = await (prisma as any).school.findFirst({
                where: { id: requestedSchoolId, groupId: directorProfile.groupId },
                select: { id: true },
            });
            if (!campus) {
                return NextResponse.json({ error: "Unauthorized campus access" }, { status: 403 });
            }
            schoolId = campus.id;
        } else if (user.role === "SUPERADMIN" && requestedSchoolId) {
            schoolId = requestedSchoolId;
        }

        // 1. Students (Fetch ALL in the level for overall ranking)
        const students = await (prisma as any).studentProfile.findMany({
            where: { classId, status: "ACTIVE", schoolId },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        });

        // 2. Subjects for this class/arm
        const rawSubjects = await (prisma as any).subject.findMany({
            where: {
                classId,
                status: "ACTIVE",
                OR: classArmId ? [{ classArmId: null }, { classArmId }] : [{ classArmId: null }],
            },
            orderBy: { name: "asc" },
        });

        // 3. All scores for this class/term/session (Level-wide)
        const allScores = await (prisma as any).score.findMany({
            where: {
                termId,
                sessionId,
                student: { classId, schoolId },
            },
        });

        // 4. Student report data (attendance, psychomotor, etc.)
        const reportDataList = await (prisma as any).studentReportData.findMany({
            where: { termId, sessionId, schoolId },
        });

        // 5. Shared attendance (days opened) — fall back to All-Arms (classArmId: null) if arm-specific row doesn't exist
        const sharedAttendance =
            (await (prisma as any).reportSheetSession.findFirst({
                where: { classId, classArmId: classArmId ?? null, termId, sessionId, schoolId },
            })) ??
            (classArmId
                ? await (prisma as any).reportSheetSession.findFirst({
                      where: { classId, classArmId: null, termId, sessionId, schoolId },
                  })
                : null);

        // 6. Report settings (grading system + promotion threshold)
        const reportSettings = await (prisma as any).reportSettings.findUnique({
            where: { schoolId },
            include: { gradingSystem: { include: { rules: { orderBy: { minScore: "desc" } } } } },
        });

        // 7. All grading systems for this school
        const allSchoolGradingSystems = await (prisma as any).gradingSystem.findMany({
            where: { schoolId },
            include: { rules: { orderBy: { minScore: "desc" } } },
            orderBy: { createdAt: "asc" },
        });

        // 8. School info
        const school = await (prisma as any).school.findUnique({
            where: { id: schoolId },
            select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true },
        });

        // 9. Active term detail
        const activeTerm = await (prisma as any).academicTerm.findUnique({ where: { id: termId } });

        // 10. Active session details
        const activeSession = await (prisma as any).academicSession.findUnique({ where: { id: sessionId } });

        // 11. All terms in session
        const allTerms = await (prisma as any).academicTerm.findMany({
            where: { sessionId },
            orderBy: { startDate: "asc" },
        });

        // 12. Active management comment categories
        const activeCommentCategories = await (prisma as any).commentCategory.findMany({
            where: { schoolId, isActive: true },
            orderBy: { updatedAt: "desc" },
            take: 2,
            include: { templates: { where: { isActive: true }, take: 1 } },
        });

        // 13. Subject exclusions
        const subjectExclusions = await (prisma as any).studentSubjectExclusion.findMany({
            where: { student: { classId, ...(classArmId ? { classArmId } : {}), schoolId } },
            select: { studentId: true, subjectId: true },
        });

        // 14. Publish statuses
        const publishStatuses = await (prisma as any).studentReportStatus.findMany({
            where: { termId, sessionId },
            select: { studentId: true, isPublished: true },
        });

        // ── Deduplicate Subjects by Name ───────────────────────────────────
        // Schools often accidentally create two subjects with the same name (e.g., 'CCA').
        // We alias them down into a single canonical subject to prevent rendering duplicates.
        const subjects: any[] = [];
        const subjectAliasMap = new Map<string, string>();
        const seenSubjectNames = new Map<string, string>();

        for (const sub of rawSubjects) {
            const normName = sub.name.trim().toLowerCase();
            if (!seenSubjectNames.has(normName)) {
                seenSubjectNames.set(normName, sub.id);
                subjects.push(sub);
                subjectAliasMap.set(sub.id, sub.id);
            } else {
                subjectAliasMap.set(sub.id, seenSubjectNames.get(normName)!);
            }
        }

        // ── Determine if this is the 3rd term ──────────────────────────────
        const termIndex = allTerms.findIndex((t: any) => t.id === termId);
        const isThirdTerm = termIndex === 2; // 3rd in order

        // ── Build grading lookup ───────────────────────────────────────────
        // Priority: reportSettings.gradingSystem → isDefault grading system → first available
        const defaultGs =
            allSchoolGradingSystems.find((g: any) => g.isDefault) ??
            allSchoolGradingSystems[0] ??
            null;

        const gradingRules: any[] =
            reportSettings?.gradingSystem?.rules?.length
                ? reportSettings.gradingSystem.rules
                : defaultGs?.rules?.length
                    ? defaultGs.rules
                    : [];

        // Sort highest first for reliable lookups
        gradingRules.sort((a: any, b: any) => b.minScore - a.minScore);

        function getGradeAndRemark(score: number | null): { grade: string; remark: string } {
            if (score === null || score === undefined) return { grade: "—", remark: "—" };
            if (gradingRules.length === 0) return { grade: "—", remark: "—" };
            for (const rule of gradingRules) {
                if (score >= rule.minScore && score <= rule.maxScore) {
                    return { grade: rule.grade, remark: rule.remark };
                }
            }
            // Below the lowest defined range
            const lowestRule = gradingRules[gradingRules.length - 1];
            return { grade: lowestRule?.grade ?? "F", remark: lowestRule?.remark ?? "FAIL" };
        }

        // ── Index scores and report data by student ────────────────────────
        const scoresByStudent = new Map<string, Map<string, any>>();
        for (const score of allScores) {
            if (!scoresByStudent.has(score.studentId)) {
                scoresByStudent.set(score.studentId, new Map());
            }
            const canonicalSubId = subjectAliasMap.get(score.subjectId) ?? score.subjectId;
            const existingEntry = scoresByStudent.get(score.studentId)!.get(canonicalSubId);

            if (existingEntry) {
                // If multiple scores exist for the same canonical subject, prefer the one with the higher score natively
                if ((existingEntry.totalScore || 0) < (score.totalScore || 0)) {
                    scoresByStudent.get(score.studentId)!.set(canonicalSubId, score);
                }
            } else {
                scoresByStudent.get(score.studentId)!.set(canonicalSubId, score);
            }
        }

        const reportDataByStudent = new Map<string, any>();
        for (const rd of reportDataList) {
            reportDataByStudent.set(rd.studentId, rd);
        }

        // ── Compute class averages per subject ─────────────────────────────
        const subjectTotals = new Map<string, { sum: number; count: number }>();
        for (const score of allScores) {
            if (score.totalScore !== null) {
                const canonicalSubId = subjectAliasMap.get(score.subjectId) ?? score.subjectId;
                const entry = subjectTotals.get(canonicalSubId) ?? { sum: 0, count: 0 };
                entry.sum += score.totalScore;
                entry.count++;
                subjectTotals.set(canonicalSubId, entry);
            }
        }

        // ── Build per-student exclusion sets ──────────────────────────────
        const exclusionsByStudent = new Map<string, Set<string>>();
        for (const ex of subjectExclusions) {
            if (!exclusionsByStudent.has(ex.studentId)) {
                exclusionsByStudent.set(ex.studentId, new Set());
            }
            const canonicalSubId = subjectAliasMap.get(ex.subjectId) ?? ex.subjectId;
            exclusionsByStudent.get(ex.studentId)!.add(canonicalSubId);
        }

        // ── Build publish status lookup ────────────────────────────────────
        const publishStatusMap = new Map<string, boolean>();
        for (const ps of publishStatuses) {
            publishStatusMap.set(ps.studentId, ps.isPublished);
        }

        // ── Compute overall totals per student for ranking ─────────────────
        // Uses only the subjects NOT excluded for each student
        const studentTotals = students.map((st: any) => {
            const studentScores = scoresByStudent.get(st.id);
            const excluded = exclusionsByStudent.get(st.id) ?? new Set<string>();
            let total = 0;
            let count = 0;
            for (const subject of subjects) {
                if (excluded.has(subject.id)) continue; // skip excluded
                const sc = studentScores?.get(subject.id);
                if (sc?.totalScore !== null && sc?.totalScore !== undefined) {
                    total += sc.totalScore;
                    count++;
                }
            }
            const avg = count > 0 ? total / count : 0;
            return { id: st.id, total, count, avg };
        });

        // ── Compute Rankings ──────────────────────────────────────────────
        // 1. Overall Rank (Across all students in the level)
        const overallRanked = [...studentTotals].sort((a, b) => b.avg - a.avg);
        const overallRankMap = new Map(overallRanked.map((r, i) => [r.id, i + 1]));

        // 2. Class Rank (Within requested arm, if applicable)
        const armStudents = classArmId
            ? students.filter((s: any) => (s as any).classArmId === classArmId)
            : students;

        const armStudentIds = new Set(armStudents.map((s: any) => s.id));
        const armTotals = studentTotals.filter((t: any) => armStudentIds.has(t.id));
        const armRanked = [...armTotals].sort((a, b) => b.avg - a.avg);
        const armRankMap = new Map(armRanked.map((r, i) => [r.id, i + 1]));

        // ── Compile full report per student ────────────────────────────────
        const promotionThreshold = reportSettings?.promotionThreshold ?? 40;

        // Filter: We only return the specific students requested (arm-specific or all level)
        const targetStudents = classArmId ? armStudents : students;

        const compiled = targetStudents.map((student: any) => {
            const studentScoresMap = scoresByStudent.get(student.id) ?? new Map();
            const rd = reportDataByStudent.get(student.id);

            const excluded = exclusionsByStudent.get(student.id) ?? new Set<string>();

            // Only include subjects NOT excluded for this student
            const studentSubjects = subjects.filter((sub: any) => !excluded.has(sub.id));

            const subjectScores = studentSubjects.map((subject: any) => {
                const score = studentScoresMap.get(subject.id);
                const total = score?.totalScore ?? null;
                const ca = score?.caScore ?? null;
                const exam = score?.examScore ?? null;
                const { grade, remark } = getGradeAndRemark(total);
                const classAvg = subjectTotals.has(subject.id)
                    ? Math.round((subjectTotals.get(subject.id)!.sum / subjectTotals.get(subject.id)!.count) * 10) / 10
                    : null;
                return {
                    subjectId: subject.id,
                    subjectName: subject.name,
                    ca: ca !== null ? Math.round(ca * 10) / 10 : null,
                    exam: exam !== null ? Math.round(exam * 10) / 10 : null,
                    total: total !== null ? Math.round(total * 10) / 10 : null,
                    grade,
                    remark,
                    classAvg,
                };
            });

            const totEntry = studentTotals.find((t: any) => t.id === student.id);
            const totalObtained = totEntry?.total ?? 0;
            const totalObtainable = (totEntry?.count ?? 0) * 100;
            const percentage = totalObtainable > 0 ? Math.round((totalObtained / totalObtainable) * 1000) / 10 : 0;
            const { grade: overallGrade } = getGradeAndRemark(percentage);
            const isPromoted = isThirdTerm && percentage >= promotionThreshold;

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
                },
                isPublished: publishStatusMap.get(student.id) ?? false,
                subjectScores,
                attendance: {
                    daysOpened: sharedAttendance?.daysOpened ?? 0,
                    daysPresent: rd?.daysPresent ?? null,
                    daysAbsent: sharedAttendance?.daysOpened && rd?.daysPresent !== null && rd?.daysPresent !== undefined
                        ? Math.max(0, (sharedAttendance?.daysOpened ?? 0) - (rd?.daysPresent ?? 0))
                        : null,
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
                managementComments: activeCommentCategories.map((c: any) => ({
                    name: c.name,
                    commenterName: c.commenterName,
                    signatureUrl: c.signatureUrl,
                    content: c.templates?.[0]?.content ?? null,
                })),
                summary: {
                    totalObtainable,
                    totalObtained: Math.round(totalObtained * 10) / 10,
                    percentage,
                    grade: overallGrade,
                    classPosition: armRankMap.get(student.id) ?? null,
                    classSize: targetStudents.length,
                    isThirdTerm,
                    isPromoted,
                },
            };
        });

        return NextResponse.json({
            students: compiled,
            school: {
                name: reportSettings?.reportSchoolName || school?.name || "",
                logoUrl: school?.logoUrl || null,
                address: reportSettings?.address || "",
                telephone: reportSettings?.telephone || "",
                email: reportSettings?.email || "",
                slogan: reportSettings?.slogan || "",
                nextTermDate: reportSettings?.nextTermDate || "",
                themePrimary: school?.themePrimary || "#1e3a5f",
                themeSecondary: school?.themeSecondary || "#c8a84b",
            },
            term: {
                id: activeTerm?.id,
                name: activeTerm?.name || "",
                startDate: activeTerm?.startDate,
                endDate: activeTerm?.endDate,
                isThirdTerm,
            },
            session: {
                id: activeSession?.id,
                name: activeSession?.name || "",
            },
            gradingRules,
            promotionThreshold,
        });
    } catch (e: any) {
        console.error("[REPORT_SHEETS_API]", e);
        return NextResponse.json({ error: e.message || "Failed to compile report data" }, { status: 500 });
    }
}
