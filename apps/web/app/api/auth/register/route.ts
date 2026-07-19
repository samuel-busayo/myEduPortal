import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { sendSchoolWelcomeEmail } from "@/lib/email";

export async function POST(req: NextRequest) {
  try {
    const { schoolName, subdomain, schoolEmail, adminName, adminRole, email, password } = await req.json();

    if (!schoolName || !subdomain || !schoolEmail || !adminName || !email || !password) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    if (!strongRegex.test(password)) {
        return NextResponse.json({ error: "Password must be at least 8 characters long, contain an uppercase letter, a lowercase letter, a number, and a special character." }, { status: 400 });
    }

    // 1. Check if subdomain is taken
    const existingSchool = await prisma.school.findUnique({
      where: { subdomain },
    });

    if (existingSchool) {
      return NextResponse.json({ error: "Subdomain already taken" }, { status: 400 });
    }

    // 2. Check if email is already registered globally
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json({ error: "Email already in use" }, { status: 400 });
    }

    // 3. Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // 4. Create School & Admin User transactionally
    const school = await prisma.school.create({
      data: {
        name: schoolName,
        subdomain,
        email: schoolEmail,
        users: {
          create: {
            name: adminName,
            email,
            hashedPassword,
            role: "ADMIN",
          },
        },
      },
      include: {
        users: true,
      },
    });

    // 5. Create AdminProfile for the primary admin with their role designation
    const adminUser = school.users[0];
    if (adminUser) {
      await prisma.adminProfile.create({
        data: {
          userId: adminUser.id,
          schoolId: school.id,
          roleTitle: adminRole || "Admin",
        },
      });
    }

    // Determine the dedicated portal URL
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.app";
    const portalUrl = process.env.NODE_ENV === "development" 
        ? `http://${subdomain}.localhost:3000/login`
        : `https://${subdomain}.${rootDomain}/login`;

    // 5. Fire welcome email (blocking to ensure it sends on Vercel)
    await sendSchoolWelcomeEmail({
        adminName,
        adminEmail: email,
        schoolName,
        subdomain,
        loginUrl: portalUrl,
    });

    return NextResponse.json({
        message: "School Portal successfully provisioned!",
        portalUrl,
        adminEmail: email
    }, { status: 201 });

  } catch (error) {
    console.error("Registration Setup Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
