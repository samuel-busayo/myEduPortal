"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";

/**
 * Validates the current user is an Admin/SuperAdmin and returns their associated schoolId.
 * Throws errors if unauthorized.
 */
async function authenticateAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    
    const user = session.user as any;
    
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        throw new Error("Forbidden: Requires Admin privileges");
    }

    if (!user.schoolId) {
        throw new Error("Misconfiguration: No associated school found for this admin");
    }

    return { schoolId: user.schoolId };
}

/**
 * Enrolls a new student to the platform
 */
export async function addStudent(formData: FormData) {
    try {
        const { schoolId } = await authenticateAdmin();

        // Basic Info
        const firstName = formData.get("firstName") as string;
        const lastName = formData.get("lastName") as string;
        const middleName = formData.get("middleName") as string || "";
        const gender = formData.get("gender") as string;
        const dateOfBirth = formData.get("dateOfBirth") as string;

        // Academic Info
        const classId = formData.get("classId") as string;
        const classArm = formData.get("classArm") as string || "";
        let admissionNumber = formData.get("admissionNumber") as string;
        const enrollmentDate = formData.get("enrollmentDate") as string;

        // Parent / Guardian Info
        const parentName = formData.get("parentName") as string;
        const parentPhone = formData.get("parentPhone") as string;
        const parentEmail = formData.get("parentEmail") as string || "";
        const parentAddress = formData.get("parentAddress") as string || "";

        if (!firstName || !lastName || !gender || !classId || !admissionNumber || !parentName || !parentPhone) {
            return { error: "Required core fields are missing" };
        }

        const name = `${firstName} ${lastName}`.trim();

        // Ensure the class belongs to this school
        const targetClass = await db.class.findFirst({
            where: { id: classId, schoolId }
        });
        
        if (!targetClass) {
            return { error: "Invalid class selection or unauthorized" };
        }

        // Fetch School for domain formatting
        const school = await db.school.findUnique({ where: { id: schoolId } });
        if (!school) return { error: "School profile not found" };

        // Generate email: firstname.lastname@schoolsubdomain.com
        const cleanFirst = firstName.toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanLast = lastName.toLowerCase().replace(/[^a-z0-9]/g, '');
        const baseEmail = `${cleanFirst}.${cleanLast}@${school.subdomain}.com`;
        let email = baseEmail;

        // Ensure email isn't globally active / taken
        let counter = 1;
        while (await db.user.findUnique({ where: { email } })) {
            const domainSplit = baseEmail.split('@');
            email = `${domainSplit[0]}${counter}@${domainSplit[1]}`;
            counter++;
        }

        // Validate admissionNumber is unique within tenant scope
        const existingProfile = await db.studentProfile.findFirst({
            where: { admissionNumber, user: { schoolId } }
        });
        if (existingProfile) {
            return { error: `The Admission ID (${admissionNumber}) is already securely registered in this workspace` };
        }

        const defaultPassword = "studentpassword123";
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);

        await db.$transaction(async (tx: any) => {
            const newUser = await tx.user.create({
                data: {
                    name,
                    email,
                    hashedPassword,
                    role: "STUDENT",
                    schoolId
                }
            });

            await tx.studentProfile.create({
                data: {
                    userId: newUser.id,
                    admissionNumber,
                    status: "ACTIVE",
                    classId,
                    firstName,
                    lastName,
                    middleName: middleName || null,
                    gender,
                    dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date(),
                    classArm: classArm || null,
                    enrollmentDate: enrollmentDate ? new Date(enrollmentDate) : new Date(),
                    parentName,
                    parentPhone,
                    parentEmail: parentEmail || null,
                    parentAddress: parentAddress || null,
                }
            });
        });

        revalidatePath("/admin/students");
        return { success: true };

    } catch (e: any) {
        console.error("Failed to add student:", e);
        return { error: e.message || "An unexpected error occurred processing admission" };
    }
}

/**
 * Onboards a new Teacher to the platform
 */
export async function addTeacher(formData: FormData) {
    try {
        const { schoolId } = await authenticateAdmin();

        const name = formData.get("name") as string;
        const email = formData.get("email") as string;

        if (!name || !email) {
            return { error: "Name and email are required" };
        }

        // Check if email exists
        const existingUser = await db.user.findUnique({ where: { email } });
        if (existingUser) {
            return { error: "A user with this email already exists" };
        }

        // Create the user core account
        const defaultPassword = "teacherpassword123";
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);

        await db.$transaction(async (tx: any) => {
            const newUser = await tx.user.create({
                data: {
                    name,
                    email,
                    hashedPassword,
                    role: "TEACHER",
                    schoolId
                }
            });

            // Create internal TeacherProfile
            await tx.teacherProfile.create({
                data: {
                    userId: newUser.id
                }
            });
        });

        revalidatePath("/admin/teachers");
        return { success: true };

    } catch (e: any) {
        console.error("Failed to add teacher:", e);
        return { error: e.message || "An unexpected error occurred" };
    }
}

/**
 * Removes a student profile and their associated user account
 */
export async function deleteStudent(studentProfileId: string) {
    try {
        const { schoolId } = await authenticateAdmin();

        // Verify the student belongs to this school
        const profile = await db.studentProfile.findFirst({
            where: { id: studentProfileId },
            include: { user: { select: { id: true, schoolId: true } } }
        });

        if (!profile || profile.user.schoolId !== schoolId) {
            return { error: "Student not found or access denied" };
        }

        // Delete the user — cascades to studentProfile via DB relation
        await db.user.delete({ where: { id: profile.user.id } });

        revalidatePath("/admin/students");
        revalidatePath("/admin");
        return { success: true };
    } catch (e: any) {
        console.error("Failed to delete student:", e);
        return { error: "Failed to remove student. They may have existing score records." };
    }
}

/**
 * Removes a teacher profile and their associated user account
 */
export async function deleteTeacher(teacherProfileId: string) {
    try {
        const { schoolId } = await authenticateAdmin();

        const profile = await db.teacherProfile.findFirst({
            where: { id: teacherProfileId },
            include: { user: { select: { id: true, schoolId: true } } }
        });

        if (!profile || profile.user.schoolId !== schoolId) {
            return { error: "Teacher not found or access denied" };
        }

        await db.user.delete({ where: { id: profile.user.id } });

        revalidatePath("/admin/teachers");
        revalidatePath("/admin");
        return { success: true };
    } catch (e: any) {
        console.error("Failed to delete teacher:", e);
        return { error: "Failed to remove teacher." };
    }
}

/**
 * Updates the school's institutional name
 */
export async function updateSchoolName(formData: FormData) {
    try {
        const { schoolId } = await authenticateAdmin();

        const name = formData.get("schoolName") as string;
        if (!name || name.trim().length < 3) {
            return { error: "School name must be at least 3 characters." };
        }

        await db.school.update({
            where: { id: schoolId },
            data: { name: name.trim() }
        });

        revalidatePath("/admin/settings");
        revalidatePath("/admin");
        return { success: true };
    } catch (e: any) {
        console.error("Failed to update school:", e);
        return { error: e.message || "Failed to update school profile." };
    }
}

/**
 * Assigns a class to a teacher (or un-assigns)
 */
export async function assignClassToTeacher(teacherProfileId: string, classId: string, assign: boolean) {
    try {
        const { schoolId } = await authenticateAdmin();

        // Verify class belongs to this school
        const cls = await db.class.findFirst({ where: { id: classId, schoolId } });
        if (!cls) return { error: "Class not found" };

        await db.teacherProfile.update({
            where: { id: teacherProfileId },
            data: {
                classes: assign
                    ? { connect: { id: classId } }
                    : { disconnect: { id: classId } }
            }
        });

        revalidatePath("/admin/teachers");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}
