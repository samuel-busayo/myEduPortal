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

/**
 * PERMANENT HARD DELETE — irreversible.
 *
 * Deletes the school record and ALL child data (students, teachers, classes,
 * exams, submissions, scores, etc.) via Postgres CASCADE.
 *
 * Strictly scoped: only the record with `id === schoolId` is affected.
 * No other school's data is ever touched.
 */
export async function purgeSchool(schoolId: string) {
    try {
        await checkSuperAdmin();

        // Safety: confirm the school actually exists before attempting delete
        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            select: { id: true, name: true, subdomain: true },
        });

        if (!school) {
            return { success: false, error: "School not found." };
        }

        // Single delete — Postgres ON DELETE CASCADE propagates to all child rows:
        //   Users > StudentProfiles, TeacherProfiles
        //   Classes > ClassArms, Subjects, Exams > Questions > Options
        //   ExamSubmissions > ExamAnswers
        //   AcademicSessions > AcademicTerms > Scores
        //   ENote, GradingSystem, ReportSettings, etc.
        await prisma.school.delete({ where: { id: schoolId } });

        console.log(`[control-room] PURGE: School "${school.name}" (${school.subdomain}) permanently deleted.`);

        revalidatePath("/control-room/dashboard");
        return { success: true, schoolName: school.name };
    } catch (error: any) {
        console.error("[control-room] PURGE ERROR:", error);
        return { success: false, error: error.message };
    }
}
