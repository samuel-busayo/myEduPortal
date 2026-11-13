"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import {
    AnnouncementTarget,
    MAX_ANNOUNCEMENT_FILE_BYTES,
    parseAnnouncementContent,
    serializeAnnouncementContent,
} from "@/lib/announcements";
import { deleteENote, getPublicUrlFromPath, isProd } from "@/lib/enotes-storage";

async function authenticateAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") throw new Error("Forbidden");
    if (!user.schoolId) throw new Error("No school bound");
    return {
        schoolId: user.schoolId as string,
        senderName: (user.name as string) || "School Administration",
    };
}

async function authenticateParent() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "PARENT") throw new Error("Forbidden");
    if (!user.schoolId) throw new Error("No school bound");

    const parent = await db.parentProfile.findUnique({
        where: { userId: user.id },
    });
    if (!parent) throw new Error("Parent profile not found");

    return { parentId: parent.id, schoolId: user.schoolId as string };
}

/**
 * Publishes a targeted school announcement (supports text, 20MB attachment, or both)
 */
export async function sendSchoolAnnouncement(data: {
    title: string;
    content?: string;
    targets: AnnouncementTarget[];
    attachment?: {
        storagePath: string;
        fileName: string;
        fileSize: number;
        mimeType: string;
    } | null;
}) {
    try {
        const { schoolId, senderName } = await authenticateAdmin();

        const cleanTitle = (data.title || "").trim();
        const cleanBody = (data.content || "").trim();
        const validTargets = (data.targets || []).filter((t) =>
            ["CLASS_TEACHERS", "TEACHERS", "STUDENTS", "PARENTS"].includes(t)
        );

        if (!cleanTitle) {
            return { error: "Announcement title is required." };
        }
        if (validTargets.length === 0) {
            return { error: "Please select at least one recipient group." };
        }
        if (!cleanBody && !data.attachment) {
            return {
                error: "Please provide announcement text, a file attachment, or both.",
            };
        }
        if (data.attachment && data.attachment.fileSize > MAX_ANNOUNCEMENT_FILE_BYTES) {
            return { error: "Attachment exceeds the 20 MB maximum size limit." };
        }

        const attachmentMeta = data.attachment
            ? {
                  fileUrl: isProd
                      ? getPublicUrlFromPath(data.attachment.storagePath)
                      : data.attachment.storagePath,
                  fileName: data.attachment.fileName,
                  fileSize: data.attachment.fileSize,
                  mimeType: data.attachment.mimeType || "application/octet-stream",
              }
            : null;

        const serializedContent = serializeAnnouncementContent({
            body: cleanBody,
            targets: validTargets,
            attachment: attachmentMeta,
            senderName,
        });

        const message = await db.parentMessage.create({
            data: {
                title: cleanTitle,
                content: serializedContent,
                schoolId,
            },
        });

        revalidatePath("/admin/announcements");
        revalidatePath("/admin/parents");
        revalidatePath("/parent/dashboard/notifications");
        revalidatePath("/student/notifications");
        revalidatePath("/teacher/notifications");
        revalidatePath("/class/notifications");

        return { success: true, messageId: message.id };
    } catch (e: any) {
        return { error: e.message || "Failed to publish announcement." };
    }
}

/**
 * Legacy helper preserved for backward compatibility
 */
export async function sendParentMessage(data: { title: string; content: string }) {
    return sendSchoolAnnouncement({
        title: data.title,
        content: data.content,
        targets: ["PARENTS"],
        attachment: null,
    });
}

/**
 * Deletes an announcement and its stored file attachment (Admin action)
 */
export async function deleteSchoolAnnouncement(messageId: string) {
    try {
        const { schoolId } = await authenticateAdmin();

        const existing = await db.parentMessage.findFirst({
            where: { id: messageId, schoolId },
        });
        if (!existing) {
            return { error: "Announcement not found." };
        }

        const parsed = parseAnnouncementContent(existing.content);
        if (parsed.attachment?.fileUrl) {
            await deleteENote(parsed.attachment.fileUrl).catch(() => {});
        }

        await db.parentMessage.delete({
            where: { id: messageId },
        });

        revalidatePath("/admin/announcements");
        revalidatePath("/admin/parents");
        revalidatePath("/parent/dashboard/notifications");
        revalidatePath("/student/notifications");
        revalidatePath("/teacher/notifications");
        revalidatePath("/class/notifications");

        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to delete announcement." };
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
            orderBy: { createdAt: "desc" },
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

        const [allMessages, readEntries] = await Promise.all([
            db.parentMessage.findMany({
                where: { schoolId },
                select: { id: true, content: true },
            }),
            db.parentMessageRead.findMany({
                where: { parentId },
                select: { parentMessageId: true },
            }),
        ]);

        const readSet = new Set(readEntries.map((r) => r.parentMessageId));
        const parentTargetedMessages = allMessages.filter((msg) => {
            const parsed = parseAnnouncementContent(msg.content);
            return parsed.targets.includes("PARENTS");
        });

        const unreadCount = parentTargetedMessages.filter((m) => !readSet.has(m.id)).length;
        return { count: Math.max(0, unreadCount) };
    } catch {
        return { count: 0 };
    }
}

/**
 * Fetches all broadcasts targeted to parents for the parent notification view
 */
export async function getParentMessagesForParent() {
    try {
        const { parentId, schoolId } = await authenticateParent();

        const [messages, readEntries] = await Promise.all([
            db.parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" },
            }),
            db.parentMessageRead.findMany({
                where: { parentId },
            }),
        ]);

        const readSet = new Set(readEntries.map((r) => r.parentMessageId));

        const formatted = messages
            .map((msg) => {
                const parsed = parseAnnouncementContent(msg.content);
                return {
                    id: msg.id,
                    title: msg.title,
                    content: parsed.body,
                    targets: parsed.targets,
                    attachment: parsed.attachment,
                    senderName: parsed.senderName,
                    createdAt: msg.createdAt,
                    isRead: readSet.has(msg.id),
                };
            })
            .filter((msg) => msg.targets.includes("PARENTS"));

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
                    parentId,
                },
            },
            create: {
                parentMessageId: messageId,
                parentId,
            },
            update: {},
        });

        revalidatePath("/parent/dashboard/notifications");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to mark message as read." };
    }
}
