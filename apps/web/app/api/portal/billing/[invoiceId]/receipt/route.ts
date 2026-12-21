import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { resolveStoredFilePayload } from "@/lib/file-asset-storage";
import {
    getCorsHeadersForOrigin,
    portalJson,
    portalOptionsResponse,
} from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import { canUserAccessBilling } from "@/lib/saas-billing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

export async function GET(
    req: NextRequest,
    context: { params: Promise<{ invoiceId: string }> }
) {
    try {
        const auth = await authenticatePortalApiRequest(req, [
            "DIRECTOR",
            "ADMIN",
            "SUPERADMIN",
        ]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const { user } = auth.context;
        if (user.role !== "SUPERADMIN" && !canUserAccessBilling(user)) {
            return portalJson(
                { error: "Billing receipt access is restricted to School Directors, Single-Campus Full Admins, and SuperAdmin." },
                { status: 403 },
                req
            );
        }

        const { invoiceId } = await context.params;
        const cleanInvoiceId = String(invoiceId || "").trim();
        if (!cleanInvoiceId) {
            return portalJson({ error: "Invoice ID is required." }, { status: 400 }, req);
        }

        const invoice = await prisma.saaSInvoice.findUnique({
            where: { id: cleanInvoiceId },
            select: {
                id: true,
                invoiceNumber: true,
                schoolId: true,
                groupId: true,
                receiptStoragePath: true,
                receiptFileName: true,
                receiptMimeType: true,
            },
        });

        if (!invoice || !invoice.receiptStoragePath) {
            return portalJson(
                { error: "No payment receipt attachment found for this invoice." },
                { status: 404 },
                req
            );
        }

        if (user.role !== "SUPERADMIN") {
            const ownsGroup = Boolean(user.groupId && invoice.groupId === user.groupId);
            const ownsSchool = Boolean(user.schoolId && invoice.schoolId === user.schoolId);
            if (!ownsGroup && !ownsSchool) {
                return portalJson({ error: "Forbidden." }, { status: 403 }, req);
            }
        }

        const resolved = await resolveStoredFilePayload(
            invoice.receiptStoragePath,
            invoice.receiptMimeType
        );
        if (!resolved.ok) {
            return portalJson({ error: resolved.error }, { status: resolved.status }, req);
        }

        const isDownload = req.nextUrl.searchParams.get("download") === "1";
        const safeName = (
            invoice.receiptFileName || `${invoice.invoiceNumber}-receipt`
        ).replace(/["\r\n]/g, "_");
        const corsHeaders = getCorsHeadersForOrigin(req.headers.get("origin"));

        return new NextResponse(Buffer.from(resolved.data), {
            status: 200,
            headers: {
                ...corsHeaders,
                "Content-Type": resolved.contentType || invoice.receiptMimeType || "application/octet-stream",
                "Content-Disposition": `${isDownload ? "attachment" : "inline"}; filename="${safeName}"`,
                "Content-Length": String(resolved.size),
                "Cache-Control": "private, max-age=300",
                "X-Content-Type-Options": "nosniff",
            },
        });
    } catch (err: any) {
        return portalJson(
            { error: err?.message || "Failed to load payment receipt." },
            { status: 500 },
            req
        );
    }
}

