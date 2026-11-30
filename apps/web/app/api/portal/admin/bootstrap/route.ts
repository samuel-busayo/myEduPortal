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
            students,
            parentsCount,
            gradingSystems,
            reportSettings,
            rawAnnouncements,
        ] = await Promise.all([
            (prisma as any).school.findUnique({
                where: { id: schoolId },
                select: {
                    id: true,
                    name: true,
                    campusName: true,
                    subdomain: true,
                    email: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    status: true,
                },
            }),
            (prisma as any).academicSession.findMany({
                where: { schoolId },
                include: { terms: { orderBy: { startDate: "asc" } } },
                orderBy: { startDate: "desc" },
            }),
            (prisma as any).academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: { terms: { where: { isActive: true }, take: 1 } },
            }),
            (prisma as any).class.findMany({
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
            (prisma as any).teacherProfile.findMany({
                where: { schoolId },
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
                orderBy: { createdAt: "desc" },
            }),
            (prisma as any).studentProfile.findMany({
                where: { schoolId },
                select: {
                    id: true,
                    admissionNumber: true,
                    firstName: true,
                    lastName: true,
                    middleName: true,
                    gender: true,
                    status: true,
                    classId: true,
                    classArmId: true,
                    parentName: true,
                    parentPhone: true,
                    parentEmail: true,
                    address: true,
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                },
                orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
            }),
            (prisma as any).parentProfile.count({ where: { schoolId } }),
            (prisma as any).gradingSystem.findMany({
                where: { schoolId },
                include: { rules: { orderBy: { minScore: "desc" } } },
                orderBy: { createdAt: "asc" },
            }),
            (prisma as any).reportSettings.findUnique({ where: { schoolId } }),
            (prisma as any).parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" },
                take: 40,
            }),
        ]);

        const effectiveSessionId =
            requestedSessionId || activeSession?.id || sessions[0]?.id || null;
        const activeTermObj =
            activeSession?.terms?.[0] ||
            sessions.find((s: any) => s.id === effectiveSessionId)?.terms?.[0] ||
            null;
        const effectiveTermId = requestedTermId || activeTermObj?.id || null;

        const [
            scoreSubmissions,
            termlySubmissions,
            studentReportStatuses,
            bills,
            examsCount,
        ] = await Promise.all([
            effectiveTermId && effectiveSessionId
                ? (prisma as any).scoreSubmission.findMany({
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
                : [],
            effectiveTermId && effectiveSessionId
                ? (prisma as any).termlyReportSubmission.findMany({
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
                : [],
            effectiveTermId && effectiveSessionId
                ? (prisma as any).studentReportStatus.findMany({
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
                : [],
            (prisma as any).schoolBill.findMany({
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
            (prisma as any).exam.count({ where: { schoolId } }),
        ]);

        const announcements = rawAnnouncements.map((m: any) => {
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
            teachers,
            students,
            gradingSystems,
            reportSettings,
            scoreSubmissions,
            termlySubmissions,
            studentReportStatuses,
            bills: bills.map((b: any) => ({
                ...b,
                totalAmount: (b.items || []).reduce(
                    (sum: number, it: any) => sum + Number(it.amount || 0),
                    0
                ),
            })),
            announcements,
            stats: {
                activeStudentsCount: students.filter((s: any) => s.status === "ACTIVE")
                    .length,
                totalStudentsCount: students.length,
                teachersCount: teachers.length,
                classesCount: classes.length,
                parentsCount,
                examsCount,
                pendingScoreApprovals: scoreSubmissions.filter(
                    (s: any) => s.status === "PENDING"
                ).length,
                pendingReportPublishing: termlySubmissions.filter(
                    (r: any) => r.status === "SUBMITTED" || r.status === "APPROVED"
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

