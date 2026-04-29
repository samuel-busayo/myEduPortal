import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BookOpen } from "lucide-react";
import { ENoteUploader } from "./enote-uploader";

export default async function AdminENotesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const user = session.user as any;
  if (!["ADMIN", "SUPERADMIN"].includes(user.role)) redirect("/login");

  // All classes with their subjects for this school
  const classes = await (prisma as any).class.findMany({
    where: { schoolId: user.schoolId, status: "ACTIVE" },
    include: {
      subjects: {
        where: { status: "ACTIVE" },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      },
    },
    orderBy: { name: "asc" },
  });

  // All existing notes for this school
  const notes = await (prisma as any).eNote.findMany({
    where: { schoolId: user.schoolId },
    include: {
      subject: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
      uploader: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const notesWithUploaderId = notes.map((n: any) => ({ ...n, uploaderId: n.uploaderId }));

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      {/* Page Header */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 text-primary font-bold text-[11px] uppercase tracking-widest mb-0.5">
          <BookOpen className="h-3.5 w-3.5" /> E-Notes Management
        </div>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">E-Notes</h1>
        <p className="text-slate-400 font-medium italic text-xs">
          Upload study materials and resources for students to download by subject.
        </p>
      </div>

      <ENoteUploader
        classes={classes}
        initialNotes={notesWithUploaderId}
        currentUserId={user.id}
        userRole={user.role}
      />
    </div>
  );
}
