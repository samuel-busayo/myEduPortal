"use server";

import { recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";
import { purgeTenantWithStorage } from "@/lib/tenant-purge";
import { revalidatePath, updateTag } from "next/cache";
import bcrypt from "bcryptjs";
import {
    sendSchoolSuspensionEmail,
    sendSchoolUnsuspendEmail,
    sendSchoolDeletionEmail,
    sendNewsletterEmail,
    sendDirectorWelcomeEmail,
    sendBreachNotificationEmail,
} from "@/lib/email";
import { BreachNoticeInput, validateBreachNoticeInput } from "@/lib/breach-notice";
import { purgeOrphanedStoredAssets } from "@/lib/control-room-diagnostics";
import {
    approveOnboardingTenant,
    declineSaaSPaymentProof,
    issueSaaSInvoice,
    markSaaSInvoicePaid,
    runBillingAndApprovalLifecycleSweep,
} from "@/lib/saas-billing-server";

async function checkSuperAdmin() {
    const session = await getCachedSession();
    if (!session || !session.user || (session.user as any).role !== "SUPERADMIN") {
        throw new Error("Unauthorized");
    }
    const user = session.user as any;
    return {
        userId: String(user.id || ""),
        name: user.name ? String(user.name) : "SuperAdmin",
        email: user.email ? String(user.email) : null,
    };
}

function revalidateControlRoomPaths() {
    revalidatePath("/dashboard");
    revalidatePath("/analytics");
    revalidatePath("/health");
    revalidatePath("/storage");
    revalidatePath("/security");
    revalidatePath("/billing");
    revalidatePath("/control-room/dashboard");
    revalidatePath("/control-room/analytics");
    revalidatePath("/control-room/health");
    revalidatePath("/control-room/storage");
    revalidatePath("/control-room/security");
    revalidatePath("/control-room/billing");
}

async function collectSchoolNotificationRecipients(school: {
    id: string;
    name: string;
    email?: string | null;
    groupId?: string | null;
    group?: { email?: string | null } | null;
    users: Array<{ name: string | null; email: string }>;
}): Promise<Array<{ name: string; email: string }>> {
    const recipientMap = new Map<string, { name: string; email: string }>();

    const addRecipient = (email: string | null | undefined, name: string | null | undefined) => {
        const cleanEmail = email?.trim();
        if (!cleanEmail || !cleanEmail.includes("@")) return;
        const key = cleanEmail.toLowerCase();
        if (!recipientMap.has(key)) {
            recipientMap.set(key, {
                email: cleanEmail,
                name: name?.trim() || "Administrator",
            });
        }
    };

    for (const admin of school.users) {
        addRecipient(admin.email, admin.name || "Administrator");
    }

    if (school.groupId) {
        const directors = await prisma.user.findMany({
            where: {
                role: "DIRECTOR",
                directorProfile: { groupId: school.groupId },
            },
            select: { name: true, email: true },
        });
        for (const director of directors) {
            addRecipient(director.email, director.name || "School Director");
        }
        addRecipient(school.group?.email, `${school.name} Director`);
    }

    addRecipient(school.email, `${school.name} Administration`);

    return Array.from(recipientMap.values());
}

export async function suspendSchool(schoolId: string, reason: string) {
    try {
        await checkSuperAdmin();

        const cleanReason = reason?.trim();
        if (!cleanReason) {
            return { success: false, error: "Please provide a suspension reason." };
        }

        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            select: {
                id: true,
                name: true,
                email: true,
                campusName: true,
                groupId: true,
                group: { select: { email: true } },
                users: {
                    where: { role: "ADMIN" },
                    select: { name: true, email: true },
                },
            },
        });

        if (!school) return { success: false, error: "School not found" };

        await prisma.school.update({
            where: { id: schoolId },
            data: {
                status: "SUSPENDED",
                suspensionReason: cleanReason,
                suspensionCount: { increment: 1 }
            }
        });

        updateTag("tenant-branding");

        const recipients = await collectSchoolNotificationRecipients(school);
        const deliveryResults = await Promise.allSettled(
            recipients.map((recipient) =>
                sendSchoolSuspensionEmail({
                    adminName: recipient.name,
                    adminEmail: recipient.email,
                    schoolName: school.name,
                    campusName: school.campusName,
                    reason: cleanReason,
                })
            )
        );

        let emailedCount = 0;
        let failedEmailCount = 0;
        for (const result of deliveryResults) {
            if (result.status === "fulfilled" && result.value?.ok) {
                emailedCount += 1;
            } else {
                failedEmailCount += 1;
            }
        }

        revalidateControlRoomPaths();
        return {
            success: true,
            emailedCount,
            failedEmailCount,
            totalRecipients: recipients.length,
        };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function unsuspendSchool(schoolId: string) {
    try {
        await checkSuperAdmin();

        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            select: {
                id: true,
                name: true,
                email: true,
                subdomain: true,
                campusName: true,
                groupId: true,
                group: { select: { subdomain: true, email: true } },
                users: {
                    where: { role: "ADMIN" },
                    select: { name: true, email: true },
                },
            },
        });

        if (!school) return { success: false, error: "School not found" };

        await prisma.school.update({
            where: { id: schoolId },
            data: {
                status: "ACTIVE",
                suspensionReason: null,
            }
        });

        updateTag("tenant-branding");

        const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
        const effectiveSubdomain = school.subdomain || school.group?.subdomain || "";
        const loginUrl = effectiveSubdomain
            ? `https://${effectiveSubdomain}.${ROOT_DOMAIN}/login`
            : `https://${ROOT_DOMAIN}`;

        const recipients = await collectSchoolNotificationRecipients(school);
        const deliveryResults = await Promise.allSettled(
            recipients.map((recipient) =>
                sendSchoolUnsuspendEmail({
                    adminName: recipient.name,
                    adminEmail: recipient.email,
                    schoolName: school.name,
                    campusName: school.campusName,
                    loginUrl,
                })
            )
        );

        let emailedCount = 0;
        let failedEmailCount = 0;
        for (const result of deliveryResults) {
            if (result.status === "fulfilled" && result.value?.ok) {
                emailedCount += 1;
            } else {
                failedEmailCount += 1;
            }
        }

        revalidateControlRoomPaths();
        return {
            success: true,
            emailedCount,
            failedEmailCount,
            totalRecipients: recipients.length,
        };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function softDeleteSchool(schoolId: string) {
    try {
        const actor = await checkSuperAdmin();

        await prisma.school.update({
            where: { id: schoolId },
            data: {
                status: "DELETED",
                deletedAt: new Date(),
            }
        });

        await recordAuditLog({
            schoolId,
            actorUserId: actor.userId || null,
            actorName: actor.name,
            actorEmail: actor.email,
            actorRole: "SUPERADMIN",
            action: "SCHOOL_SOFT_DELETE",
            resourceType: "SCHOOL",
            resourceId: schoolId,
        });

        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");

        revalidateControlRoomPaths();
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

/**
 * PERMANENT HARD DELETE — irreversible.
 *
 * Deletes the school record and ALL child data (students, teachers, classes,
 * exams, submissions, scores, etc.) via Postgres CASCADE.
 *
 * Strictly scoped: only the record with `id === schoolId` is affected.
 * No other school's data is ever touched.
 */
export async function purgeSchool(schoolId: string) {
    try {
        const actor = await checkSuperAdmin();

        const res = await purgeTenantWithStorage({
            schoolId,
            actor,
        });

        if (!res.ok) {
            return { success: false, error: res.error };
        }

        console.log(
            `[control-room] PURGE: School "${res.schoolName}" (${res.subdomain}) permanently deleted (${res.storageStats.deletedSupabaseFiles} Supabase, ${res.storageStats.deletedBlobFiles} Blob, ${res.storageStats.deletedStoredAssets} StoredAsset).`
        );

        revalidateControlRoomPaths();
        return {
            success: true,
            schoolName: res.schoolName,
            storageStats: res.storageStats,
        };
    } catch (error: any) {
        console.error("[control-room] PURGE ERROR:", error);
        return { success: false, error: error.message };
    }
}

export async function sendBulkEmail(subject: string, htmlContent: string, audience: "ALL" | "ACTIVE" | "SUSPENDED") {
    try {
        await checkSuperAdmin();

        // 1. Determine which schools to target based on audience
        const schoolFilter: any = {};
        if (audience === "ACTIVE") {
            schoolFilter.status = "ACTIVE";
        } else if (audience === "SUSPENDED") {
            schoolFilter.status = "SUSPENDED";
        }

        // 2. Query all admins belonging to those schools
        const admins = await prisma.user.findMany({
            where: {
                role: "ADMIN",
                school: schoolFilter
            },
            select: {
                email: true,
                name: true,
                school: {
                    select: { name: true }
                }
            }
        });

        if (admins.length === 0) {
            return { success: false, error: "No school administrators found matching this audience." };
        }

        // 3. Dispatch emails
        const emailPromises = admins.map(admin =>
            sendNewsletterEmail({
                recipientEmail: admin.email,
                recipientName: admin.name || "Administrator",
                subject,
                htmlContent
            })
        );

        await Promise.allSettled(emailPromises);

        return { success: true, count: admins.length };
    } catch (error: any) {
        console.error("[control-room] BULK EMAIL ERROR:", error);
        return { success: false, error: error.message };
    }
}

/**
 * Upgrade an existing single-campus school into a Multi-Campus institution group.
 * Strictly restricted to SuperAdmin.
 */
export async function upgradeSchoolToMultiCampus(data: {
    schoolId: string;
    directorName: string;
    directorEmail: string;
    directorPassword: string;
    maxCampuses?: number;
    mainCampusName?: string;
}) {
    try {
        await checkSuperAdmin();

        const { schoolId, directorName, directorEmail, directorPassword, maxCampuses, mainCampusName } = data;

        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            include: { group: true }
        });

        if (!school) {
            return { success: false, error: "School not found." };
        }

        if (school.groupId) {
            return { success: false, error: "This school is already upgraded and belongs to a multi-campus group." };
        }

        const cleanEmail = directorEmail.trim().toLowerCase();
        const existingUser = await prisma.user.findUnique({
            where: { email: cleanEmail }
        });

        if (existingUser) {
            return { success: false, error: "The Director email provided is already registered on the platform." };
        }

        const subdomain = school.subdomain || school.name.toLowerCase().replace(/[^a-z0-9]/g, "");
        const hashedPassword = await bcrypt.hash(directorPassword.trim(), 12);
        const quota = maxCampuses && maxCampuses > 0 ? maxCampuses : 3;
        const initialCampusName = mainCampusName?.trim() || "Main Campus";

        // Transactional migration:
        // 1. Create SchoolGroup taking over the subdomain & branding
        // 2. Repurpose existing School row as Campus 1 (groupId linked, campusName set, internal campus subdomain)
        // 3. Create DIRECTOR User + DirectorProfile
        const group = await prisma.$transaction(async (tx) => {
            const campusSlug = `${subdomain}-campus1`;

            // First update school subdomain to avoid collision with new group subdomain
            await tx.school.update({
                where: { id: school.id },
                data: { subdomain: campusSlug }
            });

            const newGroup = await tx.schoolGroup.create({
                data: {
                    name: school.name,
                    subdomain: subdomain,
                    logoUrl: school.logoUrl,
                    themePrimary: school.themePrimary,
                    themeSecondary: school.themeSecondary,
                    maxCampuses: quota,
                    status: school.status
                }
            });

            await tx.school.update({
                where: { id: school.id },
                data: {
                    groupId: newGroup.id,
                    campusName: initialCampusName
                }
            });

            const directorUser = await tx.user.create({
                data: {
                    name: directorName.trim(),
                    email: cleanEmail,
                    hashedPassword,
                    encryptedPassword: null,
                    role: "DIRECTOR",
                    schoolId: null
                }
            });

            await tx.directorProfile.create({
                data: {
                    userId: directorUser.id,
                    groupId: newGroup.id
                }
            });

            return newGroup;
        });

        const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
        const loginUrl = `https://${subdomain}.${ROOT_DOMAIN}/login`;

        // Send Director Welcome Email
        try {
            await sendDirectorWelcomeEmail({
                directorName: directorName.trim(),
                directorEmail: cleanEmail,
                institutionName: school.name,
                subdomain,
                loginUrl
            });
        } catch (mailErr) {
            console.error("[control-room] Failed to dispatch director welcome email:", mailErr);
        }

        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");
        revalidateControlRoomPaths();
        return { success: true, groupId: group.id };
    } catch (error: any) {
        console.error("[control-room] UPGRADE ERROR:", error);
        return { success: false, error: error.message || "Failed to upgrade school to multi-campus." };
    }
}

/**
 * Update campus quota for a SchoolGroup
 */
export async function updateGroupQuota(groupId: string, newMaxCampuses: number) {
    try {
        await checkSuperAdmin();

        if (newMaxCampuses < 1) {
            return { success: false, error: "Campus quota must be at least 1." };
        }

        await prisma.schoolGroup.update({
            where: { id: groupId },
            data: { maxCampuses: newMaxCampuses }
        });

        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");

        revalidateControlRoomPaths();
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function resolveSystemAlert(alertId: string) {
    try {
        await checkSuperAdmin();
        const session = await getCachedSession();
        const resolvedBy =
            session?.user?.email || session?.user?.name || "SuperAdmin";

        await prisma.systemAlert.update({
            where: { id: alertId },
            data: {
                status: "RESOLVED",
                resolvedAt: new Date(),
                resolvedBy,
            },
        });

        revalidateControlRoomPaths();
        return { success: true };
    } catch (error: unknown) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to resolve alert.",
        };
    }
}

export async function resolveAllSystemAlerts() {
    try {
        await checkSuperAdmin();
        const session = await getCachedSession();
        const resolvedBy =
            session?.user?.email || session?.user?.name || "SuperAdmin";

        await prisma.systemAlert.updateMany({
            where: { status: "OPEN" },
            data: {
                status: "RESOLVED",
                resolvedAt: new Date(),
                resolvedBy,
            },
        });

        revalidateControlRoomPaths();
        return { success: true };
    } catch (error: unknown) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to resolve alerts.",
        };
    }
}

/**
 * Control Room 72-Hour NDPA Breach Notification Dispatcher.
 * Alerts affected School Directors & Campus Administrators promptly so Data Controllers
 * can meet the statutory 72-hour Nigeria Data Protection Commission (NDPC) window.
 */
export async function dispatchBreachNoticeAction(input: BreachNoticeInput) {
    try {
        const actor = await checkSuperAdmin();

        const validation = validateBreachNoticeInput(input);
        if (!validation.ok) {
            return { success: false as const, error: validation.error };
        }

        const { discoveredAtDate, ndpcDeadlineAt, affectedDataTypes } = validation;
        const cleanTitle = input.title.trim();
        const cleanSummary = input.summary.trim();
        const cleanActions = input.recommendedActions.trim();

        const targetSchools = await prisma.school.findMany({
            where:
                input.targetScope === "ALL_ACTIVE"
                    ? { deletedAt: null }
                    : { id: { in: input.selectedSchoolIds || [] }, deletedAt: null },
            select: {
                id: true,
                name: true,
                email: true,
                campusName: true,
                groupId: true,
                group: { select: { email: true } },
                users: {
                    where: { role: "ADMIN" },
                    select: { name: true, email: true },
                },
            },
        });

        if (targetSchools.length === 0) {
            return {
                success: false as const,
                error: "No active or registered school records matched the selected scope.",
            };
        }

        // Deduplicate by email while aggregating affected school names for each Controller contact
        const controllerTargets = new Map<
            string,
            { email: string; name: string; schoolNames: Set<string> }
        >();

        for (const school of targetSchools) {
            const label = school.campusName
                ? `${school.name} (${school.campusName})`
                : school.name;
            const contacts = await collectSchoolNotificationRecipients(school);
            for (const c of contacts) {
                const key = c.email.toLowerCase();
                const entry = controllerTargets.get(key) ?? {
                    email: c.email,
                    name: c.name,
                    schoolNames: new Set<string>(),
                };
                entry.schoolNames.add(label);
                controllerTargets.set(key, entry);
            }
        }

        const recipientList = Array.from(controllerTargets.values());
        if (recipientList.length === 0) {
            return {
                success: false as const,
                error: "No verified Director, Admin, or institutional email addresses were found for those schools.",
            };
        }

        const discoveredAtIso = discoveredAtDate.toISOString();
        const ndpcDeadlineIso = ndpcDeadlineAt.toISOString();

        const deliveries = await Promise.allSettled(
            recipientList.map((target) =>
                sendBreachNotificationEmail({
                    recipientName: target.name,
                    recipientEmail: target.email,
                    schoolNames: Array.from(target.schoolNames),
                    severity: input.severity,
                    title: cleanTitle,
                    summary: cleanSummary,
                    affectedDataTypes,
                    recommendedActions: cleanActions,
                    discoveredAtIso,
                    ndpcDeadlineIso,
                })
            )
        );

        let sentCount = 0;
        let failedCount = 0;
        for (const d of deliveries) {
            if (d.status === "fulfilled" && d.value.ok) {
                sentCount += 1;
            } else {
                failedCount += 1;
            }
        }

        const notice = await (prisma as any).securityIncidentNotice.create({
            data: {
                severity: input.severity,
                title: cleanTitle,
                summary: cleanSummary,
                affectedDataTypes,
                recommendedActions: cleanActions,
                targetScope: input.targetScope,
                targetSchoolIds: targetSchools.map((s) => s.id),
                recipientCount: sentCount,
                failedCount,
                discoveredAt: discoveredAtDate,
                ndpcDeadlineAt,
                sentByUserId: actor.userId || null,
                sentByEmail: actor.email || null,
            },
        });

        await recordAuditLog({
            actorUserId: actor.userId || null,
            actorName: actor.name,
            actorEmail: actor.email,
            actorRole: "SUPERADMIN",
            action: "BREACH_NOTIFICATION_SENT",
            resourceType: "SECURITY_INCIDENT_NOTICE",
            resourceId: notice.id,
            metadata: {
                severity: input.severity,
                targetScope: input.targetScope,
                schoolCount: targetSchools.length,
                totalControllerContacts: recipientList.length,
                sentCount,
                failedCount,
                ndpcDeadlineAt: ndpcDeadlineIso,
            },
        });

        revalidateControlRoomPaths();
        return {
            success: true as const,
            noticeId: notice.id as string,
            totalTargets: recipientList.length,
            sentCount,
            failedCount,
            schoolCount: targetSchools.length,
            ndpcDeadlineAt: ndpcDeadlineIso,
        };
    } catch (error: any) {
        console.error("[control-room] BREACH NOTICE ERROR:", error);
        return {
            success: false as const,
            error: error?.message || "Failed to dispatch 72-hour breach notice.",
        };
    }
}

export async function purgeOrphanStoredAssetsAction() {
    try {
        const actor = await checkSuperAdmin();
        const res = await purgeOrphanedStoredAssets(actor);
        revalidateControlRoomPaths();
        return {
            success: true as const,
            deletedCount: res.deletedCount,
            freedBytes: res.freedBytes,
        };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to purge orphaned assets.",
        };
    }
}

export async function approveOnboardingAction(input: {
    targetType: "SCHOOL" | "GROUP";
    targetId: string;
    grantTrial?: boolean;
}) {
    try {
        const actor = await checkSuperAdmin();
        const res = await approveOnboardingTenant({
            targetType: input.targetType,
            targetId: input.targetId,
            grantTrial: input.grantTrial !== false,
            superAdmin: actor,
        });
        revalidateControlRoomPaths();
        revalidatePath("/director/subscription");
        revalidatePath("/admin/subscription");
        return { success: true as const, schoolName: res.schoolName };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to approve onboarding.",
        };
    }
}

export async function forfeitAndSuspendOnboardingAction(input: {
    targetType: "SCHOOL" | "GROUP";
    targetId: string;
    reason?: string;
}) {
    try {
        const actor = await checkSuperAdmin();
        const cleanReason =
            input.reason?.trim() ||
            "Onboarding approval declined or verification window closed. Free trial forfeited.";
        const now = new Date();

        if (input.targetType === "GROUP") {
            const grp = await prisma.schoolGroup.findUnique({
                where: { id: input.targetId },
                select: { id: true, name: true },
            });
            if (!grp) return { success: false as const, error: "Institution not found." };

            await prisma.$transaction([
                prisma.schoolGroup.update({
                    where: { id: grp.id },
                    data: {
                        approvalStatus: "EXPIRED_SUSPENDED",
                        status: "SUSPENDED",
                        subscriptionStatus: "SUSPENDED",
                        trialForfeited: true,
                        trialEndsAt: null,
                        suspensionReason: cleanReason,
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
                        suspensionReason: cleanReason,
                    },
                }),
                prisma.systemAlert.updateMany({
                    where: { category: "ONBOARDING_APPROVAL", status: "OPEN", schoolName: grp.name },
                    data: { status: "RESOLVED", resolvedAt: now, resolvedBy: actor.email || actor.name },
                }),
            ]);

            await recordAuditLog({
                groupId: grp.id,
                actorUserId: actor.userId,
                actorName: actor.name,
                actorEmail: actor.email,
                actorRole: "SUPERADMIN",
                action: "ONBOARDING_FORFEITED_SUSPENDED",
                resourceType: "SCHOOL_GROUP",
                resourceId: grp.id,
                metadata: { reason: cleanReason },
            });
        } else {
            const sch = await prisma.school.findUnique({
                where: { id: input.targetId },
                select: { id: true, name: true },
            });
            if (!sch) return { success: false as const, error: "School not found." };

            await prisma.$transaction([
                prisma.school.update({
                    where: { id: sch.id },
                    data: {
                        approvalStatus: "EXPIRED_SUSPENDED",
                        status: "SUSPENDED",
                        subscriptionStatus: "SUSPENDED",
                        trialForfeited: true,
                        trialEndsAt: null,
                        suspensionReason: cleanReason,
                    },
                }),
                prisma.systemAlert.updateMany({
                    where: { category: "ONBOARDING_APPROVAL", status: "OPEN", schoolId: sch.id },
                    data: { status: "RESOLVED", resolvedAt: now, resolvedBy: actor.email || actor.name },
                }),
            ]);

            await recordAuditLog({
                schoolId: sch.id,
                actorUserId: actor.userId,
                actorName: actor.name,
                actorEmail: actor.email,
                actorRole: "SUPERADMIN",
                action: "ONBOARDING_FORFEITED_SUSPENDED",
                resourceType: "SCHOOL",
                resourceId: sch.id,
                metadata: { reason: cleanReason },
            });
        }

        updateTag("tenant-branding");
        revalidateControlRoomPaths();
        return { success: true as const };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to suspend onboarding.",
        };
    }
}

export async function saveInvoiceTemplateAction(input: {
    companyName: string;
    companyEmail: string;
    companyAddress?: string;
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    defaultCurrency: string;
    defaultRatePerStudent: number;
    defaultDurationDays: number;
    defaultPaymentTermsDays: number;
    invoiceFooterNote?: string;
}) {
    try {
        const actor = await checkSuperAdmin();
        const saved = await prisma.saaSInvoiceTemplate.upsert({
            where: { id: "default" },
            update: {
                companyName: input.companyName.trim() || "GenAlpha EdTech Solution LTD",
                companyEmail: input.companyEmail.trim() || "genalphaedtechltd@gmail.com",
                companyAddress: input.companyAddress?.trim() || null,
                bankName: input.bankName?.trim() || null,
                accountName: input.accountName?.trim() || null,
                accountNumber: input.accountNumber?.trim() || null,
                defaultCurrency: input.defaultCurrency.trim().toUpperCase() || "NGN",
                defaultRatePerStudent: Math.max(0, Number(input.defaultRatePerStudent) || 0),
                defaultDurationDays: Math.max(1, Math.min(730, Math.floor(Number(input.defaultDurationDays) || 90))),
                defaultPaymentTermsDays: Math.max(1, Math.min(180, Math.floor(Number(input.defaultPaymentTermsDays) || 14))),
                invoiceFooterNote: input.invoiceFooterNote?.trim() || null,
                updatedByUserId: actor.userId,
            },
            create: {
                id: "default",
                companyName: input.companyName.trim() || "GenAlpha EdTech Solution LTD",
                companyEmail: input.companyEmail.trim() || "genalphaedtechltd@gmail.com",
                companyAddress: input.companyAddress?.trim() || null,
                bankName: input.bankName?.trim() || null,
                accountName: input.accountName?.trim() || null,
                accountNumber: input.accountNumber?.trim() || null,
                defaultCurrency: input.defaultCurrency.trim().toUpperCase() || "NGN",
                defaultRatePerStudent: Math.max(0, Number(input.defaultRatePerStudent) || 0),
                defaultDurationDays: Math.max(1, Math.min(730, Math.floor(Number(input.defaultDurationDays) || 90))),
                defaultPaymentTermsDays: Math.max(1, Math.min(180, Math.floor(Number(input.defaultPaymentTermsDays) || 14))),
                invoiceFooterNote: input.invoiceFooterNote?.trim() || null,
                updatedByUserId: actor.userId,
            },
        });
        revalidateControlRoomPaths();
        return { success: true as const, template: { ...saved, defaultRatePerStudent: Number(saved.defaultRatePerStudent) } };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to save invoice template.",
        };
    }
}

export async function issueSaaSInvoiceAction(input: {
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
}) {
    try {
        const actor = await checkSuperAdmin();
        const created = await issueSaaSInvoice({ ...input, superAdmin: actor });
        revalidateControlRoomPaths();
        revalidatePath("/director/subscription");
        revalidatePath("/admin/subscription");
        return { success: true as const, invoiceNumber: created.invoiceNumber };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to issue invoice.",
        };
    }
}

export async function markSaaSInvoicePaidAction(input: {
    invoiceId: string;
    paymentReference?: string;
}) {
    try {
        const actor = await checkSuperAdmin();
        await markSaaSInvoicePaid({
            invoiceId: input.invoiceId,
            paymentReference: input.paymentReference,
            superAdmin: actor,
        });
        revalidateControlRoomPaths();
        revalidatePath("/director/subscription");
        revalidatePath("/admin/subscription");
        return { success: true as const };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to confirm payment.",
        };
    }
}

export async function declineSaaSPaymentProofAction(input: {
    invoiceId: string;
    reason: string;
}) {
    try {
        const actor = await checkSuperAdmin();
        await declineSaaSPaymentProof({
            invoiceId: input.invoiceId,
            reason: input.reason,
            superAdmin: actor,
        });
        revalidateControlRoomPaths();
        revalidatePath("/director/subscription");
        revalidatePath("/admin/subscription");
        return { success: true as const };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to decline payment receipt.",
        };
    }
}

export async function voidSaaSInvoiceAction(invoiceId: string) {
    try {
        const actor = await checkSuperAdmin();
        const inv = await prisma.saaSInvoice.update({
            where: { id: invoiceId },
            data: { status: "VOID" },
            select: { id: true, invoiceNumber: true, schoolId: true, groupId: true },
        });
        await recordAuditLog({
            schoolId: inv.schoolId,
            groupId: inv.groupId,
            actorUserId: actor.userId,
            actorName: actor.name,
            actorEmail: actor.email,
            actorRole: "SUPERADMIN",
            action: "SAAS_INVOICE_VOIDED",
            resourceType: "SAAS_INVOICE",
            resourceId: inv.id,
            metadata: { invoiceNumber: inv.invoiceNumber },
        });
        revalidateControlRoomPaths();
        return { success: true as const };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to void invoice.",
        };
    }
}

export async function runBillingLifecycleSweepAction() {
    try {
        await checkSuperAdmin();
        const res = await runBillingAndApprovalLifecycleSweep();
        revalidateControlRoomPaths();
        return { success: true as const, ...res };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Lifecycle sweep failed.",
        };
    }
}

