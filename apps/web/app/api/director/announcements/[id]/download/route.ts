import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    const { id } = await params;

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
        return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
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
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!announcement.fileUrl) {
        return NextResponse.json({ error: "No attachment on this announcement" }, { status: 404 });
    }

    let downloadUrl = announcement.fileUrl;
    if (downloadUrl.startsWith("/")) {
        const host = req.headers.get("host") || "localhost:3000";
        const protocol = req.headers.get("x-forwarded-proto") || "http";
        downloadUrl = `${protocol}://${host}${downloadUrl}`;
    }

    const fileRes = await fetch(downloadUrl);
    if (!fileRes.ok) {
        return NextResponse.json(
            { error: "Failed to fetch attachment from storage" },
            { status: 502 }
        );
    }

    const fileName = announcement.fileName || "attachment";
    const contentType =
        fileRes.headers.get("content-type") ||
        announcement.mimeType ||
        "application/octet-stream";
    const safeFileName = encodeURIComponent(fileName).replace(/%20/g, " ");

    return new NextResponse(fileRes.body, {
        status: 200,
        headers: {
            "Content-Type": contentType,
            "Content-Disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${safeFileName}`,
            "Cache-Control": "private, max-age=3600",
            "Vary": "Cookie",
        },
    });
}

