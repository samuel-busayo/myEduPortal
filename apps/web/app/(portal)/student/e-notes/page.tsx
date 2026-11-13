import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { buildStudentENoteArmWhere } from "@/lib/enotes-targeting";
import { StudentENotesClient, StudentENoteItem, StudentSubjectOption } from "./student-enotes-client";

export default async function StudentENotesPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");
  const user = session.user as any;

  // Parallelize student profile and exclusions
  const [studentProfile, exclusions] = await Promise.all([
    (prisma as any).studentProfile.findFirst({
      where: { userId: user.id },
      select: {
        classId: true,
        classArmId: true,
        schoolId: true,
        class: { select: { name: true } },
        classArm: { select: { name: true } },
        school: { select: { themePrimary: true, name: true } },
      },
    }),
    (prisma as any).studentSubjectExclusion
      .findMany({
        where: { student: { userId: user.id } },
        select: { subjectId: true },
      })
      .catch(() => []),
  ]);

  if (!studentProfile) redirect("/student");

  const schoolThemeColor = studentProfile.school?.themePrimary || "#1d4ed8";
  const schoolName = studentProfile.school?.name || "Your Academy";
  const classNameLabel = [studentProfile.class?.name, studentProfile.classArm?.name]
    .filter(Boolean)
    .join(" ");

  const excludedIds = exclusions.map((e: any) => e.subjectId);

  // Get subjects for this student's class
  const subjectWhere: any = {
    classId: studentProfile.classId,
    status: "ACTIVE",
    id: { notIn: excludedIds },
  };
  if (studentProfile.classArmId) {
    subjectWhere.OR = [
      { classArmId: studentProfile.classArmId },
      { classArmId: null },
    ];
  }

  const subjects = await (prisma as any).subject
    .findMany({
      where: subjectWhere,
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    })
    .catch(() => []);

  const subjectIds = subjects.map((s: any) => s.id);

  // Notes for those subjects matching student's arm (or targeting all arms)
  const rawNotes = await (prisma as any).eNote
    .findMany({
      where: {
        schoolId: studentProfile.schoolId,
        subjectId: { in: subjectIds },
        ...buildStudentENoteArmWhere(studentProfile.classArmId),
      },
      include: {
        subject: { select: { id: true, name: true } },
        uploader: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    })
    .catch(() => []);

  const serializedSubjects: StudentSubjectOption[] = subjects.map((s: any) => ({
    id: s.id,
    name: s.name,
  }));

  const serializedNotes: StudentENoteItem[] = rawNotes.map((note: any) => ({
    id: note.id,
    title: note.title || "Untitled Study Material",
    description: note.description || null,
    fileName: note.fileName || "document",
    fileSize: Number(note.fileSize || 0),
    mimeType: note.mimeType || "application/octet-stream",
    createdAt: note.createdAt ? new Date(note.createdAt).toISOString() : new Date().toISOString(),
    subjectId: note.subject?.id || note.subjectId,
    subjectName: note.subject?.name || "General Subject",
    uploaderName: note.uploader?.name || "Subject Teacher",
  }));

  return (
    <Suspense fallback={<div className="p-8 text-center text-sm font-bold text-slate-700">Loading study materials...</div>}>
      <StudentENotesClient
        notes={serializedNotes}
        subjects={serializedSubjects}
        schoolThemeColor={schoolThemeColor}
        schoolName={schoolName}
        classNameLabel={classNameLabel}
      />
    </Suspense>
  );
}
