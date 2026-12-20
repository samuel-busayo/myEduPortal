import React from "react";
import { NextResponse } from "next/server";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, [
            "ADMIN",
            "DIRECTOR",
            "PARENT",
            "STUDENT",
            "SUPERADMIN",
        ]);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status });
        }
        const denied = checkApiAdminScope(auth.context.user, ["FINANCE_BILLS", "COMPLIANCE_EXPORT"]);
        if (denied) return denied;

        const body = await req.json();
        const billId = String(body?.billId || "").trim();
        const studentName = typeof body?.studentName === "string" ? body.studentName.trim() : undefined;
        if (!billId) {
            return portalJson({ error: "billId is required" }, { status: 400 });
        }

        const bill = await prisma.schoolBill.findUnique({
            where: { id: billId },
            include: {
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                term: { select: { name: true } },
                session: { select: { name: true } },
                items: { orderBy: { createdAt: "asc" } },
                school: {
                    select: {
                        id: true,
                        groupId: true,
                        name: true,
                        email: true,
                        themePrimary: true,
                        reportSettings: {
                            select: { address: true, telephone: true, email: true },
                        },
                    },
                },
            },
        });

        if (!bill) {
            return portalJson({ error: "School bill not found" }, { status: 404 });
        }

        const user = auth.context.user;
        if (user.role === "DIRECTOR") {
            if (!user.groupId || bill.school?.groupId !== user.groupId) {
                return portalJson({ error: "Forbidden" }, { status: 403 });
            }
        } else if (user.role === "PARENT") {
            if (bill.status !== "PUBLISHED") {
                return portalJson({ error: "This bill has not been published yet." }, { status: 403 });
            }
            if (!user.parentProfileId) {
                return portalJson({ error: "Forbidden" }, { status: 403 });
            }
            const children = await prisma.studentProfile.findMany({
                where: { parentId: user.parentProfileId, status: "ACTIVE" },
                select: { classId: true, schoolId: true },
            });
            if (!children.some((c) => c.classId === bill.classId && c.schoolId === bill.schoolId)) {
                return portalJson({ error: "Forbidden" }, { status: 403 });
            }
        } else if (user.role !== "SUPERADMIN") {
            if (bill.schoolId !== user.schoolId) {
                return portalJson({ error: "Forbidden" }, { status: 403 });
            }
            if (user.role === "STUDENT" && bill.status !== "PUBLISHED") {
                return portalJson({ error: "This bill has not been published yet." }, { status: 403 });
            }
        }

        const [{ renderToBuffer }, { BillInvoiceDoc }] = await Promise.all([
            import("@react-pdf/renderer"),
            import("@/lib/pdf-export-templates"),
        ]);

        const buffer = await renderToBuffer(
            React.createElement(BillInvoiceDoc, { bill, studentName }) as any
        );
        const safeFilename = `${(bill.title || "School_Bill").replace(/[^a-zA-Z0-9._-]/g, "_")}.pdf`;

        await recordAuditLog({
            schoolId: bill.schoolId,
            groupId: bill.school?.groupId || auth.context.user.groupId,
            actorUserId: auth.context.user.id,
            actorName: auth.context.user.name,
            actorEmail: auth.context.user.email,
            actorRole: auth.context.user.role,
            action: "EXPORT_SCHOOL_BILL_PDF",
            resourceType: "SCHOOL_BILL",
            resourceId: bill.id,
            ...extractRequestMeta(req),
            metadata: {
                title: bill.title,
                filename: safeFilename,
            },
        });

        return new NextResponse(new Uint8Array(buffer), {
            status: 200,
            headers: {
                ...PORTAL_CORS_HEADERS,
                "Content-Type": "application/pdf",
                "Content-Disposition": `attachment; filename="${safeFilename}"`,
                "Cache-Control": "no-store",
            },
        });
    } catch (error) {
        console.error("[export/bill-pdf POST] Error:", error);
        return portalJson({ error: "Failed to generate bill invoice PDF" }, { status: 500 });
    }
}
