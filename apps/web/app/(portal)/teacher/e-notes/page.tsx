import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ENoteUploader } from "@/app/(portal)/admin/e-notes/enote-uploader";

export default async function TeacherENotesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const user = session.user as any;

  // Query teacher's profile record + assignments
  const teacherProfile = await (prisma as any).teacherProfile.findUnique({
    where: { userId: user.id },
    include: {
      subjectAssignments: {
        include: {
          subject: true,
          class: true,
          classArm: true,
        },
        orderBy: { class: { name: "asc" } },
      },
    },
  });

  if (!teacherProfile) redirect("/teacher");

  const assignments = teacherProfile.subjectAssignments || [];

  // Build classes -> subjects map (deduplicate by classId + subjectId)
  const classMap: Record<string, { id: string; name: string; subjects: { id: string; name: string }[] }> = {};

  for (const a of assignments as any[]) {
    const classId: string = a.class?.id;
    const className: string = a.class?.name;
    const subjectId: string = a.subject?.id;
    const subjectName: string = a.subject?.name;
    if (!classId || !subjectId) continue;

    if (!classMap[classId]) {
      classMap[classId] = { id: classId, name: className, subjects: [] };
    }
    if (!classMap[classId].subjects.some((s) => s.id === subjectId)) {
      classMap[classId].subjects.push({ id: subjectId, name: subjectName });
    }
  }

  const classes = Object.values(classMap);
  const assignedSubjectIds = [
    ...new Set((assignments as any[]).map((a: any) => a.subject?.id).filter(Boolean)),
  ] as string[];

  // Notes only for teacher's assigned subjects
  const notes =
    assignedSubjectIds.length > 0
      ? await (prisma as any).eNote.findMany({
        where: {
          schoolId: user.schoolId,
          subjectId: { in: assignedSubjectIds },
        },
        include: {
          subject: {
            select: { id: true, name: true, class: { select: { id: true, name: true } } },
          },
          uploader: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
      })
      : [];

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-12">
      {/* Executive Hero Banner */}
      <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
            Assigned Teaching Materials
          </span>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
            E-Notes Repository
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-2xl">
            Upload handouts, lesson summaries, and study materials for your assigned classes and subjects. Students can download resources directly from their portal.
          </p>
          {classes.length === 0 && (
            <p className="text-amber-700 font-bold text-xs pt-1">
              Notice: No subject assignments found. Ask your administrator to assign subjects to your profile.
            </p>
          )}
        </div>
      </div>

      <ENoteUploader
        classes={classes}
        initialNotes={notes}
        currentUserId={user.id}
        userRole={user.role}
      />
    </div>
  );
}
