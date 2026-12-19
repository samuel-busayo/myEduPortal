import { NextRequest } from "next/server";
import { createSignedENotePath, isProd } from "@/lib/enotes-storage";
import { MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";
import { SERVER_DIRECT_UPLOAD_MAX_BYTES } from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import {
  presignBatchWithFailover,
} from "@/lib/storage-alerts";

export async function OPTIONS() {
  return portalOptionsResponse();
}

export async function POST(req: NextRequest) {
  const auth = await authenticatePortalApiRequest(req, ["ADMIN", "DIRECTOR", "SUPERADMIN"]);
  if (!auth.ok) {
    return portalJson({ error: auth.error }, { status: auth.status });
  }

  let body: {
    fileName?: string;
    fileSize?: number;
    campusId?: string;
    supportsBlobFailover?: boolean;
  };
  try {
    body = await req.json();
  } catch {
    return portalJson({ error: "Invalid JSON body" }, { status: 400 });
  }

  const schoolId = body.campusId || auth.context.activeSchoolId || auth.context.user.schoolId;
  if (!schoolId) {
    return portalJson({ error: "Campus school context required" }, { status: 403 });
  }

  const { fileName, fileSize, supportsBlobFailover } = body;
  if (!fileName) {
    return portalJson({ error: "fileName is required" }, { status: 400 });
  }

  if (typeof fileSize === "number" && fileSize > MAX_ANNOUNCEMENT_FILE_BYTES) {
    return portalJson(
      { error: "File exceeds the maximum allowed size of 20 MB." },
      { status: 400 }
    );
  }

  const directLocalUrl = `/api/announcements/local-upload?schoolId=${encodeURIComponent(
    schoolId
  )}&fileName=${encodeURIComponent(fileName)}`;

  if (isProd) {
    if (typeof fileSize === "number" && fileSize <= SERVER_DIRECT_UPLOAD_MAX_BYTES) {
      return portalJson({
        provider: "local",
        storagePath: "local",
        signedUrl: directLocalUrl,
      });
    }
    const result = await presignBatchWithFailover({
      route: "/api/announcements/presigned",
      context: "announcement",
      schoolId,
      userId: auth.context.user.id,
      blobFolder: `announcements/${schoolId}`,
      files: [{ name: fileName, size: fileSize ?? null }],
      maxBlobBytes: MAX_ANNOUNCEMENT_FILE_BYTES + 1024 * 1024,
      supportsBlobFailover,
      createPrimarySlot: (name) => createSignedENotePath(schoolId, "announcements", name),
    });
    if (!result.ok) {
      return portalJson({ error: result.error }, { status: result.status });
    }
    const slot = result.urls[0];
    return portalJson({
      ...slot,
      provider: result.provider,
    });
  }

  return portalJson({
    provider: "local",
    storagePath: "local",
    signedUrl: directLocalUrl,
  });
}
