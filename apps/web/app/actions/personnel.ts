"use server";

import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth/next";
import { normalizeAdminPermissions } from "@/lib/admin-rbac";
import { recordAuditLog } from "@/lib/audit-log";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import {
    ALLOWED_OFFLINE_AUTH_DAYS,
    executePersonnelLifecycleAction,
    getPersonnelTerminationImpact,
    type PersonnelActor,
    type PersonnelLifecycleMode,
} from "@/lib/personnel-lifecycle";
import { assertActiveServerUserSession } from "@/lib/server-session";

async function resolvePersonnelActorContext(): Promise<{
    actor: PersonnelActor;
    schoolId: string | null;
    groupId: string | null;
}> {
    const session = await getServerSession(authOptions);
    const user = session?.user as
        | {
              id?: string;
              name?: string;
              email?: string;
              role?: string;
              schoolId?: string | null;
              groupId?: string | null;
              tv?: number;
          }
        | undefined;

    if (!user?.id || !user.role) {
        throw new Error("Unauthorized");
    }

    const roleUpper = String(user.role).toUpperCase();
    if (!["ADMIN", "DIRECTOR", "SUPERADMIN"].includes(roleUpper)) {
        throw new Error("Forbidden: Only Administrators or Directors may manage personnel access.");
    }

    if (roleUpper !== "SUPERADMIN") {
        await assertActiveServerUserSession(user.id, user.tv);
    }

    if (roleUpper === "DIRECTOR") {
        const dp = await db.directorProfile.findUnique({
            where: { userId: user.id },
            select: { groupId: true },
        });
        if (!dp?.groupId) throw new Error("Director institution scope missing.");
        return {
            actor: {
                userId: user.id,
                name: user.name || "School Director",
                email: user.email || null,
                role: "DIRECTOR",
                permissions: ["FULL_ADMIN"],
            },
            schoolId: null,
            groupId: dp.groupId,
        };
    }

    if (roleUpper === "ADMIN") {
        if (!user.schoolId) throw new Error("No campus bound to administrator session.");
        const adminProfile = await db.adminProfile.findUnique({
            where: { userId: user.id },
            select: { isApproved: true, permissionScope: true, permissions: true },
        });
        if (adminProfile && adminProfile.isApproved === false) {
            throw new Error("Your administrator account is awaiting School Director approval.");
        }
        const permissions = normalizeAdminPermissions(
            adminProfile?.permissions,
            adminProfile?.permissionScope
        );
        return {
            actor: {
                userId: user.id,
                name: user.name || "Administrator",
                email: user.email || null,
                role: "ADMIN",
                permissions,
            },
            schoolId: user.schoolId,
            groupId: null,
        };
    }

    return {
        actor: {
            userId: user.id,
            name: user.name || "SuperAdmin",
            email: user.email || null,
            role: "SUPERADMIN",
            permissions: ["FULL_ADMIN"],
        },
        schoolId: user.schoolId || null,
        groupId: user.groupId || null,
    };
}

function revalidatePersonnelPaths() {
    revalidatePath("/admin");
    revalidatePath("/admin/teachers");
    revalidatePath("/admin/administrators");
    revalidatePath("/admin/academics");
    revalidatePath("/admin/settings");
    revalidatePath("/admin/lesson-notes");
    revalidatePath("/admin/curriculum");
    revalidatePath("/director");
    revalidatePath("/director/teachers");
    revalidatePath("/director/administrators");
    revalidatePath("/director/approvals");
    revalidatePath("/director/settings");
    revalidatePath("/director/audit-logs");
}

export async function getPersonnelImpactAction(targetUserId: string) {
    try {
        const ctx = await resolvePersonnelActorContext();
        const res = await getPersonnelTerminationImpact({
            actor: ctx.actor,
            targetUserId,
            schoolId: ctx.schoolId,
            groupId: ctx.groupId,
        });
        if (!res.ok) {
            return { success: false as const, error: res.error };
        }
        return { success: true as const, impact: res.impact };
    } catch (err: any) {
        return {
            success: false as const,
            error: err?.message || "Failed to inspect personnel handover impact.",
        };
    }
}

export async function performPersonnelLifecycleAction(input: {
    targetUserId: string;
    mode: PersonnelLifecycleMode;
    category?: string | null;
    reason?: string | null;
    suspendedUntilIso?: string | null;
    replacementSubjectTeacherId?: string | null;
    replacementClassTeacherId?: string | null;
    replacementHodTeacherId?: string | null;
    handoverNotes?: string | null;
}) {
    try {
        const ctx = await resolvePersonnelActorContext();
        const suspendedUntil = input.suspendedUntilIso
            ? new Date(input.suspendedUntilIso)
            : null;
        if (suspendedUntil && Number.isNaN(suspendedUntil.getTime())) {
            return { success: false as const, error: "Invalid suspension expiry date." };
        }

        const res = await executePersonnelLifecycleAction({
            actor: ctx.actor,
            targetUserId: input.targetUserId,
            schoolId: ctx.schoolId,
            groupId: ctx.groupId,
            mode: input.mode,
            category: input.category,
            reason: input.reason,
            suspendedUntil,
            replacementSubjectTeacherId: input.replacementSubjectTeacherId,
            replacementClassTeacherId: input.replacementClassTeacherId,
            replacementHodTeacherId: input.replacementHodTeacherId,
            handoverNotes: input.handoverNotes,
        });

        if (!res.ok) {
            return { success: false as const, error: res.error };
        }

        revalidatePersonnelPaths();
        return {
            success: true as const,
            mode: res.mode,
            accessStatus: res.accessStatus,
            message: res.message,
        };
    } catch (err: any) {
        return {
            success: false as const,
            error: err?.message || "Personnel access action failed.",
        };
    }
}

export async function updateOfflineAuthPolicyAction(maxDays: number) {
    try {
        const ctx = await resolvePersonnelActorContext();
        const parsed = Number(maxDays);
        if (!(ALLOWED_OFFLINE_AUTH_DAYS as readonly number[]).includes(parsed)) {
            return {
                success: false as const,
                error: "Offline verification window must be Unlimited (0), 7, 14, or 30 days.",
            };
        }

        if (ctx.actor.role === "DIRECTOR" && ctx.groupId) {
            await db.$transaction([
                db.schoolGroup.update({
                    where: { id: ctx.groupId },
                    data: { offlineAuthMaxDays: parsed },
                }),
                db.school.updateMany({
                    where: { groupId: ctx.groupId, deletedAt: null },
                    data: { offlineAuthMaxDays: parsed },
                }),
            ]);
            await recordAuditLog({
                groupId: ctx.groupId,
                actorUserId: ctx.actor.userId,
                actorName: ctx.actor.name,
                actorEmail: ctx.actor.email ?? null,
                actorRole: ctx.actor.role,
                action: "OFFLINE_AUTH_POLICY_UPDATED",
                resourceType: "SCHOOL_GROUP",
                resourceId: ctx.groupId,
                metadata: { offlineAuthMaxDays: parsed },
            });
        } else if (ctx.schoolId) {
            if (!ctx.actor.permissions?.includes("FULL_ADMIN")) {
                return {
                    success: false as const,
                    error: "Only Full Administrators or School Directors can update Offline Auth Policy.",
                };
            }
            const school = await db.school.findUnique({
                where: { id: ctx.schoolId },
                select: { groupId: true },
            });
            if (school?.groupId) {
                return {
                    success: false as const,
                    error: "In multi-campus institutions, Offline Auth Policy is configured by the School Director.",
                };
            }
            await db.school.update({
                where: { id: ctx.schoolId },
                data: { offlineAuthMaxDays: parsed },
            });
            await recordAuditLog({
                schoolId: ctx.schoolId,
                actorUserId: ctx.actor.userId,
                actorName: ctx.actor.name,
                actorEmail: ctx.actor.email ?? null,
                actorRole: ctx.actor.role,
                action: "OFFLINE_AUTH_POLICY_UPDATED",
                resourceType: "SCHOOL",
                resourceId: ctx.schoolId,
                metadata: { offlineAuthMaxDays: parsed },
            });
        }

        revalidatePersonnelPaths();
        return { success: true as const, offlineAuthMaxDays: parsed };
    } catch (err: any) {
        return {
            success: false as const,
            error: err?.message || "Failed to update offline auth policy.",
        };
    }
}

