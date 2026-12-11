"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { resolveGroupCampusIdsForSchool } from "@/lib/parent-workspace";
import { revalidatePath } from "next/cache";

async function authenticateAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") throw new Error("Forbidden");
    if (!user.schoolId) throw new Error("No school bound");
    return { schoolId: user.schoolId };
}

/**
 * Links a student to a parent profile manually via admission number
 * (supports sibling campuses within the same SchoolGroup)
 */
export async function linkStudentToParent(parentProfileId: string, admissionNumber: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        const { campusIds } = await resolveGroupCampusIdsForSchool(schoolId);

        // 1. Verify parent and student belong to this school or sibling campuses in the SchoolGroup
        const [parent, student] = await Promise.all([
            db.parentProfile.findFirst({
                where: { id: parentProfileId, schoolId: { in: campusIds } },
                select: { id: true },
            }),
            db.studentProfile.findFirst({
                where: {
                    admissionNumber: { equals: admissionNumber.trim(), mode: "insensitive" },
                    schoolId: { in: campusIds },
                },
            }),
        ]);

        if (!parent) {
            return { error: "Parent profile not found in this school network." };
        }
        if (!student) {
            return { error: `Student with Admission Number "${admissionNumber}" not found.` };
        }

        // 2. Check if student is already linked to another parent
        if (student.parentId) {
            if (student.parentId === parentProfileId) {
                return { error: "This student is already linked to this parent." };
            }
            return { error: "This student is already linked to another parent account." };
        }

        // 3. Link student
        await db.studentProfile.update({
            where: { id: student.id },
            data: { parentId: parentProfileId }
        });

        revalidatePath("/admin/parents");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to link student." };
    }
}

/**
 * Unlinks a student from a parent profile
 */
export async function unlinkStudentFromParent(studentId: string) {
    try {
        const { schoolId } = await authenticateAdmin();

        // Verify the student belongs to this school
        const student = await db.studentProfile.findFirst({
            where: { id: studentId, schoolId }
        });

        if (!student) {
            return { error: "Student not found." };
        }

        // Unlink
        await db.studentProfile.update({
            where: { id: studentId },
            data: { parentId: null }
        });

        revalidatePath("/admin/parents");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to unlink student." };
    }
}

/**
 * Deletes a parent user account
 */
export async function deleteParentAccount(parentProfileId: string) {
    try {
        const { schoolId } = await authenticateAdmin();

        // Find the parent profile
        const parent = await db.parentProfile.findFirst({
            where: { id: parentProfileId, schoolId },
            include: { user: true }
        });

        if (!parent) {
            return { error: "Parent profile not found." };
        }

        // Delete the User record (Cascade deletes the ParentProfile, SetNull clears student.parentId)
        await db.user.delete({
            where: { id: parent.userId }
        });

        revalidatePath("/admin/parents");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to delete parent account." };
    }
}
