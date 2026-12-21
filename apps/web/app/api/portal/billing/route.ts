import { NextRequest } from "next/server";
import { recordAuditLog } from "@/lib/audit-log";
import { buildControlRoomOrigin } from "@/lib/control-room-host";
import { prisma } from "@/lib/db";
import { sendSaaSPaymentProofSubmittedEmail } from "@/lib/email";
import {
    deleteStoredFileAsset,
    storeFileAsset,
} from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import { validateSaaSReceiptPayload } from "@/lib/saas-billing";
import { getTenantBillingOverviewForUser } from "@/lib/saas-billing-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

export async function GET(req: NextRequest) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "ADMIN"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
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
                { status: 403 },
                req
            );
        }

        return portalJson(
            {
                badge: overview.badge,
                template: overview.template,
                entity: overview.entity,
                invoices: overview.invoices,
            },
            { status: 200 },
            req
        );
    } catch (err) {
        console.error("[api/portal/billing GET] Error:", err);
        return portalJson({ error: "Failed to load subscription overview." }, { status: 500 }, req);
    }
}

export async function POST(req: NextRequest) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "ADMIN"]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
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
                { status: 403 },
                req
            );
        }

        const contentType = req.headers.get("content-type") || "";
        let invoiceId = "";
        let paymentReference = "";
        let submittedProofNote = "";
        let uploadedReceipt: {
            bytes: Buffer;
            fileName: string;
            mimeType: string;
            fileSize: number;
        } | null = null;

        if (contentType.includes("multipart/form-data")) {
            const formData = await req.formData();
            invoiceId = String(formData.get("invoiceId") || "").trim();
            paymentReference = String(formData.get("paymentReference") || "")
                .trim()
                .slice(0, 120);
            submittedProofNote = String(formData.get("submittedProofNote") || "")
                .trim()
                .slice(0, 500);

            const receiptEntry = formData.get("receipt");
            if (receiptEntry && receiptEntry instanceof File && receiptEntry.size > 0) {
                const rawBytes = Buffer.from(await receiptEntry.arrayBuffer());
                const check = validateSaaSReceiptPayload({
                    bytes: rawBytes,
                    fileName: receiptEntry.name,
                });
                if (!check.ok) {
                    return portalJson({ error: check.error }, { status: 400 }, req);
                }
                uploadedReceipt = {
                    bytes: rawBytes,
                    fileName: check.safeFileName,
                    mimeType: check.mimeType,
                    fileSize: check.fileSize,
                };
            }
        } else {
            const body = await req.json();
            invoiceId = String(body?.invoiceId || "").trim();
            paymentReference = String(body?.paymentReference || "").trim().slice(0, 120);
            submittedProofNote = String(body?.submittedProofNote || "").trim().slice(0, 500);
        }

        if (!invoiceId || (!paymentReference && !submittedProofNote && !uploadedReceipt)) {
            return portalJson(
                {
                    error: "Please select an invoice and enter your bank transfer reference, note, or payment receipt.",
                },
                { status: 400 },
                req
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
            return portalJson({ error: "Invoice not found for your institution." }, { status: 404 }, req);
        }

        if (invoice.status === "PAID" || invoice.status === "VOID") {
            return portalJson(
                { error: "This invoice is already settled or voided." },
                { status: 400 },
                req
            );
        }

        if (!uploadedReceipt && !invoice.receiptStoragePath) {
            return portalJson(
                {
                    error: "Please attach your bank transfer receipt image (PNG/JPG/WEBP) or PDF for SuperAdmin approval.",
                },
                { status: 400 },
                req
            );
        }

        let storedReceipt: {
            fileUrl: string;
            fileName: string;
            mimeType: string;
            fileSize: number;
        } | null = null;
        if (uploadedReceipt) {
            const schoolFolder =
                overview.entity.targetType === "GROUP"
                    ? `director-${overview.entity.id}`
                    : overview.entity.id;
            const stored = await storeFileAsset({
                buffer: uploadedReceipt.bytes,
                fileName: uploadedReceipt.fileName,
                mimeType: uploadedReceipt.mimeType,
                schoolFolder,
                subFolder: "billing-receipts",
                schoolId: overview.entity.targetType === "SCHOOL" ? overview.entity.id : null,
            });
            storedReceipt = {
                fileUrl: stored.fileUrl,
                fileName: uploadedReceipt.fileName,
                mimeType: uploadedReceipt.mimeType,
                fileSize: uploadedReceipt.fileSize,
            };
        }

        const now = new Date();
        await prisma.saaSInvoice.update({
            where: { id: invoice.id },
            data: {
                paymentReference: paymentReference || invoice.paymentReference,
                submittedProofNote: submittedProofNote || invoice.submittedProofNote,
                submittedAt: now,
                paymentProofStatus: "PENDING_REVIEW",
                proofRejectionReason: null,
                proofReviewedAt: null,
                proofReviewedById: null,
                ...(storedReceipt
                    ? {
                          receiptStoragePath: storedReceipt.fileUrl,
                          receiptFileName: storedReceipt.fileName,
                          receiptMimeType: storedReceipt.mimeType,
                          receiptFileSize: storedReceipt.fileSize,
                      }
                    : {}),
            },
        });

        if (
            storedReceipt &&
            invoice.receiptStoragePath &&
            invoice.receiptStoragePath !== storedReceipt.fileUrl
        ) {
            await deleteStoredFileAsset(invoice.receiptStoragePath).catch(() => {});
        }

        const effectiveRef = paymentReference || invoice.paymentReference || null;
        const effectiveNote = submittedProofNote || invoice.submittedProofNote || null;
        const effectiveReceiptName = storedReceipt?.fileName || invoice.receiptFileName || null;

        await prisma.systemAlert
            .updateMany({
                where: {
                    category: "BILLING_PAYMENT_PROOF",
                    status: "OPEN",
                    title: { contains: invoice.invoiceNumber },
                },
                data: {
                    status: "RESOLVED",
                    resolvedAt: now,
                    resolvedBy: "SUPERSEDED_BY_NEW_RECEIPT",
                },
            })
            .catch(() => {});

        await prisma.systemAlert
            .create({
                data: {
                    severity: "WARNING",
                    category: "BILLING_PAYMENT_PROOF",
                    provider: "manual-billing",
                    title: `Payment Receipt Submitted: ${invoice.invoiceNumber}`,
                    message: `${overview.entity.name} (${u.name}) uploaded payment proof for ${invoice.currency} ${Number(invoice.totalAmount).toLocaleString()}. Ref: ${effectiveRef || "N/A"}.${effectiveReceiptName ? ` Receipt: ${effectiveReceiptName}.` : ""}`,
                    schoolId: overview.entity.targetType === "SCHOOL" ? overview.entity.id : null,
                    schoolName: overview.entity.name,
                    metadataJson: JSON.stringify({
                        invoiceId: invoice.id,
                        invoiceNumber: invoice.invoiceNumber,
                        paymentReference: effectiveRef,
                        receiptFileName: effectiveReceiptName,
                    }),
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
                paymentReference: effectiveRef,
                receiptFileName: effectiveReceiptName,
                hasReceiptUpload: Boolean(storedReceipt),
            },
        });

        const superAdmins = await prisma.user.findMany({
            where: { role: "SUPERADMIN" },
            select: { email: true },
        });
        const fallbackEmail =
            process.env.CONTROL_ROOM_ALERT_EMAIL || "genalphaedtechltd@gmail.com";
        const controlRoomOrigin = buildControlRoomOrigin(req.headers.get("host"));
        await sendSaaSPaymentProofSubmittedEmail({
            recipients: [
                ...superAdmins.map((sa) => sa.email).filter(Boolean),
                fallbackEmail,
            ],
            schoolName: overview.entity.name,
            invoiceNumber: invoice.invoiceNumber,
            title: invoice.title,
            currency: invoice.currency,
            totalAmount: Number(invoice.totalAmount).toLocaleString("en-NG", {
                minimumFractionDigits: 2,
            }),
            paymentReference: effectiveRef,
            submittedProofNote: effectiveNote,
            receiptFileName: effectiveReceiptName,
            controlRoomUrl: `${controlRoomOrigin}/billing`,
        }).catch(() => {});

        return portalJson(
            {
                success: true,
                invoiceId: invoice.id,
                paymentProofStatus: "PENDING_REVIEW",
                receiptFileName: effectiveReceiptName,
                message:
                    "Payment confirmation and receipt uploaded. Your subscription activates as soon as SuperAdmin approves.",
            },
            { status: 200 },
            req
        );
    } catch (err) {
        console.error("[api/portal/billing POST] Error:", err);
        return portalJson({ error: "Failed to submit payment proof." }, { status: 500 }, req);
    }
}

