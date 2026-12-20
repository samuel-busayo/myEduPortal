import { NextRequest, NextResponse } from "next/server";
import React from "react";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import type { ReportSheetProps } from "@/components/pdf/ReportSheetPDF";
import { resolveServerPdfImageSrc } from "@/lib/logo-storage";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

// Force Node.js runtime and dynamic execution — react-pdf cannot run at build-time or on Edge runtime
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60; // Vercel Pro: up to 60s; Hobby: 10s

export async function OPTIONS() {
    return portalOptionsResponse();
}

async function sanitizeReportsForPdf(
    reports: ReportSheetProps[],
    origin: string
): Promise<ReportSheetProps[]> {
    const cache = new Map<string, string | null>();
    const resolveCached = async (url?: string | null): Promise<string | null> => {
        if (!url) return null;
        if (cache.has(url)) return cache.get(url) ?? null;
        const resolved = await resolveServerPdfImageSrc(url, origin);
        cache.set(url, resolved);
        return resolved;
    };

    return Promise.all(
        reports.map(async (report) => {
            const [safeLogo, safePassport] = await Promise.all([
                resolveCached(report.school?.logoUrl),
                resolveCached(report.student?.passportPhoto),
            ]);

            const safeComments = report.managementComments
                ? await Promise.all(
                    report.managementComments.map(async (c) => ({
                        ...c,
                        signatureUrl: await resolveCached(c.signatureUrl),
                    }))
                )
                : report.managementComments;

            return {
                ...report,
                school: {
                    ...report.school,
                    logoUrl: safeLogo,
                },
                student: {
                    ...report.student,
                    passportPhoto: safePassport,
                },
                managementComments: safeComments,
            };
        })
    );
}

export async function POST(req: NextRequest) {
    try {
        const auth = await authenticatePortalApiRequest(req, [
            "DIRECTOR",
            "ADMIN",
            "TEACHER",
            "SUPERADMIN",
        ]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }
        const denied = checkApiAdminScope(auth.context.user, ["ACADEMICS_EXAMS", "COMPLIANCE_EXPORT"]);
        if (denied) return denied;

        const [{ renderToBuffer }, { ReportSheetPDF }] = await Promise.all([
            import("@react-pdf/renderer"),
            import("@/components/pdf/ReportSheetPDF"),
        ]);

        const body = await req.json();

        // Accept either a single report or an array (for bulk export)
        const rawReports: ReportSheetProps[] = Array.isArray(body.reports)
            ? body.reports
            : body.report
                ? [body.report]
                : null;

        if (!rawReports || rawReports.length === 0) {
            return portalJson({ error: "Missing report data" }, { status: 400 });
        }

        const reports = await sanitizeReportsForPdf(rawReports, req.nextUrl.origin);
        const filename: string = body.filename || "report.pdf";

        // Render the PDF document to a buffer
        const element = React.createElement(ReportSheetPDF, { reports }) as React.ReactElement<any>;
        const pdfBuffer = await renderToBuffer(element);

        await recordAuditLog({
            schoolId: auth.context.activeSchoolId || auth.context.user.schoolId,
            groupId: auth.context.user.groupId,
            actorUserId: auth.context.user.id,
            actorName: auth.context.user.name,
            actorEmail: auth.context.user.email,
            actorRole: auth.context.user.role,
            action: "EXPORT_REPORT_SHEET_PDF",
            resourceType: "REPORT_SHEET",
            ...extractRequestMeta(req),
            metadata: {
                reportCount: reports.length,
                filename,
            },
        });

        return new NextResponse(new Uint8Array(pdfBuffer), {
            status: 200,
            headers: {
                ...PORTAL_CORS_HEADERS,
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${filename}"`,
                "Content-Length": String(pdfBuffer.byteLength),
            },
        });
    } catch (error: any) {
        console.error("[report-pdf] PDF generation failed:", error);
        return portalJson(
            { error: "Failed to generate PDF.", message: error?.message || "Unknown error" },
            { status: 500 }
        );
    }
}
