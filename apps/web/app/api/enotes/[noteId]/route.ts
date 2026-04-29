import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { deleteENote } from "@/lib/enotes-storage";

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ noteId: string }> }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as any;
  const { noteId } = await params;

  const note = await (prisma as any).eNote.findUnique({
    where: { id: noteId },
  });

  if (!note) return NextResponse.json({ error: "Note not found" }, { status: 404 });

  // Only the uploader or admin can delete
  const isAdmin = ["ADMIN", "SUPERADMIN"].includes(user.role);
  const isUploader = note.uploaderId === user.id;

  if (!isAdmin && !isUploader) {
    return NextResponse.json({ error: "Forbidden: only the uploader or an admin can delete this note" }, { status: 403 });
  }

  // Delete from storage first, then from DB
  await deleteENote(note.fileUrl);
  await (prisma as any).eNote.delete({ where: { id: noteId } });

  return NextResponse.json({ success: true });
}
