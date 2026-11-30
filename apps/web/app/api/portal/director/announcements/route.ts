import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const directorProfile = await (prisma as any).directorProfile.findUnique({
            where: { userId: auth.context.user.id },
            select: { groupId: true },
        });
        if (!directorProfile) {
            return portalJson({ error: "Director group not found" }, { status: 404 });
        }

        const body = await req.json();
        const title = String(body?.title || "").trim();
        const content = String(body?.content || "").trim();
        const targetAdminIds: string[] = Array.isArray(body?.targetAdminIds)
            ? body.targetAdminIds
            : [];

        if (!title || !content) {
            return portalJson(
                { error: "Title and announcement content are required" },
                { status: 400 }
            );
        }

        const announcement = await (prisma as any).directorAnnouncement.create({
            data: {
                groupId: directorProfile.groupId,
                senderId: auth.context.user.id,
                title,
                content,
                targetAdminIds,
                readByAdminIds: [],
            },
        });

        return portalJson({ success: true, announcement }, { status: 201 });
    } catch (error) {
        console.error("[portal/director/announcements POST] Error:", error);
        return portalJson({ error: "Failed to publish announcement" }, { status: 500 });
    }
}

