import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isNoteVisibleToArm } from "@/lib/enotes-targeting";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
  return portalOptionsResponse();
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ noteId: string }> }
) {
  const auth = await authenticatePortalApiRequest(req, [
    "ADMIN",
    "SUPERADMIN",
    "DIRECTOR",
    "TEACHER",
    "STUDENT",
    "PARENT",
  ]);
  if (!auth.ok) return portalJson({ error: auth.error }, { status: auth.status });

  const user = auth.context.user;
  const { noteId } = await params;

  const note = await (prisma as any).eNote.findUnique({
    where: { id: noteId },
    select: {
      id: true,
      fileName: true,
      fileUrl: true,
      mimeType: true,
      schoolId: true,
      targetArmIds: true,
      school: { select: { groupId: true } },
      subject: { select: { classId: true, classArmId: true } },
    },
  });

  if (!note) return portalJson({ error: "Note not found" }, { status: 404 });

  if (user.role === "DIRECTOR") {
    const directorProfile = await prisma.directorProfile.findUnique({
      where: { userId: user.id },
      select: { groupId: true },
    });
    if (!directorProfile || note.school?.groupId !== directorProfile.groupId) {
      return portalJson({ error: "Forbidden" }, { status: 403 });
    }
  } else if (user.role !== "SUPERADMIN" && note.schoolId !== user.schoolId) {
    return portalJson({ error: "Forbidden" }, { status: 403 });
  }

  // Enforce class & arm targeting for students
  if (user.role === "STUDENT") {
    const studentProfile = await (prisma as any).studentProfile.findFirst({
      where: { userId: user.id },
      select: { classId: true, classArmId: true },
    });
    if (
      !studentProfile ||
      studentProfile.classId !== note.subject?.classId ||
      (note.subject?.classArmId && note.subject.classArmId !== studentProfile.classArmId) ||
      !isNoteVisibleToArm(note.targetArmIds, studentProfile.classArmId)
    ) {
      return portalJson({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Resolve full URL for local dev files
  let downloadUrl = note.fileUrl;
  if (downloadUrl.startsWith("/")) {
    const host = req.headers.get("host") || "localhost:3000";
    const protocol = req.headers.get("x-forwarded-proto") || "http";
    downloadUrl = `${protocol}://${host}${downloadUrl}`;
  }

  // Fetch the file and pipe it back with Content-Disposition: attachment
  const fileRes = await fetch(downloadUrl);
  if (!fileRes.ok) {
    return portalJson({ error: "Failed to fetch file from storage" }, { status: 502 });
  }

  const contentType = fileRes.headers.get("content-type") || note.mimeType || "application/octet-stream";
  const safeFileName = encodeURIComponent(note.fileName).replace(/%20/g, " ");

  return new NextResponse(fileRes.body, {
    status: 200,
    headers: {
      ...PORTAL_CORS_HEADERS,
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${note.fileName}"; filename*=UTF-8''${safeFileName}`,
      "Cache-Control": "private, max-age=3600",
      "Vary": "Cookie",
    },
  });
}
