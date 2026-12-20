import { prisma } from "@/lib/db";
import { compileReportSheets } from "@/lib/report-sheet-compiler";
import { hydrateCompiledReportsMedia } from "@/lib/private-asset-urls";

export interface LoadCampusReportSheetsParams {
    schoolId: string;
    classId: string;
    classArmId?: string | null;
    termId: string;
    sessionId: string;
}

/**
 * Fetches all academic records for a class/arm/term/session and returns compiled
 * student report sheets alongside school branding, term metadata, and grading rules.
 */
export async function loadCampusCompiledReportSheets(params: LoadCampusReportSheetsParams) {
    const { schoolId, classId, termId, sessionId } = params;
    const classArmId = params.classArmId || null;

    const [allTerms, students, rawSubjects] = await Promise.all([
        prisma.academicTerm.findMany({
            where: { sessionId },
            orderBy: { startDate: "asc" },
        }),
        prisma.studentProfile.findMany({
            where: { classId, status: "ACTIVE", schoolId },
            include: {
                class: { select: { name: true } },
                classArm: { select: { name: true } },
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
        prisma.subject.findMany({
            where: {
                classId,
                status: "ACTIVE",
                OR: classArmId ? [{ classArmId: null }, { classArmId }] : [{ classArmId: null }],
            },
            orderBy: { name: "asc" },
        }),
    ]);

    const termIndex = allTerms.findIndex((t) => t.id === termId);
    const isThirdTerm = termIndex === 2;
    const relevantTermIds = isThirdTerm
        ? Array.from(new Set(allTerms.slice(0, 3).map((t) => t.id)))
        : [termId];

    const [
        allScores,
        reportDataList,
        armAttendance,
        fallbackAttendance,
        reportSettings,
        allSchoolGradingSystems,
        school,
        activeTerm,
        activeSession,
        activeCommentCategories,
        subjectExclusions,
        publishStatuses,
    ] = await Promise.all([
        prisma.score.findMany({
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
        prisma.studentReportData.findMany({
            where: { termId, sessionId, schoolId },
        }),
        prisma.reportSheetSession.findFirst({
            where: { classId, classArmId: classArmId ?? null, termId, sessionId, schoolId },
        }),
        classArmId
            ? prisma.reportSheetSession.findFirst({
                  where: { classId, classArmId: null, termId, sessionId, schoolId },
              })
            : Promise.resolve(null),
        prisma.reportSettings.findUnique({
            where: { schoolId },
            include: { gradingSystem: { include: { rules: { orderBy: { minScore: "desc" } } } } },
        }),
        prisma.gradingSystem.findMany({
            where: { schoolId },
            include: { rules: { orderBy: { minScore: "desc" } } },
            orderBy: { createdAt: "asc" },
        }),
        prisma.school.findUnique({
            where: { id: schoolId },
            select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true },
        }),
        prisma.academicTerm.findUnique({ where: { id: termId } }),
        prisma.academicSession.findUnique({ where: { id: sessionId } }),
        prisma.commentCategory.findMany({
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
        prisma.studentSubjectExclusion.findMany({
            where: { student: { classId, ...(classArmId ? { classArmId } : {}), schoolId } },
            select: { studentId: true, subjectId: true },
        }),
        prisma.studentReportStatus.findMany({
            where: { termId, sessionId },
            select: { studentId: true, isPublished: true },
        }),
    ]);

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

    const { compiled } = compileReportSheets({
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
    });

    const hydratedCompiled = await hydrateCompiledReportsMedia(compiled, schoolId);

    return {
        students: hydratedCompiled,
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
        gradingRules: [...gradingRules].sort((a, b) => b.minScore - a.minScore),
        promotionThreshold,
    };
}

