"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
    AnnouncementAttachment,
    formatBytes,
    parseAnnouncementContent,
} from "@/lib/announcements";

export type StudentNotificationCategory =
    | "Announcements"
    | "Assessments"
    | "Results & Grading"
    | "E-Notes & Study"
    | "Reports & Calendar";

import { buildStudentENoteArmWhere } from "@/lib/enotes-targeting";

export type StudentNotificationPriority = "urgent" | "attention" | "info";

export interface StudentNotificationItem {
    id: string;
    category: StudentNotificationCategory;
    priority: StudentNotificationPriority;
    title: string;
    description: string;
    href: string;
    actionLabel: string;
    createdAt: string;
    announcementBody?: string;
    senderName?: string;
    attachment?: (AnnouncementAttachment & { downloadUrl: string }) | null;
}

export async function getStudentNotifications(): Promise<{
    success: boolean;
    schoolName?: string;
    studentName?: string;
    className?: string;
    themePrimary?: string;
    notifications: StudentNotificationItem[];
    error?: string;
}> {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) {
            return { success: false, notifications: [], error: "Not authenticated." };
        }
        const user = session.user as any;
        if (user.role !== "STUDENT") {
            return { success: false, notifications: [], error: "Unauthorized." };
        }

        const studentProfile = await db.studentProfile.findUnique({
            where: { userId: user.id },
            include: {
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                school: { select: { id: true, name: true, themePrimary: true } },
            },
        });

        if (!studentProfile) {
            return { success: false, notifications: [], error: "Student profile not found." };
        }

        const schoolId = studentProfile.schoolId;
        const now = new Date();

        const classWideArmConditions: any[] = [
            { classArmId: null, targetArmIds: { isEmpty: true } },
            { classArmId: null, targetArmIds: { equals: [] } },
        ];
        const armFilter = studentProfile.classArmId
            ? {
                  OR: [
                      { classArmId: studentProfile.classArmId },
                      { targetArmIds: { has: studentProfile.classArmId } },
                      ...classWideArmConditions,
                  ],
              }
            : {
                  OR: classWideArmConditions,
              };

        const [
            activeSession,
            exclusions,
            exams,
            submissions,
            publishedReports,
            rawAnnouncements,
        ] = await Promise.all([
            db.academicSession
                .findFirst({
                    where: { schoolId, isActive: true },
                    include: { terms: { where: { isActive: true }, take: 1 } },
                })
                .catch(() => null),
            (db as any).studentSubjectExclusion
                .findMany({
                    where: { studentId: studentProfile.id },
                    select: { subjectId: true },
                })
                .catch(() => []),
            (db as any).exam
                .findMany({
                    where: {
                        schoolId,
                        classId: studentProfile.classId,
                        ...armFilter,
                        status: { in: ["PUBLISHED", "ACTIVE"] },
                    },
                    include: {
                        subject: { select: { id: true, name: true } },
                        _count: { select: { questions: true } },
                    },
                    orderBy: { startAt: "desc" },
                    take: 30,
                })
                .catch(() => []),
            (db as any).examSubmission
                .findMany({
                    where: {
                        studentId: studentProfile.id,
                        OR: [{ syncStatus: "SYNCED" }, { rejectionReason: { not: null } }],
                    },
                    include: {
                        exam: {
                            select: {
                                id: true,
                                title: true,
                                totalScore: true,
                                passMark: true,
                                assessmentType: true,
                                allowFileUpload: true,
                                subject: { select: { name: true } },
                            },
                        },
                    },
                    orderBy: { updatedAt: "desc" },
                    take: 30,
                })
                .catch(() => []),
            db.studentReportStatus
                .findMany({
                    where: { studentId: studentProfile.id, isPublished: true },
                    include: {
                        term: { select: { name: true, endDate: true, updatedAt: true } },
                        session: { select: { name: true } },
                    },
                    orderBy: { session: { startDate: "desc" } },
                    take: 10,
                })
                .catch(() => []),
            db.parentMessage
                .findMany({
                    where: { schoolId },
                    orderBy: { createdAt: "desc" },
                    take: 30,
                })
                .catch(() => []),
        ]);

        const excludedSubjectIds = new Set<string>(
            (exclusions || []).map((e: any) => e.subjectId)
        );

        const recentNotes = await (db as any).eNote
            .findMany({
                where: {
                    schoolId,
                    subject: {
                        classId: studentProfile.classId,
                        status: "ACTIVE",
                        ...(studentProfile.classArmId
                            ? {
                                OR: [
                                    { classArmId: studentProfile.classArmId },
                                    { classArmId: null },
                                ],
                              }
                            : {}),
                    },
                    ...buildStudentENoteArmWhere(studentProfile.classArmId),
                },
                include: {
                    subject: { select: { id: true, name: true } },
                    uploader: { select: { name: true } },
                },
                orderBy: { createdAt: "desc" },
                take: 15,
            })
            .catch(() => []);

        const items: StudentNotificationItem[] = [];

        // 0. School Announcements Targeted to Students
        for (const msg of rawAnnouncements) {
            const parsed = parseAnnouncementContent(msg.content);
            if (!parsed.targets.includes("STUDENTS")) continue;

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
                id: `student-announcement-${msg.id}`,
                category: "Announcements",
                priority: "attention",
                title: msg.title,
                description:
                    descParts.join(" • ") ||
                    `Official announcement from ${parsed.senderName}`,
                href: "/student/notifications",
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
        const submissionByExamId = new Map<string, any>();
        for (const sub of submissions) {
            submissionByExamId.set(sub.examId, sub);
        }

        const isAssignmentType = (t?: string | null) => {
            const upper = (t || "CBT").toUpperCase();
            return upper === "ASSIGNMENT" || upper.startsWith("ASSIGNMENT");
        };

        // 1. Rejected Practical Submissions Requiring Retake (Urgent)
        for (const sub of submissions) {
            if (sub.rejectionReason && !sub.submittedAt && sub.exam) {
                const isAssn = isAssignmentType(sub.exam.assessmentType);
                items.push({
                    id: `student-rejected-${sub.id}-${sub.rejectedAt ? new Date(sub.rejectedAt).getTime() : "1"}`,
                    category: "Results & Grading",
                    priority: "urgent",
                    title: `Practical Submission Returned for Retake — ${sub.exam.title}`,
                    description: `${sub.exam.subject?.name || "Subject"}: "${sub.rejectionReason}"${
                        sub.rejectedBy ? ` (Returned by ${sub.rejectedBy})` : ""
                    }. Please redo and resubmit before the closing window.`,
                    href: `/student/cbt?hub=${isAssn ? "assignments" : "tests"}&tab=list`,
                    actionLabel: "Review Feedback",
                    createdAt: (sub.rejectedAt ? new Date(sub.rejectedAt) : now).toISOString(),
                });
            }
        }

        // 2. Active & Upcoming Assessments (Exams & Assignments)
        for (const exam of exams) {
            if (exam.subject?.id && excludedSubjectIds.has(exam.subject.id)) continue;

            const sub = submissionByExamId.get(exam.id);
            const hasCompleted = !!sub && !(sub.rejectionReason && !sub.submittedAt);
            if (hasCompleted) continue;

            const startAt = new Date(exam.startAt);
            const endAt = new Date(exam.endAt);
            if (endAt < now) continue; // Window already closed

            const isAssn = isAssignmentType(exam.assessmentType);
            const hubParam = isAssn ? "assignments" : "tests";
            const hoursUntilClose = (endAt.getTime() - now.getTime()) / 3600000;

            if (startAt <= now && endAt >= now) {
                const isClosingSoon = hoursUntilClose <= 48;
                items.push({
                    id: `student-active-exam-${exam.id}`,
                    category: "Assessments",
                    priority: isClosingSoon || !isAssn ? "urgent" : "attention",
                    title: isAssn
                        ? `Pending Assignment — ${exam.title}`
                        : `Live Examination Open — ${exam.title}`,
                    description: `${exam.subject?.name || "Subject"} (${
                        exam._count?.questions || 0
                    } items, ${exam.totalScore} marks). Closes on ${endAt.toLocaleString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                    })}.`,
                    href: `/student/cbt?hub=${hubParam}&tab=list`,
                    actionLabel: isAssn ? "Open Assignment" : "Open Exam Hub",
                    createdAt: startAt.toISOString(),
                });
            } else if (startAt > now) {
                items.push({
                    id: `student-upcoming-exam-${exam.id}`,
                    category: "Assessments",
                    priority: "info",
                    title: `Upcoming ${isAssn ? "Assignment" : "Examination"} — ${exam.title}`,
                    description: `${exam.subject?.name || "Subject"} is scheduled to open on ${startAt.toLocaleString(
                        "en-GB",
                        {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                        }
                    )}.`,
                    href: `/student/cbt?hub=${hubParam}&tab=list`,
                    actionLabel: "View Schedule",
                    createdAt: (exam.createdAt ? new Date(exam.createdAt) : now).toISOString(),
                });
            }
        }

        // 3. Graded & Submitted Assessment Results
        for (const sub of submissions) {
            if (!sub.exam || (sub.rejectionReason && !sub.submittedAt)) continue;
            const isAssn = isAssignmentType(sub.exam.assessmentType);
            const hubParam = isAssn ? "assignments" : "tests";
            const examTypeUpper = (sub.exam.assessmentType || "CBT").toUpperCase();
            const isManualType =
                examTypeUpper === "CBP" ||
                examTypeUpper === "CBE" ||
                Boolean(sub.exam.allowFileUpload);
            const isGraded =
                sub.status === "GRADED" && sub.score !== null && sub.score !== undefined;

            if (isGraded || (!isManualType && sub.score !== null)) {
                const pct =
                    sub.percentage !== null && sub.percentage !== undefined
                        ? `${Number(sub.percentage).toFixed(1)}%`
                        : "";
                items.push({
                    id: `student-result-graded-${sub.id}-${sub.score ?? 0}`,
                    category: "Results & Grading",
                    priority: "attention",
                    title: `Result Available — ${sub.exam.title}`,
                    description: `You scored ${sub.score}/${sub.exam.totalScore} marks${
                        pct ? ` (${pct})` : ""
                    } in ${sub.exam.subject?.name || "this assessment"}. Click to review question-by-question feedback.`,
                    href: `/student/cbt?hub=${hubParam}&tab=results`,
                    actionLabel: "View Breakdown",
                    createdAt: (sub.submittedAt ? new Date(sub.submittedAt) : now).toISOString(),
                });
            } else if (isManualType && sub.submittedAt) {
                items.push({
                    id: `student-result-pending-${sub.id}`,
                    category: "Results & Grading",
                    priority: "info",
                    title: `Submission Received — ${sub.exam.title}`,
                    description: `Your ${sub.exam.subject?.name || "practical"} script has been synced and is awaiting teacher evaluation.`,
                    href: `/student/cbt?hub=${hubParam}&tab=results`,
                    actionLabel: "Check Status",
                    createdAt: new Date(sub.submittedAt).toISOString(),
                });
            }
        }

        // 4. Published Termly Report Sheets
        for (const rep of publishedReports) {
            items.push({
                id: `student-report-published-${rep.id}`,
                category: "Reports & Calendar",
                priority: "attention",
                title: `Official Report Card Published — ${rep.term.name}`,
                description: `Your certified ${rep.term.name} (${rep.session.name}) report sheet is available to preview and download as PDF.`,
                href: "/student/reports",
                actionLabel: "View Report Card",
                createdAt: (rep.term.endDate
                    ? new Date(rep.term.endDate)
                    : now
                ).toISOString(),
            });
        }

        // 5. Study E-Notes Uploaded
        for (const note of recentNotes) {
            if (note.subject?.id && excludedSubjectIds.has(note.subject.id)) continue;
            items.push({
                id: `student-enote-${note.id}`,
                category: "E-Notes & Study",
                priority: "info",
                title: `New Study Note — ${note.title}`,
                description: `${note.subject?.name || "Subject"} resource uploaded by ${
                    note.uploader?.name || "Subject Teacher"
                }.`,
                href: `/student/e-notes?subject=${note.subject?.id || ""}`,
                actionLabel: "Open E-Notes",
                createdAt: new Date(note.createdAt).toISOString(),
            });
        }

        // 6. Active Academic Calendar Status
        const activeTerm = activeSession?.terms?.[0] ?? null;
        if (activeSession && activeTerm) {
            const termEnd = new Date(activeTerm.endDate);
            const daysRemaining = Math.ceil(
                (termEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
            );
            if (daysRemaining >= 0 && daysRemaining <= 14) {
                items.push({
                    id: `student-term-closing-${activeTerm.id}-${daysRemaining <= 3 ? "3d" : "14d"}`,
                    category: "Reports & Calendar",
                    priority: "attention",
                    title: `${activeTerm.name} Ends in ${daysRemaining} Day${
                        daysRemaining === 1 ? "" : "s"
                    }`,
                    description: `Current term (${activeSession.name}) closes on ${termEnd.toLocaleDateString(
                        "en-GB",
                        { day: "2-digit", month: "short", year: "numeric" }
                    )}. Ensure all pending coursework is submitted.`,
                    href: "/student/cbt",
                    actionLabel: "Check Pending Work",
                    createdAt: now.toISOString(),
                });
            }
        }

        const priorityRank: Record<StudentNotificationPriority, number> = {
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

        const classLabel = `${studentProfile.class.name}${
            studentProfile.classArm?.name ? ` ${studentProfile.classArm.name}` : ""
        }`;

        return {
            success: true,
            schoolName: studentProfile.school?.name || "School Portal",
            studentName: `${studentProfile.firstName} ${studentProfile.lastName}`,
            className: classLabel,
            themePrimary: studentProfile.school?.themePrimary || "#1d4ed8",
            notifications: items,
        };
    } catch (error: any) {
        if (error?.digest === "DYNAMIC_SERVER_USAGE") throw error;
        console.error("getStudentNotifications Error:", error);
        return {
            success: false,
            notifications: [],
            error: error?.message || "Failed to load student notifications.",
        };
    }
}

