import crypto from "crypto";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { sendRegistrationOtpEmail } from "@/lib/email";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { extractRequestMeta } from "@/lib/audit-log";
import { computeOtpHash, OTP_EXPIRY_MINUTES } from "@/lib/saas-billing";
import { isSubdomainAvailable } from "@/lib/tenant";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const schoolName = String(body?.schoolName || "").trim();
        const cleanSubdomain = String(body?.subdomain || "").trim().toLowerCase();
        const cleanSchoolEmail = String(body?.schoolEmail || "").trim().toLowerCase();
        const cleanAdminEmail = String(body?.email || body?.adminEmail || "").trim().toLowerCase();

        if (!schoolName || !cleanSubdomain || !cleanSchoolEmail) {
            return portalJson(
                { error: "School name, subdomain, and official school email are required before verification." },
                { status: 400 }
            );
        }

        if (!EMAIL_REGEX.test(cleanSchoolEmail)) {
            return portalJson(
                { error: "Please enter a valid official school email address." },
                { status: 400 }
            );
        }

        const subCheck = await isSubdomainAvailable(cleanSubdomain);
        if (!subCheck.available) {
            return portalJson(
                { error: subCheck.reason || "Subdomain is unavailable." },
                { status: 400 }
            );
        }

        if (cleanAdminEmail) {
            const existingUser = await prisma.user.findUnique({
                where: { email: cleanAdminEmail },
                select: { id: true },
            });
            if (existingUser) {
                return portalJson(
                    { error: "That admin/director login email is already in use on SchMgtPortal." },
                    { status: 400 }
                );
            }
        }

        const now = new Date();
        const cooldownCutoff = new Date(now.getTime() - 45 * 1000);
        const windowCutoff = new Date(now.getTime() - 30 * 60 * 1000);

        const [recentSamePair, recentEmailCount] = await Promise.all([
            prisma.registrationVerificationOtp.findFirst({
                where: {
                    schoolEmail: cleanSchoolEmail,
                    subdomain: cleanSubdomain,
                    consumedAt: null,
                    createdAt: { gt: cooldownCutoff },
                },
                orderBy: { createdAt: "desc" },
                select: { id: true },
            }),
            prisma.registrationVerificationOtp.count({
                where: {
                    schoolEmail: cleanSchoolEmail,
                    createdAt: { gt: windowCutoff },
                },
            }),
        ]);

        if (recentSamePair) {
            return portalJson(
                { error: "A 6-digit code was just sent. Please check your inbox or wait 45 seconds before resending." },
                { status: 429 }
            );
        }

        if (recentEmailCount >= 5) {
            return portalJson(
                { error: "Too many verification codes requested for this email. Please wait 30 minutes and try again." },
                { status: 429 }
            );
        }

        const code = String(crypto.randomInt(100000, 1000000));
        const codeHash = computeOtpHash(
            cleanSchoolEmail,
            cleanSubdomain,
            code,
            getRequiredNextAuthSecret()
        );
        const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000);
        const reqMeta = extractRequestMeta(req);

        await prisma.$transaction([
            prisma.registrationVerificationOtp.updateMany({
                where: {
                    schoolEmail: cleanSchoolEmail,
                    subdomain: cleanSubdomain,
                    consumedAt: null,
                },
                data: { consumedAt: now },
            }),
            prisma.registrationVerificationOtp.create({
                data: {
                    schoolEmail: cleanSchoolEmail,
                    subdomain: cleanSubdomain,
                    codeHash,
                    expiresAt,
                    ipAddress: reqMeta.ipAddress,
                },
            }),
        ]);

        const mailRes = await sendRegistrationOtpEmail({
            schoolEmail: cleanSchoolEmail,
            schoolName,
            subdomain: cleanSubdomain,
            code,
            expiresMinutes: OTP_EXPIRY_MINUTES,
        });

        if (!mailRes.ok) {
            return portalJson(
                { error: mailRes.error || "Unable to send verification code email. Please check email settings or try again." },
                { status: 502 }
            );
        }

        return portalJson({
            sent: true,
            expiresInMinutes: OTP_EXPIRY_MINUTES,
            schoolEmail: cleanSchoolEmail,
            subdomain: cleanSubdomain,
        });
    } catch (error) {
        console.error("[register/send-code POST] Error:", error);
        return portalJson(
            { error: "Failed to dispatch verification code." },
            { status: 500 }
        );
    }
}

