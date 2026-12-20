import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { resolveParentScope } from "@/lib/parent-workspace";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["PARENT"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const body = await req.json();
        const { messageId, markAll } = body || {};

        const scope = await resolveParentScope(auth.context.user.id);
        if (!scope) {
            return portalJson({ error: "Parent profile not found" }, { status: 404 });
        }

        if (markAll) {
            const allMsgs = await prisma.parentMessage.findMany({
                where: { schoolId: { in: scope.accessibleSchoolIds } },
                select: { id: true, schoolId: true, content: true },
            });
            const parentTargeted = allMsgs.filter((m) => {
                const parsed = parseAnnouncementContent(m.content);
                return parsed.targets.length === 0 || parsed.targets.includes("PARENTS");
            });

            for (const m of parentTargeted) {
                await prisma.parentMessageRead.upsert({
                    where: {
                        parentMessageId_parentId: {
                            parentMessageId: m.id,
                            parentId: scope.parentId,
                        },
                    },
                    update: {},
                    create: {
                        parentMessageId: m.id,
                        parentId: scope.parentId,
                        schoolId: m.schoolId,
                    },
                });
            }
            return portalJson({ success: true, markedAll: true, count: parentTargeted.length });
        }

        if (!messageId) {
            return portalJson({ error: "messageId or markAll is required" }, { status: 400 });
        }

        const msg = await prisma.parentMessage.findFirst({
            where: { id: messageId, schoolId: { in: scope.accessibleSchoolIds } },
            select: { id: true, schoolId: true },
        });
        if (!msg) {
            return portalJson({ error: "Announcement not found" }, { status: 404 });
        }

        await prisma.parentMessageRead.upsert({
            where: {
                parentMessageId_parentId: {
                    parentMessageId: messageId,
                    parentId: scope.parentId,
                },
            },
            update: {},
            create: {
                parentMessageId: messageId,
                parentId: scope.parentId,
                schoolId: msg.schoolId,
            },
        });

        return portalJson({ success: true, messageId });
    } catch (error) {
        console.error("[portal/parent/messages/read] Error:", error);
        return portalJson(
            { error: "Failed to mark parent message as read" },
            { status: 500 }
        );
    }
}
