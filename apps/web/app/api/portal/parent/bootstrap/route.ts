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
        const parentProfile = await (prisma as any).parentProfile.findUnique({
            where: { userId },
            include: {
                school: {
                    select: {
                        id: true,
                        name: true,
                        subdomain: true,
                        logoUrl: true,
                        themePrimary: true,
                        themeSecondary: true,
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
                            where: { isPublished: true },
                            include: {
                                term: { select: { id: true, name: true } },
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
            new Set<string>(parentProfile.students.map((s: any) => s.classId))
        );

        const [activeSession, bills, rawMessages, readEntries] = await Promise.all([
            (prisma as any).academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: { terms: { where: { isActive: true }, take: 1 } },
            }),
            childClassIds.length
                ? (prisma as any).schoolBill.findMany({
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
                : [],
            (prisma as any).parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" },
                take: 50,
            }),
            (prisma as any).parentMessageRead.findMany({
                where: { parentId: parentProfile.id },
                select: { parentMessageId: true },
            }),
        ]);

        const readSet = new Set<string>(readEntries.map((r: any) => r.parentMessageId));
        const messages = rawMessages
            .map((m: any) => {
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

        const children = parentProfile.students.map((child: any) => {
            const childBills = bills.filter(
                (b: any) =>
                    b.classId === child.classId &&
                    (!b.classArmId || b.classArmId === child.classArmId)
            );
            return {
                ...child,
                bills: childBills.map((b: any) => ({
                    ...b,
                    totalAmount: (b.items || []).reduce(
                        (sum: number, it: any) => sum + Number(it.amount || 0),
                        0
                    ),
                })),
            };
        });

        const activeTerm = activeSession?.terms?.[0] || null;

        return portalJson({
            parent: {
                id: parentProfile.id,
                name: auth.context.user.name,
                email: auth.context.user.email,
                phone: parentProfile.phone || null,
            },
            school: parentProfile.school,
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

