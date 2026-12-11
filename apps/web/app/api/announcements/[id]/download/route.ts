import { NextRequest, NextResponse } from "next/server";
import { prisma as db } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { resolveStoredFilePayload } from "@/lib/file-asset-storage";
import { resolveParentScope } from "@/lib/parent-workspace";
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
    "ADMIN",
    "DIRECTOR",
    "TEACHER",
    "STUDENT",
    "PARENT",
    "SUPERADMIN",
  ]);
  if (!auth.ok) {
    return portalJson({ error: auth.error }, { status: auth.status });
  }

  const user = auth.context.user;
  const { id } = await params;
  const isInline = new URL(req.url).searchParams.get("inline") === "1";

  const message = await db.parentMessage.findUnique({
    where: { id },
    select: {
      id: true,
      content: true,
      schoolId: true,
      school: { select: { groupId: true } },
    },
  });

  if (!message) {
    return portalJson({ error: "Announcement not found" }, { status: 404 });
  }

  if (user.role === "DIRECTOR") {
    if (!user.groupId || message.school?.groupId !== user.groupId) {
      return portalJson({ error: "Forbidden" }, { status: 403 });
    }
  } else if (user.role === "PARENT") {
    const scope = await resolveParentScope(user.id);
    if (!scope || !scope.accessibleSchoolIds.includes(message.schoolId)) {
      return portalJson({ error: "Forbidden" }, { status: 403 });
    }
  } else if (user.role !== "SUPERADMIN" && message.schoolId !== user.schoolId) {
    return portalJson({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = parseAnnouncementContent(message.content);
  if (!parsed.attachment?.fileUrl) {
    return portalJson({ error: "No attachment on this announcement" }, { status: 404 });
  }

  const host = req.headers.get("host");
  const protocol = req.headers.get("x-forwarded-proto") || "https";
  const originFallback = host ? `${protocol}://${host}` : undefined;

  const resolved = await resolveStoredFilePayload(
    parsed.attachment.fileUrl,
    parsed.attachment.mimeType,
    originFallback
  );
  if (!resolved.ok) {
    return portalJson({ error: resolved.error }, { status: resolved.status });
  }

  const fileName = String(parsed.attachment.fileName || "attachment")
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
