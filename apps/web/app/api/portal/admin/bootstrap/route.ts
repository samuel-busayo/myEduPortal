import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await requireCampusPortalAuth(
            req,
            ["ADMIN", "DIRECTOR"],
            searchParams.get("campusId") || searchParams.get("schoolId") || undefined
        );
        if (!auth.ok) return auth.response;

        const schoolId = auth.schoolId;
        const requestedTermId = searchParams.get("termId") || undefined;
        const requestedSessionId = searchParams.get("sessionId") || undefined;

        const [
            school,
            sessions,
            activeSession,
            classes,
            teachers,
        ] = await Promise.all([
            prisma.school.findUnique({
                where: { id: schoolId },
                select: {
                    id: true,
                    name: true,
                    campusName: true,
                    groupId: true,
                    subdomain: true,
                    email: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    status: true,
                },
            }),
            prisma.academicSession.findMany({
                where: { schoolId },
                include: { terms: { orderBy: { startDate: "asc" } } },
                orderBy: { startDate: "desc" },
            }),
            prisma.academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: { terms: { where: { isActive: true }, take: 1 } },
            }),
            prisma.class.findMany({
                where: { schoolId },
                include: {
                    arms: { orderBy: { name: "asc" } },
                    subjects: {
                        where: { status: "ACTIVE" },
                        orderBy: { name: "asc" },
                    },
                },
                orderBy: { name: "asc" },
            }),
            prisma.teacherProfile.findMany({
                where: { user: { schoolId } },
                include: {
                    user: { select: { id: true, name: true, email: true } },
                    subjectAssignments: {
                        include: {
                            subject: { select: { id: true, name: true } },
                            class: { select: { id: true, name: true } },
                            classArm: { select: { id: true, name: true } },
                        },
                    },
                    classTeacherRoles: {
                        include: {
                            class: { select: { id: true, name: true } },
                            classArm: { select: { id: true, name: true } },
                        },
                    },
                },
                orderBy: { user: { createdAt: "desc" } },
            }),
        ]);

        const [
            students,
            parentsCount,
            gradingSystems,
            reportSettings,
            rawAnnouncements,
        ] = await Promise.all([
            prisma.studentProfile.findMany({
                where: { schoolId },
                select: {
                    id: true,
                    admissionNumber: true,
                    firstName: true,
                    lastName: true,
                    middleName: true,
                    gender: true,
                    dateOfBirth: true,
                    status: true,
                    passportPhoto: true,
                    classId: true,
                    classArmId: true,
                    parentName: true,
                    parentPhone: true,
                    parentEmail: true,
                    parentAddress: true,
                    address: true,
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                },
                orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
            }),
            prisma.parentProfile.count({ where: { schoolId } }),
            prisma.gradingSystem.findMany({
                where: { schoolId },
                include: { rules: { orderBy: { minScore: "desc" } } },
                orderBy: { createdAt: "asc" },
            }),
            prisma.reportSettings.findUnique({ where: { schoolId } }),
            prisma.parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" },
                take: 40,
            }),
        ]);

        const effectiveSessionId =
            requestedSessionId || activeSession?.id || sessions[0]?.id || null;
        const activeTermObj =
            activeSession?.terms?.[0] ||
            sessions.find((s) => s.id === effectiveSessionId)?.terms?.[0] ||
            null;
        const effectiveTermId = requestedTermId || activeTermObj?.id || null;

        const [
            scoreSubmissions,
            termlySubmissions,
            studentReportStatuses,
            bills,
            examsCount,
            mockExams,
            allSubjects,
        ] = await Promise.all([
            effectiveTermId && effectiveSessionId
                ? prisma.scoreSubmission.findMany({
                    where: {
                        schoolId,
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                    },
                    include: {
                        subject: { select: { id: true, name: true } },
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                        teacher: { include: { user: { select: { name: true } } } },
                    },
                    orderBy: { updatedAt: "desc" },
                })
                : Promise.resolve([]),
            effectiveTermId && effectiveSessionId
                ? prisma.termlyReportSubmission.findMany({
                    where: {
                        schoolId,
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                    },
                    include: {
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                        term: { select: { id: true, name: true } },
                        session: { select: { id: true, name: true } },
                    },
                    orderBy: { updatedAt: "desc" },
                })
                : Promise.resolve([]),
            effectiveTermId && effectiveSessionId
                ? prisma.studentReportStatus.findMany({
                    where: {
                        termId: effectiveTermId,
                        sessionId: effectiveSessionId,
                        student: { schoolId },
                    },
                    select: {
                        studentId: true,
                        isPublished: true,
                        principalComment: true,
                        teacherComment: true,
                    },
                })
                : Promise.resolve([]),
            prisma.schoolBill.findMany({
                where: { schoolId },
                include: {
                    items: true,
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                    term: { select: { id: true, name: true } },
                    session: { select: { id: true, name: true } },
                },
                orderBy: { updatedAt: "desc" },
            }),
            prisma.exam.count({ where: { schoolId } }),
            effectiveTermId && effectiveSessionId
                ? prisma.mockExam.findMany({
                    where: { schoolId, termId: effectiveTermId, sessionId: effectiveSessionId },
                    include: { gradingSystem: { select: { id: true, name: true } } },
                    orderBy: { name: "asc" },
                })
                : Promise.resolve([]),
            prisma.subject.findMany({
                where: { class: { schoolId } },
                include: {
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                },
                orderBy: { name: "asc" },
            }),
        ]);

        const announcements = rawAnnouncements.map((m) => {
            const parsed = parseAnnouncementContent(m.content);
            return {
                id: m.id,
                title: m.title,
                body: parsed.body,
                targets: parsed.targets,
                senderName: parsed.senderName || "School Administration",
                attachment: parsed.attachment,
                createdAt: m.createdAt,
            };
        });

        return portalJson({
            school,
            sessions,
            activeSession: activeSession
                ? { id: activeSession.id, name: activeSession.name }
                : null,
            activeTerm: activeTermObj
                ? { id: activeTermObj.id, name: activeTermObj.name }
                : null,
            selectedTermId: effectiveTermId,
            selectedSessionId: effectiveSessionId,
            classes,
            allSubjects,
            teachers,
            students,
            gradingSystems,
            reportSettings,
            mockExams,
            scoreSubmissions,
            termlySubmissions,
            studentReportStatuses,
            bills: bills.map((b) => ({
                ...b,
                totalAmount: (b.items || []).reduce(
                    (sum: number, it) => sum + Number(it.amount || 0),
                    0
                ),
            })),
            announcements,
            stats: {
                activeStudentsCount: students.filter((s) => s.status === "ACTIVE")
                    .length,
                totalStudentsCount: students.length,
                teachersCount: teachers.length,
                classesCount: classes.length,
                parentsCount,
                examsCount,
                pendingScoreApprovals: scoreSubmissions.filter(
                    (s) => s.status === "PENDING"
                ).length,
                pendingReportPublishing: termlySubmissions.filter(
                    (r) => r.status === "SUBMITTED" || r.status === "APPROVED"
                ).length,
            },
            snapshotAt: new Date().toISOString(),
        });
    } catch (error) {
        console.error("[portal/admin/bootstrap] Error:", error);
        return portalJson(
            { error: "Failed to load admin workspace" },
            { status: 500 }
        );
    }
}

