import { prisma } from "@/lib/db";
import { compileReportSheets } from "@/lib/report-sheet-compiler";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

/**
 * GET /api/admin/report-sheets/students
 * Query: classId, classArmId (optional), termId, sessionId
 *
 * Returns all students with full compiled report data for the report sheet view,
 * including Nigerian 3rd Term cumulative breakdowns (1st + 2nd + 3rd Terms).
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const classId = searchParams.get("classId");
        const classArmId = searchParams.get("classArmId") || null;
        const termId = searchParams.get("termId");
        const sessionId = searchParams.get("sessionId");
        const requestedSchoolId =
            searchParams.get("schoolId") || searchParams.get("campusId") || undefined;

        const auth = await authenticatePortalApiRequest(
            request,
            ["ADMIN", "SUPERADMIN", "DIRECTOR"],
            requestedSchoolId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        if (!classId || !termId || !sessionId) {
            return portalJson({ error: "classId, termId, and sessionId are required" }, { status: 400 });
        }

        const schoolId = auth.context.activeSchoolId;
        if (!schoolId) {
            return portalJson({ error: "schoolId is required for report sheet lookup" }, { status: 400 });
        }

        // Fetch term order first so 3rd Term loads 1st + 2nd + 3rd Term scores cleanly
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

        return portalJson({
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
            gradingRules: [...gradingRules].sort((a, b) => b.minScore - a.minScore),
            promotionThreshold,
        });
    } catch (e: any) {
        console.error("[REPORT_SHEETS_API]", e);
        return portalJson({ error: e.message || "Failed to compile report data" }, { status: 500 });
    }
}
