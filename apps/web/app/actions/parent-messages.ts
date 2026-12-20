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
import { getParentMessagesAcrossCampuses, resolveParentScope } from "@/lib/parent-workspace";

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

    const scope = await resolveParentScope(user.id);
    if (!scope) throw new Error("Parent profile not found");

    return {
        parentId: scope.parentId,
        schoolId: scope.homeSchoolId,
        accessibleSchoolIds: scope.accessibleSchoolIds,
    };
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
        const { parentId, accessibleSchoolIds } = await authenticateParent();
        const { unreadCount } = await getParentMessagesAcrossCampuses(
            parentId,
            accessibleSchoolIds
        );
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
        const { parentId, accessibleSchoolIds } = await authenticateParent();
        const { messages } = await getParentMessagesAcrossCampuses(
            parentId,
            accessibleSchoolIds
        );
        return { messages };
    } catch (e: any) {
        return { error: e.message || "Failed to load notifications." };
    }
}

/**
 * Marks a specific notification message as read by the parent
 */
export async function markMessageAsRead(messageId: string) {
    try {
        const { parentId, accessibleSchoolIds } = await authenticateParent();
        const msg = await db.parentMessage.findFirst({
            where: { id: messageId, schoolId: { in: accessibleSchoolIds } },
            select: { id: true, schoolId: true },
        });
        if (!msg) return { error: "Message not found." };

        await db.parentMessageRead.upsert({
            where: {
                parentMessageId_parentId: {
                    parentMessageId: msg.id,
                    parentId,
                },
            },
            create: {
                parentMessageId: msg.id,
                parentId,
                schoolId: msg.schoolId,
            },
            update: {},
        });

        revalidatePath("/parent/dashboard/notifications");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to mark message as read." };
    }
}
