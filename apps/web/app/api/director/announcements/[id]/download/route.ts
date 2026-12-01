import { NextRequest, NextResponse } from "next/server";
import { prisma as db } from "@/lib/db";
import { resolveStoredFilePayload } from "@/lib/file-asset-storage";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const auth = await authenticatePortalApiRequest(req, [
        "DIRECTOR",
        "ADMIN",
        "SUPERADMIN",
    ]);
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    const user = auth.context.user;
    const { id } = await params;
    const isInline = new URL(req.url).searchParams.get("inline") === "1";

    const announcement = await db.directorAnnouncement.findUnique({
        where: { id },
        select: {
            id: true,
            groupId: true,
            fileName: true,
            fileUrl: true,
            mimeType: true,
            targetAdminIds: true,
        },
    });

    if (!announcement) {
        return portalJson({ error: "Announcement not found" }, { status: 404 });
    }

    let authorized = false;
    if (user.role === "SUPERADMIN") {
        authorized = true;
    } else if (user.role === "DIRECTOR") {
        const profile = await db.directorProfile.findUnique({
            where: { userId: user.id },
            select: { groupId: true },
        });
        authorized = profile?.groupId === announcement.groupId;
    } else if (user.role === "ADMIN" && user.schoolId) {
        const school = await db.school.findUnique({
            where: { id: user.schoolId },
            select: { groupId: true },
        });
        authorized =
            school?.groupId === announcement.groupId &&
            announcement.targetAdminIds.includes(user.id);
    }

    if (!authorized) {
        return portalJson({ error: "Forbidden" }, { status: 403 });
    }

    if (!announcement.fileUrl) {
        return portalJson({ error: "No attachment on this announcement" }, { status: 404 });
    }

    const host = req.headers.get("host");
    const protocol = req.headers.get("x-forwarded-proto") || "https";
    const originFallback = host ? `${protocol}://${host}` : undefined;

    const resolved = await resolveStoredFilePayload(
        announcement.fileUrl,
        announcement.mimeType,
        originFallback
    );
    if (!resolved.ok) {
        return portalJson({ error: resolved.error }, { status: resolved.status });
    }

    const fileName = String(announcement.fileName || "attachment")
        .replace(/["\\\r\n]/g, "_")
        .trim() || "attachment";
    const safeFileName = encodeURIComponent(fileName).replace(/%20/g, " ");
    const dispositionType = isInline ? "inline" : "attachment";

    return new NextResponse(new Uint8Array(resolved.data), {
        status: 200,
        headers: {
            ...PORTAL_CORS_HEADERS,
            "Access-Control-Expose-Headers": "Content-Disposition, Content-Type, Content-Length",
            "Content-Type": resolved.contentType,
            "Content-Length": String(resolved.size),
            "Content-Disposition": `${dispositionType}; filename="${fileName}"; filename*=UTF-8''${safeFileName}`,
            "Cache-Control": "private, max-age=3600",
            "Vary": "Authorization, Cookie",
        },
    });
}
