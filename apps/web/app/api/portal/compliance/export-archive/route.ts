import { NextResponse } from "next/server";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import {
    buildSchoolGroupPortabilityArchive,
    buildSchoolPortabilityArchive,
} from "@/lib/portability-export";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function OPTIONS(req: Request) {
    return portalOptionsResponse(req);
}

/**
 * GET /api/portal/compliance/export-archive
 *
 * Self-service NDPA data portability export for School Directors and
 * Campus Admins holding `COMPLIANCE_EXPORT` or `FULL_ADMIN`.
 * Supports `?campusId=ALL` (for Directors exporting the full group) or specific `campusId`.
 */
export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const requestedCampusId = searchParams.get("campusId") || undefined;
        const cleanCampusParam = requestedCampusId?.trim();

        const auth = await authenticatePortalApiRequest(
            req,
            ["DIRECTOR", "ADMIN", "SUPERADMIN"],
            cleanCampusParam && cleanCampusParam !== "ALL" ? cleanCampusParam : undefined
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const denied = checkApiAdminScope(auth.context.user, [
            "COMPLIANCE_EXPORT",
            "FULL_ADMIN",
        ]);
        if (denied) return denied;

        const user = auth.context.user;
        const role = String(user.role || "").toUpperCase();
        const meta = extractRequestMeta(req);

        let archive = null;
        if (
            role === "DIRECTOR" &&
            (!cleanCampusParam || cleanCampusParam === "ALL") &&
            user.groupId
        ) {
            archive = await buildSchoolGroupPortabilityArchive(user.groupId);
        } else {
            const targetSchoolId = auth.context.activeSchoolId || user.schoolId;
            if (!targetSchoolId) {
                return portalJson(
                    { error: "Target school or campus ID is required for export." },
                    { status: 400 }
                );
            }
            archive = await buildSchoolPortabilityArchive(targetSchoolId);
        }

        if (!archive) {
            return portalJson({ error: "School archive not found." }, { status: 404 });
        }

        await recordAuditLog({
            schoolId:
                role === "DIRECTOR" && (!cleanCampusParam || cleanCampusParam === "ALL")
                    ? null
                    : auth.context.activeSchoolId || user.schoolId,
            groupId: user.groupId,
            actorUserId: user.id,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: role,
            action: "EXPORT_PORTABILITY_ZIP",
            resourceType:
                role === "DIRECTOR" && (!cleanCampusParam || cleanCampusParam === "ALL")
                    ? "SCHOOL_GROUP"
                    : "SCHOOL",
            resourceId:
                role === "DIRECTOR" && (!cleanCampusParam || cleanCampusParam === "ALL")
                    ? user.groupId
                    : auth.context.activeSchoolId || user.schoolId,
            ...meta,
            metadata: { filename: archive.filename },
        });

        return new NextResponse(new Uint8Array(archive.zipBuffer), {
            status: 200,
            headers: {
                ...PORTAL_CORS_HEADERS,
                "Content-Type": "application/zip",
                "Content-Disposition": `attachment; filename="${archive.filename}"`,
                "Content-Length": archive.zipBuffer.byteLength.toString(),
                "Cache-Control": "no-store",
            },
        });
    } catch (error: any) {
        console.error("[portal/compliance/export-archive GET] Error:", error);
        return portalJson(
            { error: error?.message || "Failed to generate portability archive" },
            { status: 500 }
        );
    }
}

