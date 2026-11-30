import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const user = auth.context.user;
        const directorProfile = await (prisma as any).directorProfile.findUnique({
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
        const campuses = await (prisma as any).school.findMany({
            where: { groupId: group.id, deletedAt: null },
            include: {
                academicSessions: {
                    where: { isActive: true },
                    include: { terms: { where: { isActive: true }, take: 1 } },
                    take: 1,
                },
                _count: {
                    select: {
                        teachers: true,
                        classes: true,
                        exams: true,
                        scoreSubmissions: true,
                    },
                },
            },
            orderBy: { createdAt: "asc" },
        });

        const campusIds = campuses.map((c: any) => c.id);
        const [studentCounts, pendingScoreCounts, adminUsers, directorAnnouncements] =
            await Promise.all([
                campusIds.length
                    ? (prisma as any).studentProfile.groupBy({
                          by: ["schoolId"],
                          where: { schoolId: { in: campusIds }, status: "ACTIVE" },
                          _count: { id: true },
                      })
                    : [],
                campusIds.length
                    ? (prisma as any).scoreSubmission.groupBy({
                          by: ["schoolId"],
                          where: { schoolId: { in: campusIds }, status: "PENDING" },
                          _count: { id: true },
                      })
                    : [],
                campusIds.length
                    ? (prisma as any).user.findMany({
                          where: { schoolId: { in: campusIds }, role: "ADMIN" },
                          select: {
                              id: true,
                              name: true,
                              email: true,
                              schoolId: true,
                              createdAt: true,
                              adminProfile: {
                                  select: {
                                      id: true,
                                      roleTitle: true,
                                      isApproved: true,
                                  },
                              },
                          },
                          orderBy: { createdAt: "asc" },
                      })
                    : [],
                (prisma as any).directorAnnouncement.findMany({
                    where: { groupId: group.id },
                    orderBy: { createdAt: "desc" },
                    take: 30,
                }),
            ]);

        const studentMap = new Map<string, number>(
            studentCounts.map((r: any) => [r.schoolId, r._count?.id ?? 0])
        );
        const pendingMap = new Map<string, number>(
            pendingScoreCounts.map((r: any) => [r.schoolId, r._count?.id ?? 0])
        );
        const campusNameMap = new Map<string, string>(
            campuses.map((c: any) => [c.id, c.campusName || c.name || "Campus"])
        );

        const formattedCampuses = campuses.map((c: any) => {
            const activeSes = c.academicSessions?.[0] || null;
            const activeTerm = activeSes?.terms?.[0] || null;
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
                activeSession: activeSes?.name || null,
                activeTerm: activeTerm?.name || null,
                stats: {
                    activeStudents: studentMap.get(c.id) ?? 0,
                    teachers: c._count?.teachers ?? 0,
                    classes: c._count?.classes ?? 0,
                    exams: c._count?.exams ?? 0,
                    pendingScoreApprovals: pendingMap.get(c.id) ?? 0,
                },
            };
        });

        const formattedAdmins = adminUsers.map((a: any) => ({
            id: a.adminProfile?.id || a.id,
            userId: a.id,
            name: a.name,
            email: a.email,
            roleTitle: a.adminProfile?.roleTitle || "Campus Administrator",
            isApproved: a.adminProfile?.isApproved ?? true,
            campusId: a.schoolId,
            campusName: campusNameMap.get(a.schoolId) || "Campus",
            createdAt: a.createdAt,
        }));

        const totalStudents = formattedCampuses.reduce(
            (sum: number, c: any) => sum + c.stats.activeStudents,
            0
        );
        const totalTeachers = formattedCampuses.reduce(
            (sum: number, c: any) => sum + c.stats.teachers,
            0
        );

        return portalJson({
            director: {
                id: directorProfile.id,
                userId: user.id,
                name: user.name,
                email: user.email,
            },
            group,
            campuses: formattedCampuses,
            admins: formattedAdmins,
            announcements: directorAnnouncements,
            summary: {
                campusesCount: formattedCampuses.length,
                maxCampuses: group.maxCampuses,
                activeCampusesCount: formattedCampuses.filter(
                    (c: any) => c.status === "ACTIVE"
                ).length,
                totalStudents,
                totalTeachers,
                pendingAdminApprovals: formattedAdmins.filter(
                    (a: any) => !a.isApproved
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

