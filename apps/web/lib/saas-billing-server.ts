import { updateTag } from "next/cache";
import { recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import {
    sendOnboardingApprovedEmail,
    sendSaaSInvoiceIssuedEmail,
    sendSaaSPaymentApprovedEmail,
    sendSaaSPaymentRejectedEmail,
    sendSchoolSuspensionEmail,
    sendTrialExpiryReminderEmail,
} from "@/lib/email";
import {
    calculateSaaSInvoiceAmount,
    canUserAccessBilling,
    computeTrialEndsAt,
    formatBillingBadgeSummary,
    isApprovalWindowExpired,
} from "@/lib/saas-billing";

const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";

export function buildTenantPortalUrl(subdomain: string, pathSuffix = "/login"): string {
    return process.env.NODE_ENV === "development"
        ? `http://${subdomain}.localhost:3000${pathSuffix}`
        : `https://${subdomain}.${ROOT_DOMAIN}${pathSuffix}`;
}

export async function collectGroupBillingRecipients(groupId: string): Promise<Array<{ name: string; email: string }>> {
    const [group, directors] = await Promise.all([
        prisma.schoolGroup.findUnique({
            where: { id: groupId },
            select: { name: true, email: true },
        }),
        prisma.user.findMany({
            where: { role: "DIRECTOR", directorProfile: { groupId } },
            select: { name: true, email: true },
        }),
    ]);

    const map = new Map<string, { name: string; email: string }>();
    for (const d of directors) {
        const clean = d.email?.trim();
        if (clean) map.set(clean.toLowerCase(), { name: d.name || "School Director", email: clean });
    }
    if (group?.email?.trim()) {
        const clean = group.email.trim();
        if (!map.has(clean.toLowerCase())) {
            map.set(clean.toLowerCase(), { name: `${group.name} Director`, email: clean });
        }
    }
    return Array.from(map.values());
}

export async function collectSchoolBillingRecipients(schoolId: string): Promise<Array<{ name: string; email: string }>> {
    const school = await prisma.school.findUnique({
        where: { id: schoolId },
        select: {
            id: true,
            name: true,
            email: true,
            groupId: true,
            users: {
                where: { role: "ADMIN" },
                select: { name: true, email: true },
            },
        },
    });
    if (!school) return [];
    if (school.groupId) {
        return collectGroupBillingRecipients(school.groupId);
    }

    const map = new Map<string, { name: string; email: string }>();
    for (const u of school.users) {
        const clean = u.email?.trim();
        if (clean) map.set(clean.toLowerCase(), { name: u.name || "Administrator", email: clean });
    }
    if (school.email?.trim()) {
        const clean = school.email.trim();
        if (!map.has(clean.toLowerCase())) {
            map.set(clean.toLowerCase(), { name: `${school.name} Administration`, email: clean });
        }
    }
    return Array.from(map.values());
}

/**
 * Checks a single school/group during auth/login so a lapsed 72-hour SuperAdmin onboarding gate
 * takes effect immediately without waiting for the nightly Vercel Cron job.
 * Returns `true` if newly suspended.
 */
export async function enforceSingleTenantApprovalDeadline(opts: {
    schoolId?: string | null;
    groupId?: string | null;
}): Promise<boolean> {
    const now = new Date();
    const expiryReason =
        "Onboarding verification window (72 hours) elapsed without platform approval. Free trial forfeited; contact genalphaedtechltd@gmail.com to complete manual verification.";

    if (opts.groupId) {
        const group = await prisma.schoolGroup.findUnique({
            where: { id: opts.groupId },
            select: {
                id: true,
                name: true,
                approvalStatus: true,
                approvalDeadlineAt: true,
                status: true,
            },
        });
        if (group && group.status === "ACTIVE" && isApprovalWindowExpired(group.approvalStatus, group.approvalDeadlineAt, now)) {
            await prisma.$transaction([
                prisma.schoolGroup.update({
                    where: { id: group.id },
                    data: {
                        approvalStatus: "EXPIRED_SUSPENDED",
                        status: "SUSPENDED",
                        subscriptionStatus: "SUSPENDED",
                        trialForfeited: true,
                        trialEndsAt: null,
                        suspensionReason: expiryReason,
                    },
                }),
                prisma.school.updateMany({
                    where: { groupId: group.id },
                    data: {
                        approvalStatus: "EXPIRED_SUSPENDED",
                        status: "SUSPENDED",
                        subscriptionStatus: "SUSPENDED",
                        trialForfeited: true,
                        trialEndsAt: null,
                        suspensionReason: expiryReason,
                    },
                }),
            ]);
            updateTag("tenant-branding");
            await recordAuditLog({
                groupId: group.id,
                actorRole: "SYSTEM",
                action: "ONBOARDING_72H_EXPIRED_SUSPENDED",
                resourceType: "SCHOOL_GROUP",
                resourceId: group.id,
                metadata: { schoolName: group.name },
            });
            return true;
        }
    }

    if (opts.schoolId) {
        const school = await prisma.school.findUnique({
            where: { id: opts.schoolId },
            select: {
                id: true,
                name: true,
                groupId: true,
                approvalStatus: true,
                approvalDeadlineAt: true,
                status: true,
            },
        });
        if (
            school &&
            !school.groupId &&
            school.status === "ACTIVE" &&
            isApprovalWindowExpired(school.approvalStatus, school.approvalDeadlineAt, now)
        ) {
            await prisma.school.update({
                where: { id: school.id },
                data: {
                    approvalStatus: "EXPIRED_SUSPENDED",
                    status: "SUSPENDED",
                    subscriptionStatus: "SUSPENDED",
                    trialForfeited: true,
                    trialEndsAt: null,
                    suspensionReason: expiryReason,
                },
            });
            updateTag("tenant-branding");
            await recordAuditLog({
                schoolId: school.id,
                actorRole: "SYSTEM",
                action: "ONBOARDING_72H_EXPIRED_SUSPENDED",
                resourceType: "SCHOOL",
                resourceId: school.id,
                metadata: { schoolName: school.name },
            });
            return true;
        }
    }

    return false;
}

/**
 * Fleet-wide 72h unapproved tenant suspension sweep + <=5d trial reminder + overdue invoice detection.
 */
export async function runBillingAndApprovalLifecycleSweep(now: Date = new Date()) {
    const expiryReason =
        "Onboarding approval window (72 hours) elapsed without platform verification. Free trial forfeited; contact genalphaedtechltd@gmail.com to complete manual verification.";

    let suspendedGroups = 0;
    let suspendedSchools = 0;
    let remindedTrials = 0;
    let overdueInvoicesMarked = 0;

    // 1. Expired unapproved Multi-Campus groups
    const expiredGroups = await prisma.schoolGroup.findMany({
        where: {
            deletedAt: null,
            approvalStatus: "PENDING",
            approvalDeadlineAt: { lte: now },
        },
        select: { id: true, name: true },
    });

    for (const grp of expiredGroups) {
        await prisma.$transaction([
            prisma.schoolGroup.update({
                where: { id: grp.id },
                data: {
                    approvalStatus: "EXPIRED_SUSPENDED",
                    status: "SUSPENDED",
                    subscriptionStatus: "SUSPENDED",
                    trialForfeited: true,
                    trialEndsAt: null,
                    suspensionReason: expiryReason,
                },
            }),
            prisma.school.updateMany({
                where: { groupId: grp.id },
                data: {
                    approvalStatus: "EXPIRED_SUSPENDED",
                    status: "SUSPENDED",
                    subscriptionStatus: "SUSPENDED",
                    trialForfeited: true,
                    trialEndsAt: null,
                    suspensionReason: expiryReason,
                },
            }),
            prisma.systemAlert.updateMany({
                where: {
                    category: "ONBOARDING_APPROVAL",
                    status: "OPEN",
                    schoolName: grp.name,
                },
                data: {
                    status: "RESOLVED",
                    resolvedAt: now,
                    resolvedBy: "SYSTEM_72H_EXPIRY",
                },
            }),
        ]);
        suspendedGroups += 1;

        const recipients = await collectGroupBillingRecipients(grp.id);
        for (const r of recipients) {
            await sendSchoolSuspensionEmail({
                adminName: r.name,
                adminEmail: r.email,
                schoolName: grp.name,
                reason: expiryReason,
            }).catch(() => {});
        }
    }

    // 2. Expired unapproved Single-Campus schools
    const expiredSchools = await prisma.school.findMany({
        where: {
            deletedAt: null,
            groupId: null,
            approvalStatus: "PENDING",
            approvalDeadlineAt: { lte: now },
        },
        select: { id: true, name: true },
    });

    for (const sch of expiredSchools) {
        await prisma.$transaction([
            prisma.school.update({
                where: { id: sch.id },
                data: {
                    approvalStatus: "EXPIRED_SUSPENDED",
                    status: "SUSPENDED",
                    subscriptionStatus: "SUSPENDED",
                    trialForfeited: true,
                    trialEndsAt: null,
                    suspensionReason: expiryReason,
                },
            }),
            prisma.systemAlert.updateMany({
                where: {
                    category: "ONBOARDING_APPROVAL",
                    status: "OPEN",
                    schoolId: sch.id,
                },
                data: {
                    status: "RESOLVED",
                    resolvedAt: now,
                    resolvedBy: "SYSTEM_72H_EXPIRY",
                },
            }),
        ]);
        suspendedSchools += 1;

        const recipients = await collectSchoolBillingRecipients(sch.id);
        for (const r of recipients) {
            await sendSchoolSuspensionEmail({
                adminName: r.name,
                adminEmail: r.email,
                schoolName: sch.name,
                reason: expiryReason,
            }).catch(() => {});
        }
    }

    // 3. Upcoming 5-day Trial Expiry Reminders
    const fiveDaysOut = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);
    const [expiringGroups, expiringSchools] = await Promise.all([
        prisma.schoolGroup.findMany({
            where: {
                deletedAt: null,
                status: "ACTIVE",
                approvalStatus: "APPROVED",
                subscriptionStatus: "TRIALING",
                trialReminderSentAt: null,
                trialEndsAt: { gt: now, lte: fiveDaysOut },
            },
            select: { id: true, name: true, subdomain: true, trialEndsAt: true },
        }),
        prisma.school.findMany({
            where: {
                deletedAt: null,
                groupId: null,
                status: "ACTIVE",
                approvalStatus: "APPROVED",
                subscriptionStatus: "TRIALING",
                trialReminderSentAt: null,
                trialEndsAt: { gt: now, lte: fiveDaysOut },
            },
            select: { id: true, name: true, subdomain: true, trialEndsAt: true },
        }),
    ]);

    for (const grp of expiringGroups) {
        if (!grp.trialEndsAt) continue;
        const recipients = await collectGroupBillingRecipients(grp.id);
        if (recipients.length > 0) {
            await sendTrialExpiryReminderEmail({
                recipients,
                schoolName: grp.name,
                trialEndsAtIso: grp.trialEndsAt.toISOString(),
                billingUrl: buildTenantPortalUrl(grp.subdomain, "/director/subscription"),
            }).catch(() => {});
            remindedTrials += 1;
        }
        await prisma.schoolGroup.update({
            where: { id: grp.id },
            data: { trialReminderSentAt: now },
        });
    }

    for (const sch of expiringSchools) {
        if (!sch.trialEndsAt) continue;
        const recipients = await collectSchoolBillingRecipients(sch.id);
        if (recipients.length > 0) {
            await sendTrialExpiryReminderEmail({
                recipients,
                schoolName: sch.name,
                trialEndsAtIso: sch.trialEndsAt.toISOString(),
                billingUrl: buildTenantPortalUrl(sch.subdomain, "/admin/subscription"),
            }).catch(() => {});
            remindedTrials += 1;
        }
        await prisma.school.update({
            where: { id: sch.id },
            data: { trialReminderSentAt: now },
        });
    }

    // 4. Mark ISSUED invoices past dueDate as OVERDUE
    const overdueRes = await prisma.saaSInvoice.updateMany({
        where: {
            status: "ISSUED",
            dueDate: { lt: now },
        },
        data: { status: "OVERDUE" },
    });
    overdueInvoicesMarked = overdueRes.count;

    if (suspendedGroups > 0 || suspendedSchools > 0) {
        updateTag("tenant-branding");
    }

    return {
        suspendedGroups,
        suspendedSchools,
        remindedTrials,
        overdueInvoicesMarked,
    };
}

export async function approveOnboardingTenant(input: {
    targetType: "SCHOOL" | "GROUP";
    targetId: string;
    grantTrial: boolean;
    superAdmin: { userId: string; name: string; email: string | null };
}) {
    const now = new Date();
    const trialEndsAt = input.grantTrial ? computeTrialEndsAt(now) : null;

    if (input.targetType === "GROUP") {
        const group = await prisma.schoolGroup.findUnique({
            where: { id: input.targetId },
            select: { id: true, name: true, subdomain: true, deletedAt: true },
        });
        if (!group || group.deletedAt) throw new Error("Institution not found.");

        await prisma.$transaction([
            prisma.schoolGroup.update({
                where: { id: group.id },
                data: {
                    approvalStatus: "APPROVED",
                    approvedAt: now,
                    approvedById: input.superAdmin.userId,
                    status: "ACTIVE",
                    suspensionReason: null,
                    trialForfeited: !input.grantTrial,
                    planTier: input.grantTrial ? "TRIAL" : "MULTI_CAMPUS",
                    subscriptionStatus: input.grantTrial ? "TRIALING" : "ACTIVE",
                    trialEndsAt,
                },
            }),
            prisma.school.updateMany({
                where: { groupId: group.id, deletedAt: null },
                data: {
                    approvalStatus: "APPROVED",
                    approvedAt: now,
                    approvedById: input.superAdmin.userId,
                    status: "ACTIVE",
                    suspensionReason: null,
                    trialForfeited: !input.grantTrial,
                    planTier: input.grantTrial ? "TRIAL" : "MULTI_CAMPUS",
                    subscriptionStatus: input.grantTrial ? "TRIALING" : "ACTIVE",
                    trialEndsAt,
                },
            }),
            prisma.systemAlert.updateMany({
                where: {
                    category: "ONBOARDING_APPROVAL",
                    status: "OPEN",
                    schoolName: group.name,
                },
                data: {
                    status: "RESOLVED",
                    resolvedAt: now,
                    resolvedBy: input.superAdmin.email || input.superAdmin.name,
                },
            }),
        ]);

        updateTag("tenant-branding");

        await recordAuditLog({
            groupId: group.id,
            actorUserId: input.superAdmin.userId,
            actorName: input.superAdmin.name,
            actorEmail: input.superAdmin.email,
            actorRole: "SUPERADMIN",
            action: "ONBOARDING_APPROVED",
            resourceType: "SCHOOL_GROUP",
            resourceId: group.id,
            metadata: { grantTrial: input.grantTrial, trialEndsAt: trialEndsAt?.toISOString() ?? null },
        });

        const recipients = await collectGroupBillingRecipients(group.id);
        if (input.grantTrial && trialEndsAt && recipients.length > 0) {
            await sendOnboardingApprovedEmail({
                recipients,
                schoolName: group.name,
                subdomain: group.subdomain,
                loginUrl: buildTenantPortalUrl(group.subdomain, "/login"),
                trialEndsAtIso: trialEndsAt.toISOString(),
            }).catch(() => {});
        }
        return { success: true, schoolName: group.name };
    }

    const school = await prisma.school.findUnique({
        where: { id: input.targetId },
        select: { id: true, name: true, subdomain: true, groupId: true, deletedAt: true },
    });
    if (!school || school.deletedAt) throw new Error("School not found.");
    if (school.groupId) {
        return approveOnboardingTenant({
            targetType: "GROUP",
            targetId: school.groupId,
            grantTrial: input.grantTrial,
            superAdmin: input.superAdmin,
        });
    }

    await prisma.$transaction([
        prisma.school.update({
            where: { id: school.id },
            data: {
                approvalStatus: "APPROVED",
                approvedAt: now,
                approvedById: input.superAdmin.userId,
                status: "ACTIVE",
                suspensionReason: null,
                trialForfeited: !input.grantTrial,
                planTier: input.grantTrial ? "TRIAL" : "STANDARD",
                subscriptionStatus: input.grantTrial ? "TRIALING" : "ACTIVE",
                trialEndsAt,
            },
        }),
        prisma.systemAlert.updateMany({
            where: {
                category: "ONBOARDING_APPROVAL",
                status: "OPEN",
                schoolId: school.id,
            },
            data: {
                status: "RESOLVED",
                resolvedAt: now,
                resolvedBy: input.superAdmin.email || input.superAdmin.name,
            },
        }),
    ]);

    updateTag("tenant-branding");

    await recordAuditLog({
        schoolId: school.id,
        actorUserId: input.superAdmin.userId,
        actorName: input.superAdmin.name,
        actorEmail: input.superAdmin.email,
        actorRole: "SUPERADMIN",
        action: "ONBOARDING_APPROVED",
        resourceType: "SCHOOL",
        resourceId: school.id,
        metadata: { grantTrial: input.grantTrial, trialEndsAt: trialEndsAt?.toISOString() ?? null },
    });

    const recipients = await collectSchoolBillingRecipients(school.id);
    if (input.grantTrial && trialEndsAt && recipients.length > 0) {
        await sendOnboardingApprovedEmail({
            recipients,
            schoolName: school.name,
            subdomain: school.subdomain,
            loginUrl: buildTenantPortalUrl(school.subdomain, "/login"),
            trialEndsAtIso: trialEndsAt.toISOString(),
        }).catch(() => {});
    }

    return { success: true, schoolName: school.name };
}

export async function loadOrCreateDefaultInvoiceTemplate() {
    const existing = await prisma.saaSInvoiceTemplate.findUnique({
        where: { id: "default" },
    });
    if (existing) {
        return {
            ...existing,
            defaultRatePerStudent: Number(existing.defaultRatePerStudent),
        };
    }

    const created = await prisma.saaSInvoiceTemplate.create({
        data: {
            id: "default",
            companyName: "GenAlpha EdTech Solution LTD",
            companyEmail: "genalphaedtechltd@gmail.com",
            defaultCurrency: "NGN",
            defaultRatePerStudent: 1500,
            defaultDurationDays: 90,
            defaultPaymentTermsDays: 14,
            invoiceFooterNote:
                "Please quote your Invoice Number as the bank transfer narration and submit your payment reference inside your portal Subscription & Invoices page.",
        },
    });
    return {
        ...created,
        defaultRatePerStudent: Number(created.defaultRatePerStudent),
    };
}

export async function issueSaaSInvoice(input: {
    targetType: "SCHOOL" | "GROUP";
    targetId: string;
    title: string;
    planTier: "TRIAL" | "STANDARD" | "MULTI_CAMPUS" | "ENTERPRISE";
    pricingMode: "PER_STUDENT" | "FLAT_FEE";
    ratePerStudent: number;
    customAmount?: number | null;
    durationDays: number;
    paymentTermsDays: number;
    notes?: string | null;
    superAdmin: { userId: string; name: string; email: string | null };
}) {
    const template = await loadOrCreateDefaultInvoiceTemplate();
    const now = new Date();
    const periodStart = now;
    const durationDays = Math.max(1, Math.min(730, Math.floor(input.durationDays || template.defaultDurationDays || 90)));
    const paymentTermsDays = Math.max(1, Math.min(180, Math.floor(input.paymentTermsDays || template.defaultPaymentTermsDays || 14)));
    const periodEnd = new Date(periodStart.getTime() + durationDays * 24 * 60 * 60 * 1000);
    const dueDate = new Date(periodStart.getTime() + paymentTermsDays * 24 * 60 * 60 * 1000);

    let targetName = "";
    let subdomain = "";
    let activeStudentCount = 0;
    let recipients: Array<{ name: string; email: string }> = [];
    let billingPath = "/admin/subscription";

    if (input.targetType === "GROUP") {
        const group = await prisma.schoolGroup.findUnique({
            where: { id: input.targetId },
            select: {
                id: true,
                name: true,
                subdomain: true,
                deletedAt: true,
                campuses: { where: { deletedAt: null }, select: { id: true } },
            },
        });
        if (!group || group.deletedAt) throw new Error("Multi-campus institution not found.");
        targetName = group.name;
        subdomain = group.subdomain;
        billingPath = "/director/subscription";
        const campusIds = group.campuses.map((c) => c.id);
        activeStudentCount = campusIds.length
            ? await prisma.studentProfile.count({
                where: { schoolId: { in: campusIds }, status: "ACTIVE" },
            })
            : 0;
        recipients = await collectGroupBillingRecipients(group.id);
    } else {
        const school = await prisma.school.findUnique({
            where: { id: input.targetId },
            select: { id: true, name: true, subdomain: true, groupId: true, deletedAt: true },
        });
        if (!school || school.deletedAt) throw new Error("School not found.");
        if (school.groupId) {
            throw new Error("Campus schools in a multi-campus group must be billed at the School Group level.");
        }
        targetName = school.name;
        subdomain = school.subdomain;
        activeStudentCount = await prisma.studentProfile.count({
            where: { schoolId: school.id, status: "ACTIVE" },
        });
        recipients = await collectSchoolBillingRecipients(school.id);
    }

    const totalAmount = calculateSaaSInvoiceAmount({
        pricingMode: input.pricingMode,
        activeStudentCount,
        ratePerStudent: input.ratePerStudent,
        customAmount: input.customAmount,
    });
    if (totalAmount <= 0) {
        throw new Error("Calculated invoice total must be greater than 0.");
    }

    const ym = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
    const existingCount = await prisma.saaSInvoice.count({
        where: { invoiceNumber: { startsWith: `INV-${ym}-` } },
    });
    const invoiceNumber = `INV-${ym}-${String(existingCount + 1).padStart(4, "0")}`;

    const bankSnapshot = {
        companyName: template.companyName,
        companyEmail: template.companyEmail,
        companyAddress: template.companyAddress,
        bankName: template.bankName,
        accountName: template.accountName,
        accountNumber: template.accountNumber,
        footerNote: template.invoiceFooterNote,
    };

    const created = await prisma.saaSInvoice.create({
        data: {
            invoiceNumber,
            schoolId: input.targetType === "SCHOOL" ? input.targetId : null,
            groupId: input.targetType === "GROUP" ? input.targetId : null,
            title: input.title.trim(),
            planTier: input.planTier,
            pricingMode: input.pricingMode,
            activeStudentCount,
            ratePerStudent: input.ratePerStudent,
            customAmount: input.pricingMode === "FLAT_FEE" ? input.customAmount ?? null : null,
            totalAmount,
            currency: template.defaultCurrency || "NGN",
            periodStart,
            periodEnd,
            dueDate,
            status: "ISSUED",
            bankDetailsSnapshotJson: bankSnapshot,
            notes: input.notes?.trim() || null,
            createdByUserId: input.superAdmin.userId,
        },
    });

    if (input.targetType === "GROUP") {
        await prisma.schoolGroup.update({
            where: { id: input.targetId },
            data: {
                billingCycleLabel: input.title.trim(),
                billingRatePerStudent: input.ratePerStudent,
                billingCurrency: template.defaultCurrency || "NGN",
            },
        });
    } else {
        await prisma.school.update({
            where: { id: input.targetId },
            data: {
                billingCycleLabel: input.title.trim(),
                billingRatePerStudent: input.ratePerStudent,
                billingCurrency: template.defaultCurrency || "NGN",
            },
        });
    }

    await recordAuditLog({
        schoolId: input.targetType === "SCHOOL" ? input.targetId : null,
        groupId: input.targetType === "GROUP" ? input.targetId : null,
        actorUserId: input.superAdmin.userId,
        actorName: input.superAdmin.name,
        actorEmail: input.superAdmin.email,
        actorRole: "SUPERADMIN",
        action: "SAAS_INVOICE_ISSUED",
        resourceType: "SAAS_INVOICE",
        resourceId: created.id,
        metadata: {
            invoiceNumber,
            totalAmount,
            currency: template.defaultCurrency,
            activeStudentCount,
        },
    });

    if (recipients.length > 0 && subdomain) {
        await sendSaaSInvoiceIssuedEmail({
            recipients,
            schoolName: targetName,
            invoiceNumber,
            title: input.title.trim(),
            currency: template.defaultCurrency || "NGN",
            totalAmount: totalAmount.toLocaleString("en-NG", { minimumFractionDigits: 2 }),
            dueDateIso: dueDate.toISOString(),
            billingUrl: buildTenantPortalUrl(subdomain, billingPath),
        }).catch(() => {});
    }

    return created;
}

export async function markSaaSInvoicePaid(input: {
    invoiceId: string;
    paymentReference?: string | null;
    superAdmin: { userId: string; name: string; email: string | null };
}) {
    const invoice = await prisma.saaSInvoice.findUnique({
        where: { id: input.invoiceId },
    });
    if (!invoice) throw new Error("Invoice not found.");

    const now = new Date();
    let effectivePeriodEnd = invoice.periodEnd;
    await prisma.$transaction(async (tx) => {
        await tx.saaSInvoice.update({
            where: { id: invoice.id },
            data: {
                status: "PAID",
                paidAt: now,
                markedPaidById: input.superAdmin.userId,
                paymentReference: input.paymentReference?.trim() || invoice.paymentReference || "MANUAL_CONFIRMED",
                paymentProofStatus: "APPROVED",
                proofReviewedAt: now,
                proofReviewedById: input.superAdmin.userId,
                proofRejectionReason: null,
            },
        });

        if (invoice.groupId) {
            const existingGroup = await tx.schoolGroup.findUnique({
                where: { id: invoice.groupId },
                select: { subscriptionEndsAt: true },
            });
            if (
                existingGroup?.subscriptionEndsAt &&
                existingGroup.subscriptionEndsAt.getTime() > effectivePeriodEnd.getTime()
            ) {
                effectivePeriodEnd = existingGroup.subscriptionEndsAt;
            }
            await tx.schoolGroup.update({
                where: { id: invoice.groupId },
                data: {
                    approvalStatus: "APPROVED",
                    approvedAt: now,
                    status: "ACTIVE",
                    suspensionReason: null,
                    trialForfeited: false,
                    planTier: invoice.planTier,
                    subscriptionStatus: "ACTIVE",
                    subscriptionEndsAt: effectivePeriodEnd,
                },
            });
            await tx.school.updateMany({
                where: { groupId: invoice.groupId, deletedAt: null },
                data: {
                    approvalStatus: "APPROVED",
                    status: "ACTIVE",
                    suspensionReason: null,
                    trialForfeited: false,
                    planTier: invoice.planTier,
                    subscriptionStatus: "ACTIVE",
                    subscriptionEndsAt: effectivePeriodEnd,
                },
            });
        } else if (invoice.schoolId) {
            const existingSchool = await tx.school.findUnique({
                where: { id: invoice.schoolId },
                select: { subscriptionEndsAt: true },
            });
            if (
                existingSchool?.subscriptionEndsAt &&
                existingSchool.subscriptionEndsAt.getTime() > effectivePeriodEnd.getTime()
            ) {
                effectivePeriodEnd = existingSchool.subscriptionEndsAt;
            }
            await tx.school.update({
                where: { id: invoice.schoolId },
                data: {
                    approvalStatus: "APPROVED",
                    approvedAt: now,
                    status: "ACTIVE",
                    suspensionReason: null,
                    trialForfeited: false,
                    planTier: invoice.planTier,
                    subscriptionStatus: "ACTIVE",
                    subscriptionEndsAt: effectivePeriodEnd,
                },
            });
        }

        await tx.systemAlert.updateMany({
            where: {
                category: "BILLING_PAYMENT_PROOF",
                status: "OPEN",
                title: { contains: invoice.invoiceNumber },
            },
            data: {
                status: "RESOLVED",
                resolvedAt: now,
                resolvedBy: input.superAdmin.email || input.superAdmin.name,
            },
        });
    });

    updateTag("tenant-branding");

    await recordAuditLog({
        schoolId: invoice.schoolId,
        groupId: invoice.groupId,
        actorUserId: input.superAdmin.userId,
        actorName: input.superAdmin.name,
        actorEmail: input.superAdmin.email,
        actorRole: "SUPERADMIN",
        action: "SAAS_INVOICE_PAID",
        resourceType: "SAAS_INVOICE",
        resourceId: invoice.id,
        metadata: {
            invoiceNumber: invoice.invoiceNumber,
            paymentReference: input.paymentReference?.trim() || invoice.paymentReference,
            periodEnd: effectivePeriodEnd.toISOString(),
        },
    });

    if (invoice.groupId) {
        const [group, recipients] = await Promise.all([
            prisma.schoolGroup.findUnique({
                where: { id: invoice.groupId },
                select: { name: true, subdomain: true },
            }),
            collectGroupBillingRecipients(invoice.groupId),
        ]);
        if (group && recipients.length > 0) {
            await sendSaaSPaymentApprovedEmail({
                recipients,
                schoolName: group.name,
                invoiceNumber: invoice.invoiceNumber,
                planTier: invoice.planTier,
                currency: invoice.currency,
                totalAmount: Number(invoice.totalAmount).toLocaleString("en-NG", {
                    minimumFractionDigits: 2,
                }),
                periodEndIso: effectivePeriodEnd.toISOString(),
                billingUrl: buildTenantPortalUrl(group.subdomain, "/director/subscription"),
            }).catch(() => {});
        }
    } else if (invoice.schoolId) {
        const [school, recipients] = await Promise.all([
            prisma.school.findUnique({
                where: { id: invoice.schoolId },
                select: { name: true, subdomain: true },
            }),
            collectSchoolBillingRecipients(invoice.schoolId),
        ]);
        if (school && recipients.length > 0) {
            await sendSaaSPaymentApprovedEmail({
                recipients,
                schoolName: school.name,
                invoiceNumber: invoice.invoiceNumber,
                planTier: invoice.planTier,
                currency: invoice.currency,
                totalAmount: Number(invoice.totalAmount).toLocaleString("en-NG", {
                    minimumFractionDigits: 2,
                }),
                periodEndIso: effectivePeriodEnd.toISOString(),
                billingUrl: buildTenantPortalUrl(school.subdomain, "/admin/subscription"),
            }).catch(() => {});
        }
    }
}

export async function declineSaaSPaymentProof(input: {
    invoiceId: string;
    reason: string;
    superAdmin: { userId: string; name: string; email: string | null };
}) {
    const cleanReason = String(input.reason || "").trim().slice(0, 500);
    if (!cleanReason) {
        throw new Error("Please specify why the payment receipt could not be approved.");
    }

    const invoice = await prisma.saaSInvoice.findUnique({
        where: { id: input.invoiceId },
    });
    if (!invoice) throw new Error("Invoice not found.");
    if (invoice.status === "PAID") {
        throw new Error("Paid invoices cannot have their payment proof declined.");
    }
    if (invoice.status === "VOID") {
        throw new Error("Voided invoices cannot be reviewed.");
    }

    const now = new Date();
    await prisma.$transaction([
        prisma.saaSInvoice.update({
            where: { id: invoice.id },
            data: {
                paymentProofStatus: "REJECTED",
                proofReviewedAt: now,
                proofReviewedById: input.superAdmin.userId,
                proofRejectionReason: cleanReason,
            },
        }),
        prisma.systemAlert.updateMany({
            where: {
                category: "BILLING_PAYMENT_PROOF",
                status: "OPEN",
                title: { contains: invoice.invoiceNumber },
            },
            data: {
                status: "RESOLVED",
                resolvedAt: now,
                resolvedBy: input.superAdmin.email || input.superAdmin.name,
            },
        }),
    ]);

    await recordAuditLog({
        schoolId: invoice.schoolId,
        groupId: invoice.groupId,
        actorUserId: input.superAdmin.userId,
        actorName: input.superAdmin.name,
        actorEmail: input.superAdmin.email,
        actorRole: "SUPERADMIN",
        action: "SAAS_PAYMENT_PROOF_REJECTED",
        resourceType: "SAAS_INVOICE",
        resourceId: invoice.id,
        metadata: {
            invoiceNumber: invoice.invoiceNumber,
            reason: cleanReason,
        },
    });

    if (invoice.groupId) {
        const [group, recipients] = await Promise.all([
            prisma.schoolGroup.findUnique({
                where: { id: invoice.groupId },
                select: { name: true, subdomain: true },
            }),
            collectGroupBillingRecipients(invoice.groupId),
        ]);
        if (group && recipients.length > 0) {
            await sendSaaSPaymentRejectedEmail({
                recipients,
                schoolName: group.name,
                invoiceNumber: invoice.invoiceNumber,
                reason: cleanReason,
                billingUrl: buildTenantPortalUrl(group.subdomain, "/director/subscription"),
            }).catch(() => {});
        }
    } else if (invoice.schoolId) {
        const [school, recipients] = await Promise.all([
            prisma.school.findUnique({
                where: { id: invoice.schoolId },
                select: { name: true, subdomain: true },
            }),
            collectSchoolBillingRecipients(invoice.schoolId),
        ]);
        if (school && recipients.length > 0) {
            await sendSaaSPaymentRejectedEmail({
                recipients,
                schoolName: school.name,
                invoiceNumber: invoice.invoiceNumber,
                reason: cleanReason,
                billingUrl: buildTenantPortalUrl(school.subdomain, "/admin/subscription"),
            }).catch(() => {});
        }
    }
}

export async function getTenantBillingOverviewForUser(input: {
    userId: string;
    role: string;
    schoolId: string | null;
    groupId: string | null;
    adminPermissions?: unknown;
    adminPermissionScope?: unknown;
}) {
    const allowed = canUserAccessBilling(input);
    if (!allowed) {
        return { allowed: false as const, badge: null, entity: null, invoices: [] };
    }

    const template = await loadOrCreateDefaultInvoiceTemplate();

    if (input.role.toUpperCase() === "DIRECTOR") {
        let resolvedGroupId = input.groupId;
        if (!resolvedGroupId) {
            const dp = await prisma.directorProfile.findUnique({
                where: { userId: input.userId },
                select: { groupId: true },
            });
            resolvedGroupId = dp?.groupId || null;
        }
        if (!resolvedGroupId) {
            return { allowed: false as const, badge: null, entity: null, invoices: [] };
        }

        const group = await prisma.schoolGroup.findUnique({
            where: { id: resolvedGroupId },
            select: {
                id: true,
                name: true,
                subdomain: true,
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
                campuses: { where: { deletedAt: null }, select: { id: true, name: true, campusName: true } },
            },
        });
        if (!group) {
            return { allowed: false as const, badge: null, entity: null, invoices: [] };
        }

        const campusIds = group.campuses.map((c) => c.id);
        const [activeStudents, rawInvoices] = await Promise.all([
            campusIds.length
                ? prisma.studentProfile.count({
                    where: { schoolId: { in: campusIds }, status: "ACTIVE" },
                })
                : Promise.resolve(0),
            prisma.saaSInvoice.findMany({
                where: { groupId: group.id },
                orderBy: { createdAt: "desc" },
                take: 30,
            }),
        ]);

        const invoices = rawInvoices.map((inv) => ({
            id: inv.id,
            invoiceNumber: inv.invoiceNumber,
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
            bankDetails: inv.bankDetailsSnapshotJson as any,
            notes: inv.notes,
            createdAt: inv.createdAt.toISOString(),
        }));

        const badge = formatBillingBadgeSummary({
            status: group.status,
            approvalStatus: group.approvalStatus,
            subscriptionStatus: group.subscriptionStatus,
            approvalDeadlineAt: group.approvalDeadlineAt,
            trialEndsAt: group.trialEndsAt,
            subscriptionEndsAt: group.subscriptionEndsAt,
            trialForfeited: group.trialForfeited,
            hasOverdueInvoice: invoices.some((i) => i.status === "OVERDUE"),
            hasPendingInvoice: invoices.some((i) => i.status === "ISSUED"),
        });

        return {
            allowed: true as const,
            badge,
            template,
            entity: {
                targetType: "GROUP" as const,
                id: group.id,
                name: group.name,
                subdomain: group.subdomain,
                campusCount: group.campuses.length,
                activeStudents,
                status: group.status,
                approvalStatus: group.approvalStatus,
                approvalDeadlineAt: group.approvalDeadlineAt?.toISOString() ?? null,
                approvedAt: group.approvedAt?.toISOString() ?? null,
                trialForfeited: group.trialForfeited,
                planTier: group.planTier,
                subscriptionStatus: group.subscriptionStatus,
                trialEndsAt: group.trialEndsAt?.toISOString() ?? null,
                subscriptionEndsAt: group.subscriptionEndsAt?.toISOString() ?? null,
                billingCycleLabel: group.billingCycleLabel,
                billingRatePerStudent: group.billingRatePerStudent ? Number(group.billingRatePerStudent) : null,
                billingCurrency: group.billingCurrency,
            },
            invoices,
        };
    }

    // Single-Campus FULL_ADMIN
    if (!input.schoolId) {
        return { allowed: false as const, badge: null, entity: null, invoices: [] };
    }

    const school = await prisma.school.findUnique({
        where: { id: input.schoolId },
        select: {
            id: true,
            name: true,
            subdomain: true,
            groupId: true,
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
        },
    });
    if (!school || school.groupId) {
        return { allowed: false as const, badge: null, entity: null, invoices: [] };
    }

    const [activeStudents, rawInvoices] = await Promise.all([
        prisma.studentProfile.count({
            where: { schoolId: school.id, status: "ACTIVE" },
        }),
        prisma.saaSInvoice.findMany({
            where: { schoolId: school.id },
            orderBy: { createdAt: "desc" },
            take: 30,
        }),
    ]);

    const invoices = rawInvoices.map((inv) => ({
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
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
        bankDetails: inv.bankDetailsSnapshotJson as any,
        notes: inv.notes,
        createdAt: inv.createdAt.toISOString(),
    }));

    const badge = formatBillingBadgeSummary({
        status: school.status,
        approvalStatus: school.approvalStatus,
        subscriptionStatus: school.subscriptionStatus,
        approvalDeadlineAt: school.approvalDeadlineAt,
        trialEndsAt: school.trialEndsAt,
        subscriptionEndsAt: school.subscriptionEndsAt,
        trialForfeited: school.trialForfeited,
        hasOverdueInvoice: invoices.some((i) => i.status === "OVERDUE"),
        hasPendingInvoice: invoices.some((i) => i.status === "ISSUED"),
    });

    return {
        allowed: true as const,
        badge,
        template,
        entity: {
            targetType: "SCHOOL" as const,
            id: school.id,
            name: school.name,
            subdomain: school.subdomain,
            campusCount: 1,
            activeStudents,
            status: school.status,
            approvalStatus: school.approvalStatus,
            approvalDeadlineAt: school.approvalDeadlineAt?.toISOString() ?? null,
            approvedAt: school.approvedAt?.toISOString() ?? null,
            trialForfeited: school.trialForfeited,
            planTier: school.planTier,
            subscriptionStatus: school.subscriptionStatus,
            trialEndsAt: school.trialEndsAt?.toISOString() ?? null,
            subscriptionEndsAt: school.subscriptionEndsAt?.toISOString() ?? null,
            billingCycleLabel: school.billingCycleLabel,
            billingRatePerStudent: school.billingRatePerStudent ? Number(school.billingRatePerStudent) : null,
            billingCurrency: school.billingCurrency,
        },
        invoices,
    };
}

