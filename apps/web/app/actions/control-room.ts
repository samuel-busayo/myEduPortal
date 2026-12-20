"use server";

import { recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";
import { revalidatePath, updateTag } from "next/cache";
import bcrypt from "bcryptjs";
import {
    sendSchoolSuspensionEmail,
    sendSchoolUnsuspendEmail,
    sendSchoolDeletionEmail,
    sendNewsletterEmail,
    sendDirectorWelcomeEmail
} from "@/lib/email";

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

        revalidatePath("/control-room/dashboard");
        revalidatePath("/control-room/analytics");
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

        revalidatePath("/control-room/dashboard");
        revalidatePath("/control-room/analytics");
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

        revalidatePath("/control-room/dashboard");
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

        // Safety: confirm the school actually exists before attempting delete
        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            select: { id: true, name: true, subdomain: true },
        });

        if (!school) {
            return { success: false, error: "School not found." };
        }

        // Single delete — Postgres ON DELETE CASCADE propagates to all child rows:
        //   Users > StudentProfiles, TeacherProfiles
        //   Classes > ClassArms, Subjects, Exams > Questions > Options
        //   ExamSubmissions > ExamAnswers
        //   AcademicSessions > AcademicTerms > Scores
        //   ENote, GradingSystem, ReportSettings, etc.

        // Get admin users before we delete them
        const adminUsers = await prisma.user.findMany({
            where: { schoolId, role: "ADMIN" }
        });

        await prisma.school.delete({ where: { id: schoolId } });

        await recordAuditLog({
            schoolId: null,
            actorUserId: actor.userId || null,
            actorName: actor.name,
            actorEmail: actor.email,
            actorRole: "SUPERADMIN",
            action: "SCHOOL_PURGE_HARD_DELETE",
            resourceType: "SCHOOL",
            resourceId: schoolId,
            metadata: {
                purgedSchoolName: school.name,
                subdomain: school.subdomain,
            },
        });
        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");

        console.log(`[control-room] PURGE: School "${school.name}" (${school.subdomain}) permanently deleted.`);

        // Notify admins of permanent deletion
        for (const admin of adminUsers) {
            await sendSchoolDeletionEmail({
                adminName: admin.name || "Administrator",
                adminEmail: admin.email,
                schoolName: school.name,
            });
        }

        revalidatePath("/control-room/dashboard");
        return { success: true, schoolName: school.name };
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
        revalidatePath("/control-room/dashboard");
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

        revalidatePath("/control-room/dashboard");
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

        revalidatePath("/control-room/dashboard");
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

        revalidatePath("/control-room/dashboard");
        return { success: true };
    } catch (error: unknown) {
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to resolve alerts.",
        };
    }
}

