import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BookOpen } from "lucide-react";
import { ENoteUploader } from "@/app/(portal)/admin/e-notes/enote-uploader";

export default async function TeacherENotesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const user = session.user as any;
  if (!["TEACHER", "ADMIN", "SUPERADMIN"].includes(user.role)) redirect("/login");

  // Get teacher profile
  const teacherProfile = await (prisma as any).teacherProfile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });

  if (!teacherProfile) redirect("/teacher");

  // Get only assigned subjects, grouped by class
  const assignments = await (prisma as any).teacherSubject.findMany({
    where: { teacherId: teacherProfile.id },
    include: {
      subject: { select: { id: true, name: true, status: true } },
      class: { select: { id: true, name: true } },
    },
    orderBy: { class: { name: "asc" } },
  });

  // Build classes structure (deduplicated)
  const classMap: Record<string, { id: string; name: string; subjects: { id: string; name: string }[] }> = {};
  for (const a of assignments as any[]) {
    if (a.subject?.status !== "ACTIVE") continue;
    const classId = a.class?.id as string;
    const className = a.class?.name as string;
    const subjectId = a.subject?.id as string;
    const subjectName = a.subject?.name as string;
    if (!classId || !subjectId) continue;
    if (!classMap[classId]) {
      classMap[classId] = { id: classId, name: className, subjects: [] };
    }
    const alreadyHas = classMap[classId].subjects.some((s) => s.id === subjectId);
    if (!alreadyHas) classMap[classId].subjects.push({ id: subjectId, name: subjectName });
  }
  const classes = Object.values(classMap);

  // Assigned subject IDs
  const assignedSubjectIds = [...new Set(assignments.map((a: any) => a.subject.id))];

  // Notes for assigned subjects only
  const notes = await (prisma as any).eNote.findMany({
    where: {
      schoolId: user.schoolId,
      subjectId: { in: assignedSubjectIds },
    },
    include: {
      subject: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
      uploader: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const notesWithUploaderId = notes.map((n: any) => ({ ...n, uploaderId: n.uploaderId }));

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 text-primary font-bold text-[11px] uppercase tracking-widest mb-0.5">
          <BookOpen className="h-3.5 w-3.5" /> My Subjects
        </div>
        <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">E-Notes</h1>
        <p className="text-slate-400 font-medium italic text-xs">
          Upload study materials for your assigned subjects. Students will be able to download them.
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
