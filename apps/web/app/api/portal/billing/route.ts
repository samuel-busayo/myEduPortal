import { NextRequest } from "next/server";
import { recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import { getTenantBillingOverviewForUser } from "@/lib/saas-billing-server";

export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

export async function GET(req: NextRequest) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "ADMIN"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const u = auth.context.user;
        const overview = await getTenantBillingOverviewForUser({
            userId: u.id,
            role: u.role,
            schoolId: u.schoolId,
            groupId: u.groupId,
            adminPermissions: u.adminPermissions,
            adminPermissionScope: u.adminPermissionScope,
        });

        if (!overview.allowed) {
            return portalJson(
                {
                    error: "Forbidden: Institutional billing is managed exclusively by the School Director (or Single-Campus Full Administrator when no Director exists).",
                },
                { status: 403 }
            );
        }

        return portalJson({
            badge: overview.badge,
            template: overview.template,
            entity: overview.entity,
            invoices: overview.invoices,
        });
    } catch (err) {
        console.error("[api/portal/billing GET] Error:", err);
        return portalJson({ error: "Failed to load subscription overview." }, { status: 500 });
    }
}

export async function POST(req: NextRequest) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "ADMIN"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }

        const u = auth.context.user;
        const overview = await getTenantBillingOverviewForUser({
            userId: u.id,
            role: u.role,
            schoolId: u.schoolId,
            groupId: u.groupId,
            adminPermissions: u.adminPermissions,
            adminPermissionScope: u.adminPermissionScope,
        });

        if (!overview.allowed || !overview.entity) {
            return portalJson(
                { error: "Forbidden: You do not have authority over institutional billing." },
                { status: 403 }
            );
        }

        const body = await req.json();
        const invoiceId = String(body?.invoiceId || "").trim();
        const paymentReference = String(body?.paymentReference || "").trim().slice(0, 120);
        const submittedProofNote = String(body?.submittedProofNote || "").trim().slice(0, 500);

        if (!invoiceId || (!paymentReference && !submittedProofNote)) {
            return portalJson(
                { error: "Please select an invoice and enter your payment transfer reference or note." },
                { status: 400 }
            );
        }

        const invoice = await prisma.saaSInvoice.findFirst({
            where: {
                id: invoiceId,
                ...(overview.entity.targetType === "GROUP"
                    ? { groupId: overview.entity.id }
                    : { schoolId: overview.entity.id }),
            },
        });
        if (!invoice) {
            return portalJson({ error: "Invoice not found for your institution." }, { status: 404 });
        }

        if (invoice.status === "PAID" || invoice.status === "VOID") {
            return portalJson(
                { error: "This invoice is already settled or voided." },
                { status: 400 }
            );
        }

        await prisma.saaSInvoice.update({
            where: { id: invoice.id },
            data: {
                paymentReference: paymentReference || invoice.paymentReference,
                submittedProofNote: submittedProofNote || invoice.submittedProofNote,
                submittedAt: new Date(),
            },
        });

        await prisma.systemAlert
            .create({
                data: {
                    severity: "INFO",
                    category: "BILLING_PAYMENT_PROOF",
                    provider: "manual-billing",
                    title: `Payment Proof Submitted: ${invoice.invoiceNumber}`,
                    message: `${overview.entity.name} (${u.name}) submitted transfer details for ${invoice.currency} ${Number(invoice.totalAmount).toLocaleString()}. Ref: ${paymentReference || "N/A"}. ${submittedProofNote || ""}`,
                    schoolId: overview.entity.targetType === "SCHOOL" ? overview.entity.id : null,
                    schoolName: overview.entity.name,
                    userId: u.id,
                    status: "OPEN",
                },
            })
            .catch(() => {});

        await recordAuditLog({
            schoolId: overview.entity.targetType === "SCHOOL" ? overview.entity.id : null,
            groupId: overview.entity.targetType === "GROUP" ? overview.entity.id : null,
            actorUserId: u.id,
            actorName: u.name,
            actorEmail: u.email,
            actorRole: u.role,
            action: "SAAS_PAYMENT_PROOF_SUBMITTED",
            resourceType: "SAAS_INVOICE",
            resourceId: invoice.id,
            metadata: {
                invoiceNumber: invoice.invoiceNumber,
                paymentReference,
            },
        });

        return portalJson({
            success: true,
            message: "Payment reference submitted to Control Room for confirmation.",
        });
    } catch (err) {
        console.error("[api/portal/billing POST] Error:", err);
        return portalJson({ error: "Failed to submit payment proof." }, { status: 500 });
    }
}

