import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { loadCampusCompiledReportSheets } from "@/lib/report-sheet-loader";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

/**
 * GET /api/admin/report-sheets/students
 * Query: classId, classArmId (optional), termId, sessionId
 *
 * Returns all students with full compiled report data for the report sheet view,
 * including Nigerian 3rd Term cumulative breakdowns (1st + 2nd + 3rd Terms).
 */
export async function GET(request: Request) {
    try {
        const { searchParams } = new URL(request.url);
        const classId = searchParams.get("classId");
        const classArmId = searchParams.get("classArmId") || null;
        const termId = searchParams.get("termId");
        const sessionId = searchParams.get("sessionId");
        const requestedSchoolId =
            searchParams.get("schoolId") || searchParams.get("campusId") || undefined;

        const auth = await authenticatePortalApiRequest(
            request,
            ["ADMIN", "SUPERADMIN", "DIRECTOR"],
            requestedSchoolId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }
        const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS"]);
        if (denied) return denied;

        if (!classId || !termId || !sessionId) {
            return portalJson({ error: "classId, termId, and sessionId are required" }, { status: 400 });
        }

        const schoolId = auth.context.activeSchoolId;
        if (!schoolId) {
            return portalJson({ error: "schoolId is required for report sheet lookup" }, { status: 400 });
        }

        const compiled = await loadCampusCompiledReportSheets({
            schoolId,
            classId,
            classArmId,
            termId,
            sessionId,
        });

        return portalJson(compiled);
    } catch (e: any) {
        console.error("[REPORT_SHEETS_API]", e);
        return portalJson({ error: e.message || "Failed to compile report data" }, { status: 500 });
    }
}
