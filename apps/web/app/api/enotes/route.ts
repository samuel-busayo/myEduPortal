import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPublicUrlFromPath, isProd } from "@/lib/enotes-storage";
import { validateENoteUploadTarget } from "@/lib/enotes-auth";
import {
  buildStudentENoteArmWhere,
  isNoteRelevantToTeacher,
  TeacherSubjectAssignmentScope,
} from "@/lib/enotes-targeting";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as any;
  const { role, id: userId, schoolId } = user;

  if (!["ADMIN", "SUPERADMIN", "TEACHER"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { subjectId, notes, targetArmIds } = body;

  if (!subjectId || !notes || !notes.length) {
    return NextResponse.json({ error: "subjectId and at least one note are required" }, { status: 400 });
  }

  const access = await validateENoteUploadTarget({
    role,
    userId,
    schoolId,
    subjectId,
    rawTargetArmIds: targetArmIds,
  });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const created = [];
  for (const n of notes) {
    // For prod, storagePath is the Supabase path. For local dev, our local-upload route 
    // returned the final local public URL as the storagePath.
    const fileUrl = isProd ? getPublicUrlFromPath(n.storagePath) : n.storagePath;

    const note = await (prisma as any).eNote.create({
      data: {
        title: (n.title || n.fileName).trim(),
        description: (n.description ?? "").trim() || null,
        fileName: n.fileName,
        fileUrl: fileUrl,
        fileSize: n.fileSize,
        mimeType: n.mimeType || "application/octet-stream",
        subjectId,
        schoolId,
        uploaderId: userId,
        targetArmIds: access.resolvedArmIds,
      },
    });
    created.push(note);
  }

  return NextResponse.json({ success: true, notes: created }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as any;
  const { role, id: userId, schoolId } = user;
  const { searchParams } = new URL(req.url);
  const subjectId = searchParams.get("subjectId");

  const where: any = { schoolId };
  if (subjectId) where.subjectId = subjectId;

  // Students only see subjects in their class and notes matching their arm (or all arms)
  if (role === "STUDENT") {
    const studentProfile = await (prisma as any).studentProfile.findFirst({
      where: { userId },
      select: { classId: true, classArmId: true },
    });
    if (!studentProfile) return NextResponse.json({ notes: [] });

    // Get student's subjects (excluding opted-out ones)
    const exclusions = await (prisma as any).studentSubjectExclusion.findMany({
      where: { student: { userId } },
      select: { subjectId: true },
    });
    const excludedIds = exclusions.map((e: any) => e.subjectId);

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

    const subjects = await (prisma as any).subject.findMany({
      where: subjectWhere,
      select: { id: true },
    });
    const subjectIds = subjects.map((s: any) => s.id);
    where.subjectId = { in: subjectIds };
    Object.assign(where, buildStudentENoteArmWhere(studentProfile.classArmId));
  }

  // Teachers only see notes for their assigned subjects (and assigned arms)
  let teacherAssignments: TeacherSubjectAssignmentScope[] | null = null;
  if (role === "TEACHER") {
    const teacherProfile = await (prisma as any).teacherProfile.findUnique({
      where: { userId },
      include: {
        subjectAssignments: { select: { subjectId: true, classArmId: true } },
      },
    });
    if (teacherProfile) {
      teacherAssignments = teacherProfile.subjectAssignments;
      const assignedSubjectIds = Array.from(
        new Set<string>(teacherProfile.subjectAssignments.map((a: any) => a.subjectId))
      );
      // If a specific subjectId filter was requested, honour it (but only if teacher is assigned)
      if (subjectId && assignedSubjectIds.includes(subjectId)) {
        where.subjectId = subjectId;
      } else {
        where.subjectId = { in: assignedSubjectIds };
      }
    }
  }

  const rawNotes = await (prisma as any).eNote.findMany({
    where,
    include: {
      subject: {
        select: {
          id: true,
          name: true,
          classArmId: true,
          class: {
            select: {
              id: true,
              name: true,
              arms: { select: { id: true, name: true }, orderBy: { name: "asc" } },
            },
          },
        },
      },
      uploader: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const notes =
    role === "TEACHER" && teacherAssignments
      ? rawNotes.filter((n: any) => isNoteRelevantToTeacher(n, teacherAssignments!, userId))
      : rawNotes;

  return NextResponse.json({ notes });
}
