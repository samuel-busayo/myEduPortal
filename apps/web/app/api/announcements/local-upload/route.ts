import { NextRequest } from "next/server";
import { MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";
import { isProd } from "@/lib/enotes-storage";
import {
  SERVER_DIRECT_UPLOAD_MAX_BYTES,
  storeFileAsset,
} from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import { reportAndSanitizeStorageFailure } from "@/lib/storage-alerts";

export const runtime = "nodejs";

export async function OPTIONS() {
  return portalOptionsResponse();
}

export async function PUT(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const requestedSchoolId = searchParams.get("schoolId") || undefined;
  const auth = await authenticatePortalApiRequest(
    req,
    ["ADMIN", "DIRECTOR", "SUPERADMIN"],
    requestedSchoolId
  );
  if (!auth.ok) {
    return portalJson({ error: auth.error }, { status: auth.status });
  }

  const schoolId = requestedSchoolId || auth.context.activeSchoolId || auth.context.user.schoolId;
  const fileName = searchParams.get("fileName");

  if (!schoolId || !fileName) {
    return portalJson({ error: "Missing parameters" }, { status: 400 });
  }

  try {
    const arrayBuffer = await req.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_ANNOUNCEMENT_FILE_BYTES) {
      return portalJson(
        { error: "File exceeds the maximum allowed size of 20 MB." },
        { status: 400 }
      );
    }
    if (isProd && arrayBuffer.byteLength > SERVER_DIRECT_UPLOAD_MAX_BYTES) {
      return portalJson(
        { error: "Direct server upload supports attachments up to 4 MB." },
        { status: 400 }
      );
    }

    const stored = await storeFileAsset({
      buffer: Buffer.from(arrayBuffer),
      fileName,
      mimeType: req.headers.get("content-type") || "application/octet-stream",
      schoolFolder: schoolId,
      subFolder: "announcements",
    });

    return portalJson({
      storagePath: stored.fileUrl,
    });
  } catch (error: unknown) {
    const safeMessage = await reportAndSanitizeStorageFailure({
      error,
      provider: "vercel-blob",
      route: "/api/announcements/local-upload",
      context: "announcement",
      schoolId,
      userId: auth.context.user.id,
      fileName,
    });
    return portalJson({ error: safeMessage }, { status: 500 });
  }
}
