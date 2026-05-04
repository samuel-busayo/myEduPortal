import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";

// TEMPORARY DEBUG ENDPOINT - REMOVE AFTER DIAGNOSING AUTH ISSUE
// Usage: GET /api/debug-auth?id=STD/26/0001
export async function GET(req: NextRequest) {
  const identifier = req.nextUrl.searchParams.get("id");
  if (!identifier) {
    return NextResponse.json({ error: "Pass ?id=<admissionNumber or email>" }, { status: 400 });
  }

  // Step 1: email lookup
  const userByEmail = await prisma.user.findFirst({
    where: { email: { equals: identifier, mode: "insensitive" } },
    select: { id: true, email: true, role: true, schoolId: true }
  });

  // Step 2: admission number lookup
  const studentProfile = await prisma.studentProfile.findFirst({
    where: { admissionNumber: { equals: identifier, mode: "insensitive" } },
    select: {
      id: true,
      admissionNumber: true,
      firstName: true,
      lastName: true,
      userId: true,
      user: { select: { id: true, email: true, role: true, hashedPassword: true } }
    }
  });

  return NextResponse.json({
    identifier,
    step1_emailLookup: userByEmail ?? null,
    step2_admissionNumberLookup: studentProfile
      ? {
          profileId: studentProfile.id,
          admissionNumber: studentProfile.admissionNumber,
          name: `${studentProfile.firstName} ${studentProfile.lastName}`,
          linkedUserId: studentProfile.userId,
          linkedUserEmail: studentProfile.user?.email,
          linkedUserRole: studentProfile.user?.role,
          hasHashedPassword: !!studentProfile.user?.hashedPassword
        }
      : null
  });
}
