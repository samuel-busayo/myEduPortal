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

  // Single query for teacher's profile record + assignments in parallel with school theme
  const [teacherProfile, school] = await Promise.all([
    (prisma as any).teacherProfile.findUnique({
      where: { userId: user.id },
      include: {
        subjectAssignments: {
          include: {
            subject: true,
            class: true,
            classArm: true,
          },
          orderBy: { class: { name: "asc" } },
        }
      }
    }),
    user.schoolId ? prisma.school.findUnique({
      where: { id: user.schoolId },
      select: { themePrimary: true, name: true }
    }) : Promise.resolve(null)
  ]);

  if (!teacherProfile) redirect("/teacher");

  const schoolThemeColor = school?.themePrimary || "#0284c7";
  const assignments = teacherProfile.subjectAssignments || [];

  // Build classes → subjects map (deduplicate by classId + subjectId)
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
  const assignedSubjectIds = [...new Set((assignments as any[]).map((a: any) => a.subject?.id).filter(Boolean))] as string[];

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
    <div className="space-y-6 animate-in fade-in duration-500 pb-10">
      <div 
        className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          border: `2px solid ${schoolThemeColor}`,
          outline: `2px solid ${schoolThemeColor}33`,
          outlineOffset: '2px',
        }}
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-1.5 text-primary font-bold text-[11px] uppercase tracking-widest mb-0.5">
            <BookOpen className="h-3.5 w-3.5" /> My Subjects
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">E-Notes</h1>
          <p className="text-slate-500 font-medium text-xs">
            Upload study materials for your assigned subjects. Students will be able to download them.
          </p>
          {classes.length === 0 && (
            <p className="text-amber-600 font-bold text-xs mt-1">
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
