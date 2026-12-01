import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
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

        const parentProfile = await prisma.parentProfile.findUnique({
            where: { userId: auth.context.user.id },
            select: { id: true, schoolId: true },
        });
        if (!parentProfile) {
            return portalJson({ error: "Parent profile not found" }, { status: 404 });
        }

        if (markAll) {
            const allMsgs = await prisma.parentMessage.findMany({
                where: { schoolId: parentProfile.schoolId },
                select: { id: true, content: true },
            });
            const parentTargetedIds = allMsgs
                .filter((m) => {
                    const parsed = parseAnnouncementContent(m.content);
                    return parsed.targets.length === 0 || parsed.targets.includes("PARENTS");
                })
                .map((m) => m.id);

            for (const id of parentTargetedIds) {
                await prisma.parentMessageRead.upsert({
                    where: {
                        parentMessageId_parentId: {
                            parentMessageId: id,
                            parentId: parentProfile.id,
                        },
                    },
                    update: {},
                    create: {
                        parentMessageId: id,
                        parentId: parentProfile.id,
                    },
                });
            }
            return portalJson({ success: true, markedAll: true, count: parentTargetedIds.length });
        }

        if (!messageId) {
            return portalJson({ error: "messageId or markAll is required" }, { status: 400 });
        }

        const msg = await prisma.parentMessage.findFirst({
            where: { id: messageId, schoolId: parentProfile.schoolId },
            select: { id: true },
        });
        if (!msg) {
            return portalJson({ error: "Announcement not found" }, { status: 404 });
        }

        await prisma.parentMessageRead.upsert({
            where: {
                parentMessageId_parentId: {
                    parentMessageId: messageId,
                    parentId: parentProfile.id,
                },
            },
            update: {},
            create: {
                parentMessageId: messageId,
                parentId: parentProfile.id,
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
