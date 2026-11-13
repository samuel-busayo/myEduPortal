"use server";

import { getServerSession } from "next-auth/next";
import { revalidatePath } from "next/cache";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import {
    AnnouncementAttachment,
    MAX_ANNOUNCEMENT_FILE_BYTES,
} from "@/lib/announcements";
import { deleteENote, getPublicUrlFromPath } from "@/lib/enotes-storage";

async function resolveDirectorGroup() {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        throw new Error("Unauthorized");
    }

    const user = session.user as any;
    if (user.role !== "DIRECTOR" && user.role !== "SUPERADMIN") {
        throw new Error("Forbidden: Requires School Director privileges");
    }

    if (user.role === "SUPERADMIN") {
        const firstGroup = await db.schoolGroup.findFirst({
            orderBy: { createdAt: "asc" },
            select: { id: true, name: true },
        });
        if (!firstGroup) {
            throw new Error("No School Group configured");
        }
        return { userId: user.id as string, groupId: firstGroup.id, groupName: firstGroup.name };
    }

    const profile = await db.directorProfile.findUnique({
        where: { userId: user.id },
        select: {
            groupId: true,
            group: { select: { id: true, name: true } },
        },
    });

    if (!profile?.group) {
        throw new Error("Director profile not linked to a School Group");
    }

    return {
        userId: user.id as string,
        groupId: profile.group.id,
        groupName: profile.group.name,
    };
}

export async function getDirectorAnnouncementsData() {
    try {
        const { groupId, groupName } = await resolveDirectorGroup();

        const campuses = await db.school.findMany({
            where: { groupId },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                name: true,
                campusName: true,
                status: true,
            },
        });

        const campusIds = campuses.map((c) => c.id);
        const campusMap = new Map(
            campuses.map((c) => [
                c.id,
                {
                    campusName: c.campusName || c.name || "Main Campus",
                    status: c.status,
                },
            ])
        );

        // Strictly Campus Administrators only (role = ADMIN inside the director's campuses)
        const adminUsers = campusIds.length
            ? await db.user.findMany({
                  where: {
                      schoolId: { in: campusIds },
                      role: "ADMIN",
                  },
                  orderBy: [{ name: "asc" }],
                  select: {
                      id: true,
                      name: true,
                      email: true,
                      schoolId: true,
                      adminProfile: {
                          select: {
                              id: true,
                              roleTitle: true,
                              isApproved: true,
                          },
                      },
                  },
              })
            : [];

        const admins = adminUsers
            .map((u) => {
                const campus = u.schoolId ? campusMap.get(u.schoolId) : null;
                return {
                    id: u.id,
                    name: u.name,
                    email: u.email,
                    roleTitle: u.adminProfile?.roleTitle || "Campus Administrator",
                    isApproved: u.adminProfile?.isApproved ?? true,
                    campusId: u.schoolId || "",
                    campusName: campus?.campusName || "Main Campus",
                    campusStatus: campus?.status || "ACTIVE",
                };
            })
            .sort((a, b) =>
                a.campusName.localeCompare(b.campusName) || a.name.localeCompare(b.name)
            );

        const adminLookup = new Map(admins.map((a) => [a.id, a]));

        const rawAnnouncements = await db.directorAnnouncement.findMany({
            where: { groupId },
            orderBy: { createdAt: "desc" },
            include: {
                sender: { select: { id: true, name: true } },
            },
        });

        const announcements = rawAnnouncements.map((ann) => ({
            id: ann.id,
            title: ann.title,
            content: ann.content,
            fileName: ann.fileName,
            fileUrl: ann.fileUrl,
            fileSize: ann.fileSize,
            mimeType: ann.mimeType,
            downloadUrl: ann.fileUrl ? `/api/director/announcements/${ann.id}/download` : null,
            targetAdminIds: ann.targetAdminIds,
            readByAdminIds: ann.readByAdminIds,
            targetAdmins: ann.targetAdminIds.map((id) => {
                const match = adminLookup.get(id);
                return match
                    ? {
                          id: match.id,
                          name: match.name,
                          campusName: match.campusName,
                          roleTitle: match.roleTitle,
                      }
                    : {
                          id,
                          name: "Former Campus Admin",
                          campusName: "Unknown Campus",
                          roleTitle: "Admin",
                      };
            }),
            senderName: ann.sender?.name || "School Director",
            createdAt: ann.createdAt.toISOString(),
        }));

        return {
            success: true,
            institutionName: groupName,
            campuses: campuses.map((c) => ({
                id: c.id,
                campusName: c.campusName || c.name || "Main Campus",
                status: c.status,
            })),
            admins,
            announcements,
        };
    } catch (error: any) {
        console.error("getDirectorAnnouncementsData Error:", error);
        return {
            success: false,
            error: error?.message || "Failed to load director announcements.",
        };
    }
}

export async function sendDirectorAnnouncement(input: {
    title: string;
    content?: string;
    targetAdminIds: string[];
    attachment?: (AnnouncementAttachment & { storagePath?: string }) | null;
}) {
    try {
        const { userId, groupId } = await resolveDirectorGroup();

        const title = input.title?.trim() || "";
        const content = input.content?.trim() || "";

        if (!title) {
            return { success: false, error: "Announcement headline is required." };
        }

        if (!content && !input.attachment) {
            return {
                success: false,
                error: "Please enter a message or attach a file (up to 20 MB).",
            };
        }

        const requestedIds = Array.from(
            new Set(
                (Array.isArray(input.targetAdminIds) ? input.targetAdminIds : [])
                    .map((id) => (typeof id === "string" ? id.trim() : ""))
                    .filter(Boolean)
            )
        );

        if (requestedIds.length === 0) {
            return {
                success: false,
                error: "Select at least one Campus Administrator recipient.",
            };
        }

        const campuses = await db.school.findMany({
            where: { groupId },
            select: { id: true },
        });
        const campusIds = campuses.map((c) => c.id);

        if (campusIds.length === 0) {
            return { success: false, error: "No campuses belong to this School Group." };
        }

        // Enforce strictly individual Campus Admins within the Director's group
        const validAdmins = await db.user.findMany({
            where: {
                id: { in: requestedIds },
                role: "ADMIN",
                schoolId: { in: campusIds },
            },
            select: { id: true },
        });

        const validAdminIds = validAdmins.map((a) => a.id);
        if (validAdminIds.length !== requestedIds.length) {
            return {
                success: false,
                error: "One or more selected recipients are not valid Campus Admins in your institution.",
            };
        }

        let finalFileName: string | null = null;
        let finalFileUrl: string | null = null;
        let finalFileSize: number | null = null;
        let finalMimeType: string | null = null;

        if (input.attachment) {
            if (input.attachment.fileSize > MAX_ANNOUNCEMENT_FILE_BYTES) {
                return {
                    success: false,
                    error: "Attachment exceeds the 20 MB maximum limit.",
                };
            }
            const rawPathOrUrl =
                input.attachment.storagePath && input.attachment.storagePath !== "local"
                    ? input.attachment.storagePath
                    : input.attachment.fileUrl;

            const resolvedUrl =
                rawPathOrUrl.startsWith("http") || rawPathOrUrl.startsWith("/")
                    ? rawPathOrUrl
                    : getPublicUrlFromPath(rawPathOrUrl);

            finalFileName = input.attachment.fileName;
            finalFileUrl = resolvedUrl;
            finalFileSize = input.attachment.fileSize;
            finalMimeType = input.attachment.mimeType || "application/octet-stream";
        }

        const created = await db.directorAnnouncement.create({
            data: {
                groupId,
                senderId: userId,
                title,
                content,
                fileName: finalFileName,
                fileUrl: finalFileUrl,
                fileSize: finalFileSize,
                mimeType: finalMimeType,
                targetAdminIds: validAdminIds,
                readByAdminIds: [],
            },
        });

        revalidatePath("/director/announcements");
        revalidatePath("/admin/notifications");

        return {
            success: true,
            announcementId: created.id,
            recipientCount: validAdminIds.length,
        };
    } catch (error: any) {
        console.error("sendDirectorAnnouncement Error:", error);
        return {
            success: false,
            error: error?.message || "Failed to send announcement.",
        };
    }
}

export async function deleteDirectorAnnouncement(announcementId: string) {
    try {
        const { groupId } = await resolveDirectorGroup();

        const existing = await db.directorAnnouncement.findUnique({
            where: { id: announcementId },
            select: { id: true, groupId: true, fileUrl: true },
        });

        if (!existing || existing.groupId !== groupId) {
            return { success: false, error: "Announcement not found." };
        }

        if (existing.fileUrl) {
            try {
                await deleteENote(existing.fileUrl);
            } catch {
                // Storage deletion failure should not block DB cleanup
            }
        }

        await db.directorAnnouncement.delete({
            where: { id: announcementId },
        });

        revalidatePath("/director/announcements");
        revalidatePath("/admin/notifications");

        return { success: true };
    } catch (error: any) {
        console.error("deleteDirectorAnnouncement Error:", error);
        return {
            success: false,
            error: error?.message || "Failed to delete announcement.",
        };
    }
}
