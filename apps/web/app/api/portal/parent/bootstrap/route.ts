import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["PARENT"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const userId = auth.context.user.id;
        const parentProfile = await prisma.parentProfile.findUnique({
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
                        group: {
                            select: {
                                name: true,
                                subdomain: true,
                                logoUrl: true,
                                themePrimary: true,
                                themeSecondary: true,
                            },
                        },
                    },
                },
                students: {
                    where: { status: "ACTIVE" },
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        middleName: true,
                        admissionNumber: true,
                        gender: true,
                        passportPhoto: true,
                        classId: true,
                        classArmId: true,
                        schoolId: true,
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                        reportStatuses: {
                            include: {
                                term: { select: { id: true, name: true, endDate: true } },
                                session: { select: { id: true, name: true } },
                            },
                            orderBy: [
                                { session: { startDate: "desc" } },
                                { term: { startDate: "desc" } },
                            ],
                        },
                    },
                    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
                },
            },
        });

        if (!parentProfile) {
            return portalJson({ error: "Parent profile not found" }, { status: 404 });
        }

        const schoolId = parentProfile.schoolId;
        const childClassIds = Array.from(
            new Set<string>(parentProfile.students.map((s) => s.classId))
        );

        const [activeSession, bills, rawMessages, readEntries] = await Promise.all([
            prisma.academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: { terms: { where: { isActive: true }, take: 1 } },
            }),
            childClassIds.length
                ? prisma.schoolBill.findMany({
                    where: {
                        schoolId,
                        status: "PUBLISHED",
                        classId: { in: childClassIds },
                    },
                    include: {
                        items: true,
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                        term: { select: { id: true, name: true } },
                        session: { select: { id: true, name: true } },
                    },
                    orderBy: { updatedAt: "desc" },
                })
                : Promise.resolve([]),
            prisma.parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" },
                take: 50,
            }),
            prisma.parentMessageRead.findMany({
                where: { parentId: parentProfile.id },
                select: { parentMessageId: true },
            }),
        ]);

        const readSet = new Set<string>(readEntries.map((r) => r.parentMessageId));
        const messages = rawMessages
            .map((m) => {
                const parsed = parseAnnouncementContent(m.content);
                if (parsed.targets.length > 0 && !parsed.targets.includes("PARENTS")) {
                    return null;
                }
                return {
                    id: m.id,
                    title: m.title,
                    body: parsed.body,
                    senderName: parsed.senderName || "School Administration",
                    attachment: parsed.attachment,
                    createdAt: m.createdAt,
                    isRead: readSet.has(m.id),
                };
            })
            .filter(Boolean);

        const unreadCount = messages.filter((m: any) => !m.isRead).length;

        const children = parentProfile.students.map((child) => {
            const childBills = bills.filter(
                (b) =>
                    b.classId === child.classId &&
                    (!b.classArmId || b.classArmId === child.classArmId)
            );
            const allReportStatuses = child.reportStatuses || [];
            const publishedOnly = allReportStatuses.filter((r) => Boolean(r.isPublished));
            return {
                ...child,
                reportStatuses: publishedOnly,
                allReportStatuses,
                bills: childBills.map((b) => ({
                    ...b,
                    totalAmount: (b.items || []).reduce(
                        (sum: number, it) => sum + Number(it.amount || 0),
                        0
                    ),
                })),
            };
        });

        const activeTerm = activeSession?.terms?.[0] || null;
        const resolvedSchool = parentProfile.school
            ? {
                id: parentProfile.school.id,
                name: parentProfile.school.campusName
                    ? `${parentProfile.school.group?.name || parentProfile.school.name} — ${parentProfile.school.campusName}`
                    : parentProfile.school.name,
                campusName: parentProfile.school.campusName || null,
                groupId: parentProfile.school.groupId || null,
                subdomain: parentProfile.school.group?.subdomain || parentProfile.school.subdomain,
                logoUrl: parentProfile.school.logoUrl || parentProfile.school.group?.logoUrl || null,
                themePrimary:
                    parentProfile.school.themePrimary ||
                    parentProfile.school.group?.themePrimary ||
                    null,
                themeSecondary:
                    parentProfile.school.themeSecondary ||
                    parentProfile.school.group?.themeSecondary ||
                    null,
            }
            : null;

        return portalJson({
            parent: {
                id: parentProfile.id,
                name: auth.context.user.name,
                email: auth.context.user.email,
                phone: null,
            },
            school: resolvedSchool,
            activeSession: activeSession
                ? { id: activeSession.id, name: activeSession.name }
                : null,
            activeTerm: activeTerm
                ? { id: activeTerm.id, name: activeTerm.name }
                : null,
            children,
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

