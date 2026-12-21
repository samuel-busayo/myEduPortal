import { getStudentPublishedCurriculum } from "@/lib/curriculum/service";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
    return portalOptionsResponse(req);
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await authenticatePortalApiRequest(req, ["STUDENT"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const { user, activeSchoolId } = auth.context;
        const schoolId = activeSchoolId || user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No school associated with student." }, { status: 400 }, req);
        }

        const data = await getStudentPublishedCurriculum({
            schoolId,
            userId: user.id,
            sessionId: searchParams.get("sessionId"),
            termId: searchParams.get("termId"),
        });

        return portalJson({ ok: true, ...data }, { status: 200 }, req);
    } catch (err: any) {
        return portalJson(
            { error: err?.message || "Failed to load published curriculum." },
            { status: 500 },
            req
        );
    }
}

