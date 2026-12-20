import { prisma as db } from "@/lib/db";
import { compileReportSheets } from "@/lib/report-sheet-compiler";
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

    // Security check: STUDENT can only inspect their own record
    if (user.role === "STUDENT" && user.studentProfileId !== studentId) {
        return portalJson({ error: "Forbidden" }, { status: 403 });
    }

    try {
        // Wave 1: verify parent link (when applicable), publish status, session terms, and target student in parallel
        const [parentLink, publishRow, allTerms, studentInfo] = await Promise.all([
            user.role === "PARENT"
                ? db.parentProfile.findFirst({
                      where: { userId: user.id, students: { some: { id: studentId } } },
                      select: { id: true },
                  })
                : Promise.resolve({ id: "non-parent" }),
            db.studentReportStatus.findFirst({
                where: { studentId, termId, sessionId },
                select: { studentId: true, isPublished: true },
            }),
            db.academicTerm.findMany({
                where: { sessionId },
                orderBy: { startDate: "asc" },
            }),
            db.studentProfile.findUnique({
                where: { id: studentId },
                include: {
                    class: true,
                    classArm: true,
                    user: { select: { name: true, email: true } },
                },
            }),
        ]);

        if (user.role === "PARENT" && !parentLink) {
            return portalJson({ error: "Forbidden" }, { status: 403 });
        }

        if (
            !studentInfo ||
            (user.role !== "PARENT" && requestedSchoolId && studentInfo.schoolId !== requestedSchoolId)
        ) {
            return portalJson({ error: "Student not found" }, { status: 404 });
        }

        const isPublished = Boolean(publishRow?.isPublished);
        if ((user.role === "STUDENT" || user.role === "PARENT") && !isPublished) {
            return portalJson(
                { error: "This report card has not yet been published by your school." },
                { status: 403 }
            );
        }

        const schoolId: string = studentInfo.schoolId;
        const classId = studentInfo.classId;
        const classArmId = studentInfo.classArmId;

        const termIndex = allTerms.findIndex((t) => t.id === termId);
        const isThirdTerm = termIndex === 2;
        const relevantTermIds = isThirdTerm
            ? Array.from(new Set(allTerms.slice(0, 3).map((t) => t.id)))
            : [termId];

        // Wave 2: fetch class ranking cohort, scores, target student's report data, and school metadata in a single parallel batch
        const [
            classCohort,
            rawSubjects,
            allScores,
            reportDataList,
            armAttendance,
            fallbackAttendance,
            reportSettings,
            allSchoolGradingSystems,
            school,
            activeSession,
            activeCommentCategories,
            subjectExclusions,
        ] = await Promise.all([
            db.studentProfile.findMany({
                where: { classId, status: "ACTIVE", schoolId },
                select: { id: true, classArmId: true },
                orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
            }),
            db.subject.findMany({
                where: {
                    classId,
                    status: "ACTIVE",
                    OR: classArmId ? [{ classArmId: null }, { classArmId }] : [{ classArmId: null }],
                },
                orderBy: { name: "asc" },
            }),
            db.score.findMany({
                where: {
                    sessionId,
                    termId: { in: relevantTermIds },
                    student: { classId, schoolId },
                },
                select: {
                    studentId: true,
                    subjectId: true,
                    termId: true,
                    caScore: true,
                    examScore: true,
                    totalScore: true,
                },
            }),
            db.studentReportData.findMany({
                where: { studentId, termId, sessionId, schoolId },
            }),
            db.reportSheetSession.findFirst({
                where: { classId, classArmId: classArmId ?? null, termId, sessionId, schoolId },
            }),
            classArmId
                ? db.reportSheetSession.findFirst({
                    where: { classId, classArmId: null, termId, sessionId, schoolId },
                })
                : Promise.resolve(null),
            db.reportSettings.findUnique({
                where: { schoolId },
                include: { gradingSystem: { include: { rules: { orderBy: { minScore: "desc" } } } } },
            }),
            db.gradingSystem.findMany({
                where: { schoolId },
                include: { rules: { orderBy: { minScore: "desc" } } },
                orderBy: { createdAt: "asc" },
            }),
            db.school.findUnique({
                where: { id: schoolId },
                select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true },
            }),
            db.academicSession.findUnique({ where: { id: sessionId } }),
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
        ]);

        const activeTerm = allTerms.find((t) => t.id === termId) ?? null;
        const students = classCohort.some((s) => s.id === studentInfo.id)
            ? classCohort.map((s) => (s.id === studentInfo.id ? studentInfo : s))
            : [...classCohort, studentInfo];
        const publishStatuses = publishRow ? [publishRow] : [];

        const defaultGs =
            allSchoolGradingSystems.find((g) => g.isDefault) ??
            allSchoolGradingSystems[0] ??
            null;
        const gradingRules =
            reportSettings?.gradingSystem?.rules?.length
                ? reportSettings.gradingSystem.rules
                : defaultGs?.rules?.length
                    ? defaultGs.rules
                    : [];

        const promotionThreshold = reportSettings?.promotionThreshold ?? 40;

        const { compiled, gradingRules: sortedRules } = compileReportSheets({
            students,
            rawSubjects,
            allScores,
            reportDataList,
            sharedAttendance: armAttendance ?? fallbackAttendance,
            allTerms,
            termId,
            sessionId,
            classArmId,
            gradingRules,
            promotionThreshold,
            principalCommentsEnabled: reportSettings?.principalComments !== false,
            activeCommentCategories,
            subjectExclusions,
            publishStatuses,
            targetStudentId: studentId,
        });

        const studentCompiled = compiled[0];
        if (!studentCompiled) {
            return portalJson({ error: "Report record not found for student" }, { status: 404 });
        }

        const [hydratedStudentCompiled] = await (
            await import("@/lib/private-asset-urls")
        ).hydrateCompiledReportsMedia([studentCompiled], schoolId);
        const safeCompiled = hydratedStudentCompiled || studentCompiled;

        const compiledReport = {
            ...safeCompiled,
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
            gradingRules: sortedRules,
            promotionThreshold,
            // BACKWARD COMPATIBILITY FIELDS FOR PREVIEW MODAL
            scores: studentCompiled.subjectScores.map((ss) => ({
                subject: { name: ss.subjectName },
                caScore: ss.ca,
                examScore: ss.exam,
                totalScore: ss.total,
                firstTermTotal: ss.firstTermTotal ?? null,
                secondTermTotal: ss.secondTermTotal ?? null,
                cumulativeTotal: ss.cumulativeTotal ?? null,
                cumulativeAverage: ss.cumulativeAverage ?? null,
                cumulativeGrade: ss.cumulativeGrade ?? ss.grade,
                cumulativeRemark: ss.cumulativeRemark ?? ss.remark,
                subjectId: ss.subjectId,
            })),
            gradingSystem: { rules: sortedRules },
            reportStatus: {
                daysPresent: studentCompiled.attendance.daysPresent,
                daysAbsent: studentCompiled.attendance.daysAbsent,
                teacherComment: studentCompiled.teacherComment,
                principalComment: studentCompiled.managementComments?.[0]?.content ?? null,
            },
        };

        return portalJson(compiledReport);
    } catch (error) {
        console.error("[REPORT_DETAILS_GET]", error);
        return portalJson({ error: "Internal Error" }, { status: 500 });
    }
}
