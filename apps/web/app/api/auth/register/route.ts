import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import {
  sendSchoolWelcomeEmail,
  sendDirectorWelcomeEmail,
  sendSuperAdminOnboardingNoticeEmail,
} from "@/lib/email";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";
import { buildControlRoomOrigin } from "@/lib/control-room-host";
import { LEGAL_DPA_VERSION } from "@/lib/legal-docs";
import {
  computeApprovalDeadline,
  OTP_MAX_ATTEMPTS,
  verifyOtpHash,
} from "@/lib/saas-billing";
import { isSubdomainAvailable } from "@/lib/tenant";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";

export async function OPTIONS() {
  return portalOptionsResponse();
}

export async function GET(req: NextRequest) {
  try {
    const raw = new URL(req.url).searchParams.get("subdomain") || "";
    const clean = raw.trim().toLowerCase();
    const check = await isSubdomainAvailable(clean);
    return portalJson({
      available: check.available,
      subdomain: clean,
      reason: check.reason || null,
    });
  } catch (error) {
    console.error("[register GET] Subdomain check error:", error);
    return portalJson(
      { available: false, reason: "Failed to verify subdomain availability." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const {
      campusType = "SINGLE",
      schoolName,
      subdomain,
      schoolEmail,
      adminName,
      adminRole,
      email,
      password,
      termsAccepted,
      dpaAccepted,
      dpaVersion,
      verificationCode,
    } = await req.json();

    if (!schoolName || !subdomain || !schoolEmail || !adminName || !email || !password) {
      return portalJson({ error: "Missing required fields" }, { status: 400 });
    }

    const cleanCode = String(verificationCode || "").trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      return portalJson(
        {
          error: "Please enter the 6-digit verification code sent to your official school email.",
          code: "OTP_REQUIRED",
        },
        { status: 400 }
      );
    }

    if (termsAccepted !== true || dpaAccepted !== true) {
      return portalJson(
        {
          error:
            "You must accept the Terms of Service, Privacy Policy, and Data Processing Agreement (DPA) to register your institution.",
        },
        { status: 400 }
      );
    }

    const acceptedAt = new Date();
    const approvalDeadlineAt = computeApprovalDeadline(acceptedAt);
    const resolvedDpaVersion =
      typeof dpaVersion === "string" && dpaVersion.trim()
        ? dpaVersion.trim().slice(0, 40)
        : LEGAL_DPA_VERSION;
    const reqMeta = extractRequestMeta(req);

    const cleanSubdomain = String(subdomain).trim().toLowerCase();
    const cleanSchoolEmail = String(schoolEmail).trim().toLowerCase();

    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!strongRegex.test(password)) {
      return portalJson(
        {
          error:
            "Password must be at least 8 characters long, contain an uppercase letter, a lowercase letter, a number, and a special character.",
        },
        { status: 400 }
      );
    }

    // 0. Verify 6-digit schoolEmail confirmation code (10-min expiry, max 5 attempts)
    const activeOtp = await prisma.registrationVerificationOtp.findFirst({
      where: {
        schoolEmail: cleanSchoolEmail,
        subdomain: cleanSubdomain,
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    if (!activeOtp) {
      return portalJson(
        {
          error: "No active verification code found for this school email. Please request a fresh 6-digit code.",
          code: "OTP_MISSING",
        },
        { status: 400 }
      );
    }

    if (activeOtp.expiresAt.getTime() < acceptedAt.getTime()) {
      await prisma.registrationVerificationOtp.update({
        where: { id: activeOtp.id },
        data: { consumedAt: acceptedAt },
      });
      return portalJson(
        {
          error: "Your 6-digit verification code has expired (10 minutes elapsed). Please request a new code.",
          code: "OTP_EXPIRED",
        },
        { status: 400 }
      );
    }

    if (activeOtp.attempts >= OTP_MAX_ATTEMPTS) {
      return portalJson(
        {
          error: "Maximum code verification attempts exceeded. Please request a new 6-digit code.",
          code: "OTP_LOCKED",
        },
        { status: 400 }
      );
    }

    const otpValid = verifyOtpHash(
      cleanSchoolEmail,
      cleanSubdomain,
      cleanCode,
      activeOtp.codeHash,
      getRequiredNextAuthSecret()
    );

    if (!otpValid) {
      const updatedOtp = await prisma.registrationVerificationOtp.update({
        where: { id: activeOtp.id },
        data: { attempts: { increment: 1 } },
        select: { attempts: true },
      });
      const remaining = Math.max(0, OTP_MAX_ATTEMPTS - updatedOtp.attempts);
      return portalJson(
        {
          error:
            remaining > 0
              ? `Invalid 6-digit verification code. ${remaining} attempt(s) remaining.`
              : "Invalid code. Maximum attempts reached — please request a new code.",
          code: "OTP_INVALID",
        },
        { status: 400 }
      );
    }

    // 1. Check if subdomain is available across both SchoolGroup and School namespaces
    const subCheck = await isSubdomainAvailable(cleanSubdomain);
    if (!subCheck.available) {
      return portalJson({ error: subCheck.reason || "Subdomain is unavailable" }, { status: 400 });
    }

    // 2. Check if email is already registered globally
    const cleanEmail = email.trim().toLowerCase();
    const existingUser = await prisma.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      return portalJson({ error: "Email already in use" }, { status: 400 });
    }

    // 3. Consume OTP atomically BEFORE committing tenant provisioning
    const consumedRes = await prisma.registrationVerificationOtp.updateMany({
      where: {
        id: activeOtp.id,
        consumedAt: null,
      },
      data: { consumedAt: acceptedAt },
    });
    if (consumedRes.count !== 1) {
      return portalJson(
        { error: "Verification code has already been used. Please request a fresh code." },
        { status: 409 }
      );
    }

    // Helper: Notify Control Room portal (SystemAlert) + SuperAdmin emails about the 72h approval window
    async function notifyControlRoomOfOnboarding(meta: {
      targetType: "GROUP" | "SCHOOL";
      targetId: string;
      schoolId: string | null;
      groupId: string | null;
    }) {
      const controlRoomUrl = `${buildControlRoomOrigin(req.headers.get("x-forwarded-host") || req.headers.get("host"))}/dashboard`;
      await prisma.systemAlert
        .create({
          data: {
            severity: "WARNING",
            category: "ONBOARDING_APPROVAL",
            provider: "onboarding",
            title: `72h Approval Required: ${schoolName.trim()}`,
            message: `${campusType === "MULTI" ? "Multi-Campus Network" : "Single-Campus School"} "${schoolName.trim()}" (${cleanSubdomain}.${rootDomain}) verified school email ${cleanSchoolEmail} and awaits SuperAdmin approval before ${approvalDeadlineAt.toISOString()}.`,
            schoolId: meta.schoolId,
            schoolName: schoolName.trim(),
            metadataJson: JSON.stringify({
              targetType: meta.targetType,
              targetId: meta.targetId,
              subdomain: cleanSubdomain,
              campusType,
              schoolEmail: cleanSchoolEmail,
              adminEmail: cleanEmail,
              deadlineIso: approvalDeadlineAt.toISOString(),
            }),
            status: "OPEN",
          },
        })
        .catch(() => {});

      const superAdmins = await prisma.user.findMany({
        where: { role: "SUPERADMIN" },
        select: { email: true },
      });
      const fallbackEmail = process.env.CONTROL_ROOM_ALERT_EMAIL || "genalphaedtechltd@gmail.com";
      const recipients = [
        ...superAdmins.map((u) => u.email).filter(Boolean),
        fallbackEmail,
      ];
      await sendSuperAdminOnboardingNoticeEmail({
        recipients,
        schoolName: schoolName.trim(),
        subdomain: cleanSubdomain,
        campusType,
        schoolEmail: cleanSchoolEmail,
        adminName: adminName.trim(),
        adminEmail: cleanEmail,
        deadlineIso: approvalDeadlineAt.toISOString(),
        controlRoomUrl,
      }).catch(() => {});
    }

    // 3. Hash password (never vault Director or Admin passwords)
    const hashedPassword = await bcrypt.hash(password, 12);
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
    const portalUrl =
      process.env.NODE_ENV === "development"
        ? `http://${cleanSubdomain}.localhost:3000/login`
        : `https://${cleanSubdomain}.${rootDomain}/login`;

    if (campusType === "MULTI") {
      // ── Multi-Campus / Multi-Section Provisioning ──────────────────────────
      // Creates SchoolGroup + School Director account. The Director will provision
      // independent campuses (e.g. Primary School, Secondary School, branches).
      let createdGroupId = "";
      let createdDirectorId = "";
      await prisma.$transaction(async (tx: any) => {
        const group = await tx.schoolGroup.create({
          data: {
            name: schoolName.trim(),
            subdomain: cleanSubdomain,
            email: cleanSchoolEmail,
            maxCampuses: 3, // Default 3 slots, upgradable via SuperAdmin
            status: "ACTIVE",
            approvalStatus: "PENDING",
            approvalDeadlineAt,
            planTier: "TRIAL",
            subscriptionStatus: "PENDING_APPROVAL",
            trialEndsAt: null,
            termsAcceptedAt: acceptedAt,
            dpaAcceptedAt: acceptedAt,
            dpaVersion: resolvedDpaVersion,
          },
        });
        createdGroupId = group.id;

        const directorUser = await tx.user.create({
          data: {
            name: adminName.trim(),
            email: cleanEmail,
            hashedPassword,
            encryptedPassword: null,
            role: "DIRECTOR",
            schoolId: null,
            mustChangePassword: false,
          },
        });
        createdDirectorId = directorUser.id;

        await tx.directorProfile.create({
          data: {
            userId: directorUser.id,
            groupId: group.id,
          },
        });
      });

      await recordAuditLog({
        groupId: createdGroupId,
        actorUserId: createdDirectorId,
        actorName: adminName.trim(),
        actorEmail: cleanEmail,
        actorRole: "DIRECTOR",
        action: "TENANT_LEGAL_ACCEPTED",
        resourceType: "SCHOOL_GROUP",
        resourceId: createdGroupId,
        ...reqMeta,
        metadata: {
          campusType: "MULTI",
          subdomain: cleanSubdomain,
          dpaVersion: resolvedDpaVersion,
          acceptedAt: acceptedAt.toISOString(),
        },
      });

      revalidateTag("tenant-branding", "max");

      // Dispatch welcome email + Control Room 72h approval notification
      await Promise.allSettled([
        notifyControlRoomOfOnboarding({
          targetType: "GROUP",
          targetId: createdGroupId,
          schoolId: null,
          groupId: createdGroupId,
        }),
        sendDirectorWelcomeEmail({
          directorName: adminName.trim(),
          directorEmail: cleanEmail,
          institutionName: schoolName.trim(),
          subdomain: cleanSubdomain,
          loginUrl: portalUrl,
        }),
      ]);

      return portalJson(
        {
          message: "Multi-Campus Institutional Portal provisioned! Pending 72-hour platform verification.",
          portalUrl,
          adminEmail: cleanEmail,
          campusType: "MULTI",
          approvalStatus: "PENDING",
          approvalDeadlineAt: approvalDeadlineAt.toISOString(),
        },
        { status: 201 }
      );
    } else {
      // ── Single-Campus School Provisioning ───────────────────────────────────
      let createdSchoolId = "";
      let createdAdminId: string | null = null;
      await prisma.$transaction(async (tx: any) => {
        const school = await tx.school.create({
          data: {
            name: schoolName.trim(),
            subdomain: cleanSubdomain,
            email: cleanSchoolEmail,
            status: "ACTIVE",
            approvalStatus: "PENDING",
            approvalDeadlineAt,
            planTier: "TRIAL",
            subscriptionStatus: "PENDING_APPROVAL",
            trialEndsAt: null,
            termsAcceptedAt: acceptedAt,
            dpaAcceptedAt: acceptedAt,
            dpaVersion: resolvedDpaVersion,
            users: {
              create: {
                name: adminName.trim(),
                email: cleanEmail,
                hashedPassword,
                encryptedPassword: null,
                role: "ADMIN",
              },
            },
          },
          include: {
            users: true,
          },
        });
        createdSchoolId = school.id;

        const adminUser = school.users[0];
        if (adminUser) {
          createdAdminId = adminUser.id;
          await tx.adminProfile.create({
            data: {
              userId: adminUser.id,
              schoolId: school.id,
              roleTitle: adminRole || "Admin",
              isApproved: true,
            },
          });
        }
      });

      await recordAuditLog({
        schoolId: createdSchoolId,
        actorUserId: createdAdminId,
        actorName: adminName.trim(),
        actorEmail: cleanEmail,
        actorRole: "ADMIN",
        action: "TENANT_LEGAL_ACCEPTED",
        resourceType: "SCHOOL",
        resourceId: createdSchoolId,
        ...reqMeta,
        metadata: {
          campusType: "SINGLE",
          subdomain: cleanSubdomain,
          dpaVersion: resolvedDpaVersion,
          acceptedAt: acceptedAt.toISOString(),
        },
      });

      revalidateTag("tenant-branding", "max");

      // Dispatch welcome email + Control Room 72h approval notification
      await Promise.allSettled([
        notifyControlRoomOfOnboarding({
          targetType: "SCHOOL",
          targetId: createdSchoolId,
          schoolId: createdSchoolId,
          groupId: null,
        }),
        sendSchoolWelcomeEmail({
          adminName: adminName.trim(),
          adminEmail: cleanEmail,
          schoolName: schoolName.trim(),
          subdomain: cleanSubdomain,
          loginUrl: portalUrl,
        }),
      ]);

      return portalJson(
        {
          message: "School Portal provisioned! Pending 72-hour platform verification.",
          portalUrl,
          adminEmail: cleanEmail,
          campusType: "SINGLE",
          approvalStatus: "PENDING",
          approvalDeadlineAt: approvalDeadlineAt.toISOString(),
        },
        { status: 201 }
      );
    }
  } catch (error) {
    console.error("Registration Setup Error:", error);
    return portalJson({ error: "Internal server error" }, { status: 500 });
  }
}
