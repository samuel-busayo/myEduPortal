"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getServerSession } from "next-auth/next";
import { requireServerAdminScope } from "@/lib/admin-server-auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

const COOLING_OFF_DAYS = 14;

export async function toggleRequireAdmin2FAAction(enabled: boolean) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return { success: false as const, error: "Unauthorized" };
        }
        const user = session.user as any;
        const role = String(user.role || "").toUpperCase();
        const headerStore = await headers();
        const meta = extractRequestMeta(headerStore);

        if (role === "DIRECTOR") {
            const dp = await prisma.directorProfile.findUnique({
                where: { userId: String(user.id) },
                select: { groupId: true },
            });
            if (!dp?.groupId) {
                return { success: false as const, error: "Director group scope missing." };
            }

            await prisma.$transaction([
                prisma.schoolGroup.update({
                    where: { id: dp.groupId },
                    data: { requireAdmin2FA: Boolean(enabled) },
                }),
                prisma.school.updateMany({
                    where: { groupId: dp.groupId, deletedAt: null },
                    data: { requireAdmin2FA: Boolean(enabled) },
                }),
            ]);

            await recordAuditLog({
                groupId: dp.groupId,
                actorUserId: String(user.id),
                actorName: String(user.name || "School Director"),
                actorEmail: user.email ? String(user.email) : null,
                actorRole: "DIRECTOR",
                action: "SECURITY_ADMIN_2FA_POLICY_UPDATE",
                resourceType: "SCHOOL_GROUP",
                resourceId: dp.groupId,
                ...meta,
                metadata: { requireAdmin2FA: Boolean(enabled) },
            });

            revalidatePath("/director/settings");
            return { success: true as const, requireAdmin2FA: Boolean(enabled) };
        }

        const adminCtx = await requireServerAdminScope(["FULL_ADMIN"]);
        const school = await prisma.school.findUnique({
            where: { id: adminCtx.schoolId },
            select: { id: true, groupId: true },
        });
        if (!school) {
            return { success: false as const, error: "School not found." };
        }
        if (school.groupId) {
            return {
                success: false as const,
                error: "Institution-wide 2FA policy is controlled by your School Director.",
            };
        }

        await prisma.school.update({
            where: { id: school.id },
            data: { requireAdmin2FA: Boolean(enabled) },
        });

        await recordAuditLog({
            schoolId: school.id,
            actorUserId: adminCtx.userId,
            actorName: adminCtx.userName,
            actorRole: adminCtx.role,
            action: "SECURITY_ADMIN_2FA_POLICY_UPDATE",
            resourceType: "SCHOOL",
            resourceId: school.id,
            ...meta,
            metadata: { requireAdmin2FA: Boolean(enabled) },
        });

        revalidatePath("/admin/settings");
        return { success: true as const, requireAdmin2FA: Boolean(enabled) };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to update 2FA enforcement policy.",
        };
    }
}

export async function requestSchoolOffboardingAction(input: {
    password: string;
    confirmationSubdomain: string;
    reason?: string;
}) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return { success: false as const, error: "Unauthorized" };
        }
        const u = session.user as any;
        const role = String(u.role || "").toUpperCase();
        const dbUser = await prisma.user.findUnique({
            where: { id: String(u.id) },
            select: { id: true, name: true, email: true, hashedPassword: true, role: true },
        });
        if (!dbUser || !(await bcrypt.compare(String(input.password || ""), dbUser.hashedPassword))) {
            return { success: false as const, error: "Password verification failed." };
        }

        const headerStore = await headers();
        const meta = extractRequestMeta(headerStore);
        const now = new Date();
        const scheduledFor = new Date(now.getTime() + COOLING_OFF_DAYS * 24 * 60 * 60 * 1000);
        const reason = String(input.reason || "").trim().slice(0, 500) || null;

        if (role === "DIRECTOR") {
            const dp = await prisma.directorProfile.findUnique({
                where: { userId: dbUser.id },
                include: { group: { select: { id: true, subdomain: true, name: true } } },
            });
            if (!dp?.group) {
                return { success: false as const, error: "Director group scope missing." };
            }
            if (
                input.confirmationSubdomain.trim().toLowerCase() !==
                dp.group.subdomain.toLowerCase()
            ) {
                return {
                    success: false as const,
                    error: `Type "${dp.group.subdomain}" exactly to confirm institutional deletion request.`,
                };
            }

            await prisma.$transaction([
                prisma.schoolGroup.update({
                    where: { id: dp.group.id },
                    data: {
                        deletionRequestedAt: now,
                        deletionScheduledFor: scheduledFor,
                        deletionReason: reason,
                        deletionRequestedById: dbUser.id,
                    },
                }),
                prisma.school.updateMany({
                    where: { groupId: dp.group.id, deletedAt: null },
                    data: {
                        deletionRequestedAt: now,
                        deletionScheduledFor: scheduledFor,
                        deletionReason: reason,
                        deletionRequestedById: dbUser.id,
                    },
                }),
            ]);

            await recordAuditLog({
                groupId: dp.group.id,
                actorUserId: dbUser.id,
                actorName: dbUser.name,
                actorEmail: dbUser.email,
                actorRole: "DIRECTOR",
                action: "SCHOOL_OFFBOARDING_REQUESTED",
                resourceType: "SCHOOL_GROUP",
                resourceId: dp.group.id,
                ...meta,
                metadata: { scheduledFor: scheduledFor.toISOString(), reason },
            });

            revalidatePath("/director/settings");
            return {
                success: true as const,
                scheduledFor: scheduledFor.toISOString(),
            };
        }

        const adminCtx = await requireServerAdminScope(["FULL_ADMIN"]);
        const school = await prisma.school.findUnique({
            where: { id: adminCtx.schoolId },
            select: { id: true, subdomain: true, groupId: true },
        });
        if (!school) {
            return { success: false as const, error: "School not found." };
        }
        if (school.groupId) {
            return {
                success: false as const,
                error: "Multi-campus offboarding requests must be initiated by the School Director.",
            };
        }
        if (input.confirmationSubdomain.trim().toLowerCase() !== school.subdomain.toLowerCase()) {
            return {
                success: false as const,
                error: `Type "${school.subdomain}" exactly to confirm school deletion request.`,
            };
        }

        await prisma.school.update({
            where: { id: school.id },
            data: {
                deletionRequestedAt: now,
                deletionScheduledFor: scheduledFor,
                deletionReason: reason,
                deletionRequestedById: dbUser.id,
            },
        });

        await recordAuditLog({
            schoolId: school.id,
            actorUserId: dbUser.id,
            actorName: dbUser.name,
            actorEmail: dbUser.email,
            actorRole: adminCtx.role,
            action: "SCHOOL_OFFBOARDING_REQUESTED",
            resourceType: "SCHOOL",
            resourceId: school.id,
            ...meta,
            metadata: { scheduledFor: scheduledFor.toISOString(), reason },
        });

        revalidatePath("/admin/settings");
        return {
            success: true as const,
            scheduledFor: scheduledFor.toISOString(),
        };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to request offboarding.",
        };
    }
}

export async function cancelSchoolOffboardingAction() {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return { success: false as const, error: "Unauthorized" };
        }
        const u = session.user as any;
        const role = String(u.role || "").toUpperCase();
        const headerStore = await headers();
        const meta = extractRequestMeta(headerStore);

        if (role === "DIRECTOR") {
            const dp = await prisma.directorProfile.findUnique({
                where: { userId: String(u.id) },
                select: { groupId: true },
            });
            if (!dp?.groupId) {
                return { success: false as const, error: "Director group scope missing." };
            }

            await prisma.$transaction([
                prisma.schoolGroup.update({
                    where: { id: dp.groupId },
                    data: {
                        deletionRequestedAt: null,
                        deletionScheduledFor: null,
                        deletionReason: null,
                        deletionRequestedById: null,
                    },
                }),
                prisma.school.updateMany({
                    where: { groupId: dp.groupId },
                    data: {
                        deletionRequestedAt: null,
                        deletionScheduledFor: null,
                        deletionReason: null,
                        deletionRequestedById: null,
                    },
                }),
            ]);

            await recordAuditLog({
                groupId: dp.groupId,
                actorUserId: String(u.id),
                actorName: String(u.name || "Director"),
                actorRole: "DIRECTOR",
                action: "SCHOOL_OFFBOARDING_CANCELLED",
                resourceType: "SCHOOL_GROUP",
                resourceId: dp.groupId,
                ...meta,
            });

            revalidatePath("/director/settings");
            return { success: true as const };
        }

        const adminCtx = await requireServerAdminScope(["FULL_ADMIN"]);
        const school = await prisma.school.findUnique({
            where: { id: adminCtx.schoolId },
            select: { id: true, groupId: true },
        });
        if (!school || school.groupId) {
            return { success: false as const, error: "Unauthorized for multi-campus campus." };
        }

        await prisma.school.update({
            where: { id: school.id },
            data: {
                deletionRequestedAt: null,
                deletionScheduledFor: null,
                deletionReason: null,
                deletionRequestedById: null,
            },
        });

        await recordAuditLog({
            schoolId: school.id,
            actorUserId: adminCtx.userId,
            actorName: adminCtx.userName,
            actorRole: adminCtx.role,
            action: "SCHOOL_OFFBOARDING_CANCELLED",
            resourceType: "SCHOOL",
            resourceId: school.id,
            ...meta,
        });

        revalidatePath("/admin/settings");
        return { success: true as const };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to cancel deletion request.",
        };
    }
}

