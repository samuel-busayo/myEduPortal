"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { resolveParentScope } from "@/lib/parent-workspace";
import { revalidatePath } from "next/cache";

async function authenticateParent() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "PARENT" && user.role !== "SUPERADMIN") throw new Error("Forbidden");

    const scope = await resolveParentScope(user.id);
    if (!scope) throw new Error("Parent profile not found");

    return { parentId: scope.parentId, groupCampusIds: scope.groupCampusIds };
}

/**
 * Allows a logged-in parent to link a child dynamically from their dashboard
 * (supports wards enrolled in any active sibling campus of the same SchoolGroup)
 */
export async function linkChildToParentSelf(admissionNumber: string) {
    try {
        const { parentId, groupCampusIds } = await authenticateParent();

        // 1. Find student across parent's school or sibling campuses in the same SchoolGroup
        const student = await db.studentProfile.findFirst({
            where: {
                admissionNumber: { equals: admissionNumber.trim(), mode: "insensitive" },
                schoolId: { in: groupCampusIds },
                status: "ACTIVE",
            },
        });

        if (!student) {
            return { error: `Student with Admission Number "${admissionNumber}" not found in this school.` };
        }

        // 2. Enforce strict one-to-many parent relations
        if (student.parentId) {
            if (student.parentId === parentId) {
                return { error: "This student is already linked to your profile." };
            }
            return { error: "This student is already linked to another parent account." };
        }

        // 3. Link student
        await db.studentProfile.update({
            where: { id: student.id },
            data: { parentId }
        });

        // Revalidate parent pages
        revalidatePath("/parent/dashboard");
        revalidatePath("/parent/dashboard/e-notes");
        revalidatePath("/parent/dashboard/performance");
        revalidatePath("/parent/dashboard/reports");

        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to link child." };
    }
}
