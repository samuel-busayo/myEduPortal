import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { deleteStoredFileAsset } from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
  return portalOptionsResponse();
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ noteId: string }> }
) {
  const auth = await authenticatePortalApiRequest(req, [
    "ADMIN",
    "TEACHER",
    "DIRECTOR",
    "SUPERADMIN",
  ]);
  if (!auth.ok) return portalJson({ error: auth.error }, { status: auth.status });

  const user = auth.context.user;
  const { noteId } = await params;

  const note = await (prisma as any).eNote.findUnique({
    where: { id: noteId },
    include: { school: { select: { groupId: true } } },
  });

  if (!note) return portalJson({ error: "Note not found" }, { status: 404 });

  if (user.role === "DIRECTOR") {
    if (!user.groupId || note.school?.groupId !== user.groupId) {
      return portalJson({ error: "Forbidden" }, { status: 403 });
    }
  } else if (user.role !== "SUPERADMIN" && note.schoolId !== user.schoolId) {
    return portalJson({ error: "Forbidden" }, { status: 403 });
  }

  const isAdminOrDirector = ["ADMIN", "DIRECTOR", "SUPERADMIN"].includes(user.role);
  const isUploader = note.uploaderId === user.id;

  if (!isAdminOrDirector && !isUploader) {
    return portalJson(
      { error: "Forbidden: only the uploader or an admin can delete this note" },
      { status: 403 }
    );
  }

  await deleteStoredFileAsset(note.fileUrl);
  await (prisma as any).eNote.delete({ where: { id: noteId } });

  return portalJson({ success: true });
}
