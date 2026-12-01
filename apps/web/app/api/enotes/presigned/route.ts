import { NextRequest } from "next/server";
import { createSignedENotePath, isProd } from "@/lib/enotes-storage";
import { validateENoteUploadTarget } from "@/lib/enotes-auth";
import { SERVER_DIRECT_UPLOAD_MAX_BYTES } from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
  return portalOptionsResponse();
}

export async function POST(req: NextRequest) {
  const auth = await authenticatePortalApiRequest(req, [
    "ADMIN",
    "SUPERADMIN",
    "DIRECTOR",
    "TEACHER",
  ]);
  if (!auth.ok) return portalJson({ error: auth.error }, { status: auth.status });

  const { role, id: userId } = auth.context.user;

  let body: { subjectId?: string; files?: Array<{ name: string; size?: number }>; targetArmIds?: string[]; campusId?: string };
  try {
    body = await req.json();
  } catch {
    return portalJson({ error: "Invalid JSON body" }, { status: 400 });
  }

  const schoolId = body.campusId || auth.context.activeSchoolId || auth.context.user.schoolId;
  if (!schoolId) {
    return portalJson({ error: "Campus school context is required" }, { status: 400 });
  }

  const { subjectId, files, targetArmIds } = body;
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
    try {
      const urls = await Promise.all(
        files.map((f: { name: string }) => createSignedENotePath(schoolId, subjectId, f.name))
      );
      return portalJson({ provider: "supabase", urls });
    } catch (error: any) {
      return portalJson({ error: error.message || "Storage presign failed" }, { status: 500 });
    }
  }

  const urls = files.map((f: { name: string }) => ({
    storagePath: "local",
    signedUrl: `/api/enotes/local-upload?schoolId=${encodeURIComponent(
      schoolId
    )}&subjectId=${encodeURIComponent(subjectId)}&fileName=${encodeURIComponent(f.name)}`,
  }));
  return portalJson({ provider: "local", urls });
}
