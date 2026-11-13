"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
    AnnouncementAttachment,
    formatBytes,
    parseAnnouncementContent,
} from "@/lib/announcements";

export type TeacherNotificationCategory =
    | "Announcements"
    | "Assessments & CBT"
    | "Scores & Reports";

export type TeacherNotificationPriority = "urgent" | "attention" | "info";

export interface TeacherNotificationItem {
    id: string;
    category: TeacherNotificationCategory;
    priority: TeacherNotificationPriority;
    title: string;
    description: string;
    href: string;
    actionLabel: string;
    createdAt: string;
    announcementBody?: string;
    senderName?: string;
    attachment?: (AnnouncementAttachment & { downloadUrl: string }) | null;
}

export async function getTeacherNotifications(): Promise<{
    success: boolean;
    schoolName?: string;
    teacherName?: string;
    roleBadge?: string;
    dashboardHref?: string;
    themePrimary?: string;
    notifications: TeacherNotificationItem[];
    error?: string;
}> {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return { success: false, notifications: [], error: "Not authenticated." };
        }
        const user = session.user as any;
        if (user.role !== "TEACHER") {
            return { success: false, notifications: [], error: "Unauthorized." };
        }

        const teacherProfile = await db.teacherProfile.findUnique({
            where: { userId: user.id },
            include: {
                user: {
                    select: {
                        name: true,
                        schoolId: true,
                        school: { select: { name: true, themePrimary: true } },
                    },
                },
                classTeacherRoles: {
                    include: {
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                },
                subjectAssignments: {
                    include: {
                        subject: { select: { id: true, name: true } },
                        class: { select: { id: true, name: true } },
                    },
                },
            },
        });

        if (!teacherProfile || !teacherProfile.user.schoolId) {
            return { success: false, notifications: [], error: "Teacher profile not found." };
        }

        const schoolId = teacherProfile.user.schoolId;
        const isClassTeacher = teacherProfile.classTeacherRoles.length > 0;
        const isSubjectTeacher =
            teacherProfile.subjectAssignments.length > 0 || !isClassTeacher;
        const assignedSubjectIds = teacherProfile.subjectAssignments.map(
            (a) => a.subjectId
        );
        const managedClassIds = teacherProfile.classTeacherRoles.map((r) => r.classId);

        const [
            rawAnnouncements,
            pendingSubmissions,
            teacherScoreSubmissions,
            classScoreSubmissions,
        ] = await Promise.all([
            db.parentMessage
                .findMany({
                    where: { schoolId },
                    orderBy: { createdAt: "desc" },
                    take: 40,
                })
                .catch(() => []),
            (db as any).examSubmission
                .findMany({
                    where: {
                        schoolId,
                        status: "SUBMITTED",
                        syncStatus: "SYNCED",
                        exam: {
                            OR: [
                                { createdBy: user.id },
                                ...(assignedSubjectIds.length > 0
                                    ? [{ subjectId: { in: assignedSubjectIds } }]
                                    : []),
                            ],
                        },
                    },
                    include: {
                        student: { select: { firstName: true, lastName: true } },
                        exam: {
                            select: {
                                id: true,
                                title: true,
                                assessmentType: true,
                                allowFileUpload: true,
                                subject: { select: { name: true } },
                            },
                        },
                    },
                    orderBy: { submittedAt: "desc" },
                    take: 25,
                })
                .catch(() => []),
            db.scoreSubmission
                .findMany({
                    where: { teacherId: teacherProfile.id, schoolId },
                    include: {
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                    },
                    orderBy: { updatedAt: "desc" },
                    take: 15,
                })
                .catch(() => []),
            managedClassIds.length > 0
                ? db.scoreSubmission
                      .findMany({
                          where: {
                              schoolId,
                              classId: { in: managedClassIds },
                          },
                          include: {
                              subject: { select: { name: true } },
                              class: { select: { name: true } },
                              classArm: { select: { name: true } },
                              teacher: { select: { firstName: true, lastName: true } },
                          },
                          orderBy: { submittedAt: "desc" },
                          take: 15,
                      })
                      .catch(() => [])
                : Promise.resolve([]),
        ]);

        const items: TeacherNotificationItem[] = [];

        // 1. School Announcements Targeted to Class Teachers and/or Subject Teachers
        for (const msg of rawAnnouncements) {
            const parsed = parseAnnouncementContent(msg.content);
            const matchesClassTeacher =
                isClassTeacher && parsed.targets.includes("CLASS_TEACHERS");
            const matchesSubjectTeacher =
                isSubjectTeacher && parsed.targets.includes("TEACHERS");

            if (!matchesClassTeacher && !matchesSubjectTeacher) continue;

            const descParts: string[] = [];
            if (parsed.body) {
                descParts.push(
                    parsed.body.length > 180
                        ? `${parsed.body.slice(0, 180)}...`
                        : parsed.body
                );
            }
            if (parsed.attachment) {
                descParts.push(
                    `Attached File: ${parsed.attachment.fileName} (${formatBytes(
                        parsed.attachment.fileSize
                    )})`
                );
            }

            items.push({
                id: `teacher-announcement-${msg.id}`,
                category: "Announcements",
                priority: "attention",
                title: msg.title,
                description:
                    descParts.join(" • ") ||
                    `Official announcement from ${parsed.senderName}`,
                href: "/teacher/notifications",
                actionLabel: parsed.attachment ? "Read & Download" : "Read Notice",
                createdAt: msg.createdAt.toISOString(),
                announcementBody: parsed.body,
                senderName: parsed.senderName,
                attachment: parsed.attachment
                    ? {
                          ...parsed.attachment,
                          downloadUrl: `/api/announcements/${msg.id}/download`,
                      }
                    : null,
            });
        }

        // 2. Practical / Written Submissions Awaiting Teacher Grading
        for (const sub of pendingSubmissions) {
            if (!sub.exam) continue;
            const tUpper = (sub.exam.assessmentType || "CBT").toUpperCase();
            const isManual =
                tUpper === "CBP" || tUpper === "CBE" || Boolean(sub.exam.allowFileUpload);
            if (!isManual) continue;

            items.push({
                id: `teacher-grading-pending-${sub.id}`,
                category: "Assessments & CBT",
                priority: "urgent",
                title: `Script Awaiting Grading — ${sub.exam.title}`,
                description: `${sub.student?.firstName || "Student"} ${
                    sub.student?.lastName || ""
                } submitted a practical script in ${
                    sub.exam.subject?.name || "Subject"
                } requiring manual evaluation.`,
                href: `/teacher/cbt/${sub.exam.id}`,
                actionLabel: "Grade Script",
                createdAt: (sub.submittedAt
                    ? new Date(sub.submittedAt)
                    : new Date(sub.createdAt)
                ).toISOString(),
            });
        }

        // 3. Class Teacher Score Submissions Received
        for (const cSub of classScoreSubmissions) {
            const armLabel = cSub.classArm?.name ? ` ${cSub.classArm.name}` : "";
            items.push({
                id: `class-teacher-score-sub-${cSub.id}-${cSub.status}`,
                category: "Scores & Reports",
                priority: cSub.status === "PENDING" ? "attention" : "info",
                title: `Class Score Sheet (${cSub.status}) — ${cSub.subject.name}`,
                description: `${cSub.class.name}${armLabel} score sheet submitted by ${
                    cSub.teacher.firstName
                } ${cSub.teacher.lastName}.`,
                href: "/class/scores",
                actionLabel: "View Class Scores",
                createdAt: cSub.updatedAt.toISOString(),
            });
        }

        // 4. Subject Teacher Score Submission Statuses
        for (const sSub of teacherScoreSubmissions) {
            const armLabel = sSub.classArm?.name ? ` ${sSub.classArm.name}` : "";
            items.push({
                id: `subject-teacher-score-${sSub.id}-${sSub.status}`,
                category: "Scores & Reports",
                priority: sSub.status === "REJECTED" ? "urgent" : "info",
                title: `Score Submission ${sSub.status} — ${sSub.subject.name}`,
                description: `Your score sheet for ${sSub.class.name}${armLabel} is currently marked as ${sSub.status}.`,
                href: "/teacher/scores",
                actionLabel: "Open Scores",
                createdAt: sSub.updatedAt.toISOString(),
            });
        }

        const priorityRank: Record<TeacherNotificationPriority, number> = {
            urgent: 0,
            attention: 1,
            info: 2,
        };

        items.sort((a, b) => {
            if (priorityRank[a.priority] !== priorityRank[b.priority]) {
                return priorityRank[a.priority] - priorityRank[b.priority];
            }
            return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });

        const roleBadge = isClassTeacher
            ? `Class Teacher (${teacherProfile.classTeacherRoles
                  .map(
                      (r) =>
                          `${r.class.name}${r.classArm?.name ? ` ${r.classArm.name}` : ""}`
                  )
                  .join(", ")})`
            : "Subject Teacher";

        return {
            success: true,
            schoolName: teacherProfile.user.school?.name || "School Portal",
            teacherName: teacherProfile.user.name || "Teacher",
            roleBadge,
            dashboardHref: isClassTeacher ? "/class" : "/teacher",
            themePrimary: teacherProfile.user.school?.themePrimary || "#1d4ed8",
            notifications: items,
        };
    } catch (error: any) {
        if (error?.digest === "DYNAMIC_SERVER_USAGE") throw error;
        console.error("getTeacherNotifications Error:", error);
        return {
            success: false,
            notifications: [],
            error: error?.message || "Failed to load teacher notifications.",
        };
    }
}

