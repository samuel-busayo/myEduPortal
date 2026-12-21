import { prisma } from "@/lib/db";
import {
    formatSchoolCampusLabel,
    getParentMessagesAcrossCampuses,
    resolveParentScope,
} from "@/lib/parent-workspace";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest, portalAuthErrorResponse } from "@/lib/portal-token";
import { hydrateStudentsPassportPhotos } from "@/lib/private-asset-urls";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["PARENT"]);
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const userId = auth.context.user.id;
        const [parentProfile, scope] = await Promise.all([
            prisma.parentProfile.findUnique({
                where: { userId },
                include: {
                    school: {
                        select: {
                            id: true,
                            name: true,
                            campusName: true,
                            groupId: true,
                            subdomain: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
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
                    },
                },
            }),
            resolveParentScope(userId),
        ]);

        if (!parentProfile || !scope) {
            return portalJson({ error: "Parent profile not found" }, { status: 404 });
        }

        const requestedCampusId = auth.context.activeSchoolId || parentProfile.schoolId;
        const wardCampusIds = scope.wardCampusIds;
        const accessibleSchoolIds = scope.accessibleSchoolIds;
        const childClassIds = Array.from(
            new Set<string>(scope.students.map((s) => s.classId))
        );

        const campusLabelMap = new Map<string, string>();
        if (parentProfile.school) {
            campusLabelMap.set(
                parentProfile.school.id,
                formatSchoolCampusLabel(parentProfile.school)
            );
        }
        for (const st of scope.students) {
            if (st.school) {
                campusLabelMap.set(st.schoolId, formatSchoolCampusLabel(st.school));
            }
        }

        const [activeSessions, bills, msgResult] = await Promise.all([
            prisma.academicSession.findMany({
                where: { schoolId: { in: accessibleSchoolIds }, isActive: true },
                include: { terms: { where: { isActive: true }, take: 1 } },
            }),
            childClassIds.length && wardCampusIds.length
                ? prisma.schoolBill.findMany({
                    where: {
                        schoolId: { in: wardCampusIds },
                        status: "PUBLISHED",
                        classId: { in: childClassIds },
                    },
                    include: {
                        items: true,
                        school: { select: { id: true, name: true, campusName: true } },
                        class: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        classArm: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                        term: { select: { id: true, name: true } },
                        session: { select: { id: true, name: true } },
                    },
                    orderBy: { updatedAt: "desc" },
                })
                : Promise.resolve([]),
            getParentMessagesAcrossCampuses(
                parentProfile.id,
                accessibleSchoolIds,
                campusLabelMap
            ),
        ]);

        const sessionBySchool = new Map(activeSessions.map((s) => [s.schoolId, s]));
        const primarySession =
            sessionBySchool.get(requestedCampusId) ||
            sessionBySchool.get(parentProfile.schoolId) ||
            activeSessions[0] ||
            null;
        const { messages, unreadCount } = msgResult;

        const children = scope.students.map((child) => {
            const childBills = bills.filter(
                (b) =>
                    b.schoolId === child.schoolId &&
                    b.classId === child.classId &&
                    (!b.classArmId || b.classArmId === child.classArmId)
            );
            const allReportStatuses = child.reportStatuses || [];
            const publishedOnly = allReportStatuses.filter((r: any) => Boolean(r.isPublished));
            const rawCt =
                child.classArm?.classTeachers?.[0]?.teacher ||
                child.class?.classTeachers?.[0]?.teacher ||
                null;
            const classTeacherName = rawCt
                ? `${rawCt.firstName || ""} ${rawCt.lastName || ""}`.trim() ||
                  rawCt.user?.name ||
                  null
                : null;
            const childSess = sessionBySchool.get(child.schoolId) || null;
            const childTerm = childSess?.terms?.[0] || null;
            return {
                ...child,
                campusName: formatSchoolCampusLabel(child.school),
                activeSession: childSess ? { id: childSess.id, name: childSess.name } : null,
                activeTerm: childTerm ? { id: childTerm.id, name: childTerm.name } : null,
                classTeacherName,
                classTeacher: rawCt
                    ? {
                          name: classTeacherName,
                          email: rawCt.user?.email || null,
                      }
                    : null,
                reportStatuses: publishedOnly,
                allReportStatuses,
                bills: childBills.map((b) => ({
                    ...b,
                    campusName: formatSchoolCampusLabel(b.school),
                    totalAmount: (b.items || []).reduce(
                        (sum: number, it) => sum + Number(it.amount || 0),
                        0
                    ),
                })),
            };
        });

        const activeTerm = primarySession?.terms?.[0] || null;
        const matchedWardSchool =
            scope.students.find((s) => s.schoolId === requestedCampusId)?.school ||
            parentProfile.school;
        const displayCampus = matchedWardSchool || parentProfile.school;
        const resolvedSchool = displayCampus
            ? {
                id: displayCampus.id,
                name: displayCampus.campusName
                    ? `${parentProfile.school?.group?.name || displayCampus.name} — ${displayCampus.campusName}`
                    : displayCampus.name,
                campusName: displayCampus.campusName || null,
                groupId: displayCampus.groupId || parentProfile.school?.groupId || null,
                subdomain:
                    parentProfile.school?.group?.subdomain || displayCampus.subdomain,
                logoUrl:
                    displayCampus.logoUrl || parentProfile.school?.group?.logoUrl || null,
                themePrimary:
                    displayCampus.themePrimary ||
                    parentProfile.school?.group?.themePrimary ||
                    null,
                themeSecondary:
                    displayCampus.themeSecondary ||
                    parentProfile.school?.group?.themeSecondary ||
                    null,
                offlineAuthMaxDays: Number(
                    parentProfile.school?.offlineAuthMaxDays ||
                        parentProfile.school?.group?.offlineAuthMaxDays ||
                        0
                ),
            }
            : null;

        const hydratedChildren = await hydrateStudentsPassportPhotos(children);

        return portalJson({
            parent: {
                id: parentProfile.id,
                name: auth.context.user.name,
                email: auth.context.user.email,
                phone: null,
            },
            school: resolvedSchool,
            activeSession: primarySession
                ? { id: primarySession.id, name: primarySession.name }
                : null,
            activeTerm: activeTerm
                ? { id: activeTerm.id, name: activeTerm.name }
                : null,
            children: hydratedChildren,
            messages,
            unreadCount,
        });
    } catch (error) {
        console.error("[portal/parent/bootstrap] Error:", error);
        return portalJson(
            { error: "Failed to load parent portal workspace" },
            { status: 500 }
        );
    }
}

