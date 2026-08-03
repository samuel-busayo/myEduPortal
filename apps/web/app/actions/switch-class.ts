"use server";

import { cookies } from "next/headers";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { ACTIVE_CLASS_COOKIE } from "@/lib/active-class";

/**
 * Switches the active class teacher assignment for the logged-in teacher.
 * Validates the classTeacherId actually belongs to this teacher before setting cookie.
 */
export async function switchActiveClass(classTeacherId: string) {
    const session = await getServerSession(authOptions);
    if (!session?.user) return { error: "Unauthorized" };
    const user = session.user as any;

    // Verify this assignment belongs to the current teacher
    const assignment = await (db as any).classTeacher.findFirst({
        where: {
            id: classTeacherId,
            teacher: { userId: user.id },
        },
        include: { class: true, classArm: true },
    });

    if (!assignment) return { error: "Assignment not found or access denied" };

    // Set the cookie (30-day expiry)
    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_CLASS_COOKIE, classTeacherId, {
        maxAge: 60 * 60 * 24 * 30,
        path: "/",
        httpOnly: true,
        sameSite: "lax",
    });

    revalidatePath("/class", "layout");
    return { success: true };
}
