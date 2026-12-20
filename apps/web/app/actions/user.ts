"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { sendProfileUpdateEmail } from "@/lib/email";

export async function updateUserProfile(data: { name: string; email: string; password?: string }) {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) {
            throw new Error("Unauthorized");
        }

        const userId = (session.user as any).id;
        if (!userId) throw new Error("Invalid session context");

        if (!data.name?.trim() || !data.email?.trim()) {
            throw new Error("Name and Email are required fields");
        }

        if (data.email.trim() !== session.user.email) {
            const existing = await db.user.findUnique({
                where: { email: data.email.trim() },
            });
            if (existing) {
                throw new Error("This email is already registered to another account");
            }
        }

        const updatePayload: any = {
            name: data.name.trim(),
            email: data.email.trim(),
        };

        if (data.password && data.password.trim().length > 0) {
            const user = await db.user.findUnique({
                where: { id: userId },
                select: { role: true, school: { select: { subdomain: true } } },
            });

            if (!user) throw new Error("User not found");

            if (user.role === "STUDENT") {
                throw new Error(
                    "Student self-service password changes are disabled. Contact your school administrator for PIN help."
                );
            }

            if ((user as any).school?.subdomain === "demo") {
                throw new Error("Password changes are disabled in demo mode.");
            }

            if (["ADMIN", "TEACHER", "DIRECTOR", "SUPERADMIN"].includes(user.role)) {
                const strongRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,}$/;
                if (!strongRegex.test(data.password)) {
                    throw new Error(
                        "Staff must use a strong password (8+ characters, including uppercase, lowercase, number, and a special character)."
                    );
                }
            } else if (data.password.length < 6) {
                throw new Error("Password must be at least 6 characters long.");
            }

            updatePayload.hashedPassword = await bcrypt.hash(data.password, 12);
            // Wipe AES vault copy once user sets their own personal password
            updatePayload.encryptedPassword = null;
            updatePayload.mustChangePassword = false;
        }

        // Security: Users cannot self-modify AdminProfile.roleTitle after RBAC scoping
        await db.user.update({
            where: { id: userId },
            data: updatePayload,
        });

        const emailChanged = data.email.trim() !== session.user.email;
        const passwordChanged = !!(data.password && data.password.trim().length > 0);

        if (emailChanged || passwordChanged) {
            await sendProfileUpdateEmail({
                userName: data.name.trim(),
                userEmail: data.email.trim(),
                emailChanged,
                passwordChanged,
            });
        }

        revalidatePath("/", "layout");
        revalidatePath("/profile");
        revalidatePath("/control-room/profile");

        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to update profile" };
    }
}
