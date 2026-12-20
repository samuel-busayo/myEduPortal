import { NextRequest } from "next/server";
import { createSignedENotePath, isProd } from "@/lib/enotes-storage";
import { validateENoteUploadTarget } from "@/lib/enotes-auth";
import { SERVER_DIRECT_UPLOAD_MAX_BYTES } from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";
import {
  presignBatchWithFailover,
} from "@/lib/storage-alerts";

export async function OPTIONS(req: NextRequest) {
  return portalOptionsResponse(req);
}

export async function POST(req: NextRequest) {
  let body: {
    subjectId?: string;
    files?: Array<{ name: string; size?: number }>;
    targetArmIds?: string[];
    campusId?: string;
    supportsBlobFailover?: boolean;
  };
  try {
    body = await req.json();
  } catch {
    return portalJson({ error: "Invalid JSON body" }, { status: 400 }, req);
  }

  const auth = await requireCampusPortalAuth(
    req,
    ["ADMIN", "SUPERADMIN", "DIRECTOR", "TEACHER"],
    body.campusId || undefined
  );
  if (!auth.ok) return auth.response;

  const { role, id: userId } = auth.context.user;
  const schoolId = auth.schoolId;

  const { subjectId, files, targetArmIds, supportsBlobFailover } = body;
  if (!subjectId || !files || !files.length) {
    return portalJson({ error: "subjectId and files are required" }, { status: 400 });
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

  const allFitDirectUpload = files.every(
    (f) => typeof f.size === "number" && f.size > 0 && f.size <= SERVER_DIRECT_UPLOAD_MAX_BYTES
  );

  if (isProd && !allFitDirectUpload) {
    const result = await presignBatchWithFailover({
      route: "/api/enotes/presigned",
      context: "enote",
      schoolId,
      userId,
      blobFolder: `enotes/${schoolId}/${subjectId}`,
      files,
      maxBlobBytes: 55 * 1024 * 1024,
      supportsBlobFailover,
      createPrimarySlot: (fileName) => createSignedENotePath(schoolId, subjectId, fileName),
    });
    if (!result.ok) {
      return portalJson({ error: result.error }, { status: result.status });
    }
    return portalJson({ provider: result.provider, urls: result.urls });
  }

  const urls = files.map((f: { name: string }) => ({
    storagePath: "local",
    signedUrl: `/api/enotes/local-upload?schoolId=${encodeURIComponent(
      schoolId
    )}&subjectId=${encodeURIComponent(subjectId)}&fileName=${encodeURIComponent(f.name)}`,
  }));
  return portalJson({ provider: "local", urls });
}
