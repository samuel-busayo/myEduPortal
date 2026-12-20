import { NextResponse } from "next/server";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import {
    extractRequestMeta,
    recordAuditLog,
    serializeAuditLogsCsv,
} from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const requestedCampusId = searchParams.get("campusId") || undefined;

        const auth = await authenticatePortalApiRequest(
            req,
            ["DIRECTOR", "ADMIN", "SUPERADMIN"],
            requestedCampusId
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

        let campuses: Array<{ id: string; name: string; campusName: string | null }> = [];
        const where: any = {};

        if (role === "DIRECTOR") {
            const groupId = user.groupId;
            if (!groupId) {
                return portalJson({ error: "Director group scope missing." }, { status: 403 });
            }
            campuses = await prisma.school.findMany({
                where: { groupId, deletedAt: null },
                select: { id: true, name: true, campusName: true },
                orderBy: { createdAt: "asc" },
            });
            const campusIds = campuses.map((c) => c.id);
            if (requestedCampusId && requestedCampusId !== "ALL") {
                if (!campusIds.includes(requestedCampusId)) {
                    return portalJson({ error: "Invalid campus selection." }, { status: 403 });
                }
                where.schoolId = requestedCampusId;
            } else {
                where.OR = [
                    { groupId },
                    ...(campusIds.length > 0 ? [{ schoolId: { in: campusIds } }] : []),
                ];
            }
        } else if (role === "ADMIN") {
            if (!user.schoolId) {
                return portalJson({ error: "No school workspace bound." }, { status: 400 });
            }
            where.schoolId = user.schoolId;
        } else if (requestedCampusId && requestedCampusId !== "ALL") {
            where.schoolId = requestedCampusId;
        }

        const actionFilter = searchParams.get("action")?.trim();
        const resourceFilter = searchParams.get("resourceType")?.trim();
        const q = searchParams.get("q")?.trim();
        const fromStr = searchParams.get("from")?.trim();
        const toStr = searchParams.get("to")?.trim();
        const format = searchParams.get("format")?.trim().toLowerCase();

        if (actionFilter && actionFilter !== "ALL") {
            where.action = actionFilter;
        }
        if (resourceFilter && resourceFilter !== "ALL") {
            where.resourceType = resourceFilter;
        }
        if (q) {
            where.AND = [
                ...(where.AND || []),
                {
                    OR: [
                        { actorName: { contains: q, mode: "insensitive" } },
                        { actorEmail: { contains: q, mode: "insensitive" } },
                        { action: { contains: q, mode: "insensitive" } },
                        { resourceType: { contains: q, mode: "insensitive" } },
                        { resourceId: { contains: q, mode: "insensitive" } },
                    ],
                },
            ];
        }

        if (fromStr || toStr) {
            const range: Record<string, Date> = {};
            if (fromStr) {
                const d = new Date(fromStr);
                if (!Number.isNaN(d.getTime())) range.gte = d;
            }
            if (toStr) {
                const d = new Date(toStr);
                if (!Number.isNaN(d.getTime())) {
                    d.setHours(23, 59, 59, 999);
                    range.lte = d;
                }
            }
            if (Object.keys(range).length > 0) {
                where.createdAt = range;
            }
        }

        if (format === "csv") {
            const rows = await prisma.auditLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                take: 2500,
            });
            const reqMeta = extractRequestMeta(req);
            await recordAuditLog({
                schoolId: auth.context.activeSchoolId || user.schoolId,
                groupId: user.groupId,
                actorUserId: user.id,
                actorName: user.name,
                actorEmail: user.email,
                actorRole: user.role,
                action: "EXPORT_AUDIT_LOGS_CSV",
                resourceType: "AuditLog",
                ipAddress: reqMeta.ipAddress,
                userAgent: reqMeta.userAgent,
                metadata: { exportedCount: rows.length, actionFilter, resourceFilter },
            });
            const csv = serializeAuditLogsCsv(rows);
            return new NextResponse(csv, {
                status: 200,
                headers: {
                    "Content-Type": "text/csv; charset=utf-8",
                    "Content-Disposition": `attachment; filename="audit-logs-${new Date().toISOString().slice(0, 10)}.csv"`,
                    "Cache-Control": "no-store",
                },
            });
        }

        const page = Math.max(1, Number(searchParams.get("page") || 1) || 1);
        const limit = Math.min(100, Math.max(10, Number(searchParams.get("limit") || 40) || 40));
        const skip = (page - 1) * limit;

        const [totalCount, logs, distinctActions, distinctResources] = await Promise.all([
            prisma.auditLog.count({ where }),
            prisma.auditLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: limit,
            }),
            prisma.auditLog.findMany({
                where: role === "DIRECTOR" && user.groupId ? { OR: [{ groupId: user.groupId }, ...(campuses.length ? [{ schoolId: { in: campuses.map((c) => c.id) } }] : [])] } : user.schoolId ? { schoolId: user.schoolId } : {},
                distinct: ["action"],
                select: { action: true },
                orderBy: { action: "asc" },
            }),
            prisma.auditLog.findMany({
                where: role === "DIRECTOR" && user.groupId ? { OR: [{ groupId: user.groupId }, ...(campuses.length ? [{ schoolId: { in: campuses.map((c) => c.id) } }] : [])] } : user.schoolId ? { schoolId: user.schoolId } : {},
                distinct: ["resourceType"],
                select: { resourceType: true },
                orderBy: { resourceType: "asc" },
            }),
        ]);

        const campusNameMap = new Map(
            campuses.map((c) => [c.id, c.campusName || c.name])
        );

        return portalJson({
            totalCount,
            page,
            limit,
            totalPages: Math.max(1, Math.ceil(totalCount / limit)),
            campuses: campuses.map((c) => ({
                id: c.id,
                label: c.campusName || c.name,
            })),
            availableActions: distinctActions.map((a) => a.action),
            availableResources: distinctResources.map((r) => r.resourceType),
            logs: logs.map((l) => ({
                ...l,
                campusLabel: l.schoolId ? campusNameMap.get(l.schoolId) || l.schoolId : null,
                createdAt: l.createdAt.toISOString(),
            })),
        });
    } catch (error: any) {
        console.error("[portal/audit-logs GET] Error:", error);
        return portalJson(
            { error: error?.message || "Failed to load compliance audit logs" },
            { status: 500 }
        );
    }
}

