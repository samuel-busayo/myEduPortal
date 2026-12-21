import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { resolveParentScope } from "@/lib/parent-workspace";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest, portalAuthErrorResponse } from "@/lib/portal-token";

export interface PortalNotificationEntry {
    id: string;
    source:
        | "DIRECTOR_CIRCULAR"
        | "SCHOOL_ANNOUNCEMENT"
        | "OPERATIONAL_ALERT"
        | "ACADEMIC_EVENT"
        | "ASSESSMENT_ALERT"
        | "FINANCE_ALERT";
    category: string;
    priority: "urgent" | "attention" | "info";
    title: string;
    body: string;
    senderName: string;
    routeTab: string;
    attachment: {
        fileUrl: string;
        fileName: string;
        fileSize: number;
        mimeType: string;
    } | null;
    downloadUrl: string | null;
    targets?: string[];
    readCount?: number;
    targetCount?: number;
    isRead: boolean;
    createdAt: Date | string;
}

export async function OPTIONS() {
    return portalOptionsResponse();
}

function buildSchoolNotices(
    rawMessages: any[],
    allowedTargets: string[] | null,
    readSet: Set<string>,
    defaultUnread = false
): PortalNotificationEntry[] {
    return rawMessages
        .map((m) => {
            const parsed = parseAnnouncementContent(m.content);
            if (
                allowedTargets &&
                parsed.targets.length > 0 &&
                !parsed.targets.some((t) => allowedTargets.includes(t))
            ) {
                return null;
            }
            const isRead = readSet.size > 0 || defaultUnread === false ? readSet.has(m.id) : false;
            return {
                id: m.id,
                source: "SCHOOL_ANNOUNCEMENT" as const,
                category: "School Notice",
                priority: "attention" as const,
                title: m.title,
                body: parsed.body || m.title,
                targets: parsed.targets,
                senderName: parsed.senderName || "School Administration",
                attachment: parsed.attachment,
                downloadUrl: parsed.attachment ? `/api/announcements/${m.id}/download` : null,
                isRead,
                createdAt: m.createdAt,
            };
        })
        .filter(Boolean) as PortalNotificationEntry[];
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await authenticatePortalApiRequest(
            req,
            ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT", "PARENT", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const user = auth.context.user;
        const schoolId = auth.context.activeSchoolId || user.schoolId;
        const now = new Date();
        const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const loadCurriculumDispatches = async (): Promise<PortalNotificationEntry[]> => {
            const rows = await prisma.academicNotificationDispatch.findMany({
                where: {
                    recipientUserId: user.id,
                    dispatchedAt: { gte: fourteenDaysAgo },
                },
                orderBy: { dispatchedAt: "desc" },
                take: 25,
            });
            return rows.map((row) => {
                const p = (row.payloadJson || {}) as Record<string, any>;
                return {
                    id: `acad_disp_${row.id}`,
                    source: "ACADEMIC_EVENT" as const,
                    category: "Curriculum & Scheme Hub",
                    priority:
                        row.eventType === "SCHEME_RETURNED" || row.eventType === "DEVIATION_REQUESTED"
                            ? ("urgent" as const)
                            : ("attention" as const),
                    title: String(p.title || "Curriculum Update"),
                    body: String(p.body || ""),
                    senderName: "Academic Planning",
                    routeTab: String(p.routeTab || "curriculum"),
                    attachment: null,
                    downloadUrl: null,
                    isRead: false,
                    createdAt: row.dispatchedAt,
                };
            });
        };

        // ── 1. DIRECTOR ──────────────────────────────────────────────────────
        if (user.role === "DIRECTOR") {
            if (!user.groupId) {
                return portalJson({ notifications: [], unreadCount: 0, serverTime: now.toISOString() });
            }

            const [pendingAdmins, circulars, submittedReports, acadDispatches] = await Promise.all([
                prisma.adminProfile.findMany({
                    where: {
                        isApproved: false,
                        school: { groupId: user.groupId },
                    },
                    include: {
                        user: { select: { name: true, email: true } },
                        school: { select: { name: true, campusName: true } },
                    },
                    orderBy: { createdAt: "desc" },
                    take: 25,
                }),
                prisma.directorAnnouncement.findMany({
                    where: { groupId: user.groupId },
                    include: { sender: { select: { name: true } } },
                    orderBy: { createdAt: "desc" },
                    take: 40,
                }),
                prisma.termlyReportSubmission.findMany({
                    where: {
                        status: "SUBMITTED",
                        updatedAt: { gte: fourteenDaysAgo },
                        school: { groupId: user.groupId },
                    },
                    include: {
                        school: { select: { name: true, campusName: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                        term: { select: { name: true } },
                    },
                    orderBy: { updatedAt: "desc" },
                    take: 20,
                }),
                loadCurriculumDispatches(),
            ]);

            const approvalItems: PortalNotificationEntry[] = pendingAdmins.map((adm) => ({
                id: `dir_approval_${adm.id}`,
                source: "OPERATIONAL_ALERT",
                category: "Co-Admin Approval",
                priority: "urgent",
                title: `Approval Required: ${adm.user.name}`,
                body: `${adm.roleTitle} (${adm.user.email}) at ${
                    adm.school.campusName || adm.school.name
                } is awaiting executive sign-off.`,
                senderName: adm.school.campusName || adm.school.name,
                routeTab: "approvals",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: adm.createdAt,
            }));

            const reportBatchItems: PortalNotificationEntry[] = submittedReports.map((rep) => ({
                id: `dir_rep_${rep.id}_${rep.updatedAt.getTime()}`,
                source: "ACADEMIC_EVENT",
                category: "Report Batch",
                priority: "attention",
                title: `Campus Report Batch Submitted`,
                body: `${rep.school.campusName || rep.school.name}: ${rep.class.name}${
                    rep.classArm?.name ? ` (${rep.classArm.name})` : ""
                } — ${rep.term.name} ready for oversight.`,
                senderName: rep.school.campusName || rep.school.name,
                routeTab: "report_cards",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: rep.updatedAt,
            }));

            const circularItems: PortalNotificationEntry[] = circulars.map((c) => ({
                id: c.id,
                source: "DIRECTOR_CIRCULAR",
                category: "Executive Circular",
                priority: "info",
                title: c.title,
                body: c.content || c.title,
                senderName: c.sender?.name || "School Director",
                routeTab: "announcements",
                attachment: c.fileUrl
                    ? {
                          fileUrl: c.fileUrl,
                          fileName: c.fileName || "attachment",
                          fileSize: Number(c.fileSize || 0),
                          mimeType: c.mimeType || "application/octet-stream",
                      }
                    : null,
                downloadUrl: c.fileUrl ? `/api/director/announcements/${c.id}/download` : null,
                readCount: c.readByAdminIds.length,
                targetCount: c.targetAdminIds.length,
                isRead: true,
                createdAt: c.createdAt,
            }));

            const combined = [...approvalItems, ...reportBatchItems, ...acadDispatches, ...circularItems].sort(
                (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );

            return portalJson({
                notifications: combined,
                unreadCount: combined.filter((n) => !n.isRead).length,
                serverTime: now.toISOString(),
            });
        }

        if (!schoolId) {
            return portalJson({ notifications: [], unreadCount: 0, serverTime: now.toISOString() });
        }

        // ── 2. PARENT (Multi-Campus Scope) ───────────────────────────────────
        if (user.role === "PARENT") {
            const parentScope = await resolveParentScope(user.id);
            const wardStudents = parentScope?.students ?? [];
            const wardIds = wardStudents.map((s) => s.id);
            const wardSchoolIds =
                parentScope && parentScope.accessibleSchoolIds.length > 0
                    ? parentScope.accessibleSchoolIds
                    : [schoolId];
            const wardClassIds = Array.from(
                new Set(wardStudents.map((s) => s.classId).filter(Boolean))
            );
            const wardNameMap = new Map<string, string>(
                wardStudents.map((s) => [
                    s.id,
                    `${s.firstName || ""} ${s.lastName || ""}`.trim() || "Student",
                ])
            );

            const [rawMessages, readRows, publishedReports, publishedBills, gradedWardSubs] =
                await Promise.all([
                    prisma.parentMessage.findMany({
                        where: { schoolId: { in: wardSchoolIds } },
                        orderBy: { createdAt: "desc" },
                        take: 80,
                    }),
                    user.parentProfileId
                        ? prisma.parentMessageRead.findMany({
                              where: { parentId: user.parentProfileId },
                              select: { parentMessageId: true },
                          })
                        : Promise.resolve([]),
                    wardIds.length > 0
                        ? prisma.studentReportStatus.findMany({
                              where: { studentId: { in: wardIds }, isPublished: true },
                              include: {
                                  term: { select: { name: true, updatedAt: true } },
                                  session: { select: { name: true } },
                              },
                              take: 25,
                          })
                        : Promise.resolve([]),
                    wardClassIds.length > 0
                        ? prisma.schoolBill.findMany({
                              where: {
                                  schoolId: { in: wardSchoolIds },
                                  classId: { in: wardClassIds },
                                  status: "PUBLISHED",
                                  updatedAt: { gte: thirtyDaysAgo },
                              },
                              include: {
                                  class: { select: { name: true } },
                                  term: { select: { name: true } },
                              },
                              orderBy: { updatedAt: "desc" },
                              take: 20,
                          })
                        : Promise.resolve([]),
                    wardIds.length > 0
                        ? prisma.examSubmission.findMany({
                              where: {
                                  studentId: { in: wardIds },
                                  score: { not: null },
                                  updatedAt: { gte: fourteenDaysAgo },
                              },
                              include: {
                                  exam: {
                                      select: {
                                          title: true,
                                          totalScore: true,
                                          subject: { select: { name: true } },
                                      },
                                  },
                              },
                              orderBy: { updatedAt: "desc" },
                              take: 25,
                          })
                        : Promise.resolve([]),
                ]);

            const readSet = new Set(readRows.map((r) => r.parentMessageId));
            const schoolNotices = buildSchoolNotices(rawMessages, ["PARENTS"], readSet, true).map(
                (n) => ({ ...n, routeTab: "notifications" })
            );

            const reportAlerts: PortalNotificationEntry[] = publishedReports.map((rep) => ({
                id: `parent_report_${rep.studentId}_${rep.termId}_${rep.sessionId}`,
                source: "ACADEMIC_EVENT",
                category: "Report Sheet",
                priority: "urgent",
                title: `Report Card Released: ${wardNameMap.get(rep.studentId) || "Ward"}`,
                body: `${rep.term.name} (${rep.session.name}) report sheet is now published and ready to view.`,
                senderName: "Academic Registry",
                routeTab: "reports",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: rep.term.updatedAt,
            }));

            const billAlerts: PortalNotificationEntry[] = publishedBills.map((bill) => ({
                id: `parent_bill_${bill.id}_${bill.updatedAt.getTime()}`,
                source: "FINANCE_ALERT",
                category: "School Bill",
                priority: "attention",
                title: `School Bill Published: ${bill.title}`,
                body: `Fee schedule for ${bill.class.name} (${bill.term.name}) is now available in your Billing tab.`,
                senderName: "School Bursary",
                routeTab: "bills",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: bill.updatedAt,
            }));

            const gradeAlerts: PortalNotificationEntry[] = gradedWardSubs.map((sub) => ({
                id: `parent_ward_grade_${sub.id}_${sub.score}`,
                source: "ASSESSMENT_ALERT",
                category: "Assessment Graded",
                priority: "info",
                title: `${wardNameMap.get(sub.studentId) || "Ward"} Scored ${sub.score}/${
                    sub.exam.totalScore
                } in ${sub.exam.title}`,
                body: `${sub.exam.subject?.name || "Assessment"} result graded (${
                    sub.percentage != null ? `${Math.round(sub.percentage)}%` : "View details"
                }).`,
                senderName: "Assessment Hub",
                routeTab: "performance",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: sub.updatedAt,
            }));

            const combined = [
                ...schoolNotices,
                ...reportAlerts,
                ...billAlerts,
                ...gradeAlerts,
            ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

            return portalJson({
                notifications: combined,
                unreadCount: schoolNotices.filter((n) => !n.isRead).length + reportAlerts.length,
                serverTime: now.toISOString(),
            });
        }

        // ── 3. ADMIN ─────────────────────────────────────────────────────────
        if (user.role === "ADMIN" || user.role === "SUPERADMIN") {
            const [
                rawMessages,
                directorCircularsRaw,
                pendingScoreSubs,
                pendingMockSubs,
                submittedReports,
                ungradedPracticalExams,
                unlinkedParents,
                pendingAdminLessonNotes,
                acadDispatches,
            ] = await Promise.all([
                prisma.parentMessage.findMany({
                    where: { schoolId },
                    orderBy: { createdAt: "desc" },
                    take: 60,
                }),
                user.groupId
                    ? prisma.directorAnnouncement.findMany({
                          where: {
                              groupId: user.groupId,
                              targetAdminIds: { has: user.id },
                          },
                          include: { sender: { select: { name: true } } },
                          orderBy: { createdAt: "desc" },
                          take: 40,
                      })
                    : Promise.resolve([]),
                prisma.scoreSubmission.findMany({
                    where: { schoolId, status: "PENDING" },
                    include: {
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                        teacher: { include: { user: { select: { name: true } } } },
                    },
                    orderBy: { submittedAt: "desc" },
                    take: 25,
                }),
                prisma.mockSubmission.findMany({
                    where: { schoolId, status: "PENDING" },
                    include: {
                        mock: { select: { name: true } },
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        teacher: { include: { user: { select: { name: true } } } },
                    },
                    orderBy: { submittedAt: "desc" },
                    take: 15,
                }),
                prisma.termlyReportSubmission.findMany({
                    where: { schoolId, status: "SUBMITTED" },
                    include: {
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                        term: { select: { name: true } },
                    },
                    orderBy: { updatedAt: "desc" },
                    take: 20,
                }),
                prisma.exam.findMany({
                    where: {
                        schoolId,
                        OR: [
                            { assessmentType: { in: ["CBP", "CBE"] } },
                            { allowFileUpload: true },
                        ],
                    },
                    select: {
                        id: true,
                        title: true,
                        updatedAt: true,
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        _count: { select: { submissions: { where: { status: "SUBMITTED" } } } },
                    },
                    take: 20,
                }),
                prisma.parentProfile.findMany({
                    where: { schoolId, students: { none: {} } },
                    include: { user: { select: { name: true, email: true } } },
                    orderBy: { createdAt: "desc" },
                    take: 12,
                }),
                prisma.lessonNote.findMany({
                    where: { schoolId, status: "SUBMITTED_ADMIN" },
                    include: {
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        teacher: { include: { user: { select: { name: true } } } },
                    },
                    orderBy: { submittedAt: "desc" },
                    take: 20,
                }),
                loadCurriculumDispatches(),
            ]);

            const circularItems: PortalNotificationEntry[] = directorCircularsRaw.map((c) => ({
                id: c.id,
                source: "DIRECTOR_CIRCULAR",
                category: "Director Circular",
                priority: "urgent",
                title: c.title,
                body: c.content || c.title,
                senderName: c.sender?.name || "School Director",
                routeTab: "notifications",
                attachment: c.fileUrl
                    ? {
                          fileUrl: c.fileUrl,
                          fileName: c.fileName || "attachment",
                          fileSize: Number(c.fileSize || 0),
                          mimeType: c.mimeType || "application/octet-stream",
                      }
                    : null,
                downloadUrl: c.fileUrl ? `/api/director/announcements/${c.id}/download` : null,
                isRead: c.readByAdminIds.includes(user.id),
                createdAt: c.createdAt,
            }));

            const scoreSubItems: PortalNotificationEntry[] = pendingScoreSubs.map((sub) => ({
                id: `admin_score_sub_${sub.id}`,
                source: "OPERATIONAL_ALERT",
                category: "Score Approval",
                priority: "urgent",
                title: `Score Sheet Submitted — ${sub.subject.name}`,
                body: `${sub.teacher?.user?.name || "Teacher"} submitted ${sub.subject.name} scores for ${
                    sub.class.name
                }${sub.classArm?.name ? ` (${sub.classArm.name})` : ""}.`,
                senderName: sub.teacher?.user?.name || "Teaching Staff",
                routeTab: "academics",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: sub.submittedAt,
            }));

            const mockSubItems: PortalNotificationEntry[] = pendingMockSubs.map((ms) => ({
                id: `admin_mock_sub_${ms.id}`,
                source: "OPERATIONAL_ALERT",
                category: "Mock Approval",
                priority: "urgent",
                title: `Mock Scores Submitted — ${ms.subject.name}`,
                body: `${ms.teacher?.user?.name || "Teacher"} submitted ${ms.mock.name} scores for ${
                    ms.class.name
                }.`,
                senderName: ms.teacher?.user?.name || "Teaching Staff",
                routeTab: "academics",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: ms.submittedAt,
            }));

            const reportBatchItems: PortalNotificationEntry[] = submittedReports.map((rep) => ({
                id: `admin_rep_sub_${rep.id}_${rep.updatedAt.getTime()}`,
                source: "OPERATIONAL_ALERT",
                category: "Report Batch",
                priority: "urgent",
                title: `Class Report Batch Submitted — ${rep.class.name}${
                    rep.classArm?.name ? ` ${rep.classArm.name}` : ""
                }`,
                body: `${rep.term.name} compiled report cards are ready for review and publishing.`,
                senderName: "Class Teacher",
                routeTab: "academics",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: rep.updatedAt,
            }));

            const gradingItems: PortalNotificationEntry[] = ungradedPracticalExams
                .filter((ex) => (ex._count?.submissions ?? 0) > 0)
                .map((ex) => ({
                    id: `admin_exam_grade_${ex.id}_${ex._count.submissions}`,
                    source: "ASSESSMENT_ALERT",
                    category: "Scripts Submitted",
                    priority: "attention",
                    title: `${ex._count.submissions} Script${
                        ex._count.submissions === 1 ? "" : "s"
                    } Submitted — ${ex.title}`,
                    body: `${ex.subject.name} (${ex.class.name}) has submissions awaiting manual grading.`,
                    senderName: "CBT Engine",
                    routeTab: "cbt",
                    attachment: null,
                    downloadUrl: null,
                    isRead: false,
                    createdAt: ex.updatedAt,
                }));

            const unlinkedItems: PortalNotificationEntry[] = unlinkedParents.map((p) => ({
                id: `admin_unlinked_parent_${p.id}`,
                source: "OPERATIONAL_ALERT",
                category: "Parent Onboarding",
                priority: "attention",
                title: `New Unlinked Parent — ${p.user?.name || "Guardian"}`,
                body: `${p.user?.email || "A guardian"} registered and has not been linked to a student yet.`,
                senderName: "Parent Portal",
                routeTab: "parents",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: p.createdAt,
            }));

            const lessonNoteItems: PortalNotificationEntry[] = pendingAdminLessonNotes.map((ln) => ({
                id: `admin_lesson_note_${ln.id}_${ln.updatedAt.getTime()}`,
                source: "ACADEMIC_EVENT",
                category: "Lesson Note Review",
                priority: "attention",
                title: `Lesson Note Awaiting Approval — ${ln.subject.name} (Wk ${ln.weekNumber})`,
                body: `${ln.teacher.user.name} submitted "${ln.topic}" for ${ln.class.name}.`,
                senderName: ln.teacher.user.name,
                routeTab: "lesson_notes",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: ln.submittedAt || ln.updatedAt,
            }));

            const schoolNotices = buildSchoolNotices(
                rawMessages,
                null,
                new Set<string>(),
                true
            ).map((n) => ({ ...n, routeTab: "notifications" }));

            const combined = [
                ...circularItems,
                ...scoreSubItems,
                ...mockSubItems,
                ...reportBatchItems,
                ...lessonNoteItems,
                ...acadDispatches,
                ...gradingItems,
                ...unlinkedItems,
                ...schoolNotices,
            ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

            return portalJson({
                notifications: combined,
                unreadCount: combined.filter((n) => !n.isRead).length,
                serverTime: now.toISOString(),
            });
        }

        // ── 4. TEACHER / CLASS TEACHER ───────────────────────────────────────
        if (user.role === "TEACHER") {
            const allowedTargets = user.hasClassTeacherRole
                ? ["TEACHERS", "CLASS_TEACHERS"]
                : ["TEACHERS"];

            const [rawMessages, scoreUpdates, mockUpdates, teacherExams, teacherLessonNotes, hodQueueNotes, acadDispatches] = await Promise.all([
                prisma.parentMessage.findMany({
                    where: { schoolId },
                    orderBy: { createdAt: "desc" },
                    take: 60,
                }),
                user.teacherProfileId
                    ? prisma.scoreSubmission.findMany({
                          where: {
                              teacherId: user.teacherProfileId,
                              status: { in: ["APPROVED", "REJECTED"] },
                              updatedAt: { gte: fourteenDaysAgo },
                          },
                          include: {
                              subject: { select: { name: true } },
                              class: { select: { name: true } },
                              classArm: { select: { name: true } },
                          },
                          orderBy: { updatedAt: "desc" },
                          take: 25,
                      })
                    : Promise.resolve([]),
                user.teacherProfileId
                    ? prisma.mockSubmission.findMany({
                          where: {
                              teacherId: user.teacherProfileId,
                              status: { in: ["APPROVED", "REJECTED"] },
                              updatedAt: { gte: fourteenDaysAgo },
                          },
                          include: {
                              mock: { select: { name: true } },
                              subject: { select: { name: true } },
                              class: { select: { name: true } },
                          },
                          orderBy: { updatedAt: "desc" },
                          take: 15,
                      })
                    : Promise.resolve([]),
                prisma.exam.findMany({
                    where: {
                        schoolId,
                        createdBy: user.id,
                        OR: [
                            { assessmentType: { in: ["CBP", "CBE"] } },
                            { allowFileUpload: true },
                        ],
                    },
                    select: {
                        id: true,
                        title: true,
                        updatedAt: true,
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        _count: { select: { submissions: { where: { status: "SUBMITTED" } } } },
                    },
                    take: 20,
                }),
                user.teacherProfileId
                    ? prisma.lessonNote.findMany({
                          where: {
                              schoolId,
                              teacherId: user.teacherProfileId,
                              status: { in: ["APPROVED", "RETURNED"] },
                              updatedAt: { gte: fourteenDaysAgo },
                          },
                          include: {
                              subject: { select: { name: true } },
                              class: { select: { name: true } },
                          },
                          orderBy: { updatedAt: "desc" },
                          take: 15,
                      })
                    : Promise.resolve([]),
                user.teacherProfileId
                    ? prisma.lessonNote.findMany({
                          where: {
                              schoolId,
                              status: "SUBMITTED_HOD",
                              subject: { department: { hodTeacherId: user.teacherProfileId } },
                          },
                          include: {
                              subject: { select: { name: true } },
                              class: { select: { name: true } },
                              teacher: { include: { user: { select: { name: true } } } },
                          },
                          orderBy: { submittedAt: "desc" },
                          take: 15,
                      })
                    : Promise.resolve([]),
                loadCurriculumDispatches(),
            ]);

            const schoolNotices = buildSchoolNotices(
                rawMessages,
                allowedTargets,
                new Set<string>(),
                true
            ).map((n) => ({ ...n, routeTab: "notifications" }));

            const submissionAlerts: PortalNotificationEntry[] = scoreUpdates.map((s) => ({
                id: `teacher_score_${s.id}_${s.status}_${s.updatedAt.getTime()}`,
                source: "ACADEMIC_EVENT",
                category: s.status === "APPROVED" ? "Scores Approved" : "Scores Rejected",
                priority: s.status === "REJECTED" ? "urgent" : "info",
                title: `Score Sheet ${s.status === "APPROVED" ? "Approved" : "Rejected"}: ${
                    s.subject.name
                }`,
                body: `Admin ${
                    s.status === "APPROVED" ? "approved" : "rejected"
                } your submission for ${s.class.name}${
                    s.classArm?.name ? ` (${s.classArm.name})` : ""
                }.`,
                senderName: "Academic Admin",
                routeTab: "scores",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: s.updatedAt,
            }));

            const mockAlerts: PortalNotificationEntry[] = mockUpdates.map((m) => ({
                id: `teacher_mock_${m.id}_${m.status}_${m.updatedAt.getTime()}`,
                source: "ACADEMIC_EVENT",
                category: m.status === "APPROVED" ? "Mock Approved" : "Mock Rejected",
                priority: m.status === "REJECTED" ? "urgent" : "info",
                title: `Mock Scores ${m.status === "APPROVED" ? "Approved" : "Rejected"}: ${
                    m.subject.name
                }`,
                body: `${m.mock.name} for ${m.class.name} was ${m.status.toLowerCase()}.`,
                senderName: "Academic Admin",
                routeTab: "scores",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: m.updatedAt,
            }));

            const gradingAlerts: PortalNotificationEntry[] = teacherExams
                .filter((ex) => (ex._count?.submissions ?? 0) > 0)
                .map((ex) => ({
                    id: `teacher_exam_grade_${ex.id}_${ex._count.submissions}`,
                    source: "ASSESSMENT_ALERT",
                    category: "Scripts Submitted",
                    priority: "attention",
                    title: `${ex._count.submissions} Student Script${
                        ex._count.submissions === 1 ? "" : "s"
                    } Ready to Grade`,
                    body: `${ex.title} (${ex.subject.name} • ${ex.class.name}) has new practical/essay submissions.`,
                    senderName: "CBT Engine",
                    routeTab: "cbt",
                    attachment: null,
                    downloadUrl: null,
                    isRead: false,
                    createdAt: ex.updatedAt,
                }));

            const lessonNoteAuthorAlerts: PortalNotificationEntry[] = teacherLessonNotes.map((ln) => ({
                id: `teacher_ln_${ln.id}_${ln.status}_${ln.updatedAt.getTime()}`,
                source: "ACADEMIC_EVENT",
                category: ln.status === "APPROVED" ? "Lesson Note Approved" : "Lesson Note Returned",
                priority: ln.status === "RETURNED" ? "urgent" : "info",
                title: `Lesson Note ${ln.status === "APPROVED" ? "Approved" : "Returned"}: ${ln.subject.name} (Wk ${ln.weekNumber})`,
                body: `"${ln.topic}" (${ln.class.name}) was ${ln.status.toLowerCase()}. Open Lesson Note Studio for feedback.`,
                senderName: "Academic Review",
                routeTab: "lesson_notes",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: ln.updatedAt,
            }));

            const hodReviewAlerts: PortalNotificationEntry[] = hodQueueNotes.map((ln) => ({
                id: `hod_ln_queue_${ln.id}_${ln.updatedAt.getTime()}`,
                source: "OPERATIONAL_ALERT",
                category: "HOD Review Queue",
                priority: "attention",
                title: `HOD Review Pending — ${ln.subject.name} (Wk ${ln.weekNumber})`,
                body: `${ln.teacher.user.name} submitted "${ln.topic}" for ${ln.class.name}.`,
                senderName: ln.teacher.user.name,
                routeTab: "lesson_notes",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: ln.submittedAt || ln.updatedAt,
            }));

            const combined = [
                ...schoolNotices,
                ...submissionAlerts,
                ...mockAlerts,
                ...lessonNoteAuthorAlerts,
                ...hodReviewAlerts,
                ...acadDispatches,
                ...gradingAlerts,
            ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

            return portalJson({
                notifications: combined,
                unreadCount: combined.filter((n) => !n.isRead).length,
                serverTime: now.toISOString(),
            });
        }

        // ── 5. STUDENT ───────────────────────────────────────────────────────
        const studentProfile = user.studentProfileId
            ? await prisma.studentProfile.findUnique({
                  where: { id: user.studentProfileId },
                  select: { id: true, classId: true, classArmId: true },
              })
            : null;

        const [
            rawMessages,
            publishedExams,
            studentExamSubs,
            publishedReports,
        ] = await Promise.all([
            prisma.parentMessage.findMany({
                where: { schoolId },
                orderBy: { createdAt: "desc" },
                take: 60,
            }),
            studentProfile?.classId
                ? prisma.exam.findMany({
                      where: {
                          schoolId,
                          classId: studentProfile.classId,
                          status: { in: ["PUBLISHED", "ACTIVE"] },
                          updatedAt: { gte: fourteenDaysAgo },
                      },
                      include: { subject: { select: { name: true } } },
                      orderBy: { updatedAt: "desc" },
                      take: 25,
                  })
                : Promise.resolve([]),
            studentProfile?.id
                ? prisma.examSubmission.findMany({
                      where: {
                          studentId: studentProfile.id,
                          updatedAt: { gte: thirtyDaysAgo },
                          OR: [
                              { score: { not: null } },
                              { rejectionReason: { not: null } },
                          ],
                      },
                      include: {
                          exam: {
                              select: {
                                  id: true,
                                  title: true,
                                  totalScore: true,
                                  subject: { select: { name: true } },
                              },
                          },
                      },
                      orderBy: { updatedAt: "desc" },
                      take: 25,
                  })
                : Promise.resolve([]),
            studentProfile?.id
                ? prisma.studentReportStatus.findMany({
                      where: { studentId: studentProfile.id, isPublished: true },
                      include: {
                          term: { select: { name: true, updatedAt: true } },
                          session: { select: { name: true } },
                      },
                      take: 15,
                  })
                : Promise.resolve([]),
        ]);

        const matchingExams = publishedExams.filter((ex) => {
            if (Array.isArray(ex.targetArmIds) && ex.targetArmIds.length > 0 && studentProfile?.classArmId) {
                return ex.targetArmIds.includes(studentProfile.classArmId);
            }
            if (ex.classArmId && studentProfile?.classArmId) {
                return ex.classArmId === studentProfile.classArmId;
            }
            return true;
        });

        const schoolNotices = buildSchoolNotices(
            rawMessages,
            ["STUDENTS"],
            new Set<string>(),
            true
        ).map((n) => ({ ...n, routeTab: "notifications" }));

        const examPublishedAlerts: PortalNotificationEntry[] = matchingExams.map((ex) => ({
            id: `student_exam_pub_${ex.id}_${ex.updatedAt.getTime()}`,
            source: "ASSESSMENT_ALERT",
            category: "Assessment Published",
            priority: "attention",
            title: `Assessment Available: ${ex.title}`,
            body: `${ex.subject?.name || "Assessment"} (${ex.assessmentType || "CBT"}) is published. Check window & instructions.`,
            senderName: "Exam Center",
            routeTab: "cbt",
            attachment: null,
            downloadUrl: null,
            isRead: false,
            createdAt: ex.updatedAt,
        }));

        const examResultAlerts: PortalNotificationEntry[] = studentExamSubs.map((sub) => {
            if (sub.rejectionReason) {
                return {
                    id: `student_exam_reset_${sub.id}_${sub.updatedAt.getTime()}`,
                    source: "ASSESSMENT_ALERT",
                    category: "Retake Required",
                    priority: "urgent",
                    title: `Retake Required: ${sub.exam.title}`,
                    body: `${sub.exam.subject?.name || "Assessment"} was reset: "${sub.rejectionReason}"`,
                    senderName: "Exam Center",
                    routeTab: "cbt",
                    attachment: null,
                    downloadUrl: null,
                    isRead: false,
                    createdAt: sub.updatedAt,
                };
            }
            return {
                id: `student_exam_grade_${sub.id}_${sub.score}`,
                source: "ASSESSMENT_ALERT",
                category: "Result Released",
                priority: "info",
                title: `Assessment Graded: ${sub.exam.title}`,
                body: `${sub.exam.subject?.name || "Assessment"} score: ${sub.score}/${
                    sub.exam.totalScore
                }${sub.percentage != null ? ` (${Math.round(sub.percentage)}%)` : ""}`,
                senderName: "Exam Center",
                routeTab: "cbt",
                attachment: null,
                downloadUrl: null,
                isRead: false,
                createdAt: sub.updatedAt,
            };
        });

        const reportAlerts: PortalNotificationEntry[] = publishedReports.map((rep) => ({
            id: `student_report_${rep.studentId}_${rep.termId}_${rep.sessionId}`,
            source: "ACADEMIC_EVENT",
            category: "Report Sheet",
            priority: "urgent",
            title: `Report Card Published (${rep.term.name})`,
            body: `Your ${rep.term.name} (${rep.session.name}) report sheet is ready in Reports.`,
            senderName: "Academic Registry",
            routeTab: "reports",
            attachment: null,
            downloadUrl: null,
            isRead: false,
            createdAt: rep.term.updatedAt,
        }));

        const combined = [
            ...schoolNotices,
            ...reportAlerts,
            ...examResultAlerts,
            ...examPublishedAlerts,
        ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        return portalJson({
            notifications: combined,
            unreadCount: combined.filter((n) => !n.isRead).length,
            serverTime: now.toISOString(),
        });
    } catch (error) {
        console.error("[portal/notifications GET] Error:", error);
        return portalJson({ error: "Failed to load notifications" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, [
            "DIRECTOR",
            "ADMIN",
            "TEACHER",
            "STUDENT",
            "PARENT",
            "SUPERADMIN",
        ]);
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const body = await req.json();
        const action = String(body?.action || "").toUpperCase();
        const user = auth.context.user;

        if (action === "MARK_DIRECTOR_READ" && user.role === "ADMIN") {
            const announcementId = String(body?.announcementId || "").trim();
            if (!announcementId) {
                return portalJson({ error: "announcementId is required" }, { status: 400 });
            }
            const item = await prisma.directorAnnouncement.findUnique({
                where: { id: announcementId },
                select: { id: true, readByAdminIds: true, targetAdminIds: true },
            });
            if (!item || !item.targetAdminIds.includes(user.id)) {
                return portalJson({ error: "Circular not found" }, { status: 404 });
            }
            if (!item.readByAdminIds.includes(user.id)) {
                await prisma.directorAnnouncement.update({
                    where: { id: announcementId },
                    data: { readByAdminIds: { push: user.id } },
                });
            }
            return portalJson({ success: true });
        }

        if (user.role === "PARENT" && user.parentProfileId) {
            const parentScope = await resolveParentScope(user.id);
            const wardSchoolIds =
                parentScope && parentScope.accessibleSchoolIds.length > 0
                    ? parentScope.accessibleSchoolIds
                    : user.schoolId
                      ? [user.schoolId]
                      : [];

            if (body?.markAll && wardSchoolIds.length > 0) {
                const allMsgs = await prisma.parentMessage.findMany({
                    where: { schoolId: { in: wardSchoolIds } },
                    select: { id: true, schoolId: true, content: true },
                });
                const targeted = allMsgs.filter((m) => {
                    const parsed = parseAnnouncementContent(m.content);
                    return parsed.targets.length === 0 || parsed.targets.includes("PARENTS");
                });
                for (const m of targeted) {
                    await prisma.parentMessageRead.upsert({
                        where: {
                            parentMessageId_parentId: {
                                parentMessageId: m.id,
                                parentId: user.parentProfileId,
                            },
                        },
                        update: {},
                        create: {
                            parentMessageId: m.id,
                            parentId: user.parentProfileId,
                            schoolId: m.schoolId,
                        },
                    });
                }
                return portalJson({ success: true, count: targeted.length });
            }
            const messageId = String(body?.messageId || "").trim();
            if (messageId) {
                const msg = await prisma.parentMessage.findFirst({
                    where: { id: messageId, schoolId: { in: wardSchoolIds } },
                    select: { id: true, schoolId: true },
                });
                if (!msg) {
                    return portalJson({ error: "Announcement not found" }, { status: 404 });
                }
                await prisma.parentMessageRead.upsert({
                    where: {
                        parentMessageId_parentId: {
                            parentMessageId: msg.id,
                            parentId: user.parentProfileId,
                        },
                    },
                    update: {},
                    create: {
                        parentMessageId: msg.id,
                        parentId: user.parentProfileId,
                        schoolId: msg.schoolId,
                    },
                });
                return portalJson({ success: true });
            }
        }

        return portalJson({ success: true });
    } catch (error) {
        console.error("[portal/notifications POST] Error:", error);
        return portalJson({ error: "Failed to update notification state" }, { status: 500 });
    }
}
