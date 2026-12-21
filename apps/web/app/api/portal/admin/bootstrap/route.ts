import { prisma } from "@/lib/db";
import { normalizeAdminPermissions } from "@/lib/admin-rbac";
import { parseAnnouncementContent } from "@/lib/announcements";
import { filterAssessmentsByAcademicWindow } from "@/lib/cbt-category";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";
import { hydrateStudentsPassportPhotos } from "@/lib/private-asset-urls";
import { getTenantBillingOverviewForUser } from "@/lib/saas-billing-server";

export const dynamic = "force-dynamic";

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
            rawSchool,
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
                    offlineAuthMaxDays: true,
                    group: {
                        select: {
                            name: true,
                            subdomain: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
                            offlineAuthMaxDays: true,
                        },
                    },
                },
            }),
            prisma.academicSession.findMany({
                where: { schoolId },
                include: {
                    terms: {
                        orderBy: { startDate: "asc" },
                        include: {
                            mockExams: {
                                orderBy: { name: "asc" },
                                include: { gradingSystem: { select: { id: true, name: true } } },
                            },
                        },
                    },
                },
                orderBy: { startDate: "desc" },
            }),
            prisma.academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: {
                    terms: {
                        where: { isActive: true },
                        take: 1,
                        include: {
                            mockExams: {
                                orderBy: { name: "asc" },
                                include: { gradingSystem: { select: { id: true, name: true } } },
                            },
                        },
                    },
                },
            }),
            prisma.class.findMany({
                where: { schoolId },
                include: {
                    arms: { orderBy: { name: "asc" } },
                    subjects: {
                        where: { status: "ACTIVE" },
                        orderBy: { name: "asc" },
                    },
                    _count: { select: { students: true } },
                },
                orderBy: { name: "asc" },
            }),
            prisma.teacherProfile.findMany({
                where: { user: { schoolId } },
                include: {
                    user: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            accessStatus: true,
                            accessRevokedAt: true,
                            revokedReason: true,
                            suspendedUntil: true,
                            createdAt: true,
                            mustChangePassword: true,
                        },
                    },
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
                orderBy: { user: { name: "asc" } },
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
                    enrollmentDate: true,
                    createdAt: true,
                    status: true,
                    passportPhoto: true,
                    classId: true,
                    classArmId: true,
                    parentId: true,
                    parentName: true,
                    parentPhone: true,
                    parentEmail: true,
                    parentAddress: true,
                    address: true,
                    user: { select: { email: true } },
                    parent: {
                        select: {
                            id: true,
                            user: { select: { name: true, email: true } },
                        },
                    },
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                    _count: {
                        select: {
                            scores: true,
                            examSubmissions: true,
                            reportStatuses: true,
                        },
                    },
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
            schoolExamsMeta,
            mockExams,
            allSubjects,
            recentExamsRaw,
            currentAdminProfile,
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
            prisma.exam.findMany({
                where: { schoolId },
                select: { id: true, status: true, startAt: true, endAt: true, createdAt: true },
            }),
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
            prisma.exam.findMany({
                where: { schoolId },
                take: 24,
                orderBy: { startAt: "desc" },
                select: {
                    id: true,
                    title: true,
                    assessmentType: true,
                    status: true,
                    startAt: true,
                    endAt: true,
                    createdAt: true,
                    subject: { select: { name: true } },
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    _count: { select: { questions: true, submissions: true } },
                },
            }),
            auth.context.user.adminProfileId
                ? prisma.adminProfile.findUnique({
                    where: { id: auth.context.user.adminProfileId },
                    select: { roleTitle: true, permissionScope: true, permissions: true },
                })
                : Promise.resolve(null),
        ]);

        const scopedExamsMeta = effectiveTermId
            ? filterAssessmentsByAcademicWindow(schoolExamsMeta as any[], {
                  sessions,
                  terms: sessions.flatMap((s) => s.terms || []),
                  selectedSessionId: effectiveSessionId || "all",
                  selectedTermId: effectiveTermId,
                  activeTermId: activeTermObj?.id || null,
              })
            : schoolExamsMeta;
        const examsCount = scopedExamsMeta.length;
        const activeExamsCount = scopedExamsMeta.filter(
            (e) => e.status === "PUBLISHED" || e.status === "ACTIVE"
        ).length;
        const recentExams = (
            effectiveTermId
                ? filterAssessmentsByAcademicWindow(recentExamsRaw as any[], {
                      sessions,
                      terms: sessions.flatMap((s) => s.terms || []),
                      selectedSessionId: effectiveSessionId || "all",
                      selectedTermId: effectiveTermId,
                      activeTermId: activeTermObj?.id || null,
                  })
                : recentExamsRaw
        ).slice(0, 4);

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

        const school = rawSchool
            ? {
                id: rawSchool.id,
                name: rawSchool.campusName
                    ? `${rawSchool.group?.name || rawSchool.name} — ${rawSchool.campusName}`
                    : rawSchool.name,
                campusName: rawSchool.campusName || null,
                groupId: rawSchool.groupId || null,
                subdomain: rawSchool.group?.subdomain || rawSchool.subdomain,
                email: rawSchool.email,
                logoUrl: rawSchool.logoUrl || rawSchool.group?.logoUrl || null,
                themePrimary: rawSchool.themePrimary || rawSchool.group?.themePrimary || null,
                themeSecondary:
                    rawSchool.themeSecondary || rawSchool.group?.themeSecondary || null,
                status: rawSchool.status,
                offlineAuthMaxDays: Number(
                    rawSchool.offlineAuthMaxDays || rawSchool.group?.offlineAuthMaxDays || 0
                ),
            }
            : null;

        const hydratedStudents = await hydrateStudentsPassportPhotos(students, schoolId);

        const resolvedAdminPermissions =
            auth.context.user.role === "DIRECTOR"
                ? ["FULL_ADMIN"]
                : normalizeAdminPermissions(
                      currentAdminProfile?.permissions,
                      currentAdminProfile?.permissionScope ||
                          auth.context.user.adminPermissionScope
                  );
        const billingOverview =
            auth.context.user.role === "ADMIN" && !rawSchool?.groupId
                ? await getTenantBillingOverviewForUser({
                      userId: auth.context.user.id,
                      role: "ADMIN",
                      schoolId,
                      groupId: null,
                      adminPermissions: resolvedAdminPermissions,
                      adminPermissionScope: currentAdminProfile?.permissionScope,
                  }).catch(() => null)
                : null;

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
            students: hydratedStudents,
            gradingSystems,
            reportSettings,
            mockExams,
            scoreSubmissions,
            termlySubmissions,
            studentReportStatuses,
            recentExams,
            adminProfile: {
                name: auth.context.user.name,
                roleTitle:
                    currentAdminProfile?.roleTitle ||
                    (auth.context.user.role === "DIRECTOR"
                        ? "Executive Director"
                        : "School Administrator"),
                permissionScope:
                    auth.context.user.role === "DIRECTOR"
                        ? "FULL_ADMIN"
                        : currentAdminProfile?.permissionScope ||
                          auth.context.user.adminPermissionScope ||
                          "FULL_ADMIN",
                permissions:
                    auth.context.user.role === "DIRECTOR"
                        ? ["FULL_ADMIN"]
                        : normalizeAdminPermissions(
                              currentAdminProfile?.permissions,
                              currentAdminProfile?.permissionScope ||
                                  auth.context.user.adminPermissionScope
                          ),
            },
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
                teachersCount: teachers.filter((t) => t.user?.accessStatus === "ACTIVE").length,
                classesCount: classes.length,
                parentsCount,
                examsCount,
                activeExamsCount,
                pendingScoreApprovals: scoreSubmissions.filter(
                    (s) => s.status === "PENDING"
                ).length,
                pendingReportPublishing: termlySubmissions.filter(
                    (r) => r.status === "SUBMITTED" || r.status === "APPROVED"
                ).length,
            },
            billingSummary: billingOverview?.allowed
                ? {
                      badge: billingOverview.badge,
                      entity: billingOverview.entity,
                      template: billingOverview.template,
                      invoices: billingOverview.invoices,
                  }
                : null,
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

