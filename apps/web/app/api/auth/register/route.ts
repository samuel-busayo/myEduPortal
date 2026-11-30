import { NextRequest } from "next/server";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { sendSchoolWelcomeEmail, sendDirectorWelcomeEmail } from "@/lib/email";
import { isSubdomainAvailable } from "@/lib/tenant";
import { encryptPassword } from "@/lib/password-vault";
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
    } = await req.json();

    if (!schoolName || !subdomain || !schoolEmail || !adminName || !email || !password) {
      return portalJson({ error: "Missing required fields" }, { status: 400 });
    }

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

    // 3. Hash password
    const hashedPassword = await bcrypt.hash(password, 12);
    const encryptedPassword = encryptPassword(password);
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
    const portalUrl =
      process.env.NODE_ENV === "development"
        ? `http://${cleanSubdomain}.localhost:3000/login`
        : `https://${cleanSubdomain}.${rootDomain}/login`;

    if (campusType === "MULTI") {
      // ── Multi-Campus / Multi-Section Provisioning ──────────────────────────
      // Creates SchoolGroup + School Director account. The Director will provision
      // independent campuses (e.g. Primary School, Secondary School, branches).
      await prisma.$transaction(async (tx: any) => {
        const group = await tx.schoolGroup.create({
          data: {
            name: schoolName.trim(),
            subdomain: cleanSubdomain,
            email: schoolEmail.trim(),
            maxCampuses: 3, // Default 3 slots, upgradable via SuperAdmin
            status: "ACTIVE",
          },
        });

        const directorUser = await tx.user.create({
          data: {
            name: adminName.trim(),
            email: cleanEmail,
            hashedPassword,
            encryptedPassword,
            role: "DIRECTOR",
            schoolId: null,
            mustChangePassword: false,
          },
        });

        await tx.directorProfile.create({
          data: {
            userId: directorUser.id,
            groupId: group.id,
          },
        });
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
      await prisma.$transaction(async (tx: any) => {
        const school = await tx.school.create({
          data: {
            name: schoolName.trim(),
            subdomain: cleanSubdomain,
            email: schoolEmail.trim(),
            users: {
              create: {
                name: adminName.trim(),
                email: cleanEmail,
                hashedPassword,
                encryptedPassword,
                role: "ADMIN",
              },
            },
          },
          include: {
            users: true,
          },
        });

        const adminUser = school.users[0];
        if (adminUser) {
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
