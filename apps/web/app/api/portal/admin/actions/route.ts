import { prisma as db } from "@/lib/db";
import { ADMIN_ACTION_REQUIRED_SCOPES, ADMIN_VIEW_REQUIRED_SCOPES } from "@/lib/admin-rbac";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { compileClassBroadsheet } from "@/lib/portal-broadsheet";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";
import { hydrateCommentCategoriesSignatures } from "@/lib/private-asset-urls";

export const dynamic = "force-dynamic";
import { getStaffCredentialsExport, getAdminsDirectory, getParentsDirectory, handleUsersAdminAction } from "@/lib/portal-admin/users-handlers";
import { getPersonnelTerminationImpact } from "@/lib/personnel-lifecycle";
import {
    getSchoolExpirySnapshot,
    handleAcademicsAdminAction,
} from "@/lib/portal-admin/academics-handlers";
import {
    getAdminSubmissionsDirectory,
    getReportSheetsPublishingData,
    handleReportsBillsAdminAction,
} from "@/lib/portal-admin/reports-bills-handlers";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await requireCampusPortalAuth(
            req,
            ["ADMIN", "DIRECTOR", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) return auth.response;

        const schoolId = auth.schoolId;
        const view = String(searchParams.get("view") || "").toLowerCase();
        const requiredViewScopes = ADMIN_VIEW_REQUIRED_SCOPES[view];
        if (requiredViewScopes) {
            const denied = checkApiAdminScope(auth.context.user, requiredViewScopes);
            if (denied) return denied;
        }

        switch (view) {
            case "parents":
                return portalJson(await getParentsDirectory(schoolId));

            case "admins":
            case "administrators":
                return portalJson(await getAdminsDirectory(schoolId));

            case "submissions":
                return portalJson(await getAdminSubmissionsDirectory(schoolId));

            case "broadsheet": {
                const classId = searchParams.get("classId") || "";
                if (!classId) {
                    return portalJson({ error: "classId is required" }, { status: 400 });
                }
                const compiled = await compileClassBroadsheet({
                    schoolId,
                    classId,
                    armId: searchParams.get("armId"),
                    sessionId: searchParams.get("sessionId"),
                    termId: searchParams.get("termId"),
                });
                if ("error" in compiled) {
                    return portalJson({ error: compiled.error }, { status: 400 });
                }
                return portalJson(compiled);
            }

            case "report_sheets": {
                const classId = searchParams.get("classId") || "";
                const sessionId = searchParams.get("sessionId") || "";
                const termId = searchParams.get("termId") || "";
                if (!classId || !sessionId || !termId) {
                    return portalJson(
                        { error: "classId, sessionId, and termId are required" },
                        { status: 400 }
                    );
                }
                return portalJson(
                    await getReportSheetsPublishingData({
                        schoolId,
                        classId,
                        armId: searchParams.get("armId"),
                        sessionId,
                        termId,
                    })
                );
            }

            case "comments": {
                const categories = await db.commentCategory.findMany({
                    where: { schoolId },
                    include: {
                        templates: {
                            orderBy: [
                                { minPercentage: "desc" },
                                { maxPercentage: "desc" },
                                { createdAt: "asc" },
                            ],
                        },
                    },
                    orderBy: { createdAt: "asc" },
                });
                return portalJson({
                    categories: await hydrateCommentCategoriesSignatures(categories, schoolId),
                });
            }

            case "expiry":
                return portalJson(await getSchoolExpirySnapshot(schoolId));

            case "credentials": {
                const target = searchParams.get("target") === "TEACHERS" ? "TEACHERS" : "STUDENTS";
                return portalJson(await getStaffCredentialsExport(schoolId, target));
            }

            case "personnel_impact": {
                const targetUserId = String(searchParams.get("userId") || "").trim();
                if (!targetUserId) {
                    return portalJson({ error: "userId is required" }, { status: 400 }, req);
                }
                const res = await getPersonnelTerminationImpact({
                    actor: {
                        userId: auth.context.user.id,
                        name: auth.context.user.name,
                        email: auth.context.user.email,
                        role: auth.context.user.role,
                        permissions: auth.context.user.adminPermissions,
                    },
                    targetUserId,
                    schoolId,
                });
                if (!res.ok) {
                    return portalJson({ error: res.error }, { status: res.status }, req);
                }
                return portalJson({ impact: res.impact }, { status: 200 }, req);
            }

            default:
                return portalJson({ error: `Unknown admin view: ${view}` }, { status: 400 });
        }
    } catch (error: any) {
        console.error("[portal/admin/actions GET] Error:", error);
        return portalJson(
            { error: error?.message || "Failed to load administrative data" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const auth = await requireCampusPortalAuth(
            req,
            ["ADMIN", "DIRECTOR", "SUPERADMIN"],
            body?.campusId
        );
        if (!auth.ok) return auth.response;

        const action = String(body?.action || "").toUpperCase();
        const requiredActionScopes = ADMIN_ACTION_REQUIRED_SCOPES[action];
        if (requiredActionScopes) {
            const denied = checkApiAdminScope(auth.context.user, requiredActionScopes);
            if (denied) return denied;
        }
        const ctx = {
            schoolId: auth.schoolId,
            userId: auth.context.user.id,
            userName: auth.context.user.name,
            role: auth.context.user.role,
            actorPermissions: auth.context.user.adminPermissions,
        };

        const outcome =
            (await handleUsersAdminAction(action, body, ctx)) ??
            (await handleAcademicsAdminAction(action, body, ctx)) ??
            (await handleReportsBillsAdminAction(action, body, ctx));

        if (!outcome) {
            return portalJson({ error: `Unsupported admin action: ${action}` }, { status: 400 });
        }

        return portalJson(outcome.payload, { status: outcome.status ?? 200 });
    } catch (error: any) {
        console.error("[portal/admin/actions POST] Error:", error);
        return portalJson(
            { error: error?.message || "Admin operation failed" },
            { status: 500 }
        );
    }
}

