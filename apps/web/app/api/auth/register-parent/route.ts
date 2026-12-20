import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import bcrypt from "bcryptjs";
import { sendParentWelcomeEmail } from "@/lib/email";
import { resolveTenant, getTenantInfo } from "@/lib/tenant";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: NextRequest) {
    try {
        const url = new URL(req.url);
        const rawSub = (url.searchParams.get("subdomain") || "").trim().toLowerCase();
        const rawAdmission = (url.searchParams.get("admissionNumber") || "").trim();

        if (!rawSub || !rawAdmission) {
            return portalJson(
                { found: false, error: "School code and Student Admission ID are required." },
                { status: 400 }
            );
        }

        const tenant = await resolveTenant(rawSub);
        const info = getTenantInfo(tenant);
        if (!info || info.status !== "ACTIVE") {
            return portalJson(
                { found: false, error: "School portal not found or is suspended." },
                { status: 404 }
            );
        }

        const schoolIds = info.campuses.map((c) => c.id);
        const student = await prisma.studentProfile.findFirst({
            where: {
                schoolId: { in: schoolIds },
                admissionNumber: { equals: rawAdmission, mode: "insensitive" },
            },
            select: {
                id: true,
                firstName: true,
                middleName: true,
                lastName: true,
                admissionNumber: true,
                parentId: true,
                class: { select: { name: true } },
                classArm: { select: { name: true } },
                school: { select: { name: true } },
            },
        });

        if (!student) {
            return portalJson(
                {
                    found: false,
                    error: `No student with Admission ID "${rawAdmission}" was found in ${info.name}.`,
                },
                { status: 404 }
            );
        }

        const maskWord = (w?: string | null) => {
            const s = String(w || "").trim();
            if (!s) return "";
            if (s.length <= 1) return `${s}*`;
            return `${s[0]}${"*".repeat(Math.min(Math.max(s.length - 1, 2), 5))}`;
        };
        const studentName = [
            maskWord(student.firstName),
            maskWord(student.lastName),
        ]
            .filter(Boolean)
            .join(" ");

        return portalJson({
            found: true,
            alreadyLinked: Boolean(student.parentId),
            studentId: student.id,
            admissionNumber: student.admissionNumber,
            studentName: studentName || "Verified Student",
            classLabel: student.class?.name ? "Verified Student" : "Enrolled Student",
            campusName: student.school?.name || info.name,
            masked: true,
        });
    } catch (error) {
        console.error("[register-parent GET] Ward lookup error:", error);
        return portalJson(
            { found: false, error: "Unable to verify Student Admission ID." },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const { parentName, email, password, admissionNumbers, subdomain } = await req.json();

        if (!parentName || !email || !password || !admissionNumbers || !subdomain) {
            return portalJson({ error: "Missing required fields." }, { status: 400 });
        }

        // Validate password
        const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        if (!strongRegex.test(password)) {
            return portalJson({
                error: "Password must be at least 8 characters long, contain an uppercase letter, a lowercase letter, a number, and a special character."
            }, { status: 400 });
        }

        // 1. Resolve school/group tenant
        const tenant = await resolveTenant(subdomain);
        const info = getTenantInfo(tenant);
        if (!info || info.status !== "ACTIVE") {
            return portalJson({ error: "School portal not found or is suspended." }, { status: 404 });
        }

        const schoolIds = info.campuses.map(c => c.id);

        // 2. Validate parent email globally
        const existingUser = await prisma.user.findUnique({
            where: { email }
        });
        if (existingUser) {
            const sameInstitution =
                existingUser.role === "PARENT" &&
                Boolean(existingUser.schoolId && schoolIds.includes(existingUser.schoolId));
            return portalJson(
                {
                    error: sameInstitution
                        ? "A parent account with this email already exists in your school group. Please sign in and use 'Link Another Child' on your Parent Hub to add wards from any campus."
                        : "Email is already registered on the platform.",
                },
                { status: 400 }
            );
        }

        // 3. Resolve children admission numbers
        const adsList = admissionNumbers
            .split(",")
            .map((s: string) => s.trim())
            .filter(Boolean);

        if (adsList.length === 0) {
            return portalJson({ error: "At least one child admission number is required." }, { status: 400 });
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
            return portalJson({
                error: `The following admission numbers were not found: ${missingAds.join(", ")}`
            }, { status: 404 });
        }

        // Verify one-to-many relationship: each student can belong to at most one parent account
        const alreadyLinked = students.filter(s => s.parentId !== null);
        if (alreadyLinked.length > 0) {
            const names = alreadyLinked.map(s => `${s.firstName} ${s.lastName} (${s.admissionNumber})`).join(", ");
            return portalJson({
                error: `The following children are already linked to an existing parent account: ${names}`
            }, { status: 400 });
        }

        // 4. Create Parent User + Profile transactionally
        const hashedPassword = await bcrypt.hash(password, 12);
        const primarySchoolId = students[0]?.schoolId || schoolIds[0];
        if (!primarySchoolId) {
            return portalJson({ error: "Unable to associate parent with school campus." }, { status: 400 });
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

        return portalJson({
            success: true,
            message: "Parent profile registered successfully."
        }, { status: 201 });

    } catch (error) {
        console.error("Parent Registration API Error:", error);
        return portalJson({ error: "Internal server error during registration." }, { status: 500 });
    }
}
