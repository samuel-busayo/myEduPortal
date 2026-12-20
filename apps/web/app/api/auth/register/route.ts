import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { sendSchoolWelcomeEmail, sendDirectorWelcomeEmail } from "@/lib/email";
import { LEGAL_DPA_VERSION } from "@/lib/legal-docs";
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
    } = await req.json();

    if (!schoolName || !subdomain || !schoolEmail || !adminName || !email || !password) {
      return portalJson({ error: "Missing required fields" }, { status: 400 });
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
    const resolvedDpaVersion =
      typeof dpaVersion === "string" && dpaVersion.trim()
        ? dpaVersion.trim().slice(0, 40)
        : LEGAL_DPA_VERSION;
    const reqMeta = extractRequestMeta(req);

    const cleanSubdomain = String(subdomain).trim().toLowerCase();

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
            email: schoolEmail.trim(),
            maxCampuses: 3, // Default 3 slots, upgradable via SuperAdmin
            status: "ACTIVE",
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

      // Dispatch welcome email without failing an already-committed school provisioning
      try {
        await sendDirectorWelcomeEmail({
          directorName: adminName.trim(),
          directorEmail: cleanEmail,
          institutionName: schoolName.trim(),
          subdomain: cleanSubdomain,
          loginUrl: portalUrl,
        });
      } catch (mailErr) {
        console.error("[register] Failed to dispatch director welcome email:", mailErr);
      }

      return portalJson(
        {
          message: "Multi-Campus Institutional Portal successfully provisioned!",
          portalUrl,
          adminEmail: cleanEmail,
          campusType: "MULTI",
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
            email: schoolEmail.trim(),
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

      // Dispatch welcome email without failing an already-committed school provisioning
      try {
        await sendSchoolWelcomeEmail({
          adminName: adminName.trim(),
          adminEmail: cleanEmail,
          schoolName: schoolName.trim(),
          subdomain: cleanSubdomain,
          loginUrl: portalUrl,
        });
      } catch (mailErr) {
        console.error("[register] Failed to dispatch school welcome email:", mailErr);
      }

      return portalJson(
        {
          message: "School Portal successfully provisioned!",
          portalUrl,
          adminEmail: cleanEmail,
          campusType: "SINGLE",
        },
        { status: 201 }
      );
    }
  } catch (error) {
    console.error("Registration Setup Error:", error);
    return portalJson({ error: "Internal server error" }, { status: 500 });
  }
}
