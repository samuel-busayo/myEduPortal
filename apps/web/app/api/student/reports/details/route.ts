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

    // Security check: PARENT can see linked children, STUDENT can see own, ADMIN/DIRECTOR/SUPERADMIN/TEACHER scoped to campus
    if (user.role === "STUDENT" && user.studentProfileId !== studentId) {
        return portalJson({ error: "Forbidden" }, { status: 403 });
    } else if (user.role === "PARENT") {
        const parentProfile = await db.parentProfile.findUnique({
            where: { userId: user.id },
            include: { students: true },
        });
        const isLinkedChild = parentProfile?.students.some((s) => s.id === studentId);
        if (!isLinkedChild) {
            return portalJson({ error: "Forbidden" }, { status: 403 });
        }
    }

    try {
        const studentInfo = await db.studentProfile.findUnique({
            where: { id: studentId },
            include: {
                class: true,
                classArm: true,
                user: { select: { name: true, email: true } },
            },
        });

        if (
            !studentInfo ||
            (user.role !== "PARENT" && requestedSchoolId && studentInfo.schoolId !== requestedSchoolId)
        ) {
            return portalJson({ error: "Student not found" }, { status: 404 });
        }

        const schoolId: string = studentInfo.schoolId;
        const classId = studentInfo.classId;
        const classArmId = studentInfo.classArmId;

        const [allTerms, students, rawSubjects] = await Promise.all([
            db.academicTerm.findMany({ where: { sessionId }, orderBy: { startDate: "asc" } }),
            db.studentProfile.findMany({
                where: { classId, status: "ACTIVE", schoolId },
                include: {
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                },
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
                where: { termId, sessionId, schoolId },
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
            db.academicTerm.findUnique({ where: { id: termId } }),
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
            db.studentReportStatus.findMany({
                where: { termId, sessionId },
                select: { studentId: true, isPublished: true },
            }),
        ]);

        const isPublished = publishStatuses.some(
            (ps) => ps.studentId === studentId && ps.isPublished
        );
        if ((user.role === "STUDENT" || user.role === "PARENT") && !isPublished) {
            return portalJson(
                { error: "This report card has not yet been published by your school." },
                { status: 403 }
            );
        }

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

        const compiledReport = {
            ...studentCompiled,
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
