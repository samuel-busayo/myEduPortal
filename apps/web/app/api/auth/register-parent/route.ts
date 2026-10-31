import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { sendParentWelcomeEmail } from "@/lib/email";
import { resolveTenant, getTenantInfo } from "@/lib/tenant";

export async function POST(req: NextRequest) {
    try {
        const { parentName, email, password, admissionNumbers, subdomain } = await req.json();

        if (!parentName || !email || !password || !admissionNumbers || !subdomain) {
            return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
        }

        // Validate password
        const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        if (!strongRegex.test(password)) {
            return NextResponse.json({
                error: "Password must be at least 8 characters long, contain an uppercase letter, a lowercase letter, a number, and a special character."
            }, { status: 400 });
        }

        // 1. Resolve school/group tenant
        const tenant = await resolveTenant(subdomain);
        const info = getTenantInfo(tenant);
        if (!info || info.status !== "ACTIVE") {
            return NextResponse.json({ error: "School portal not found or is suspended." }, { status: 404 });
        }

        const schoolIds = info.campuses.map(c => c.id);

        // 2. Validate parent email globally
        const existingUser = await prisma.user.findUnique({
            where: { email }
        });
        if (existingUser) {
            return NextResponse.json({ error: "Email is already registered on the platform." }, { status: 400 });
        }

        // 3. Resolve children admission numbers
        const adsList = admissionNumbers
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean);

        if (adsList.length === 0) {
            return NextResponse.json({ error: "At least one child admission number is required." }, { status: 400 });
        }

        // Look up students in this school matching these admission numbers
        const students = await prisma.studentProfile.findMany({
            where: {
                schoolId: { in: schoolIds },
                admissionNumber: { in: adsList, mode: "insensitive" }
            }
        });

        // Verify all provided admission numbers are valid
        const foundAdNumbers = new Set(students.map(s => s.admissionNumber.toLowerCase()));
        const missingAds = adsList.filter((ad: string) => !foundAdNumbers.has(ad.toLowerCase()));

        if (missingAds.length > 0) {
            return NextResponse.json({
                error: `The following admission numbers were not found: ${missingAds.join(", ")}`
            }, { status: 404 });
        }

        // Verify one-to-many relationship: each student can belong to at most one parent account
        const alreadyLinked = students.filter(s => s.parentId !== null);
        if (alreadyLinked.length > 0) {
            const names = alreadyLinked.map(s => `${s.firstName} ${s.lastName} (${s.admissionNumber})`).join(", ");
            return NextResponse.json({
                error: `The following children are already linked to an existing parent account: ${names}`
            }, { status: 400 });
        }

        // 4. Create Parent User + Profile transactionally
        const hashedPassword = await bcrypt.hash(password, 12);
        const primarySchoolId = students[0]?.schoolId || schoolIds[0];
        if (!primarySchoolId) {
            return NextResponse.json({ error: "Unable to associate parent with school campus." }, { status: 400 });
        }

        await prisma.$transaction(async (tx) => {
            // Create user
            const user = await tx.user.create({
                data: {
                    name: parentName,
                    email,
                    hashedPassword,
                    role: "PARENT",
                    schoolId: primarySchoolId
                }
            });

            // Create parent profile
            const parent = await tx.parentProfile.create({
                data: {
                    userId: user.id,
                    schoolId: primarySchoolId
                }
            });

            // Link students to the newly created parent profile
            await tx.studentProfile.updateMany({
                where: { id: { in: students.map(s => s.id) } },
                data: { parentId: parent.id }
            });
        });

        // Send parent welcome confirmation email asynchronously (fire-and-forget)
        const childrenNames = students.map(s => `${s.firstName} ${s.lastName} (Admission ID: ${s.admissionNumber})`);
        sendParentWelcomeEmail({
            parentName,
            parentEmail: email,
            schoolName: info.name,
            subdomain: subdomain,
            childrenNames
        }).catch(err => {
            console.error("[Email] sendParentWelcomeEmail fire failed:", err);
        });

        return NextResponse.json({
            success: true,
            message: "Parent profile registered successfully."
        }, { status: 201 });

    } catch (error) {
        console.error("Parent Registration API Error:", error);
        return NextResponse.json({ error: "Internal server error during registration." }, { status: 500 });
    }
}
