import { extractRequestMeta } from "@/lib/audit-log";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import {
    createStudentDisciplinaryNote,
    deleteStudentDisciplinaryNote,
    getAuthorizedStudentWelfare,
    upsertStudentHealthRecord,
    type WelfareActor,
} from "@/lib/welfare-service";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

function toWelfareActor(
    contextUser: {
        id: string;
        name: string;
        role: string;
        schoolId: string | null;
        groupId: string | null;
        parentProfileId: string | null;
        adminPermissionScope: string | null;
        adminPermissions: string[];
    },
    req?: Request
): WelfareActor {
    const reqMeta = extractRequestMeta(req);
    return {
        userId: contextUser.id,
        name: contextUser.name,
        role: contextUser.role,
        schoolId: contextUser.schoolId,
        groupId: contextUser.groupId,
        parentProfileId: contextUser.parentProfileId,
        adminPermissionScope: contextUser.adminPermissionScope,
        adminPermissions: contextUser.adminPermissions,
        ipAddress: reqMeta.ipAddress,
        userAgent: reqMeta.userAgent,
    };
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const studentId = String(searchParams.get("studentId") || "").trim();
        const auth = await authenticatePortalApiRequest(
            req,
            ["ADMIN", "DIRECTOR", "TEACHER", "PARENT", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const actor = toWelfareActor(
            {
                ...auth.context.user,
                schoolId: auth.context.activeSchoolId || auth.context.user.schoolId,
            },
            req
        );
        const result = await getAuthorizedStudentWelfare(actor, studentId);
        if (!result.ok) {
            return portalJson({ error: result.error }, { status: result.status });
        }
        return portalJson(result.data);
    } catch (error: any) {
        console.error("[portal/welfare GET] Error:", error);
        return portalJson(
            { error: error?.message || "Failed to load student welfare record" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const auth = await authenticatePortalApiRequest(
            req,
            ["ADMIN", "DIRECTOR", "SUPERADMIN"],
            body?.campusId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const actor = toWelfareActor(
            {
                ...auth.context.user,
                schoolId: auth.context.activeSchoolId || auth.context.user.schoolId,
            },
            req
        );
        const action = String(body?.action || "").toUpperCase();

        switch (action) {
            case "UPSERT_HEALTH_RECORD": {
                const res = await upsertStudentHealthRecord(actor, {
                    studentId: String(body?.studentId || ""),
                    bloodGroup: body?.bloodGroup,
                    genotype: body?.genotype,
                    allergies: body?.allergies,
                    medicalConditions: body?.medicalConditions,
                    emergencyContactName: body?.emergencyContactName,
                    emergencyContactPhone: body?.emergencyContactPhone,
                    emergencyInstructions: body?.emergencyInstructions,
                    shareAllergyBannerWithClassTeacher:
                        body?.shareAllergyBannerWithClassTeacher,
                });
                if (!res.ok) return portalJson({ error: res.error }, { status: res.status });
                return portalJson({ success: true, healthRecord: res.data });
            }

            case "CREATE_DISCIPLINARY_NOTE": {
                const res = await createStudentDisciplinaryNote(actor, {
                    studentId: String(body?.studentId || ""),
                    category: body?.category,
                    severity: body?.severity,
                    title: String(body?.title || ""),
                    summary: String(body?.summary || ""),
                    actionTaken: body?.actionTaken,
                    visibleToParent: Boolean(body?.visibleToParent),
                    visibleToClassTeacher:
                        body?.visibleToClassTeacher === undefined
                            ? true
                            : Boolean(body.visibleToClassTeacher),
                    incidentDate: body?.incidentDate,
                });
                if (!res.ok) return portalJson({ error: res.error }, { status: res.status });
                return portalJson({ success: true, note: res.data }, { status: 201 });
            }

            case "DELETE_DISCIPLINARY_NOTE": {
                const res = await deleteStudentDisciplinaryNote(
                    actor,
                    String(body?.noteId || "")
                );
                if (!res.ok) return portalJson({ error: res.error }, { status: res.status });
                return portalJson({ success: true, deletedId: res.data.id });
            }

            default:
                return portalJson(
                    { error: `Unsupported welfare action: ${action}` },
                    { status: 400 }
                );
        }
    } catch (error: any) {
        console.error("[portal/welfare POST] Error:", error);
        return portalJson(
            { error: error?.message || "Student welfare update failed" },
            { status: 500 }
        );
    }
}

