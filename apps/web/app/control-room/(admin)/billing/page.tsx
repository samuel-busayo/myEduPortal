import React from "react";
import { Role } from "@repo/db";
import { prisma } from "@/lib/db";
import { loadOrCreateDefaultInvoiceTemplate } from "@/lib/saas-billing-server";
import { BillingClient, type BillingTargetItem, type SaaSInvoiceItem } from "./billing-client";

export const dynamic = "force-dynamic";

export default async function ControlRoomBillingPage() {
    const [template, groups, singleSchools, rawInvoices, studentGroups] = await Promise.all([
        loadOrCreateDefaultInvoiceTemplate(),
        prisma.schoolGroup.findMany({
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                email: true,
                status: true,
                approvalStatus: true,
                approvalDeadlineAt: true,
                approvedAt: true,
                trialForfeited: true,
                planTier: true,
                subscriptionStatus: true,
                trialEndsAt: true,
                subscriptionEndsAt: true,
                billingCycleLabel: true,
                billingRatePerStudent: true,
                billingCurrency: true,
                createdAt: true,
                campuses: { where: { deletedAt: null }, select: { id: true } },
            },
        }),
        prisma.school.findMany({
            where: { deletedAt: null, groupId: null },
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                email: true,
                status: true,
                approvalStatus: true,
                approvalDeadlineAt: true,
                approvedAt: true,
                trialForfeited: true,
                planTier: true,
                subscriptionStatus: true,
                trialEndsAt: true,
                subscriptionEndsAt: true,
                billingCycleLabel: true,
                billingRatePerStudent: true,
                billingCurrency: true,
                createdAt: true,
            },
        }),
        prisma.saaSInvoice.findMany({
            orderBy: { createdAt: "desc" },
            take: 150,
            include: {
                school: { select: { name: true, subdomain: true } },
                group: { select: { name: true, subdomain: true } },
            },
        }),
        prisma.studentProfile.groupBy({
            by: ["schoolId"],
            where: { status: "ACTIVE" },
            _count: { _all: true },
        }),
    ]);

    // Also count teachers or fallback users if needed; active student count drives per-student billing
    const studentsBySchool = new Map<string, number>();
    for (const row of studentGroups) {
        studentsBySchool.set(row.schoolId, row._count._all);
    }

    const targets: BillingTargetItem[] = [
        ...groups.map((g) => {
            const activeStudents = g.campuses.reduce(
                (sum, c) => sum + (studentsBySchool.get(c.id) ?? 0),
                0
            );
            return {
                targetType: "GROUP" as const,
                id: g.id,
                name: g.name,
                subdomain: g.subdomain,
                email: g.email || null,
                campusCount: g.campuses.length,
                activeStudents,
                status: g.status,
                approvalStatus: g.approvalStatus,
                approvalDeadlineAt: g.approvalDeadlineAt?.toISOString() ?? null,
                approvedAt: g.approvedAt?.toISOString() ?? null,
                trialForfeited: g.trialForfeited,
                planTier: g.planTier,
                subscriptionStatus: g.subscriptionStatus,
                trialEndsAt: g.trialEndsAt?.toISOString() ?? null,
                subscriptionEndsAt: g.subscriptionEndsAt?.toISOString() ?? null,
                billingCycleLabel: g.billingCycleLabel,
                billingRatePerStudent: g.billingRatePerStudent
                    ? Number(g.billingRatePerStudent)
                    : null,
                billingCurrency: g.billingCurrency,
                createdAt: g.createdAt.toISOString(),
            };
        }),
        ...singleSchools.map((s) => ({
            targetType: "SCHOOL" as const,
            id: s.id,
            name: s.name,
            subdomain: s.subdomain,
            email: s.email || null,
            campusCount: 1,
            activeStudents: studentsBySchool.get(s.id) ?? 0,
            status: s.status,
            approvalStatus: s.approvalStatus,
            approvalDeadlineAt: s.approvalDeadlineAt?.toISOString() ?? null,
            approvedAt: s.approvedAt?.toISOString() ?? null,
            trialForfeited: s.trialForfeited,
            planTier: s.planTier,
            subscriptionStatus: s.subscriptionStatus,
            trialEndsAt: s.trialEndsAt?.toISOString() ?? null,
            subscriptionEndsAt: s.subscriptionEndsAt?.toISOString() ?? null,
            billingCycleLabel: s.billingCycleLabel,
            billingRatePerStudent: s.billingRatePerStudent
                ? Number(s.billingRatePerStudent)
                : null,
            billingCurrency: s.billingCurrency,
            createdAt: s.createdAt.toISOString(),
        })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const invoices: SaaSInvoiceItem[] = rawInvoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        targetType: inv.groupId ? "GROUP" : "SCHOOL",
        targetId: inv.groupId || inv.schoolId || "",
        targetName: inv.group?.name || inv.school?.name || "Institution",
        targetSubdomain: inv.group?.subdomain || inv.school?.subdomain || "",
        title: inv.title,
        planTier: inv.planTier,
        pricingMode: inv.pricingMode,
        activeStudentCount: inv.activeStudentCount,
        ratePerStudent: Number(inv.ratePerStudent),
        customAmount: inv.customAmount ? Number(inv.customAmount) : null,
        totalAmount: Number(inv.totalAmount),
        currency: inv.currency,
        periodStart: inv.periodStart.toISOString(),
        periodEnd: inv.periodEnd.toISOString(),
        dueDate: inv.dueDate.toISOString(),
        status: inv.status,
        paymentProofStatus: inv.paymentProofStatus,
        paymentReference: inv.paymentReference,
        submittedProofNote: inv.submittedProofNote,
        submittedAt: inv.submittedAt?.toISOString() ?? null,
        hasReceipt: Boolean(inv.receiptStoragePath),
        receiptFileName: inv.receiptFileName,
        receiptMimeType: inv.receiptMimeType,
        receiptFileSize: inv.receiptFileSize,
        proofReviewedAt: inv.proofReviewedAt?.toISOString() ?? null,
        proofRejectionReason: inv.proofRejectionReason,
        paidAt: inv.paidAt?.toISOString() ?? null,
        notes: inv.notes,
        createdAt: inv.createdAt.toISOString(),
    }));

    return (
        <BillingClient
            initialTemplate={{
                companyName: template.companyName,
                companyEmail: template.companyEmail,
                companyAddress: template.companyAddress || "",
                bankName: template.bankName || "",
                accountName: template.accountName || "",
                accountNumber: template.accountNumber || "",
                defaultCurrency: template.defaultCurrency,
                defaultRatePerStudent: template.defaultRatePerStudent,
                defaultDurationDays: template.defaultDurationDays,
                defaultPaymentTermsDays: template.defaultPaymentTermsDays,
                invoiceFooterNote: template.invoiceFooterNote || "",
            }}
            targets={targets}
            invoices={invoices}
        />
    );
}

