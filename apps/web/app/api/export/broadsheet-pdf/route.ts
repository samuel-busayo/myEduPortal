import React from "react";
import { NextResponse } from "next/server";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { compileClassBroadsheet } from "@/lib/portal-broadsheet";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const auth = await requireCampusPortalAuth(
            req,
            ["ADMIN", "DIRECTOR", "TEACHER", "SUPERADMIN"],
            body?.campusId
        );
        if (!auth.ok) return auth.response;
        const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS", "COMPLIANCE_EXPORT"]);
        if (denied) return denied;

        const { classId, armId, sessionId, termId } = body || {};
        if (!classId) {
            return portalJson({ error: "classId is required" }, { status: 400 });
        }

        const host = req.headers.get("host");
        const proto = req.headers.get("x-forwarded-proto") || "https";
        const originFallback = host ? `${proto}://${host}` : undefined;

        const compiled = await compileClassBroadsheet({
            schoolId: auth.schoolId,
            classId,
            armId,
            sessionId,
            termId,
            includeLogoData: true,
            originFallback,
        });
        if ("error" in compiled) {
            return portalJson({ error: compiled.error }, { status: 400 });
        }

        const [{ renderToBuffer }, { BroadsheetPdfDoc }] = await Promise.all([
            import("@react-pdf/renderer"),
            import("@/lib/pdf-export-templates"),
        ]);

        const buffer = await renderToBuffer(
            React.createElement(BroadsheetPdfDoc, { data: compiled }) as any
        );
        const safeName = `Broadsheet_${compiled.className.replace(/\s+/g, "_")}.pdf`;

        await recordAuditLog({
            schoolId: auth.schoolId,
            groupId: auth.context.user.groupId,
            actorUserId: auth.context.user.id,
            actorName: auth.context.user.name,
            actorEmail: auth.context.user.email,
            actorRole: auth.context.user.role,
            action: "EXPORT_BROADSHEET_PDF",
            resourceType: "BROADSHEET",
            resourceId: String(classId),
            ...extractRequestMeta(req),
            metadata: {
                className: compiled.className,
                sessionId: sessionId || null,
                termId: termId || null,
                filename: safeName,
            },
        });

        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                ...PORTAL_CORS_HEADERS,
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${safeName}"`,
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        console.error("[export/broadsheet-pdf POST] Error:", error);
        return portalJson({ error: "Failed to generate broadsheet PDF" }, { status: 500 });
    }
}
