import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createSignedENotePath, isProd } from "@/lib/enotes-storage";
import { validateENoteUploadTarget } from "@/lib/enotes-auth";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const user = session.user as any;
  const { role, id: userId, schoolId } = user;

  if (!["ADMIN", "SUPERADMIN", "TEACHER"].includes(role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { subjectId, files, targetArmIds } = await req.json();
  if (!subjectId || !files || !files.length) {
    return NextResponse.json({ error: "subjectId and files are required" }, { status: 400 });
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
