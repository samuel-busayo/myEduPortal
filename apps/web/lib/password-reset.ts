import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/email";

const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
    .replace(/^https?:\/\//i, "")
    .replace(/schmgtportal\.app/gi, "schmgtportal.com")
    .replace(/\/+$/, "");
const APP_URL = (process.env.NEXTAUTH_URL || `https://${ROOT_DOMAIN}`).replace(/\/+$/, "");

const STRONG_PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,}$/;

export function extractPasswordResetToken(raw: string): string {
    const trimmed = String(raw || "").trim();
    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed) || trimmed.includes("token=")) {
        try {
            const parsed = /^https?:\/\//i.test(trimmed)
                ? new URL(trimmed)
                : new URL(trimmed.startsWith("?") ? `https://placeholder.local/${trimmed}` : `https://placeholder.local/?${trimmed}`);
            return (parsed.searchParams.get("token") || "").trim();
        } catch {
            const m = trimmed.match(/[?&]token=([^&#\s]+)/i);
            if (m?.[1]) return decodeURIComponent(m[1]).trim();
        }
    }
    return trimmed;
}

export async function requestPasswordResetByEmail(rawEmail: string): Promise<{
    success?: boolean;
    error?: string;
}> {
    try {
        const cleanEmail = String(rawEmail || "").trim().toLowerCase();
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            return { error: "Please enter a valid email address." };
        }

        const user = await prisma.user.findFirst({
            where: { email: { equals: cleanEmail, mode: "insensitive" } },
        });

        // Always return success to prevent email enumeration attacks
        if (!user || user.role === "STUDENT") {
            return { success: true };
        }

        await prisma.passwordResetToken.deleteMany({
            where: { email: user.email },
        });

        const token = crypto.randomBytes(32).toString("hex");
        const expires = new Date(Date.now() + 60 * 60 * 1000);

        await prisma.passwordResetToken.create({
            data: { email: user.email, schoolId: user.schoolId ?? null, token, expires },
        });

        const resetLink = `${APP_URL}/reset-password?token=${token}`;

        await sendPasswordResetEmail({
            recipientEmail: user.email,
            recipientName: user.name,
            resetLink,
        });

        return { success: true };
    } catch (e: any) {
        console.error("[Auth] requestPasswordResetByEmail failed:", e);
        return { error: "Something went wrong. Please try again." };
    }
}

/**
 * Generates a single-use password setup / reset URL backed by `PasswordResetToken`
 * so newly onboarded staff never receive plaintext passwords in email.
 */
export async function createOneTimePasswordSetupLink(
    rawEmail: string,
    ttlHours = 72
): Promise<string> {
    const cleanEmail = String(rawEmail || "").trim().toLowerCase();
    const matchedUser = await prisma.user.findFirst({
        where: { email: { equals: cleanEmail, mode: "insensitive" } },
        select: { schoolId: true },
    });
    await prisma.passwordResetToken.deleteMany({
        where: { email: cleanEmail },
    });
    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
    await prisma.passwordResetToken.create({
        data: { email: cleanEmail, schoolId: matchedUser?.schoolId ?? null, token, expires },
    });
    return `${APP_URL}/reset-password?token=${token}`;
}

export async function validatePasswordResetToken(rawToken: string): Promise<{
    valid: boolean;
    email?: string;
}> {
    try {
        const token = extractPasswordResetToken(rawToken);
        if (!token) return { valid: false };

        const resetToken = await prisma.passwordResetToken.findUnique({
            where: { token },
        });

        if (!resetToken || new Date() > resetToken.expires) {
            return { valid: false };
        }

        return { valid: true, email: resetToken.email };
    } catch {
        return { valid: false };
    }
}

export async function completePasswordResetWithToken(
    rawToken: string,
    newPassword: string
): Promise<{ success?: boolean; email?: string; error?: string }> {
    try {
        const token = extractPasswordResetToken(rawToken);
        if (!token || !newPassword) {
            return { error: "Reset token and new password are required." };
        }

        if (!STRONG_PASSWORD_REGEX.test(newPassword)) {
            return {
                error:
                    "Password must be at least 8 characters with uppercase, lowercase, a number, and a special character.",
            };
        }

        const resetToken = await prisma.passwordResetToken.findUnique({
            where: { token },
        });

        if (!resetToken) {
            return { error: "Invalid or expired reset link. Please request a new one." };
        }

        if (new Date() > resetToken.expires) {
            await prisma.passwordResetToken.delete({ where: { token } });
            return { error: "This reset link has expired. Please request a new one." };
        }

        const user = await prisma.user.findUnique({
            where: { email: resetToken.email },
        });

        if (!user || user.role === "STUDENT") {
            return { error: "Invalid or expired reset link." };
        }

        const hashedPassword = await bcrypt.hash(newPassword, 12);
        await prisma.user.update({
            where: { id: user.id },
            data: {
                hashedPassword,
                encryptedPassword: null,
                mustChangePassword: false,
            },
        });

        await prisma.passwordResetToken.delete({ where: { token } });

        return { success: true, email: user.email };
    } catch (e: any) {
        console.error("[Auth] completePasswordResetWithToken failed:", e);
        return { error: "Something went wrong. Please try again." };
    }
}

