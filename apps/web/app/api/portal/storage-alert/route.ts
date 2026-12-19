import { NextRequest } from "next/server";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import { reportSystemAlert } from "@/lib/storage-alerts";

export async function OPTIONS() {
  return portalOptionsResponse();
}

/**
 * Allows authenticated Web & desktop portal clients to report third-party direct upload PUT
 * failures to Control Room so infrastructure issues are visible without exposing them to users.
 */
export async function POST(req: NextRequest) {
  const auth = await authenticatePortalApiRequest(req, [
    "ADMIN",
    "DIRECTOR",
    "TEACHER",
    "STUDENT",
    "SUPERADMIN",
  ]);
  if (!auth.ok) {
    return portalJson({ error: auth.error }, { status: auth.status });
  }

  let body: {
    route?: string;
    provider?: string;
    context?: string;
    fileName?: string;
    fileSizeBytes?: number;
    rawError?: string;
    statusCode?: number;
  };
  try {
    body = await req.json();
  } catch {
    return portalJson({ error: "Invalid JSON body" }, { status: 400 });
  }

  const rawError = String(body.rawError || "Client direct storage upload failed").slice(0, 1500);
  const route = String(body.route || "client-direct-upload").slice(0, 160);
  const provider = String(body.provider || "supabase").slice(0, 40);

  await reportSystemAlert({
    severity: "CRITICAL",
    category: /quota|egress|spend|plan|restricted/i.test(rawError)
      ? "STORAGE_QUOTA"
      : "STORAGE_ERROR",
    provider,
    title: "Direct client storage upload failed",
    message: `A client upload failed on ${route}. The client displayed a sanitized message without provider details.`,
    rawError,
    route,
    schoolId: auth.context.activeSchoolId || auth.context.user.schoolId,
    userId: auth.context.user.id,
    metadata: {
      context: body.context,
      fileName: body.fileName,
      fileSizeBytes: body.fileSizeBytes,
      statusCode: body.statusCode,
    },
  });

  return portalJson({ logged: true });
}

