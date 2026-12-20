import { extractRequestMeta } from "@/lib/audit-log";
import {
    getAuthorizedWardConsents,
    updateAuthorizedWardConsent,
} from "@/lib/parental-consent";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const studentId = searchParams.get("studentId") || undefined;
        const campusId = searchParams.get("campusId") || undefined;

        const auth = await authenticatePortalApiRequest(
            req,
            ["PARENT", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            campusId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const user = auth.context.user;
        const meta = extractRequestMeta(req);
        const res = await getAuthorizedWardConsents({
            actor: {
                userId: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                schoolId: auth.context.activeSchoolId || user.schoolId,
                groupId: user.groupId,
                parentProfileId: user.parentProfileId,
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            studentId,
        });

        if (!res.ok) {
            return portalJson({ error: res.error }, { status: res.status });
        }
        return portalJson({ wards: res.wards });
    } catch (error: any) {
        console.error("[portal/parent/consents GET] Error:", error);
        return portalJson(
            { error: error?.message || "Failed to load consent preferences" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const studentId = String(body?.studentId || "").trim();
        if (!studentId) {
            return portalJson({ error: "studentId is required." }, { status: 400 });
        }

        const auth = await authenticatePortalApiRequest(
            req,
            ["PARENT", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            body?.campusId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const user = auth.context.user;
        const meta = extractRequestMeta(req);
        const res = await updateAuthorizedWardConsent({
            actor: {
                userId: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                schoolId: auth.context.activeSchoolId || user.schoolId,
                groupId: user.groupId,
                parentProfileId: user.parentProfileId,
                ipAddress: meta.ipAddress,
                userAgent: meta.userAgent,
            },
            studentId,
            flags: {
                consentCoreProcessing: body?.consentCoreProcessing,
                consentMediaPublicity: body?.consentMediaPublicity,
                consentThirdPartyEdtech: body?.consentThirdPartyEdtech,
                consentAcademicAnalytics: body?.consentAcademicAnalytics,
            },
            method: body?.method,
        });

        if (!res.ok) {
            return portalJson({ error: res.error }, { status: res.status });
        }
        return portalJson({
            success: true,
            consent: res.consent,
            event: res.event,
        });
    } catch (error: any) {
        console.error("[portal/parent/consents POST] Error:", error);
        return portalJson(
            { error: error?.message || "Failed to update parental consent settings" },
            { status: 500 }
        );
    }
}

