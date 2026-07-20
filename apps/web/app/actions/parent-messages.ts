"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";

async function authenticateAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") throw new Error("Forbidden");
    if (!user.schoolId) throw new Error("No school bound");
    return { schoolId: user.schoolId };
}

async function authenticateParent() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "PARENT") throw new Error("Forbidden");
    if (!user.schoolId) throw new Error("No school bound");

    const parent = await db.parentProfile.findUnique({
        where: { userId: user.id }
    });
    if (!parent) throw new Error("Parent profile not found");

    return { parentId: parent.id, schoolId: user.schoolId };
}

/**
 * Sends a message to all parents of the school (School Admin action)
 */
export async function sendParentMessage(data: { title: string; content: string }) {
    try {
        const { schoolId } = await authenticateAdmin();

        if (!data.title?.trim() || !data.content?.trim()) {
            return { error: "Title and content cannot be empty." };
        }

        const message = await db.parentMessage.create({
            data: {
                title: data.title.trim(),
                content: data.content.trim(),
                schoolId
            }
        });

        revalidatePath("/admin/parents");
        revalidatePath("/parent/dashboard/notifications");
        return { success: true, messageId: message.id };
    } catch (e: any) {
        return { error: e.message || "Failed to broadcast message." };
    }
}

/**
 * Fetches all sent broadcast messages for the admin directory view
 */
export async function getParentBroadcasts() {
    try {
        const { schoolId } = await authenticateAdmin();

        const messages = await db.parentMessage.findMany({
            where: { schoolId },
            orderBy: { createdAt: "desc" }
        });

        return { messages };
    } catch (e: any) {
        return { error: e.message || "Failed to fetch broadcasts." };
    }
}

/**
 * Fetches the count of unread parent messages for the bell notification badge
 */
export async function getUnreadParentMessagesCount() {
    try {
        const { parentId, schoolId } = await authenticateParent();

        const totalMessages = await db.parentMessage.count({
            where: { schoolId }
        });

        const readMessages = await db.parentMessageRead.count({
            where: {
                parentId,
                parentMessage: { schoolId }
            }
        });

        return { count: Math.max(0, totalMessages - readMessages) };
    } catch (e: any) {
        return { count: 0 };
    }
}

/**
 * Fetches all broadcasts for the parent notification layout view
 */
export async function getParentMessagesForParent() {
    try {
        const { parentId, schoolId } = await authenticateParent();

        const [messages, readEntries] = await Promise.all([
            db.parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" }
            }),
            db.parentMessageRead.findMany({
                where: { parentId }
            })
        ]);

        const readSet = new Set(readEntries.map(r => r.parentMessageId));

        const formatted = messages.map(msg => ({
            id: msg.id,
            title: msg.title,
            content: msg.content,
            createdAt: msg.createdAt,
            isRead: readSet.has(msg.id)
        }));

        return { messages: formatted };
    } catch (e: any) {
        return { error: e.message || "Failed to load notifications." };
    }
}

/**
 * Marks a specific notification message as read by the parent
 */
export async function markMessageAsRead(messageId: string) {
    try {
        const { parentId } = await authenticateParent();

        await db.parentMessageRead.upsert({
            where: {
                parentMessageId_parentId: {
                    parentMessageId: messageId,
                    parentId
                }
            },
            create: {
                parentMessageId: messageId,
                parentId
            },
            update: {}
        });

        revalidatePath("/parent/dashboard/notifications");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to mark message as read." };
    }
}
