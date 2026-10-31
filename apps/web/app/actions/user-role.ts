"use server";

import { prisma } from "@/lib/db";

/**
 * Resolves the specific portal role for a user.
 */
export async function getPortalRole(userId: string, baseRole: string) {
    const role = (baseRole || "").toUpperCase();
    console.log(`[AUTH] Resolving Portal Role | UserID: ${userId} | BaseRole: ${role}`);

    // Fast-path for administrative roles
    if (role === "SUPERADMIN") return "super";
    if (role === "DIRECTOR") return "director";
    if (role === "ADMIN") return "admin";
    if (role === "STUDENT") return "student";
    if (role === "PARENT") return "parent";
    
    if (role === "TEACHER") {
        try {
            // Check for Class Teacher assignment - this is the only case needing a DB hit
            const classTeacherAssignment = await (prisma as any).classTeacher.findFirst({
                where: { teacher: { userId } },
                select: { id: true }
            });

            if (classTeacherAssignment) {
                console.log(`[AUTH] Resolved: class-teacher`);
                return "class-teacher";
            }
        } catch (e) {
            console.error(`[AUTH-ERROR] Teacher profile lookup failed:`, e);
        }
        // Default for all other TEACHER role holders
        console.log(`[AUTH] Resolved: teacher`);
        return "teacher";
    }

    console.log(`[AUTH] Resolved: guest`);
    return "guest";
}

/**
 * Determines the target dashboard path for a user.
 */
export async function getUserDashboardRedirect(userId: string, baseRole: string) {
    const role = await getPortalRole(userId, baseRole);
    
    const paths: Record<string, string> = {
        "super": "/control-room/dashboard",
        "director": "/director",
        "admin": "/admin",
        "class-teacher": "/class",
        "teacher": "/teacher",
        "student": "/student",
        "parent": "/parent/dashboard"
    };

    const target = paths[role] || "/login";
    console.log(`[AUTH-REDIRECT] Final Target: ${target}`);
    return target;
}
