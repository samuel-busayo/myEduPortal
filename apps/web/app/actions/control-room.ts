"use server";

import { prisma } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { sendSchoolSuspensionEmail, sendSchoolUnsuspendEmail, sendSchoolDeletionEmail, sendNewsletterEmail } from "@/lib/email";

async function checkSuperAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user || (session.user as any).role !== "SUPERADMIN") {
        throw new Error("Unauthorized");
    }
}

export async function suspendSchool(schoolId: string, reason: string) {
    try {
        await checkSuperAdmin();
        
        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            include: { users: { where: { role: "ADMIN" } } }
        });

        if (!school) return { success: false, error: "School not found" };

        await prisma.school.update({
            where: { id: schoolId },
            data: {
                status: "SUSPENDED",
                suspensionReason: reason,
                suspensionCount: { increment: 1 }
            }
        });

        // Fire suspension email to all admins of this school
        for (const admin of school.users) {
            await sendSchoolSuspensionEmail({
                adminName: admin.name || "Administrator",
                adminEmail: admin.email,
                schoolName: school.name,
                reason,
            });
        }
        
        revalidatePath("/control-room/dashboard");
        return { success: true };
    } catch (error: any) {
        return { success: false, error: error.message };
    }
}

export async function unsuspendSchool(schoolId: string) {
    try {
        await checkSuperAdmin();
        
        const school = await prisma.school.findUnique({
            where: { id: schoolId },
            include: { users: { where: { role: "ADMIN" } } }
        });

        if (!school) return { success: false, error: "School not found" };

        await prisma.school.update({
            where: { id: schoolId },
            data: {
                status: "ACTIVE",
                suspensionReason: null,
            }
        });
        
        const ROOT_DOMAIN = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
        const loginUrl = `https://${school.subdomain}.${ROOT_DOMAIN}/login`;

        // Fire unsuspend email to all admins of this school
        for (const admin of school.users) {
            await sendSchoolUnsuspendEmail({
                adminName: admin.name || "Administrator",
                adminEmail: admin.email,
                schoolName: school.name,
                loginUrl,
            });
        }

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

        // Get admin users before we delete them
        const adminUsers = await prisma.user.findMany({
            where: { schoolId, role: "ADMIN" }
        });

        await prisma.school.delete({ where: { id: schoolId } });

        console.log(`[control-room] PURGE: School "${school.name}" (${school.subdomain}) permanently deleted.`);

        // Notify admins of permanent deletion
        for (const admin of adminUsers) {
            await sendSchoolDeletionEmail({
                adminName: admin.name || "Administrator",
                adminEmail: admin.email,
                schoolName: school.name,
            });
        }

        revalidatePath("/control-room/dashboard");
        return { success: true, schoolName: school.name };
    } catch (error: any) {
        console.error("[control-room] PURGE ERROR:", error);
        return { success: false, error: error.message };
    }
}

export async function sendBulkEmail(subject: string, htmlContent: string, audience: "ALL" | "ACTIVE" | "SUSPENDED") {
    try {
        await checkSuperAdmin();

        // 1. Determine which schools to target based on audience
        const schoolFilter: any = {};
        if (audience === "ACTIVE") {
            schoolFilter.status = "ACTIVE";
        } else if (audience === "SUSPENDED") {
            schoolFilter.status = "SUSPENDED";
        }

        // 2. Query all admins belonging to those schools
        const admins = await prisma.user.findMany({
            where: {
                role: "ADMIN",
                school: schoolFilter
            },
            select: {
                email: true,
                name: true,
                school: {
                    select: { name: true }
                }
            }
        });

        if (admins.length === 0) {
            return { success: false, error: "No school administrators found matching this audience." };
        }

        // 3. Dispatch emails
        const emailPromises = admins.map(admin => 
            sendNewsletterEmail({
                recipientEmail: admin.email,
                recipientName: admin.name || "Administrator",
                subject,
                htmlContent
            })
        );

        await Promise.allSettled(emailPromises);

        return { success: true, count: admins.length };
    } catch (error: any) {
        console.error("[control-room] BULK EMAIL ERROR:", error);
        return { success: false, error: error.message };
    }
}
