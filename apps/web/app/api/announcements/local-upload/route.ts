import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { uploadENote } from "@/lib/enotes-storage";
import { MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = session.user as any;
  if (!["ADMIN", "SUPERADMIN"].includes(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const schoolId = searchParams.get("schoolId") || user.schoolId;
  const fileName = searchParams.get("fileName");

  if (!schoolId || !fileName) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }

  try {
    const arrayBuffer = await req.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_ANNOUNCEMENT_FILE_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the maximum allowed size of 20 MB." },
        { status: 400 }
      );
    }

    const file = new File([arrayBuffer], fileName, {
      type: req.headers.get("content-type") || "application/octet-stream",
    });

    const uploaded = await uploadENote(file, schoolId, "announcements");

    return NextResponse.json({
      storagePath: uploaded.fileUrl,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

