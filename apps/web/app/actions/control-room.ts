"use server";

import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";

async function checkSuperAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "SUPERADMIN") {
        throw new Error("Unauthorized");
    }
}

export async function suspendSchool(schoolId: string, reason: string) {
    try {
        await checkSuperAdmin();
        
        await prisma.school.update({
            where: { id: schoolId },
            data: {
                status: "SUSPENDED",
                suspensionReason: reason,
                suspensionCount: { increment: 1 }
            }
        });
        
        revalidatePath("/control-room/dashboard");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function unsuspendSchool(schoolId: string) {
    try {
        await checkSuperAdmin();
        
        await prisma.school.update({
            where: { id: schoolId },
            data: {
                status: "ACTIVE",
                suspensionReason: null,
            }
        });
        
        revalidatePath("/control-room/dashboard");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function softDeleteSchool(schoolId: string) {
    try {
        await checkSuperAdmin();
        
        await prisma.school.update({
            where: { id: schoolId },
            data: {
                status: "DELETED",
                deletedAt: new Date(),
            }
        });
        
        revalidatePath("/control-room/dashboard");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}
