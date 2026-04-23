import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";

export async function POST(req: NextRequest) {
  try {
    const { schoolName, subdomain, schoolEmail, adminName, email, password } = await req.json();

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

    // Determine the dedicated portal URL
    // In production, this would be determined dynamically or fallback to env vars.
    const portalUrl = process.env.NODE_ENV === "development" 
        ? `http://${subdomain}.localhost:3000/login`
        : `https://${subdomain}.myeduportal.app/login`;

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
