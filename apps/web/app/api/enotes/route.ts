import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { uploadENote } from "@/lib/enotes-storage";

const MAX_TOTAL_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as any;
  const { role, id: userId, schoolId } = user;

  if (!["ADMIN", "SUPERADMIN", "TEACHER"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const subjectId = formData.get("subjectId") as string;
  const files = formData.getAll("files") as File[];
  const titles = formData.getAll("titles") as string[];
  const descriptions = formData.getAll("descriptions") as string[];

  if (!subjectId || !files.length) {
    return NextResponse.json({ error: "subjectId and at least one file are required" }, { status: 400 });
  }

  // Validate subject exists and belongs to school
  const subject = await (prisma as any).subject.findFirst({
    where: { id: subjectId, class: { schoolId } },
    include: { class: { select: { schoolId: true } } },
  });
  if (!subject) return NextResponse.json({ error: "Subject not found" }, { status: 404 });

  // Teachers can only upload to subjects they teach
  if (role === "TEACHER") {
    const teacherProfile = await (prisma as any).teacherProfile.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!teacherProfile) return NextResponse.json({ error: "Teacher profile not found" }, { status: 403 });

    // Check via subjectAssignments (TeacherSubject model)
    const assignment = await (prisma as any).teacherSubject.findFirst({
      where: { teacherId: teacherProfile.id, subjectId },
    });
    if (!assignment) {
      return NextResponse.json({ error: "You are not assigned to this subject" }, { status: 403 });
    }
  }

  // Total file size guard
  const totalSize = files.reduce((acc, f) => acc + f.size, 0);
  if (totalSize > MAX_TOTAL_BYTES) {
    return NextResponse.json({
      error: `Total upload size (${(totalSize / 1024 / 1024).toFixed(1)}MB) exceeds the 50MB limit`
    }, { status: 413 });
  }

  const created = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    if (!file) continue;
    const title = (titles[i] || file.name).trim();
    const description = (descriptions[i] ?? "").trim() || null;

    const uploaded = await uploadENote(file, schoolId, subjectId);

    const note = await (prisma as any).eNote.create({
      data: {
        title,
        description,
        fileName: uploaded.fileName,
        fileUrl: uploaded.fileUrl,
        fileSize: uploaded.fileSize,
        mimeType: uploaded.mimeType,
        subjectId,
        schoolId,
        uploaderId: userId,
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

  // Students only see subjects in their class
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
  }

  // Teachers only see notes for their assigned subjects
  if (role === "TEACHER") {
    const teacherProfile = await (prisma as any).teacherProfile.findUnique({
      where: { userId },
      include: {
        subjectAssignments: { select: { subjectId: true } },
      },
    });
    if (teacherProfile) {
      const assignedSubjectIds = teacherProfile.subjectAssignments.map((a: any) => a.subjectId);
      // If a specific subjectId filter was requested, honour it (but only if teacher is assigned)
      if (subjectId && assignedSubjectIds.includes(subjectId)) {
        where.subjectId = subjectId;
      } else {
        where.subjectId = { in: assignedSubjectIds };
      }
    }
  }

  const notes = await (prisma as any).eNote.findMany({
    where,
    include: {
      subject: { select: { id: true, name: true, class: { select: { id: true, name: true } } } },
      uploader: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ notes });
}
