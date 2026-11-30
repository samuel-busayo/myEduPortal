/**
 * Helpers to manage the "active class" cookie for teachers with multiple class assignments.
 * The cookie stores the ClassTeacher record ID that the teacher is currently operating as.
 */

export const ACTIVE_CLASS_COOKIE = "active_class_teacher_id";

/**
 * Reads the active ClassTeacher ID from server-side cookies.
 * Returns null if not set.
 */
export async function getActiveClassTeacherId(): Promise<string | null> {
    const { cookies } = await import("next/headers");
    const cookieStore = await cookies();
    return cookieStore.get(ACTIVE_CLASS_COOKIE)?.value ?? null;
}

/**
 * Given a teacher's userId, returns the effective ClassTeacher record to use.
 * Prefers the cookie-stored assignment if valid, otherwise falls back to the first assignment.
 */
export async function resolveActiveClassTeacher(
    userId: string,
    explicitActiveClassId?: string | null
) {
    const { prisma } = await import("@/lib/db");

    // Get all assignments for this teacher
    const allAssignments = await (prisma as any).classTeacher.findMany({
        where: { teacher: { userId } },
        include: {
            class: { include: { subjects: true } },
            classArm: true,
        },
        orderBy: { createdAt: "asc" },
    });

    if (allAssignments.length === 0) return { active: null, allAssignments: [] };

    const cookieId = await getActiveClassTeacherId().catch(() => null);
    const activeId = explicitActiveClassId || cookieId;

    // Use explicit header / cookie value if it belongs to this teacher's assignments
    const preferred = activeId
        ? allAssignments.find((a: any) => a.id === activeId)
        : null;

    return {
        active: preferred ?? allAssignments[0],
        allAssignments,
    };
}
