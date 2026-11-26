import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";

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

  const message = await db.parentMessage.findUnique({
    where: { id },
    select: {
      id: true,
      content: true,
      schoolId: true,
    },
  });

  if (!message) {
    return NextResponse.json({ error: "Announcement not found" }, { status: 404 });
  }

  if (user.role !== "SUPERADMIN" && message.schoolId !== user.schoolId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = parseAnnouncementContent(message.content);
  if (!parsed.attachment?.fileUrl) {
    return NextResponse.json({ error: "No attachment on this announcement" }, { status: 404 });
  }

  let downloadUrl = parsed.attachment.fileUrl;
  if (downloadUrl.startsWith("/")) {
    const host = req.headers.get("host") || "localhost:3000";
    const protocol = req.headers.get("x-forwarded-proto") || "http";
    downloadUrl = `${protocol}://${host}${downloadUrl}`;
  }

  const fileRes = await fetch(downloadUrl);
  if (!fileRes.ok) {
    return NextResponse.json({ error: "Failed to fetch attachment from storage" }, { status: 502 });
  }

  const fileName = parsed.attachment.fileName || "attachment";
  const contentType =
    fileRes.headers.get("content-type") ||
    parsed.attachment.mimeType ||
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

