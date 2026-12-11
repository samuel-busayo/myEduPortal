import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { resolveParentScope } from "@/lib/parent-workspace";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await authenticatePortalApiRequest(
            req,
            ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT", "PARENT", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const user = auth.context.user;
        const schoolId = auth.context.activeSchoolId || user.schoolId;

        if (user.role === "DIRECTOR") {
            if (!user.groupId) {
                return portalJson({ notifications: [], unreadCount: 0 });
            }
            const circulars = await prisma.directorAnnouncement.findMany({
                where: { groupId: user.groupId },
                include: { sender: { select: { name: true } } },
                orderBy: { createdAt: "desc" },
                take: 50,
            });
            return portalJson({
                notifications: circulars.map((c) => ({
                    id: c.id,
                    source: "DIRECTOR_CIRCULAR",
                    title: c.title,
                    body: c.content,
                    senderName: c.sender?.name || "School Director",
                    attachment: c.fileUrl
                        ? {
                              fileUrl: c.fileUrl,
                              fileName: c.fileName || "attachment",
                              fileSize: Number(c.fileSize || 0),
                              mimeType: c.mimeType || "application/octet-stream",
                          }
                        : null,
                    downloadUrl: c.fileUrl ? `/api/director/announcements/${c.id}/download` : null,
                    readCount: c.readByAdminIds.length,
                    targetCount: c.targetAdminIds.length,
                    isRead: true,
                    createdAt: c.createdAt,
                })),
                unreadCount: 0,
            });
        }

        if (!schoolId) {
            return portalJson({ notifications: [], unreadCount: 0 });
        }

        const parentScope =
            user.role === "PARENT" ? await resolveParentScope(user.id) : null;
        const messageSchoolIds = parentScope
            ? parentScope.accessibleSchoolIds
            : [schoolId];

        const rawMessages = await prisma.parentMessage.findMany({
            where: { schoolId: { in: messageSchoolIds } },
            orderBy: { createdAt: "desc" },
            take: 80,
        });

        const readSet =
            user.role === "PARENT" && user.parentProfileId
                ? new Set(
                      (
                          await prisma.parentMessageRead.findMany({
                              where: { parentId: user.parentProfileId },
                              select: { parentMessageId: true },
                          })
                      ).map((r) => r.parentMessageId)
                  )
                : new Set<string>();

        const targetRoleMap: Record<string, string[]> = {
            TEACHER: user.hasClassTeacherRole ? ["TEACHERS", "CLASS_TEACHERS"] : ["TEACHERS"],
            STUDENT: ["STUDENTS"],
            PARENT: ["PARENTS"],
        };

        const allowedTargets = targetRoleMap[user.role] || null;
        const schoolNotices = rawMessages
            .map((m) => {
                const parsed = parseAnnouncementContent(m.content);
                if (
                    allowedTargets &&
                    parsed.targets.length > 0 &&
                    !parsed.targets.some((t) => allowedTargets.includes(t))
                ) {
                    return null;
                }
                const isRead = user.role === "PARENT" ? readSet.has(m.id) : true;
                return {
                    id: m.id,
                    source: "SCHOOL_ANNOUNCEMENT",
                    title: m.title,
                    body: parsed.body,
                    targets: parsed.targets,
                    senderName: parsed.senderName || "School Administration",
                    attachment: parsed.attachment,
                    downloadUrl: parsed.attachment ? `/api/announcements/${m.id}/download` : null,
                    isRead,
                    createdAt: m.createdAt,
                };
            })
            .filter(Boolean) as any[];

        let directorCirculars: any[] = [];
        if (user.role === "ADMIN" && user.groupId) {
            const circulars = await prisma.directorAnnouncement.findMany({
                where: {
                    groupId: user.groupId,
                    targetAdminIds: { has: user.id },
                },
                include: { sender: { select: { name: true } } },
                orderBy: { createdAt: "desc" },
                take: 40,
            });
            directorCirculars = circulars.map((c) => ({
                id: c.id,
                source: "DIRECTOR_CIRCULAR",
                title: c.title,
                body: c.content,
                senderName: c.sender?.name || "School Director",
                attachment: c.fileUrl
                    ? {
                          fileUrl: c.fileUrl,
                          fileName: c.fileName || "attachment",
                          fileSize: Number(c.fileSize || 0),
                          mimeType: c.mimeType || "application/octet-stream",
                      }
                    : null,
                downloadUrl: c.fileUrl ? `/api/director/announcements/${c.id}/download` : null,
                isRead: c.readByAdminIds.includes(user.id),
                createdAt: c.createdAt,
            }));
        }

        const combined = [...directorCirculars, ...schoolNotices].sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        const unreadCount = combined.filter((n) => !n.isRead).length;

        return portalJson({
            notifications: combined,
            unreadCount,
        });
    } catch (error) {
        console.error("[portal/notifications GET] Error:", error);
        return portalJson({ error: "Failed to load notifications" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["PARENT", "ADMIN"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const body = await req.json();
        const action = String(body?.action || "").toUpperCase();
        const user = auth.context.user;

        if (action === "MARK_DIRECTOR_READ" && user.role === "ADMIN") {
            const announcementId = String(body?.announcementId || "").trim();
            if (!announcementId) {
                return portalJson({ error: "announcementId is required" }, { status: 400 });
            }
            const item = await prisma.directorAnnouncement.findUnique({
                where: { id: announcementId },
                select: { id: true, readByAdminIds: true, targetAdminIds: true },
            });
            if (!item || !item.targetAdminIds.includes(user.id)) {
                return portalJson({ error: "Circular not found" }, { status: 404 });
            }
            if (!item.readByAdminIds.includes(user.id)) {
                await prisma.directorAnnouncement.update({
                    where: { id: announcementId },
                    data: { readByAdminIds: { push: user.id } },
                });
            }
            return portalJson({ success: true });
        }

        if (user.role === "PARENT" && user.parentProfileId && user.schoolId) {
            if (body?.markAll) {
                const allMsgs = await prisma.parentMessage.findMany({
                    where: { schoolId: user.schoolId },
                    select: { id: true, content: true },
                });
                const targetedIds = allMsgs
                    .filter((m) => {
                        const parsed = parseAnnouncementContent(m.content);
                        return parsed.targets.length === 0 || parsed.targets.includes("PARENTS");
                    })
                    .map((m) => m.id);
                for (const id of targetedIds) {
                    await prisma.parentMessageRead.upsert({
                        where: {
                            parentMessageId_parentId: {
                                parentMessageId: id,
                                parentId: user.parentProfileId,
                            },
                        },
                        update: {},
                        create: {
                            parentMessageId: id,
                            parentId: user.parentProfileId,
                        },
                    });
                }
                return portalJson({ success: true, count: targetedIds.length });
            }
            const messageId = String(body?.messageId || "").trim();
            if (!messageId) {
                return portalJson({ error: "messageId or markAll is required" }, { status: 400 });
            }
            await prisma.parentMessageRead.upsert({
                where: {
                    parentMessageId_parentId: {
                        parentMessageId: messageId,
                        parentId: user.parentProfileId,
                    },
                },
                update: {},
                create: {
                    parentMessageId: messageId,
                    parentId: user.parentProfileId,
                },
            });
            return portalJson({ success: true });
        }

        return portalJson({ error: "Unsupported notification action" }, { status: 400 });
    } catch (error) {
        console.error("[portal/notifications POST] Error:", error);
        return portalJson({ error: "Failed to update notification state" }, { status: 500 });
    }
}

