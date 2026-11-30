import { prisma } from "@/lib/db";
import { serializeAnnouncementContent } from "@/lib/announcements";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const auth = await requireCampusPortalAuth(
            req,
            ["ADMIN", "DIRECTOR"],
            body?.campusId
        );
        if (!auth.ok) return auth.response;

        const title = String(body?.title || "").trim();
        const content = String(body?.content || "").trim();
        const targets = (Array.isArray(body?.targets) ? body.targets : ["PARENTS"]).filter(
            (t: string) =>
                ["CLASS_TEACHERS", "TEACHERS", "STUDENTS", "PARENTS"].includes(t)
        );

        if (!title || !content || targets.length === 0) {
            return portalJson(
                { error: "Title, content, and at least one recipient group are required" },
                { status: 400 }
            );
        }

        const serialized = serializeAnnouncementContent({
            body: content,
            targets,
            attachment: null,
            senderName: auth.context.user.name || "School Administration",
        });

        const message = await (prisma as any).parentMessage.create({
            data: {
                title,
                content: serialized,
                schoolId: auth.schoolId,
            },
        });

        return portalJson({ success: true, announcement: message }, { status: 201 });
    } catch (error) {
        console.error("[portal/admin/announcements POST] Error:", error);
        return portalJson({ error: "Failed to create announcement" }, { status: 500 });
    }
}

