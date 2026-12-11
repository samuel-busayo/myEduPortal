import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { getPublicUrlFromPath, isProd } from "@/lib/enotes-storage";
import { validateENoteUploadTarget } from "@/lib/enotes-auth";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import {
  buildStudentENoteArmWhere,
  isNoteRelevantToTeacher,
  TeacherSubjectAssignmentScope,
} from "@/lib/enotes-targeting";

export async function OPTIONS() {
  return portalOptionsResponse();
}

export async function POST(req: NextRequest) {
  let body: any;
  try {
    body = await req.json();
  } catch {
    return portalJson({ error: "Invalid JSON body" }, { status: 400 });
  }

  const auth = await authenticatePortalApiRequest(
    req,
    ["ADMIN", "SUPERADMIN", "DIRECTOR", "TEACHER"],
    body?.campusId || undefined
  );
  if (!auth.ok) return portalJson({ error: auth.error }, { status: auth.status });

  const { role, id: userId } = auth.context.user;
  const schoolId = auth.context.activeSchoolId;
  if (!schoolId) {
    return portalJson({ error: "No associated school found" }, { status: 400 });
  }

  const { subjectId, notes, targetArmIds } = body;

  if (!subjectId || !notes || !notes.length) {
    return portalJson({ error: "subjectId and at least one note are required" }, { status: 400 });
  }

  const normalizedRole = role === "DIRECTOR" ? "ADMIN" : role;
  const access = await validateENoteUploadTarget({
    role: normalizedRole,
    userId,
    schoolId,
    subjectId,
    rawTargetArmIds: targetArmIds,
  });
  if (!access.ok) {
    return portalJson({ error: access.error }, { status: access.status });
  }

  const created = [];
  for (const n of notes) {
    const rawStoragePath = String(n.storagePath || "");
    const fileUrl =
      rawStoragePath.startsWith("/") || rawStoragePath.startsWith("http")
        ? rawStoragePath
        : isProd
          ? getPublicUrlFromPath(rawStoragePath)
          : rawStoragePath;

    const note = await (prisma as any).eNote.create({
      data: {
        title: (n.title || n.fileName).trim(),
        description: (n.description ?? "").trim() || null,
        fileName: n.fileName,
        fileUrl,
        fileSize: Number(n.fileSize || 0),
        mimeType: n.mimeType || "application/octet-stream",
        subjectId,
        schoolId,
        uploaderId: userId,
        targetArmIds: access.resolvedArmIds,
      },
    });
    created.push(note);
  }

  return portalJson({ success: true, notes: created }, { status: 201 });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const auth = await authenticatePortalApiRequest(
    req,
    ["ADMIN", "SUPERADMIN", "DIRECTOR", "TEACHER", "STUDENT", "PARENT"],
    searchParams.get("campusId") || undefined
  );
  if (!auth.ok) return portalJson({ error: auth.error }, { status: auth.status });

  const { role, id: userId } = auth.context.user;
  const schoolId = auth.context.activeSchoolId;
  if (!schoolId) return portalJson({ notes: [] });
  const subjectId = searchParams.get("subjectId");
  const studentIdParam = searchParams.get("studentId");

  const where: any = { schoolId };
  if (subjectId) where.subjectId = subjectId;

  // Students only see subjects in their class and notes matching their arm (or all arms)
  if (role === "STUDENT") {
    const studentProfile = await (prisma as any).studentProfile.findFirst({
      where: { userId },
      select: { classId: true, classArmId: true },
    });
    if (!studentProfile) return portalJson({ notes: [] });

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
    if (subjectId && !subjectIds.includes(subjectId)) {
      return portalJson({ notes: [] });
    }
    where.subjectId = subjectId ? subjectId : { in: subjectIds };
    Object.assign(where, buildStudentENoteArmWhere(studentProfile.classArmId));
  }

  // Parents see notes matching their active ward(s) (optionally filtered to one studentId)
  if (role === "PARENT") {
    const parentProfile = await prisma.parentProfile.findUnique({
      where: { userId },
      include: {
        students: {
          where: {
            status: "ACTIVE",
            ...(studentIdParam ? { id: studentIdParam } : {}),
          },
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
    const children = parentProfile?.students || [];
    if (children.length === 0) {
      return portalJson({ notes: [] });
    }

    const childScopes = await Promise.all(
      children.map(async (child) => {
        const excluded = child.subjectExclusions.map((e) => e.subjectId);
        const sWhere: any = {
          classId: child.classId,
          status: "ACTIVE",
          ...(excluded.length ? { id: { notIn: excluded } } : {}),
        };
        if (child.classArmId) {
          sWhere.OR = [{ classArmId: child.classArmId }, { classArmId: null }];
        }
        const subs = await prisma.subject.findMany({
          where: sWhere,
          select: { id: true },
        });
        return {
          child,
          subjectIds: subs.map((s) => s.id),
        };
      })
    );

    const allEligibleSubjectIds = Array.from(
      new Set(childScopes.flatMap((cs) => cs.subjectIds))
    );
    const childSchoolIds = Array.from(
      new Set(children.map((c) => c.schoolId).filter(Boolean))
    );
    if (allEligibleSubjectIds.length === 0 || childSchoolIds.length === 0) {
      return portalJson({ notes: [] });
    }

    if (subjectId && !allEligibleSubjectIds.includes(subjectId)) {
      return portalJson({ notes: [] });
    }

    const parentWhere: any = {
      ...where,
      schoolId: { in: childSchoolIds },
      subjectId: subjectId ? subjectId : { in: allEligibleSubjectIds },
    };
    const parentNotesRaw = await (prisma as any).eNote.findMany({
      where: parentWhere,
      include: {
        subject: {
          select: {
            id: true,
            name: true,
            classId: true,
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

    const filteredForChildren = parentNotesRaw.filter((n: any) =>
      childScopes.some(({ child, subjectIds }) => {
        if (child.schoolId !== n.schoolId) return false;
        if (!subjectIds.includes(n.subjectId)) return false;
        if (!n.targetArmIds || n.targetArmIds.length === 0) return true;
        return Boolean(child.classArmId && n.targetArmIds.includes(child.classArmId));
      })
    );
    return portalJson({ notes: filteredForChildren });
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

  return portalJson({ notes });
}
