import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest, portalAuthErrorResponse } from "@/lib/portal-token";
import { getTenantBillingOverviewForUser } from "@/lib/saas-billing-server";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR"]);
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const user = auth.context.user;
        const directorProfile = await prisma.directorProfile.findUnique({
            where: { userId: user.id },
            include: {
                group: {
                    select: {
                        id: true,
                        name: true,
                        subdomain: true,
                        email: true,
                        logoUrl: true,
                        themePrimary: true,
                        themeSecondary: true,
                        maxCampuses: true,
                        offlineAuthMaxDays: true,
                        status: true,
                    },
                },
            },
        });

        if (!directorProfile?.group) {
            return portalJson(
                { error: "Director group configuration not found" },
                { status: 404 }
            );
        }

        const group = directorProfile.group;
        const campuses = await prisma.school.findMany({
            where: { groupId: group.id, deletedAt: null },
            include: {
                sessions: {
                    where: { isActive: true },
                    include: { terms: { where: { isActive: true }, take: 1 } },
                    take: 1,
                },
                _count: {
                    select: {
                        classes: true,
                        exams: true,
                        scoreSubmissions: true,
                    },
                },
            },
            orderBy: { createdAt: "asc" },
        });

        const campusIds = campuses.map((c) => c.id);
        const [studentCounts, teacherCounts, pendingScoreCounts, adminUsers, directorAnnouncements] =
            await Promise.all([
                campusIds.length
                    ? prisma.studentProfile.groupBy({
                        by: ["schoolId"],
                        where: { schoolId: { in: campusIds }, status: "ACTIVE" },
                        _count: { id: true },
                    })
                    : Promise.resolve([]),
                campusIds.length
                    ? prisma.user.groupBy({
                        by: ["schoolId"],
                        where: { schoolId: { in: campusIds }, role: "TEACHER", accessStatus: "ACTIVE" },
                        _count: { id: true },
                    })
                    : Promise.resolve([]),
                campusIds.length
                    ? prisma.scoreSubmission.groupBy({
                        by: ["schoolId"],
                        where: { schoolId: { in: campusIds }, status: "PENDING" },
                        _count: { id: true },
                    })
                    : Promise.resolve([]),
                campusIds.length
                    ? prisma.user.findMany({
                        where: { schoolId: { in: campusIds }, role: "ADMIN" },
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            schoolId: true,
                            accessStatus: true,
                            accessRevokedAt: true,
                            revokedReason: true,
                            suspendedUntil: true,
                            createdAt: true,
                            adminProfile: {
                                select: {
                                    id: true,
                                    roleTitle: true,
                                    isApproved: true,
                                    terminatedAt: true,
                                    terminationCategory: true,
                                },
                            },
                        },
                        orderBy: { createdAt: "asc" },
                    })
                    : Promise.resolve([]),
                prisma.directorAnnouncement.findMany({
                    where: { groupId: group.id },
                    include: { sender: { select: { name: true } } },
                    orderBy: { createdAt: "desc" },
                    take: 30,
                }),
            ]);

        const studentMap = new Map<string, number>(
            studentCounts.map((r) => [r.schoolId, r._count?.id ?? 0])
        );
        const teacherMap = new Map<string, number>();
        for (const r of teacherCounts) {
            if (r.schoolId) {
                teacherMap.set(r.schoolId, r._count?.id ?? 0);
            }
        }
        const pendingMap = new Map<string, number>(
            pendingScoreCounts.map((r) => [r.schoolId, r._count?.id ?? 0])
        );
        const campusNameMap = new Map<string, string>(
            campuses.map((c) => [c.id, c.campusName || c.name || "Campus"])
        );

        const formattedCampuses = campuses.map((c) => {
            const activeSes = c.sessions?.[0] || null;
            const activeTerm = activeSes?.terms?.[0] || null;
            const primaryAdmin = adminUsers.find((a) => a.schoolId === c.id) || null;
            return {
                id: c.id,
                name: c.name,
                campusName: c.campusName || c.name,
                subdomain: c.subdomain,
                email: c.email,
                logoUrl: c.logoUrl,
                themePrimary: c.themePrimary,
                themeSecondary: c.themeSecondary,
                status: c.status,
                createdAt: c.createdAt.toISOString(),
                activeSession: activeSes?.name || null,
                activeTerm: activeTerm?.name || null,
                adminName: primaryAdmin?.name || null,
                adminEmail: primaryAdmin?.email || null,
                adminRoleTitle:
                    primaryAdmin?.adminProfile?.roleTitle ||
                    (primaryAdmin ? "Campus Administrator" : null),
                stats: {
                    activeStudents: studentMap.get(c.id) ?? 0,
                    teachers: teacherMap.get(c.id) ?? 0,
                    classes: c._count?.classes ?? 0,
                    exams: c._count?.exams ?? 0,
                    pendingScoreApprovals: pendingMap.get(c.id) ?? 0,
                },
            };
        });

        const formattedAdmins = adminUsers.map((a) => ({
            id: a.adminProfile?.id || a.id,
            userId: a.id,
            name: a.name,
            email: a.email,
            accessStatus: a.accessStatus,
            accessRevokedAt: a.accessRevokedAt?.toISOString() ?? null,
            revokedReason: a.revokedReason ?? null,
            suspendedUntil: a.suspendedUntil?.toISOString() ?? null,
            terminatedAt: a.adminProfile?.terminatedAt?.toISOString() ?? null,
            terminationCategory: a.adminProfile?.terminationCategory ?? null,
            roleTitle: a.adminProfile?.roleTitle || "Campus Administrator",
            isApproved: a.adminProfile?.isApproved ?? true,
            campusId: a.schoolId,
            campusName: (a.schoolId && campusNameMap.get(a.schoolId)) || "Campus",
            createdAt: a.createdAt,
        }));
        const adminLookup = new Map(formattedAdmins.map((a) => [a.userId, a]));

        const totalStudents = formattedCampuses.reduce(
            (sum: number, c: any) => sum + c.stats.activeStudents,
            0
        );
        const totalTeachers = formattedCampuses.reduce(
            (sum: number, c: any) => sum + c.stats.teachers,
            0
        );

        const billingOverview = await getTenantBillingOverviewForUser({
            userId: user.id,
            role: "DIRECTOR",
            schoolId: null,
            groupId: group.id,
        }).catch(() => null);

        return portalJson({
            director: {
                id: directorProfile.id,
                userId: user.id,
                name: user.name,
                email: user.email,
            },
            group,
            billingSummary: billingOverview?.allowed
                ? {
                      badge: billingOverview.badge,
                      entity: billingOverview.entity,
                      template: billingOverview.template,
                      invoices: billingOverview.invoices,
                  }
                : null,
            campuses: formattedCampuses,
            admins: formattedAdmins,
            announcements: directorAnnouncements.map((a: any) => ({
                ...a,
                senderName: a.sender?.name || "School Director",
                downloadUrl: a.fileUrl ? `/api/director/announcements/${a.id}/download` : null,
                targetAdmins: (a.targetAdminIds || []).map((targetId: string) => {
                    const match = adminLookup.get(targetId);
                    return match
                        ? {
                              id: match.userId,
                              name: match.name,
                              campusName: match.campusName,
                              roleTitle: match.roleTitle,
                          }
                        : {
                              id: targetId,
                              name: "Former Administrator",
                              campusName: "Campus",
                              roleTitle: "Admin",
                          };
                }),
            })),
            summary: {
                campusesCount: formattedCampuses.length,
                maxCampuses: group.maxCampuses,
                activeCampusesCount: formattedCampuses.filter(
                    (c: any) => c.status === "ACTIVE"
                ).length,
                totalStudents,
                totalTeachers,
                pendingAdminApprovals: formattedAdmins.filter(
                    (a: any) => !a.isApproved && a.accessStatus === "ACTIVE"
                ).length,
            },
            snapshotAt: new Date().toISOString(),
        });
    } catch (error) {
        console.error("[portal/director/bootstrap] Error:", error);
        return portalJson(
            { error: "Failed to load director workspace" },
            { status: 500 }
        );
    }
}

