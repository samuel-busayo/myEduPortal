import { NextRequest } from "next/server";
import { prisma as db } from "@/lib/db";
import { MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";
import {
    SERVER_DIRECT_UPLOAD_MAX_BYTES,
    storeFileAsset,
} from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function PUT(req: NextRequest) {
    const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "SUPERADMIN"]);
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    const user = auth.context.user;
    const { searchParams } = new URL(req.url);
    const groupId = searchParams.get("groupId") || user.groupId;
    const fileName = searchParams.get("fileName");

    if (!groupId || !fileName) {
        return portalJson({ error: "Missing parameters" }, { status: 400 });
    }

    if (user.role === "DIRECTOR") {
        const profile = await db.directorProfile.findUnique({
            where: { userId: user.id },
            select: { groupId: true },
        });
        if (!profile || profile.groupId !== groupId) {
            return portalJson({ error: "Forbidden" }, { status: 403 });
        }
    }

    try {
        const arrayBuffer = await req.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_ANNOUNCEMENT_FILE_BYTES) {
            return portalJson(
                { error: "File exceeds the maximum allowed size of 20 MB." },
                { status: 400 }
            );
        }
        if (process.env.NODE_ENV === "production" && arrayBuffer.byteLength > SERVER_DIRECT_UPLOAD_MAX_BYTES) {
            return portalJson(
                { error: "Direct server upload supports attachments up to 4 MB." },
                { status: 400 }
            );
        }

        const stored = await storeFileAsset({
            buffer: Buffer.from(arrayBuffer),
            fileName,
            mimeType: req.headers.get("content-type") || "application/octet-stream",
            schoolFolder: `director-${groupId}`,
            subFolder: "announcements",
        });

        return portalJson({
            storagePath: stored.fileUrl,
        });
    } catch (error: any) {
        return portalJson({ error: error.message || "Failed to upload attachment" }, { status: 500 });
    }
}
