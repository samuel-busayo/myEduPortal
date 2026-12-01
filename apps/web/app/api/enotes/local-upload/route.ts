import { NextRequest } from "next/server";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import {
  SERVER_DIRECT_UPLOAD_MAX_BYTES,
  storeFileAsset,
} from "@/lib/file-asset-storage";

export const runtime = "nodejs";

export async function OPTIONS() {
  return portalOptionsResponse();
}

export async function PUT(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const requestedSchoolId = searchParams.get("schoolId") || undefined;

  const auth = await authenticatePortalApiRequest(
    req,
    ["ADMIN", "TEACHER", "DIRECTOR", "SUPERADMIN"],
    requestedSchoolId
  );
  if (!auth.ok) {
    return portalJson({ error: auth.error }, { status: auth.status });
  }

  const schoolId = requestedSchoolId || auth.context.activeSchoolId || auth.context.user.schoolId;
  const subjectId = searchParams.get("subjectId");
  const fileName = searchParams.get("fileName");

  if (!schoolId || !subjectId || !fileName) {
    return portalJson({ error: "Missing parameters" }, { status: 400 });
  }

  try {
    const arrayBuffer = await req.arrayBuffer();
    if (arrayBuffer.byteLength === 0) {
      return portalJson({ error: "Empty file payload" }, { status: 400 });
    }
    if (process.env.NODE_ENV === "production" && arrayBuffer.byteLength > SERVER_DIRECT_UPLOAD_MAX_BYTES) {
      return portalJson(
        { error: "Direct server upload supports files up to 4 MB." },
        { status: 400 }
      );
    }

    const stored = await storeFileAsset({
      buffer: Buffer.from(arrayBuffer),
      fileName,
      mimeType: req.headers.get("content-type") || "application/octet-stream",
      schoolFolder: schoolId,
      subFolder: subjectId,
    });

    return portalJson({
      storagePath: stored.fileUrl,
    });
  } catch (error: any) {
    return portalJson({ error: error.message || "Failed to store uploaded file" }, { status: 500 });
  }
}
