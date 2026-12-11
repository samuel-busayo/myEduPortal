import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isNoteVisibleToArm } from "@/lib/enotes-targeting";
import { resolveStoredFilePayload } from "@/lib/file-asset-storage";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";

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
  const isInline = new URL(req.url).searchParams.get("inline") === "1";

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
      subject: { select: { id: true, classId: true, classArmId: true } },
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
  } else if (user.role !== "SUPERADMIN" && user.role !== "PARENT" && note.schoolId !== user.schoolId) {
    return portalJson({ error: "Forbidden" }, { status: 403 });
  }

  // Enforce class & arm targeting + subject exclusions for students
  if (user.role === "STUDENT") {
    const studentProfile = await (prisma as any).studentProfile.findFirst({
      where: { userId: user.id },
      select: {
        id: true,
        classId: true,
        classArmId: true,
        subjectExclusions: { select: { subjectId: true } },
      },
    });
    const isExcluded = (studentProfile?.subjectExclusions || []).some(
      (ex: any) => ex.subjectId === note.subject?.id
    );
    if (
      !studentProfile ||
      isExcluded ||
      studentProfile.classId !== note.subject?.classId ||
      (note.subject?.classArmId && note.subject.classArmId !== studentProfile.classArmId) ||
      !isNoteVisibleToArm(note.targetArmIds, studentProfile.classArmId)
    ) {
      return portalJson({ error: "Forbidden" }, { status: 403 });
    }
  }

  // Enforce ward class & arm targeting for parents
  if (user.role === "PARENT") {
    const parentProfile = await prisma.parentProfile.findUnique({
      where: { userId: user.id },
      include: {
        students: {
          where: { status: "ACTIVE" },
          select: {
            id: true,
            schoolId: true,
            classId: true,
            classArmId: true,
            subjectExclusions: { select: { subjectId: true } },
          },
        },
      },
    });
    const hasEligibleChild = (parentProfile?.students || []).some((child) => {
      if (child.schoolId !== note.schoolId) return false;
      const excluded = (child.subjectExclusions || []).some(
        (ex) => ex.subjectId === note.subject?.id
      );
      if (excluded) return false;
      if (child.classId !== note.subject?.classId) return false;
      if (note.subject?.classArmId && note.subject.classArmId !== child.classArmId) {
        return false;
      }
      return isNoteVisibleToArm(note.targetArmIds, child.classArmId);
    });
    if (!hasEligibleChild) {
      return portalJson({ error: "Forbidden" }, { status: 403 });
    }
  }

  const host = req.headers.get("host");
  const protocol = req.headers.get("x-forwarded-proto") || "https";
  const originFallback = host ? `${protocol}://${host}` : undefined;

  const resolved = await resolveStoredFilePayload(
    note.fileUrl,
    note.mimeType,
    originFallback
  );
  if (!resolved.ok) {
    return portalJson({ error: resolved.error }, { status: resolved.status });
  }

  const safeAsciiName = String(note.fileName || "e-note")
    .replace(/["\\\r\n]/g, "_")
    .trim() || "e-note";
  const encodedName = encodeURIComponent(safeAsciiName).replace(/%20/g, " ");
  const dispositionType = isInline ? "inline" : "attachment";

  return new NextResponse(new Uint8Array(resolved.data), {
    status: 200,
    headers: {
      ...PORTAL_CORS_HEADERS,
      "Access-Control-Expose-Headers": "Content-Disposition, Content-Type, Content-Length",
      "Content-Type": resolved.contentType || note.mimeType || "application/octet-stream",
      "Content-Length": String(resolved.size),
      "Content-Disposition": `${dispositionType}; filename="${safeAsciiName}"; filename*=UTF-8''${encodedName}`,
      "Cache-Control": "private, max-age=3600",
      "Vary": "Authorization, Cookie",
    },
  });
}
