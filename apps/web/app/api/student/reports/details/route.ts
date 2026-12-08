import { prisma as db } from "@/lib/db";
import { resolveManagementCommentsForStudent } from "@/lib/management-comments";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    const termId = searchParams.get("termId");
    const sessionId = searchParams.get("sessionId");

    const auth = await authenticatePortalApiRequest(
        req,
        ["STUDENT", "PARENT", "ADMIN", "DIRECTOR", "TEACHER", "SUPERADMIN"],
        searchParams.get("campusId") || searchParams.get("schoolId") || undefined
    );
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    if (!studentId || !termId || !sessionId) {
        return portalJson({ error: "Missing parameters" }, { status: 400 });
    }

    const user = auth.context.user;
    const requestedSchoolId = auth.context.activeSchoolId || user.schoolId;

    // Security check: PARENT can see their linked children, STUDENT can see their own, ADMIN/DIRECTOR/SUPERADMIN/TEACHER scoped to campus
    if (user.role === "STUDENT" && user.studentProfileId !== studentId) {
        return portalJson({ error: "Forbidden" }, { status: 403 });
    } else if (user.role === "PARENT") {
        const parentProfile = await db.parentProfile.findUnique({
            where: { userId: user.id },
            include: { students: true }
        });
        const isLinkedChild = parentProfile?.students.some(s => s.id === studentId);
        if (!isLinkedChild) {
            return portalJson({ error: "Forbidden" }, { status: 403 });
        }
    }

    try {
        // 1. Fetch student info
        const studentInfo = await db.studentProfile.findUnique({
            where: { id: studentId },
            include: { class: true, classArm: true, user: { select: { name: true, email: true } } }
        });

        if (!studentInfo || (requestedSchoolId && studentInfo.schoolId !== requestedSchoolId)) {
            return portalJson({ error: "Student not found" }, { status: 404 });
        }

        const schoolId: string = studentInfo.schoolId;

        const classId = studentInfo.classId;
        const classArmId = studentInfo.classArmId;

        // 2. Fetch all active students in the class level for overall ranking
        const students = await db.studentProfile.findMany({
            where: { classId, status: "ACTIVE", schoolId },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        });

        // 3. Subjects for this class/arm
        const rawSubjects = await db.subject.findMany({
            where: {
                classId,
                status: "ACTIVE",
                OR: classArmId ? [{ classArmId: null }, { classArmId }] : [{ classArmId: null }],
            },
            orderBy: { name: "asc" },
        });

        // 4. All scores for this class/term/session (level-wide)
        const allScores = await db.score.findMany({
            where: {
                termId,
                sessionId,
                student: { classId, schoolId },
            },
        });

        // 5. Student report data (attendance, comments, psychomotor, affective)
        const reportDataList = await db.studentReportData.findMany({
            where: { termId, sessionId, schoolId },
        });

        // 6. Shared attendance (days opened) — fall back to All-Arms (classArmId: null) if arm-specific row doesn't exist
        const sharedAttendance =
            (await db.reportSheetSession.findFirst({
                where: { classId, classArmId: classArmId ?? null, termId, sessionId, schoolId },
            })) ??
            (classArmId
                ? await db.reportSheetSession.findFirst({
                    where: { classId, classArmId: null, termId, sessionId, schoolId },
                })
                : null);

        // 7. Report settings (grading + threshold)
        const reportSettings = await db.reportSettings.findUnique({
            where: { schoolId },
            include: { gradingSystem: { include: { rules: { orderBy: { minScore: "desc" } } } } },
        });

        // 8. All grading systems for the school
        const allSchoolGradingSystems = await db.gradingSystem.findMany({
            where: { schoolId },
            include: { rules: { orderBy: { minScore: "desc" } } },
            orderBy: { createdAt: "asc" },
        });

        // 9. School details
        const school = await db.school.findUnique({
            where: { id: schoolId },
            select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true }
        });

        // 10. Term and Session detail
        const [activeTerm, activeSession, allTerms, activeCommentCategories, subjectExclusions, publishStatuses] = await Promise.all([
            db.academicTerm.findUnique({ where: { id: termId } }),
            db.academicSession.findUnique({ where: { id: sessionId } }),
            db.academicTerm.findMany({ where: { sessionId }, orderBy: { startDate: "asc" } }),
            db.commentCategory.findMany({
                where: { schoolId, isActive: true },
                orderBy: { createdAt: "asc" },
                take: 2,
                select: {
                    id: true,
                    name: true,
                    commenterName: true,
                    signatureUrl: true,
                    randomSeed: true,
                    isActive: true,
                    templates: {
                        where: { isActive: true },
                        select: {
                            id: true,
                            content: true,
                            minPercentage: true,
                            maxPercentage: true,
                            isActive: true,
                        },
                    },
                },
            }),
            db.studentSubjectExclusion.findMany({
                where: { student: { classId, ...(classArmId ? { classArmId } : {}), schoolId } },
                select: { studentId: true, subjectId: true },
            }),
            db.studentReportStatus.findMany({
                where: { termId, sessionId },
                select: { studentId: true, isPublished: true },
            })
        ]);

        // ── Deduplicate Subjects by Name ───────────────────────────────────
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

        // ── Third term check ──────────────────────────────
        const termIndex = allTerms.findIndex((t: any) => t.id === termId);
        const isThirdTerm = termIndex === 2;

        // ── Build grading lookup ───────────────────────────────────────────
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

        gradingRules.sort((a: any, b: any) => b.minScore - a.minScore);

        function getGradeAndRemark(score: number | null): { grade: string; remark: string } {
            if (score === null || score === undefined) return { grade: "—", remark: "—" };
            if (gradingRules.length === 0) return { grade: "—", remark: "—" };
            for (const rule of gradingRules) {
                if (score >= rule.minScore && score <= rule.maxScore) {
                    return { grade: rule.grade, remark: rule.remark };
                }
            }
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

        const publishStatusMap = new Map<string, boolean>();
        for (const ps of publishStatuses) {
            publishStatusMap.set(ps.studentId, ps.isPublished);
        }

        // ── Compute overall totals per student for ranking ─────────────────
        const studentTotals = students.map((st: any) => {
            const studentScores = scoresByStudent.get(st.id);
            const excluded = exclusionsByStudent.get(st.id) ?? new Set<string>();
            let total = 0;
            let count = 0;
            for (const subject of subjects) {
                if (excluded.has(subject.id)) continue;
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
        const armStudents = classArmId
            ? students.filter((s: any) => (s as any).classArmId === classArmId)
            : students;

        const armStudentIds = new Set(armStudents.map((s: any) => s.id));
        const armTotals = studentTotals.filter((t: any) => armStudentIds.has(t.id));
        const armRanked = [...armTotals].sort((a, b) => b.avg - a.avg);
        const armRankMap = new Map(armRanked.map((r, i) => [r.id, i + 1]));

        // ── Compile full report for this student ───────────────────────────
        const promotionThreshold = reportSettings?.promotionThreshold ?? 40;
        const studentScoresMap = scoresByStudent.get(studentId) ?? new Map();
        const rd = reportDataByStudent.get(studentId);
        const excluded = exclusionsByStudent.get(studentId) ?? new Set<string>();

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

        const totEntry = studentTotals.find((t: any) => t.id === studentId);
        const totalObtained = totEntry?.total ?? 0;
        const totalObtainable = (totEntry?.count ?? 0) * 100;
        const percentage = totalObtainable > 0 ? Math.round((totalObtained / totalObtainable) * 1000) / 10 : 0;
        const { grade: overallGrade } = getGradeAndRemark(percentage);
        const isPromoted = isThirdTerm && percentage >= promotionThreshold;

        // Enforce published status for STUDENT & PARENT viewers
        if (
            (user.role === "STUDENT" || user.role === "PARENT") &&
            !(publishStatusMap.get(studentId) ?? false)
        ) {
            return portalJson(
                { error: "This report card has not yet been published by your school." },
                { status: 403 }
            );
        }

        // Compile output properties in the shape expected by ReportSheetPDF
        const compiledReport = {
            student: {
                id: studentInfo.id,
                firstName: studentInfo.firstName,
                lastName: studentInfo.lastName,
                middleName: studentInfo.middleName,
                admissionNumber: studentInfo.admissionNumber,
                gender: studentInfo.gender,
                dateOfBirth: studentInfo.dateOfBirth,
                passportPhoto: studentInfo.passportPhoto,
            },
            isPublished: publishStatusMap.get(studentId) ?? false,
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
            managementComments: resolveManagementCommentsForStudent({
                categories: activeCommentCategories,
                percentage,
                studentId,
                termId,
                sessionId,
                principalCommentsEnabled: reportSettings?.principalComments !== false,
            }),
            summary: {
                totalObtainable,
                totalObtained: Math.round(totalObtained * 10) / 10,
                percentage,
                grade: overallGrade,
                classPosition: armRankMap.get(studentId) ?? null,
                classSize: armStudents.length,
                isThirdTerm,
                isPromoted,
            },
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
                name: activeTerm?.name || "",
                startDate: activeTerm?.startDate,
                endDate: activeTerm?.endDate,
                isThirdTerm,
            },
            session: {
                name: activeSession?.name || "",
            },
            gradingRules,
            promotionThreshold,
            // BACKWARD COMPATIBILITY FIELDS FOR PREVIEW MODAL
            scores: subjectScores.map(ss => ({
                subject: { name: ss.subjectName },
                caScore: ss.ca,
                examScore: ss.exam,
                totalScore: ss.total,
                subjectId: ss.subjectId
            })),
            gradingSystem: { rules: gradingRules },
            reportStatus: {
                daysPresent: rd?.daysPresent ?? null,
                daysAbsent: sharedAttendance?.daysOpened && rd?.daysPresent !== null && rd?.daysPresent !== undefined
                    ? Math.max(0, (sharedAttendance?.daysOpened ?? 0) - (rd?.daysPresent ?? 0))
                    : null,
                teacherComment: rd?.teacherComment ?? null,
                principalComment: rd?.principalComment ?? null,
            }
        };

        return portalJson(compiledReport);

    } catch (error) {
        console.error("[REPORT_DETAILS_GET]", error);
        return portalJson({ error: "Internal Error" }, { status: 500 });
    }
}
