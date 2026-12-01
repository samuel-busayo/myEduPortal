import { NextRequest } from "next/server";
import { prisma as db } from "@/lib/db";
import { createSignedENotePath, isProd } from "@/lib/enotes-storage";
import { MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";
import { SERVER_DIRECT_UPLOAD_MAX_BYTES } from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: NextRequest) {
    const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "SUPERADMIN"]);
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    const user = auth.context.user;
    let groupId: string | null = user.groupId;
    if (!groupId && user.role === "SUPERADMIN") {
        const firstGroup = await db.schoolGroup.findFirst({
            orderBy: { createdAt: "asc" },
            select: { id: true },
        });
        groupId = firstGroup?.id ?? null;
    }

    if (!groupId) {
        return portalJson({ error: "No school group found for director" }, { status: 403 });
    }

    let body: { fileName?: string; fileSize?: number };
    try {
        body = await req.json();
    } catch {
        return portalJson({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { fileName, fileSize } = body;
    if (!fileName) {
        return portalJson({ error: "fileName is required" }, { status: 400 });
    }

    if (typeof fileSize === "number" && fileSize > MAX_ANNOUNCEMENT_FILE_BYTES) {
        return portalJson(
            { error: "File exceeds the maximum allowed size of 20 MB." },
            { status: 400 }
        );
    }

    const directLocalUrl = `/api/director/announcements/local-upload?groupId=${encodeURIComponent(
        groupId
    )}&fileName=${encodeURIComponent(fileName)}`;

    if (isProd) {
        if (typeof fileSize === "number" && fileSize <= SERVER_DIRECT_UPLOAD_MAX_BYTES) {
            return portalJson({
                provider: "local",
                storagePath: "local",
                signedUrl: directLocalUrl,
            });
        }
        try {
            const signed = await createSignedENotePath(
                `director-${groupId}`,
                "announcements",
                fileName
            );
            return portalJson({
                provider: "supabase",
                storagePath: signed.storagePath,
                signedUrl: signed.signedUrl,
            });
        } catch (error: any) {
            return portalJson({ error: error.message || "Presign failed" }, { status: 500 });
        }
    }

    return portalJson({
        provider: "local",
        storagePath: "local",
        signedUrl: directLocalUrl,
    });
}
