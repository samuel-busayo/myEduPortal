"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { getServerSession } from "next-auth/next";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
    buildOtpAuthUri,
    decryptTotpSecret,
    encryptTotpSecret,
    generateBackupCodes,
    generateOtpAuthQrDataUrl,
    generateTotpSecret,
    matchAndConsumeBackupCode,
    signTotpSetupToken,
    verifyTotpCode,
    verifyTotpSetupToken,
} from "@/lib/totp";

const TOTP_ELIGIBLE_ROLES = new Set(["SUPERADMIN", "DIRECTOR", "ADMIN"]);

async function requireEligible2FAUser() {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        throw new Error("Unauthorized");
    }
    const u = session.user as any;
    const role = String(u.role || "").toUpperCase();
    if (!TOTP_ELIGIBLE_ROLES.has(role)) {
        throw new Error("Two-factor authentication is currently enabled for Admins, Directors, and SuperAdmins.");
    }
    const dbUser = await prisma.user.findUnique({
        where: { id: String(u.id) },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            schoolId: true,
            hashedPassword: true,
            totpEnabled: true,
            totpVerifiedAt: true,
            totpSecretEncrypted: true,
            totpBackupCodesHash: true,
            school: {
                select: {
                    requireAdmin2FA: true,
                    group: { select: { id: true, requireAdmin2FA: true } },
                },
            },
            directorProfile: { select: { groupId: true } },
        },
    });
    if (!dbUser) {
        throw new Error("User record not found.");
    }
    const policyRequired =
        dbUser.role === "ADMIN" &&
        Boolean(dbUser.school?.requireAdmin2FA || dbUser.school?.group?.requireAdmin2FA);
    return {
        dbUser,
        groupId: dbUser.directorProfile?.groupId || dbUser.school?.group?.id || null,
        policyRequired,
    };
}

export async function getTwoFactorStatusAction() {
    try {
        const { dbUser, policyRequired } = await requireEligible2FAUser();
        return {
            success: true as const,
            eligible: true,
            totpEnabled: Boolean(dbUser.totpEnabled),
            totpVerifiedAt: dbUser.totpVerifiedAt?.toISOString() || null,
            backupCodesRemaining: Array.isArray(dbUser.totpBackupCodesHash)
                ? dbUser.totpBackupCodesHash.length
                : 0,
            policyRequired,
        };
    } catch (error: any) {
        return {
            success: false as const,
            eligible: false,
            error: error?.message || "Failed to load 2FA status.",
        };
    }
}

export async function beginTwoFactorSetupAction() {
    try {
        const { dbUser } = await requireEligible2FAUser();
        const secret = generateTotpSecret();
        const otpAuthUri = buildOtpAuthUri({
            email: dbUser.email,
            secret,
            issuer: "SchMgtPortal",
        });
        const qrDataUrl = await generateOtpAuthQrDataUrl(otpAuthUri);
        const setupToken = signTotpSetupToken({ userId: dbUser.id, secret });

        return {
            success: true as const,
            manualSecret: secret,
            qrDataUrl,
            setupToken,
        };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Unable to initialize authenticator setup.",
        };
    }
}

export async function enableTwoFactorAction(input: {
    code: string;
    setupToken: string;
}) {
    try {
        const { dbUser, groupId } = await requireEligible2FAUser();
        const tokenCheck = verifyTotpSetupToken(input.setupToken, dbUser.id);
        if (!tokenCheck.valid) {
            return {
                success: false as const,
                error: "Setup session expired. Please generate a new QR code and try again.",
            };
        }

        if (!verifyTotpCode(tokenCheck.secret, input.code)) {
            return {
                success: false as const,
                error: "Invalid 6-digit verification code. Check your device clock and try again.",
            };
        }

        const { plaintextCodes, hashedCodes } = generateBackupCodes(8);
        const now = new Date();
        await prisma.user.update({
            where: { id: dbUser.id },
            data: {
                totpSecretEncrypted: encryptTotpSecret(tokenCheck.secret),
                totpEnabled: true,
                totpVerifiedAt: now,
                totpBackupCodesHash: hashedCodes,
            },
        });

        const headerStore = await headers();
        await recordAuditLog({
            schoolId: dbUser.schoolId,
            groupId,
            actorUserId: dbUser.id,
            actorName: dbUser.name,
            actorEmail: dbUser.email,
            actorRole: dbUser.role,
            action: "AUTH_2FA_ENABLED",
            resourceType: "USER",
            resourceId: dbUser.id,
            ...extractRequestMeta(headerStore),
        });

        revalidatePath("/profile");
        revalidatePath("/control-room/profile");
        revalidatePath("/", "layout");

        return {
            success: true as const,
            backupCodes: plaintextCodes,
            totpVerifiedAt: now.toISOString(),
        };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to enable two-factor authentication.",
        };
    }
}

export async function regenerateBackupCodesAction(code: string) {
    try {
        const { dbUser, groupId } = await requireEligible2FAUser();
        const secret = decryptTotpSecret(dbUser.totpSecretEncrypted);
        if (!dbUser.totpEnabled || !secret) {
            return { success: false as const, error: "2FA is not currently active." };
        }
        if (!verifyTotpCode(secret, code)) {
            return {
                success: false as const,
                error: "Enter your current 6-digit authenticator code to regenerate recovery codes.",
            };
        }

        const { plaintextCodes, hashedCodes } = generateBackupCodes(8);
        await prisma.user.update({
            where: { id: dbUser.id },
            data: { totpBackupCodesHash: hashedCodes },
        });

        const headerStore = await headers();
        await recordAuditLog({
            schoolId: dbUser.schoolId,
            groupId,
            actorUserId: dbUser.id,
            actorName: dbUser.name,
            actorEmail: dbUser.email,
            actorRole: dbUser.role,
            action: "AUTH_2FA_BACKUP_REGENERATED",
            resourceType: "USER",
            resourceId: dbUser.id,
            ...extractRequestMeta(headerStore),
        });

        return { success: true as const, backupCodes: plaintextCodes };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to regenerate backup codes.",
        };
    }
}

export async function disableTwoFactorAction(input: {
    password: string;
    code: string;
}) {
    try {
        const { dbUser, groupId, policyRequired } = await requireEligible2FAUser();
        if (policyRequired) {
            return {
                success: false as const,
                error: "Your institution currently enforces 2FA for all Administrators and it cannot be disabled.",
            };
        }

        const validPwd = await bcrypt.compare(
            String(input.password || ""),
            dbUser.hashedPassword
        );
        if (!validPwd) {
            return { success: false as const, error: "Incorrect account password." };
        }

        const secret = decryptTotpSecret(dbUser.totpSecretEncrypted);
        const validTotp = secret ? verifyTotpCode(secret, input.code) : false;
        const backupMatch = matchAndConsumeBackupCode(
            input.code,
            dbUser.totpBackupCodesHash || []
        );

        if (!validTotp && !backupMatch.matched) {
            return {
                success: false as const,
                error: "Invalid authenticator or backup recovery code.",
            };
        }

        await prisma.user.update({
            where: { id: dbUser.id },
            data: {
                totpEnabled: false,
                totpVerifiedAt: null,
                totpSecretEncrypted: null,
                totpBackupCodesHash: [],
            },
        });

        const headerStore = await headers();
        await recordAuditLog({
            schoolId: dbUser.schoolId,
            groupId,
            actorUserId: dbUser.id,
            actorName: dbUser.name,
            actorEmail: dbUser.email,
            actorRole: dbUser.role,
            action: "AUTH_2FA_DISABLED",
            resourceType: "USER",
            resourceId: dbUser.id,
            ...extractRequestMeta(headerStore),
        });

        revalidatePath("/profile");
        revalidatePath("/control-room/profile");
        revalidatePath("/", "layout");
        return { success: true as const };
    } catch (error: any) {
        return {
            success: false as const,
            error: error?.message || "Failed to disable two-factor authentication.",
        };
    }
}

