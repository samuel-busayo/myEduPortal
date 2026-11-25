"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export type AdminNotificationCategory =
    | "Approvals"
    | "Academics"
    | "Parents & Billing"
    | "Director Directives"
    | "System";

export type AdminNotificationPriority = "urgent" | "attention" | "info";

export interface AdminNotificationAttachment {
    fileName: string;
    fileUrl: string;
    fileSize: number;
    mimeType: string;
    downloadUrl: string;
}

export interface AdminNotificationItem {
    id: string;
    category: AdminNotificationCategory;
    priority: AdminNotificationPriority;
    title: string;
    description: string;
    href: string;
    actionLabel: string;
    createdAt: string;
    announcementBody?: string;
    senderName?: string;
    attachment?: AdminNotificationAttachment | null;
    isServerRead?: boolean;
}

export async function getAdminNotifications(): Promise<{
    success: boolean;
    schoolName?: string;
    themePrimary?: string;
    notifications: AdminNotificationItem[];
    error?: string;
}> {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return { success: false, notifications: [], error: "Not authenticated." };
        }
        const user = session.user as any;
        if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
            return { success: false, notifications: [], error: "Unauthorized." };
        }
        if (!user.schoolId) {
            return { success: false, notifications: [], error: "No school bound to account." };
        }

        const schoolId = user.schoolId as string;
        const now = new Date();
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        const [
            school,
            activeSession,
            wizardProgress,
            pendingScoreSubmissions,
            pendingMockSubmissions,
            submittedTermlyReports,
            examsWithSubmittedScripts,
            unlinkedParents,
            draftBills,
            pendingCoAdmins,
            teachers,
            recentEnrollmentsCount,
            recentBroadcasts,
        ] = await Promise.all([
            db.school.findUnique({
                where: { id: schoolId },
                select: { name: true, themePrimary: true, groupId: true },
            }),
            db.academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: {
                    terms: { orderBy: { startDate: "asc" } },
                },
            }),
            db.wizardProgress.findUnique({
                where: { schoolId },
            }),
            db.scoreSubmission.findMany({
                where: { schoolId, status: "PENDING" },
                include: {
                    subject: { select: { name: true } },
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    term: { select: { name: true } },
                    teacher: {
                        include: { user: { select: { name: true } } },
                    },
                },
                orderBy: { submittedAt: "desc" },
                take: 30,
            }),
            db.mockSubmission.findMany({
                where: { schoolId, status: "PENDING" },
                include: {
                    mock: { select: { name: true } },
                    subject: { select: { name: true } },
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    teacher: {
                        include: { user: { select: { name: true } } },
                    },
                },
                orderBy: { submittedAt: "desc" },
                take: 20,
            }),
            db.termlyReportSubmission.findMany({
                where: { schoolId, status: "SUBMITTED" },
                include: {
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    term: { select: { name: true } },
                    session: { select: { name: true } },
                },
                orderBy: { updatedAt: "desc" },
                take: 25,
            }),
            db.exam.findMany({
                where: {
                    schoolId,
                    OR: [
                        { assessmentType: { in: ["CBP", "CBE"] } },
                        { allowFileUpload: true },
                        { questions: { some: { questionType: "PRACTICAL" } } },
                    ],
                },
                select: {
                    id: true,
                    title: true,
                    updatedAt: true,
                    subject: { select: { name: true } },
                    class: { select: { name: true } },
                    _count: {
                        select: {
                            submissions: { where: { status: "SUBMITTED" } },
                        },
                    },
                    submissions: {
                        where: { status: "SUBMITTED" },
                        select: { submittedAt: true },
                        orderBy: { submittedAt: "desc" },
                        take: 1,
                    },
                },
                orderBy: { updatedAt: "desc" },
                take: 25,
            }),
            db.parentProfile.findMany({
                where: {
                    schoolId,
                    students: { none: {} },
                },
                include: {
                    user: { select: { name: true, email: true } },
                },
                orderBy: { createdAt: "desc" },
                take: 15,
            }),
            db.schoolBill.findMany({
                where: { schoolId, status: "DRAFT" },
                include: {
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    term: { select: { name: true } },
                    _count: { select: { items: true } },
                },
                orderBy: { updatedAt: "desc" },
                take: 15,
            }),
            db.adminProfile.findMany({
                where: { schoolId, isApproved: false },
                include: {
                    user: { select: { name: true, email: true } },
                },
                orderBy: { createdAt: "desc" },
            }),
            db.teacherProfile.findMany({
                where: { user: { schoolId } },
                select: {
                    id: true,
                    user: { select: { createdAt: true } },
                    _count: {
                        select: {
                            classTeacherRoles: true,
                            subjectAssignments: true,
                        },
                    },
                },
            }),
            db.studentProfile.count({
                where: {
                    schoolId,
                    createdAt: { gte: sevenDaysAgo },
                },
            }),
            db.parentMessage.findMany({
                where: { schoolId },
                include: { _count: { select: { reads: true } } },
                orderBy: { createdAt: "desc" },
                take: 3,
            }),
        ]);

        const items: AdminNotificationItem[] = [];

        // 1. Academic Calendar & Session Rollover Checks
        if (wizardProgress) {
            items.push({
                id: `wizard-progress-${wizardProgress.id}-step-${wizardProgress.step}`,
                category: "System",
                priority: "urgent",
                title: `Session Rollover In Progress (Step ${wizardProgress.step} of 4)`,
                description: `An end-of-session student promotion and calendar rollover workflow (${
                    wizardProgress.sessionName || "Current Session"
                }) is paused and ready to resume.`,
                href: "/admin/academics",
                actionLabel: "Resume Rollover",
                createdAt: wizardProgress.updatedAt.toISOString(),
            });
        }

        const activeTerm = activeSession?.terms.find((t) => t.isActive) ?? null;

        if (!activeSession || !activeTerm) {
            items.push({
                id: `calendar-missing-${schoolId}`,
                category: "System",
                priority: "urgent",
                title: "No Active Academic Session or Term Configured",
                description:
                    "Teachers cannot record term scores or compile report sheets until an active session and term are enabled.",
                href: "/admin/academics",
                actionLabel: "Configure Calendar",
                createdAt: now.toISOString(),
            });
        } else {
            const termEnd = new Date(activeTerm.endDate);
            const msRemaining = termEnd.getTime() - now.getTime();
            const daysRemaining = Math.ceil(msRemaining / (1000 * 60 * 60 * 24));

            if (daysRemaining < 0) {
                items.push({
                    id: `term-elapsed-${activeTerm.id}-${termEnd.toISOString().slice(0, 10)}`,
                    category: "System",
                    priority: "urgent",
                    title: `Academic Term Has Elapsed — ${activeTerm.name}`,
                    description: `${activeTerm.name} (${
                        activeSession.name
                    }) ended on ${termEnd.toLocaleDateString()}. Activate the next term or initiate session rollover.`,
                    href: "/admin/academics",
                    actionLabel: "Update Academic Term",
                    createdAt: termEnd.toISOString(),
                });
            } else if (daysRemaining <= 14) {
                items.push({
                    id: `term-closing-${activeTerm.id}-${daysRemaining <= 3 ? "3d" : "14d"}`,
                    category: "System",
                    priority: "attention",
                    title: `${activeTerm.name} Closes in ${daysRemaining} Day${
                        daysRemaining === 1 ? "" : "s"
                    }`,
                    description: `Current term (${activeSession.name}) is scheduled to end on ${termEnd.toLocaleDateString()}. Ensure score submissions and report cards are finalized.`,
                    href: "/admin/academics",
                    actionLabel: "View Calendar",
                    createdAt: activeTerm.updatedAt.toISOString(),
                });
            }
        }

        // 2. Pending Subject Score Submissions
        for (const sub of pendingScoreSubmissions) {
            const armText = sub.classArm?.name ? ` (${sub.classArm.name})` : "";
            items.push({
                id: `score-sub-${sub.id}`,
                category: "Approvals",
                priority: "urgent",
                title: `Score Submission Awaiting Approval — ${sub.subject.name}`,
                description: `${
                    sub.teacher?.user?.name || "Subject Teacher"
                } submitted ${sub.subject.name} scores for ${sub.class.name}${armText} (${
                    sub.term.name
                }).`,
                href: "/admin/submissions",
                actionLabel: "Review Scores",
                createdAt: sub.submittedAt.toISOString(),
            });
        }

        // 3. Pending Mock Submissions
        for (const ms of pendingMockSubmissions) {
            const armText = ms.classArm?.name ? ` (${ms.classArm.name})` : "";
            items.push({
                id: `mock-sub-${ms.id}`,
                category: "Approvals",
                priority: "urgent",
                title: `Mock Score Sheet Pending — ${ms.mock.name}`,
                description: `${
                    ms.teacher?.user?.name || "Teacher"
                } submitted ${ms.subject.name} mock scores for ${ms.class.name}${armText}.`,
                href: "/admin/submissions",
                actionLabel: "Review Mock Scores",
                createdAt: ms.submittedAt.toISOString(),
            });
        }

        // 4. Submitted Termly Class Reports
        for (const rep of submittedTermlyReports) {
            const armText = rep.classArm?.name ? ` (${rep.classArm.name})` : "";
            items.push({
                id: `termly-report-${rep.id}-${rep.updatedAt.getTime()}`,
                category: "Approvals",
                priority: "urgent",
                title: `Class Report Batch Submitted — ${rep.class.name}${armText}`,
                description: `Compiled termly report cards for ${rep.class.name}${armText} (${rep.term.name}, ${rep.session.name}) are ready for review and publishing.`,
                href: "/admin/report-sheets",
                actionLabel: "Open Report Sheets",
                createdAt: rep.updatedAt.toISOString(),
            });
        }

        // 5. Practical / Hybrid Assessments Awaiting Grading
        for (const exam of examsWithSubmittedScripts) {
            const pendingCount = exam._count?.submissions ?? exam.submissions.length;
            if (pendingCount > 0) {
                const latestSubDate =
                    exam.submissions
                        .map((s) => s.submittedAt?.getTime() || 0)
                        .sort((a, b) => b - a)[0] || exam.updatedAt.getTime();
                items.push({
                    id: `exam-ungraded-${exam.id}-${pendingCount}`,
                    category: "Academics",
                    priority: "attention",
                    title: `${pendingCount} Script${
                        pendingCount === 1 ? "" : "s"
                    } Awaiting Manual Grading — ${exam.title}`,
                    description: `${exam.subject.name} (${exam.class.name}) has ${pendingCount} submitted practical/written response script${
                        pendingCount === 1 ? "" : "s"
                    } that have not been graded yet.`,
                    href: `/admin/cbt/${exam.id}/results`,
                    actionLabel: "Grade Scripts",
                    createdAt: new Date(latestSubDate).toISOString(),
                });
            }
        }

        // 6. Unlinked Parent Accounts
        for (const parent of unlinkedParents) {
            items.push({
                id: `unlinked-parent-${parent.id}`,
                category: "Parents & Billing",
                priority: "attention",
                title: `Unlinked Parent Registration — ${parent.user?.name || "Guardian"}`,
                description: `${
                    parent.user?.email || "A guardian"
                } created a Parent Portal account and has no student linked yet.`,
                href: "/admin/parents",
                actionLabel: "Link Student",
                createdAt: parent.createdAt.toISOString(),
            });
        }

        // 7. Draft School Bills
        for (const bill of draftBills) {
            const armText = bill.classArm?.name ? ` (${bill.classArm.name})` : "";
            items.push({
                id: `draft-bill-${bill.id}`,
                category: "Parents & Billing",
                priority: "attention",
                title: `Unpublished Draft Fee Bill — ${bill.title}`,
                description: `${bill.class.name}${armText} (${bill.term.name}) has a draft bill with ${
                    bill._count.items
                } line item${bill._count.items === 1 ? "" : "s"} not yet published to parents.`,
                href: `/admin/bills/${bill.id}`,
                actionLabel: "Review Bill",
                createdAt: bill.updatedAt.toISOString(),
            });
        }

        // 8. Co-Administrators Pending Director Approval
        for (const adm of pendingCoAdmins) {
            items.push({
                id: `pending-coadmin-${adm.id}`,
                category: "System",
                priority: "info",
                title: `Co-Admin Pending Director Authorization — ${adm.user.name}`,
                description: `${adm.roleTitle} (${adm.user.email}) is awaiting School Director sign-off.`,
                href: "/admin/administrators",
                actionLabel: "View Admins",
                createdAt: adm.createdAt.toISOString(),
            });
        }

        // 9. Unassigned Teachers Notice
        const unassignedTeachers = teachers.filter(
            (t) => t._count.classTeacherRoles === 0 && t._count.subjectAssignments === 0
        );
        if (unassignedTeachers.length > 0) {
            const latestCreated = unassignedTeachers
                .map((t) => t.user.createdAt.getTime())
                .sort((a, b) => b - a)[0];
            items.push({
                id: `unassigned-staff-count-${unassignedTeachers.length}`,
                category: "Academics",
                priority: "info",
                title: `${unassignedTeachers.length} Staff Member${
                    unassignedTeachers.length === 1 ? "" : "s"
                } Without Teaching Allocations`,
                description: `${unassignedTeachers.length} onboarded teacher${
                    unassignedTeachers.length === 1 ? " has" : "s have"
                } no assigned subjects or class teacher appointments.`,
                href: "/admin/teachers",
                actionLabel: "Assign Staff",
                createdAt: new Date(latestCreated || now.getTime()).toISOString(),
            });
        }

        // 10. Recent 7-Day Enrollment Summary & Recent Parent Broadcasts (Informational)
        if (recentEnrollmentsCount > 0) {
            items.push({
                id: `recent-enrollments-${now.toISOString().slice(0, 10)}-${recentEnrollmentsCount}`,
                category: "Academics",
                priority: "info",
                title: `${recentEnrollmentsCount} New Student${
                    recentEnrollmentsCount === 1 ? "" : "s"
                } Enrolled This Week`,
                description: `${recentEnrollmentsCount} student profile${
                    recentEnrollmentsCount === 1 ? " was" : "s were"
                } added to the directory over the past 7 days.`,
                href: "/admin/students",
                actionLabel: "View Directory",
                createdAt: now.toISOString(),
            });
        }

        for (const msg of recentBroadcasts) {
            items.push({
                id: `broadcast-activity-${msg.id}`,
                category: "Parents & Billing",
                priority: "info",
                title: `Announcement Sent — ${msg.title}`,
                description: `Opened by ${msg._count.reads} parent${
                    msg._count.reads === 1 ? "" : "s"
                } since publication.`,
                href: "/admin/parents",
                actionLabel: "View Announcements",
                createdAt: msg.createdAt.toISOString(),
            });
        }

        // 11. Director Announcements targeted specifically to this Campus Admin
        if (school?.groupId && user.id) {
            const directorAnnouncements = await db.directorAnnouncement.findMany({
                where: {
                    groupId: school.groupId,
                    targetAdminIds: { has: user.id },
                },
                include: {
                    sender: { select: { name: true } },
                },
                orderBy: { createdAt: "desc" },
                take: 30,
            });

            for (const ann of directorAnnouncements) {
                const bodyText = ann.content?.trim() || "";
                const snippet = bodyText
                    ? bodyText.length > 160
                        ? `${bodyText.slice(0, 157)}...`
                        : bodyText
                    : ann.fileName
                      ? `Attached file: ${ann.fileName}`
                      : "Executive directive from School Director.";

                items.push({
                    id: `director-announcement-${ann.id}`,
                    category: "Director Directives",
                    priority: "urgent",
                    title: ann.title,
                    description: snippet,
                    href: "/admin/notifications",
                    actionLabel: ann.fileUrl ? "View & Download" : "Read Directive",
                    createdAt: ann.createdAt.toISOString(),
                    announcementBody: bodyText,
                    senderName: ann.sender?.name || "School Director",
                    attachment:
                        ann.fileUrl && ann.fileName
                            ? {
                                  fileName: ann.fileName,
                                  fileUrl: ann.fileUrl,
                                  fileSize: ann.fileSize || 0,
                                  mimeType: ann.mimeType || "application/octet-stream",
                                  downloadUrl: `/api/director/announcements/${ann.id}/download`,
                              }
                            : null,
                    isServerRead: ann.readByAdminIds.includes(user.id),
                });
            }
        }

        // Sort: urgent first, then attention, then info; newest first within each tier
        const priorityRank: Record<AdminNotificationPriority, number> = {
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

        return {
            success: true,
            schoolName: school?.name || "School Portal",
            themePrimary: school?.themePrimary || "#1d4ed8",
            notifications: items,
        };
    } catch (error: any) {
        if (error?.digest === "DYNAMIC_SERVER_USAGE") throw error;
        console.error("getAdminNotifications Error:", error);
        return {
            success: false,
            notifications: [],
            error: error?.message || "Failed to load notifications.",
        };
    }
}

export async function markDirectorAnnouncementReadByAdmin(notificationId: string) {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) return { success: false };
        const user = session.user as any;
        if (!["ADMIN", "SUPERADMIN"].includes(user.role) || !user.id) {
            return { success: false };
        }

        const announcementId = notificationId.startsWith("director-announcement-")
            ? notificationId.replace("director-announcement-", "")
            : notificationId;

        const existing = await db.directorAnnouncement.findUnique({
            where: { id: announcementId },
            select: { id: true, targetAdminIds: true, readByAdminIds: true },
        });

        if (!existing || !existing.targetAdminIds.includes(user.id)) {
            return { success: false };
        }

        if (!existing.readByAdminIds.includes(user.id)) {
            await db.directorAnnouncement.update({
                where: { id: announcementId },
                data: {
                    readByAdminIds: { push: user.id },
                },
            });
        }

        return { success: true };
    } catch {
        return { success: false };
    }
}

