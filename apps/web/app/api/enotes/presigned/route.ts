import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { createSignedENotePath, isProd } from "@/lib/enotes-storage";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as any;
  const { role, id: userId, schoolId } = user;

  if (!["ADMIN", "SUPERADMIN", "TEACHER"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { subjectId, files } = await req.json();
  if (!subjectId || !files || !files.length) {
    return NextResponse.json({ error: "subjectId and files are required" }, { status: 400 });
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

    const assignment = await (prisma as any).teacherSubject.findFirst({
      where: { teacherId: teacherProfile.id, subjectId },
    });
    if (!assignment) {
      return NextResponse.json({ error: "You are not assigned to this subject" }, { status: 403 });
    }
  }

  if (isProd) {
    // Prod: Return Supabase presigned URLs
    try {
      const urls = await Promise.all(
        files.map((f: { name: string }) => createSignedENotePath(schoolId, subjectId, f.name))
      );
      return NextResponse.json({ provider: "supabase", urls });
    } catch (error: any) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
  } else {
    // Local: Return mock URLs that point to our local upload route
    const urls = files.map((f: { name: string }) => ({
      storagePath: "local",
      signedUrl: `/api/enotes/local-upload?schoolId=${schoolId}&subjectId=${subjectId}&fileName=${encodeURIComponent(f.name)}`,
    }));
    return NextResponse.json({ provider: "local", urls });
  }
}
