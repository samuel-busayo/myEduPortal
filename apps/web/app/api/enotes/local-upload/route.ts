import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { uploadENote } from "@/lib/enotes-storage";

export async function PUT(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const schoolId = searchParams.get("schoolId");
  const subjectId = searchParams.get("subjectId");
  const fileName = searchParams.get("fileName");

  if (!schoolId || !subjectId || !fileName) {
    return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  }

  try {
    const arrayBuffer = await req.arrayBuffer();
    const file = new File([arrayBuffer], fileName, { type: req.headers.get("content-type") || "application/octet-stream" });

    // Leverage our existing local upload logic
    const uploaded = await uploadENote(file, schoolId, subjectId);

    return NextResponse.json({ 
      storagePath: uploaded.fileUrl, // For local dev, storagePath is the full local URL
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
