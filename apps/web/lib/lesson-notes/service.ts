import { prisma } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit-log";
import {
    computeTermTeachingSchedule,
    sanitizeNonTeachingBlocks,
} from "@/lib/curriculum/calendar";
import { normalizeObjectivesArray } from "@/lib/curriculum/diagnostics";
import { dispatchAcademicNotifications } from "@/lib/curriculum/notifications";
import {
    LessonNoteContentPayload,
    getDefaultTemplateSections,
    normalizeTemplateSections,
} from "./constants";
import {
    ResolvedTeacherLessonAccess,
    canUserManageLessonNotesAsAdmin,
    computeNextWorkflowStatus,
    isTeacherAssignedToSubject,
    resolveSubmitTargetStatus,
    resolveTeacherLessonAccess,
    sanitizeLessonNoteContent,
    validateRequiredSectionsForSubmission,
} from "./access";

export const DEFAULT_NIGERIAN_TEMPLATE_NAME =
    "Nigerian Education Board Standard Lesson Note";

export async function ensureLessonNoteConfigForSchool(schoolId: string) {
    const existingSettings = await prisma.lessonNoteSettings.findUnique({
        where: { schoolId },
    });

    const settings =
        existingSettings ||
        (await prisma.lessonNoteSettings.create({
            data: {
                schoolId,
                approvalMode: "HOD_THEN_ADMIN",
                defaultWeeksPerTerm: 12,
                preventDuplicateWeekNote: false,
                autoLockAfterApproval: true,
                useStructuredPresentationTable: true,
            },
        }));

    let templates = await prisma.lessonNoteTemplate.findMany({
        where: { schoolId },
        orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });

    if (templates.length === 0) {
        const defaultSections = getDefaultTemplateSections(
            settings.useStructuredPresentationTable
        );
        const created = await prisma.lessonNoteTemplate.create({
            data: {
                schoolId,
                name: DEFAULT_NIGERIAN_TEMPLATE_NAME,
                description:
                    "Standard Nigerian school lesson note format with auto-hydrated metadata header and 5-column presentation table.",
                isDefault: true,
                sectionsJson: defaultSections as unknown as object,
            },
        });
        templates = [created];
    }

    return {
        settings,
        templates: templates.map((t) => ({
            ...t,
            sections: normalizeTemplateSections(t.sectionsJson),
        })),
    };
}

export async function resolveApplicableTemplate(
    schoolId: string,
    templateId?: string | null,
    departmentId?: string | null
) {
    const { settings, templates } = await ensureLessonNoteConfigForSchool(schoolId);
    if (templateId) {
        const match = templates.find((t) => t.id === templateId);
        if (match) return { settings, template: match };
    }
    if (departmentId) {
        const deptDefault =
            templates.find((t) => t.departmentId === departmentId && t.isDefault) ||
            templates.find((t) => t.departmentId === departmentId);
        if (deptDefault) return { settings, template: deptDefault };
    }
    const schoolDefault = templates.find((t) => t.isDefault) || templates[0]!;
    return { settings, template: schoolDefault };
}

export async function getLessonNoteSingle(params: {
    schoolId: string;
    noteId: string;
    user: {
        id: string;
        role: string;
        adminPermissionScope?: string | null;
        adminPermissions?: string[] | null;
    };
}) {
    const { schoolId, noteId, user } = params;
    const note = await prisma.lessonNote.findFirst({
        where: { id: noteId, schoolId },
        include: {
            school: {
                select: {
                    id: true,
                    name: true,
                    campusName: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                },
            },
            teacher: {
                include: { user: { select: { id: true, name: true, email: true } } },
            },
            session: { select: { id: true, name: true } },
            term: { select: { id: true, name: true } },
            class: { select: { id: true, name: true } },
            classArm: { select: { id: true, name: true } },
            subject: {
                select: {
                    id: true,
                    name: true,
                    classId: true,
                    classArmId: true,
                    departmentId: true,
                    department: {
                        select: { id: true, name: true, hodTeacherId: true },
                    },
                },
            },
            template: true,
            reviews: { orderBy: { createdAt: "desc" } },
            revisions: {
                orderBy: { versionNumber: "desc" },
                select: {
                    id: true,
                    versionNumber: true,
                    topic: true,
                    subtopic: true,
                    savedByUserId: true,
                    changeNote: true,
                    createdAt: true,
                    sectionsContent: true,
                },
            },
        },
    });
    if (!note) return null;

    const isAdminOrDirector = canUserManageLessonNotesAsAdmin(user);
    if (!isAdminOrDirector) {
        const teacherAccess = await resolveTeacherLessonAccess(schoolId, user.id);
        if (!teacherAccess) return null;
        const isOwner = note.teacherId === teacherAccess.teacherId;
        const isHodForNote =
            Boolean(note.subject.departmentId) &&
            teacherAccess.hodDepartmentIds.has(note.subject.departmentId!);
        if (!isOwner && !isHodForNote) {
            return null;
        }
    }

    const { template } = await resolveApplicableTemplate(
        schoolId,
        note.templateId,
        note.subject.departmentId
    );

    return {
        ...note,
        templateSections: note.template
            ? normalizeTemplateSections(note.template.sectionsJson)
            : template.sections,
        content: sanitizeLessonNoteContent(note.sectionsContent),
    };
}

export async function getLessonNoteWorkspace(params: {
    schoolId: string;
    user: {
        id: string;
        role: string;
        adminPermissionScope?: string | null;
        adminPermissions?: string[] | null;
    };
    filters?: {
        sessionId?: string;
        termId?: string;
        classId?: string;
        subjectId?: string;
        departmentId?: string;
        teacherId?: string;
        weekNumber?: number;
        status?: string;
        search?: string;
        scope?: "my" | "hod_queue" | "all";
    };
}) {
    const { schoolId, user, filters = {} } = params;
    const isAdminOrDirector = canUserManageLessonNotesAsAdmin(user);
    const teacherAccess: ResolvedTeacherLessonAccess | null =
        user.role === "TEACHER"
            ? await resolveTeacherLessonAccess(schoolId, user.id)
            : null;

    if (!isAdminOrDirector && !teacherAccess) {
        throw new Error("Unauthorized to access lesson notes workspace");
    }

    const [{ settings, templates }, sessions, classes, subjects, departments, teachers] =
        await Promise.all([
            ensureLessonNoteConfigForSchool(schoolId),
            prisma.academicSession.findMany({
                where: { schoolId },
                include: { terms: { orderBy: { startDate: "asc" } } },
                orderBy: { startDate: "desc" },
            }),
            prisma.class.findMany({
                where: { schoolId, status: "ACTIVE" },
                include: { arms: { orderBy: { name: "asc" } } },
                orderBy: { name: "asc" },
            }),
            prisma.subject.findMany({
                where: { schoolId, status: "ACTIVE" },
                include: {
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                    department: { select: { id: true, name: true, hodTeacherId: true } },
                },
                orderBy: { name: "asc" },
            }),
            prisma.academicDepartment.findMany({
                where: { schoolId },
                include: {
                    hodTeacher: {
                        include: { user: { select: { id: true, name: true, email: true } } },
                    },
                    subjects: {
                        select: {
                            id: true,
                            name: true,
                            class: { select: { id: true, name: true } },
                        },
                    },
                },
                orderBy: { name: "asc" },
            }),
            isAdminOrDirector
                ? prisma.teacherProfile.findMany({
                    where: { schoolId, user: { accessStatus: "ACTIVE" } },
                    include: {
                        user: { select: { id: true, name: true, email: true } },
                        subjectAssignments: {
                            include: {
                                subject: {
                                    select: { id: true, name: true, classId: true, departmentId: true },
                                },
                            },
                        },
                    },
                    orderBy: { firstName: "asc" },
                })
                : Promise.resolve([]),
        ]);

    const activeSession =
        sessions.find((s) => s.id === filters.sessionId) ||
        sessions.find((s) => s.isActive) ||
        sessions[0] ||
        null;
    const activeTerm =
        activeSession?.terms.find((t) => t.id === filters.termId) ||
        activeSession?.terms.find((t) => t.isActive) ||
        activeSession?.terms[0] ||
        null;

    // Determine visible notes predicate securely
    const where: Record<string, any> = { schoolId };
    if (filters.sessionId) where.sessionId = filters.sessionId;
    else if (activeSession) where.sessionId = activeSession.id;

    if (filters.termId) where.termId = filters.termId;
    else if (activeTerm) where.termId = activeTerm.id;

    if (filters.classId) where.classId = filters.classId;
    if (filters.subjectId) where.subjectId = filters.subjectId;
    if (filters.weekNumber && Number.isFinite(filters.weekNumber)) {
        where.weekNumber = filters.weekNumber;
    }
    if (filters.status && filters.status !== "ALL") {
        where.status = filters.status;
    }
    if (filters.departmentId) {
        where.subject = { departmentId: filters.departmentId };
    }
    if (filters.search) {
        where.OR = [
            { topic: { contains: filters.search, mode: "insensitive" } },
            { subtopic: { contains: filters.search, mode: "insensitive" } },
        ];
    }

    if (!isAdminOrDirector && teacherAccess) {
        if (filters.scope === "hod_queue") {
            if (teacherAccess.hodDepartmentIds.size === 0) {
                where.id = "__none__";
            } else {
                where.subject = {
                    ...(where.subject || {}),
                    departmentId: { in: Array.from(teacherAccess.hodDepartmentIds) },
                };
            }
        } else if (filters.scope === "all" && teacherAccess.hodDepartmentIds.size > 0) {
            where.AND = [
                {
                    OR: [
                        { teacherId: teacherAccess.teacherId },
                        {
                            subject: {
                                departmentId: {
                                    in: Array.from(teacherAccess.hodDepartmentIds),
                                },
                            },
                        },
                    ],
                },
            ];
        } else {
            where.teacherId = teacherAccess.teacherId;
        }
    } else if (filters.teacherId) {
        where.teacherId = filters.teacherId;
    }

    const rawNotes = await prisma.lessonNote.findMany({
        where,
        include: {
            teacher: {
                include: { user: { select: { id: true, name: true, email: true } } },
            },
            session: { select: { id: true, name: true } },
            term: { select: { id: true, name: true } },
            class: { select: { id: true, name: true } },
            classArm: { select: { id: true, name: true } },
            subject: {
                select: {
                    id: true,
                    name: true,
                    classId: true,
                    departmentId: true,
                    department: {
                        select: { id: true, name: true, hodTeacherId: true },
                    },
                },
            },
            schemeWeek: {
                select: {
                    id: true,
                    weekNumber: true,
                    topic: true,
                    scheme: { select: { id: true, currentVersion: true } },
                },
            },
            reviews: {
                orderBy: { createdAt: "desc" },
                take: 5,
            },
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 400,
    });

    const notes = rawNotes.map((n) => ({
        id: n.id,
        schoolId: n.schoolId,
        teacherId: n.teacherId,
        teacherName:
            `${n.teacher.firstName || ""} ${n.teacher.lastName || ""}`.trim() ||
            n.teacher.user.name,
        sessionId: n.sessionId,
        sessionName: n.session.name,
        termId: n.termId,
        termName: n.term.name,
        classId: n.classId,
        className: n.class.name,
        classArmId: n.classArmId,
        classArmName: n.classArm?.name || null,
        targetArmIds: n.targetArmIds,
        subjectId: n.subjectId,
        subjectName: n.subject.name,
        departmentId: n.subject.departmentId,
        departmentName: n.subject.department?.name || null,
        templateId: n.templateId,
        weekNumber: n.weekNumber,
        lessonDate: n.lessonDate ? n.lessonDate.toISOString() : null,
        durationMinutes: n.durationMinutes,
        periodLabel: n.periodLabel,
        topic: n.topic,
        subtopic: n.subtopic,
        content: sanitizeLessonNoteContent(n.sectionsContent),
        status: n.status,
        currentVersion: n.currentVersion,
        submittedAt: n.submittedAt ? n.submittedAt.toISOString() : null,
        hodReviewedAt: n.hodReviewedAt ? n.hodReviewedAt.toISOString() : null,
        adminReviewedAt: n.adminReviewedAt ? n.adminReviewedAt.toISOString() : null,
        approvedAt: n.approvedAt ? n.approvedAt.toISOString() : null,
        schemeWeekId: n.schemeWeekId,
        schemeVersionAtLink: n.schemeVersionAtLink,
        plannedTopicSnapshot: n.plannedTopicSnapshot,
        deviationStatus: n.deviationStatus,
        deviationReason: n.deviationReason,
        schemeVersionChanged: Boolean(
            n.schemeWeek &&
                n.schemeVersionAtLink &&
                n.schemeWeek.scheme.currentVersion > n.schemeVersionAtLink
        ),
        latestSchemeVersion: n.schemeWeek?.scheme.currentVersion ?? null,
        createdAt: n.createdAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
        latestReview: n.reviews[0] || null,
        reviews: n.reviews,
    }));

    // Compute stats accurately over relevant role slice
    const myNotes =
        !isAdminOrDirector && teacherAccess
            ? notes.filter((n) => n.teacherId === teacherAccess.teacherId)
            : notes;

    const assignedSubjects =
        teacherAccess
            ? subjects.filter((s) => isTeacherAssignedToSubject(teacherAccess, s))
            : subjects;

    // Distinct (classId + subject name/group) teaching slots x defaultWeeksPerTerm for expected count
    const expectedSlotsPerWeek = teacherAccess
        ? assignedSubjects.length
        : subjects.length;
    const totalExpected = expectedSlotsPerWeek * settings.defaultWeeksPerTerm;
    const approvedCount = myNotes.filter((n) => n.status === "APPROVED").length;

    const stats = {
        totalPrepared: myNotes.length,
        draft: myNotes.filter((n) => n.status === "DRAFT").length,
        submittedHod: myNotes.filter((n) => n.status === "SUBMITTED_HOD").length,
        submittedAdmin: myNotes.filter((n) => n.status === "SUBMITTED_ADMIN").length,
        returned: myNotes.filter((n) => n.status === "RETURNED").length,
        approved: approvedCount,
        totalExpected,
        outstanding: Math.max(0, totalExpected - approvedCount),
        hodPendingCount: teacherAccess
            ? notes.filter(
                (n) =>
                    n.status === "SUBMITTED_HOD" &&
                    n.departmentId &&
                    teacherAccess.hodDepartmentIds.has(n.departmentId)
            ).length
            : notes.filter((n) => n.status === "SUBMITTED_HOD").length,
        adminPendingCount: notes.filter((n) => n.status === "SUBMITTED_ADMIN").length,
    };

    // Compliance summary for admins/directors or HODs
    const complianceByTeacher = isAdminOrDirector
        ? teachers.map((t) => {
            const tNotes = notes.filter((n) => n.teacherId === t.id);
            const expected =
                t.subjectAssignments.length * settings.defaultWeeksPerTerm;
            const prepared = tNotes.length;
            const submitted = tNotes.filter(
                (n) =>
                    n.status === "SUBMITTED_HOD" ||
                    n.status === "SUBMITTED_ADMIN" ||
                    n.status === "APPROVED"
            ).length;
            const approved = tNotes.filter((n) => n.status === "APPROVED").length;
            const returned = tNotes.filter((n) => n.status === "RETURNED").length;
            return {
                teacherId: t.id,
                teacherName:
                    `${t.firstName || ""} ${t.lastName || ""}`.trim() ||
                    t.user.name,
                email: t.user.email,
                assignedSubjectCount: t.subjectAssignments.length,
                expected,
                prepared,
                submitted,
                approved,
                returned,
                outstanding: Math.max(0, expected - approved),
                compliancePct:
                    expected > 0 ? Math.min(100, Math.round((approved / expected) * 100)) : 0,
                weekStatuses: Array.from(
                    { length: settings.defaultWeeksPerTerm },
                    (_, idx) => {
                        const wk = idx + 1;
                        const wkNotes = tNotes.filter((n) => n.weekNumber === wk);
                        if (wkNotes.some((n) => n.status === "APPROVED")) return "APPROVED";
                        if (wkNotes.some((n) => n.status === "RETURNED")) return "RETURNED";
                        if (
                            wkNotes.some(
                                (n) =>
                                    n.status === "SUBMITTED_HOD" ||
                                    n.status === "SUBMITTED_ADMIN"
                            )
                        ) {
                            return "SUBMITTED";
                        }
                        if (wkNotes.length > 0) return "DRAFT";
                        return "MISSING";
                    }
                ),
            };
        })
        : [];

    const [activeCalendar, approvedSchemesRaw] =
        activeSession && activeTerm
            ? await Promise.all([
                  prisma.academicTermCalendar.findUnique({
                      where: { termId: activeTerm.id },
                  }),
                  prisma.schemeOfWork.findMany({
                      where: {
                          schoolId,
                          sessionId: activeSession.id,
                          termId: activeTerm.id,
                          status: "APPROVED",
                      },
                      include: {
                          weeks: { orderBy: { weekNumber: "asc" } },
                      },
                  }),
              ])
            : [null, []];

    const curriculumSchedule = activeTerm
        ? computeTermTeachingSchedule({
              termStartDate: activeTerm.startDate,
              termEndDate: activeTerm.endDate,
              resumptionDate: activeCalendar?.resumptionDate || activeTerm.startDate,
              officialWeekOneStartDate: activeCalendar?.officialWeekOneStartDate,
              weekOneVerified: Boolean(activeCalendar?.weekOneVerified),
              plannedTeachingWeeks:
                  activeCalendar?.plannedTeachingWeeks ?? settings.defaultWeeksPerTerm,
              nonTeachingBlocks: sanitizeNonTeachingBlocks(
                  activeCalendar?.nonTeachingBlocksJson
              ),
          })
        : null;

    const approvedSchemes = approvedSchemesRaw.map((sch) => ({
        id: sch.id,
        classId: sch.classId,
        subjectId: sch.subjectId,
        classArmId: sch.classArmId,
        appliesToAllClassArms: sch.appliesToAllClassArms,
        currentVersion: sch.currentVersion,
        weeks: sch.weeks.map((wk) => {
            const eff = curriculumSchedule?.weeks.find(
                (w) => w.weekNumber === wk.weekNumber
            );
            return {
                id: wk.id,
                weekNumber: wk.weekNumber,
                topic: wk.topic,
                subtopic: wk.subtopic,
                learningObjectives: normalizeObjectivesArray(wk.learningObjectivesJson),
                contentOutline: wk.contentOutline,
                suggestedActivities: wk.suggestedActivities,
                teachingResources: wk.teachingResources,
                evaluationPrompt: wk.evaluationPrompt,
                effectiveStartDate: eff?.effectiveStartDate || null,
                effectiveEndDate: eff?.effectiveEndDate || null,
            };
        }),
    }));

    return {
        settings,
        templates,
        curriculumSchedule,
        approvedSchemes,
        departments: departments.map((d) => ({
            id: d.id,
            name: d.name,
            hodTeacherId: d.hodTeacherId,
            hodTeacherName: d.hodTeacher
                ? `${d.hodTeacher.firstName || ""} ${d.hodTeacher.lastName || ""}`.trim() ||
                d.hodTeacher.user.name
                : null,
            subjectCount: d.subjects.length,
            subjectIds: d.subjects.map((s) => s.id),
        })),
        sessions,
        activeSessionId: activeSession?.id || null,
        activeTermId: activeTerm?.id || null,
        classes,
        subjects,
        assignedSubjects,
        teacherProfile: teacherAccess
            ? {
                teacherId: teacherAccess.teacherId,
                name: teacherAccess.teacherName,
                email: teacherAccess.email,
                isHod: teacherAccess.hodDepartments.length > 0,
                hodDepartments: teacherAccess.hodDepartments,
            }
            : null,
        stats,
        notes,
        complianceByTeacher,
    };
}

export async function saveLessonNote(params: {
    schoolId: string;
    user: { id: string; role: string; name?: string | null };
    payload: {
        id?: string;
        sessionId: string;
        termId: string;
        classId: string;
        classArmId?: string | null;
        targetArmIds?: string[];
        subjectId: string;
        templateId?: string | null;
        weekNumber: number;
        lessonDate?: string | null;
        durationMinutes?: number;
        periodLabel?: string | null;
        topic: string;
        subtopic?: string | null;
        sectionsContent: unknown;
        submitForReview?: boolean;
        allowDuplicateWeek?: boolean;
        changeNote?: string;
        schemeWeekId?: string | null;
        deviationReason?: string | null;
    };
}) {
    const { schoolId, user, payload } = params;
    if (user.role !== "TEACHER") {
        throw new Error(
            "Lesson note authoring is exclusive to teachers in SchMgt UniPort."
        );
    }

    const teacherAccess = await resolveTeacherLessonAccess(schoolId, user.id);
    if (!teacherAccess) {
        throw new Error("Teacher profile not found in this school.");
    }

    const subject = await prisma.subject.findFirst({
        where: { id: payload.subjectId, schoolId },
        include: {
            department: { select: { id: true, hodTeacherId: true } },
        },
    });
    if (!subject) {
        throw new Error("Subject not found in active school.");
    }
    if (!isTeacherAssignedToSubject(teacherAccess, subject)) {
        throw new Error(
            "You are not authorized to prepare lesson notes for this unassigned class/subject."
        );
    }

    const topic = String(payload.topic || "").trim();
    if (!topic) {
        throw new Error("Lesson topic is required.");
    }

    const weekNumber = Math.max(1, Math.min(20, Math.round(Number(payload.weekNumber) || 1)));
    const durationMinutes = Math.max(
        10,
        Math.min(240, Math.round(Number(payload.durationMinutes) || 40))
    );

    const { settings, template } = await resolveApplicableTemplate(
        schoolId,
        payload.templateId,
        subject.departmentId
    );

    const cleanContent: LessonNoteContentPayload = sanitizeLessonNoteContent(
        payload.sectionsContent
    );

    let existing: { id: string; status: string; teacherId: string; currentVersion: number } | null =
        null;
    if (payload.id) {
        existing = await prisma.lessonNote.findFirst({
            where: { id: payload.id, schoolId },
            select: { id: true, status: true, teacherId: true, currentVersion: true },
        });
        if (!existing) throw new Error("Lesson note not found.");
        if (existing.teacherId !== teacherAccess.teacherId) {
            throw new Error("You can only edit your own lesson notes.");
        }
        if (
            existing.status === "SUBMITTED_HOD" ||
            existing.status === "SUBMITTED_ADMIN"
        ) {
            throw new Error(
                "Submitted lesson notes are locked while under review."
            );
        }
        if (existing.status === "APPROVED" && settings.autoLockAfterApproval) {
            throw new Error(
                "Approved lesson notes are locked. Request reopening from your Principal/Admin or duplicate into a new draft."
            );
        }
    }

    // Duplicate week detection
    const duplicate = await prisma.lessonNote.findFirst({
        where: {
            schoolId,
            teacherId: teacherAccess.teacherId,
            sessionId: payload.sessionId,
            termId: payload.termId,
            classId: payload.classId,
            subjectId: payload.subjectId,
            weekNumber,
            ...(existing ? { id: { not: existing.id } } : {}),
        },
        select: { id: true, topic: true, status: true },
    });

    if (duplicate && settings.preventDuplicateWeekNote && !payload.allowDuplicateWeek) {
        throw new Error(
            `A lesson note already exists for Week ${weekNumber} ("${duplicate.topic}"). Open and edit it or disable strict duplicate prevention.`
        );
    }

    if (payload.submitForReview) {
        const missing = validateRequiredSectionsForSubmission(
            cleanContent,
            template.sectionsJson
        );
        if (missing.length > 0) {
            throw new Error(
                `Complete required template sections before submitting: ${missing.join(", ")}`
            );
        }
    }

    const parsedDate =
        payload.lessonDate && !Number.isNaN(Date.parse(payload.lessonDate))
            ? new Date(payload.lessonDate)
            : null;

    const targetArmIds = Array.isArray(payload.targetArmIds)
        ? payload.targetArmIds.filter((a) => typeof a === "string" && a.trim())
        : [];

    const nextStatus = payload.submitForReview
        ? resolveSubmitTargetStatus({
            approvalMode: settings.approvalMode,
            subjectHodTeacherId: subject.department?.hodTeacherId,
            authorTeacherId: teacherAccess.teacherId,
        })
        : existing?.status === "RETURNED"
            ? "RETURNED"
            : "DRAFT";

    // Resolve linked approved SchemeWeek (if any) & check topic drift/deviation safely
    const matchedSchemeWeek = payload.schemeWeekId
        ? await prisma.schemeWeek.findFirst({
              where: { id: payload.schemeWeekId, schoolId },
              include: { scheme: { select: { currentVersion: true, status: true } } },
          })
        : await prisma.schemeWeek.findFirst({
              where: {
                  schoolId,
                  weekNumber,
                  scheme: {
                      schoolId,
                      sessionId: payload.sessionId,
                      termId: payload.termId,
                      classId: payload.classId,
                      subjectId: payload.subjectId,
                      status: "APPROVED",
                  },
              },
              include: { scheme: { select: { currentVersion: true, status: true } } },
          });

    const resolvedSchemeWeekId =
        matchedSchemeWeek?.scheme.status === "APPROVED" ? matchedSchemeWeek.id : null;
    const resolvedSchemeVersion =
        matchedSchemeWeek?.scheme.status === "APPROVED"
            ? matchedSchemeWeek.scheme.currentVersion
            : null;
    const plannedTopicSnapshot =
        matchedSchemeWeek?.scheme.status === "APPROVED"
            ? matchedSchemeWeek.topic
            : null;
    const cleanDeviationReason = payload.deviationReason
        ? String(payload.deviationReason).trim().slice(0, 600)
        : null;
    const topicDiffersFromPlan = Boolean(
        plannedTopicSnapshot &&
            plannedTopicSnapshot.trim().toLowerCase() !== topic.toLowerCase()
    );
    const deviationStatus = topicDiffersFromPlan && cleanDeviationReason ? "PENDING_HOD" : "NONE";

    const saved = await prisma.$transaction(async (tx) => {
        if (existing) {
            const nextVersion =
                existing.status === "RETURNED" || payload.submitForReview
                    ? existing.currentVersion + 1
                    : existing.currentVersion;

            const updated = await tx.lessonNote.update({
                where: { id: existing.id },
                data: {
                    sessionId: payload.sessionId,
                    termId: payload.termId,
                    classId: payload.classId,
                    classArmId: payload.classArmId || null,
                    targetArmIds,
                    subjectId: payload.subjectId,
                    templateId: template.id,
                    weekNumber,
                    lessonDate: parsedDate,
                    durationMinutes,
                    periodLabel: payload.periodLabel ? String(payload.periodLabel).trim().slice(0, 80) : null,
                    topic,
                    subtopic: payload.subtopic ? String(payload.subtopic).trim().slice(0, 200) : null,
                    sectionsContent: cleanContent as unknown as object,
                    schemeWeekId: resolvedSchemeWeekId,
                    schemeVersionAtLink: resolvedSchemeVersion,
                    plannedTopicSnapshot,
                    deviationStatus,
                    deviationReason: cleanDeviationReason,
                    status: nextStatus,
                    currentVersion: nextVersion,
                    submittedAt: payload.submitForReview ? new Date() : undefined,
                },
            });

            if (nextVersion > existing.currentVersion || payload.submitForReview) {
                await tx.lessonNoteRevision.upsert({
                    where: {
                        lessonNoteId_versionNumber: {
                            lessonNoteId: updated.id,
                            versionNumber: nextVersion,
                        },
                    },
                    update: {
                        topic,
                        subtopic: updated.subtopic,
                        sectionsContent: cleanContent as unknown as object,
                        savedByUserId: user.id,
                        changeNote: payload.changeNote || (payload.submitForReview ? "Submitted for review" : "Updated returned draft"),
                    },
                    create: {
                        lessonNoteId: updated.id,
                        schoolId,
                        versionNumber: nextVersion,
                        topic,
                        subtopic: updated.subtopic,
                        sectionsContent: cleanContent as unknown as object,
                        savedByUserId: user.id,
                        changeNote: payload.changeNote || (payload.submitForReview ? "Submitted for review" : "Updated returned draft"),
                    },
                });
            }

            if (payload.submitForReview) {
                await tx.lessonNoteReview.create({
                    data: {
                        lessonNoteId: updated.id,
                        schoolId,
                        reviewerUserId: user.id,
                        reviewerName: teacherAccess.teacherName,
                        reviewerRoleLabel: "Subject Teacher",
                        action: "SUBMITTED",
                        comment: payload.changeNote || null,
                        versionNumber: nextVersion,
                    },
                });
            }

            return updated;
        }

        const created = await tx.lessonNote.create({
            data: {
                schoolId,
                teacherId: teacherAccess.teacherId,
                sessionId: payload.sessionId,
                termId: payload.termId,
                classId: payload.classId,
                classArmId: payload.classArmId || null,
                targetArmIds,
                subjectId: payload.subjectId,
                templateId: template.id,
                weekNumber,
                lessonDate: parsedDate,
                durationMinutes,
                periodLabel: payload.periodLabel ? String(payload.periodLabel).trim().slice(0, 80) : null,
                topic,
                subtopic: payload.subtopic ? String(payload.subtopic).trim().slice(0, 200) : null,
                sectionsContent: cleanContent as unknown as object,
                schemeWeekId: resolvedSchemeWeekId,
                schemeVersionAtLink: resolvedSchemeVersion,
                plannedTopicSnapshot,
                deviationStatus,
                deviationReason: cleanDeviationReason,
                status: nextStatus,
                currentVersion: 1,
                submittedAt: payload.submitForReview ? new Date() : null,
            },
        });

        await tx.lessonNoteRevision.create({
            data: {
                lessonNoteId: created.id,
                schoolId,
                versionNumber: 1,
                topic,
                subtopic: created.subtopic,
                sectionsContent: cleanContent as unknown as object,
                savedByUserId: user.id,
                changeNote: payload.submitForReview ? "Initial submission" : "Initial draft",
            },
        });

        if (payload.submitForReview) {
            await tx.lessonNoteReview.create({
                data: {
                    lessonNoteId: created.id,
                    schoolId,
                    reviewerUserId: user.id,
                    reviewerName: teacherAccess.teacherName,
                    reviewerRoleLabel: "Subject Teacher",
                    action: "SUBMITTED",
                    comment: payload.changeNote || null,
                    versionNumber: 1,
                },
            });
        }

        return created;
    });

    if (saved.deviationStatus === "PENDING_HOD") {
        const recipients: string[] = [];
        if (subject.department?.hodTeacherId) {
            const hodProfile = await prisma.teacherProfile.findUnique({
                where: { id: subject.department.hodTeacherId },
                select: { userId: true },
            });
            if (hodProfile?.userId) recipients.push(hodProfile.userId);
        }
        if (recipients.length === 0) {
            const admins = await prisma.user.findMany({
                where: { schoolId, role: { in: ["ADMIN", "DIRECTOR"] } },
                select: { id: true },
                take: 4,
            });
            recipients.push(...admins.map((a) => a.id));
        }
        void dispatchAcademicNotifications({
            schoolId,
            dedupeKey: `deviation_req:${saved.id}:v${saved.currentVersion}`,
            eventType: "DEVIATION_REQUESTED",
            recipientUserIds: recipients,
            title: `Topic Deviation Notice: Wk ${weekNumber} (${subject.name})`,
            body: `${teacherAccess.teacherName} logged "${topic}" instead of planned "${plannedTopicSnapshot || ""}". Reason: ${cleanDeviationReason || "Specified in note"}.`,
            routeTab: "curriculum",
        });
    }

    await recordAuditLog({
        schoolId,
        actorUserId: user.id,
        actorName: teacherAccess.teacherName,
        actorRole: user.role,
        action: payload.submitForReview ? "LESSON_NOTE_SUBMITTED" : "LESSON_NOTE_SAVED",
        resourceType: "LessonNote",
        resourceId: saved.id,
        metadata: {
            topic: saved.topic,
            weekNumber: saved.weekNumber,
            status: saved.status,
            subjectId: saved.subjectId,
            classId: saved.classId,
        },
    });

    return {
        note: saved,
        duplicateWarning: duplicate
            ? `Another note already exists for Week ${weekNumber}: "${duplicate.topic}"`
            : null,
    };
}

export async function duplicateLessonNote(params: {
    schoolId: string;
    user: { id: string; role: string };
    sourceNoteId: string;
    overrides?: {
        sessionId?: string;
        termId?: string;
        classId?: string;
        classArmId?: string | null;
        subjectId?: string;
        weekNumber?: number;
        topic?: string;
    };
}) {
    const { schoolId, user, sourceNoteId, overrides = {} } = params;
    if (user.role !== "TEACHER") {
        throw new Error("Duplicating teacher lesson notes is supported in UniPort.");
    }
    const teacherAccess = await resolveTeacherLessonAccess(schoolId, user.id);
    if (!teacherAccess) throw new Error("Teacher profile not found.");

    const source = await prisma.lessonNote.findFirst({
        where: { id: sourceNoteId, schoolId },
        include: { subject: { select: { departmentId: true } } },
    });
    if (!source) throw new Error("Source lesson note not found.");

    const isOwner = source.teacherId === teacherAccess.teacherId;
    const isHod =
        Boolean(source.subject.departmentId) &&
        teacherAccess.hodDepartmentIds.has(source.subject.departmentId!);
    if (!isOwner && !isHod) {
        throw new Error("Not authorized to duplicate this lesson note.");
    }

    const targetSubjectId = overrides.subjectId || source.subjectId;
    const targetSubject = await prisma.subject.findFirst({
        where: { id: targetSubjectId, schoolId },
        select: { id: true, classId: true, classArmId: true },
    });
    if (!targetSubject || !isTeacherAssignedToSubject(teacherAccess, targetSubject)) {
        throw new Error("Not authorized for the destination class/subject.");
    }

    const copyTopic = String(overrides.topic || `${source.topic} (Copy)`).trim();
    const copy = await prisma.lessonNote.create({
        data: {
            schoolId,
            teacherId: teacherAccess.teacherId,
            sessionId: overrides.sessionId || source.sessionId,
            termId: overrides.termId || source.termId,
            classId: overrides.classId || targetSubject.classId,
            classArmId:
                overrides.classArmId !== undefined
                    ? overrides.classArmId
                    : source.classArmId,
            targetArmIds: source.targetArmIds,
            subjectId: targetSubject.id,
            templateId: source.templateId,
            weekNumber: overrides.weekNumber || source.weekNumber,
            lessonDate: source.lessonDate,
            durationMinutes: source.durationMinutes,
            periodLabel: source.periodLabel,
            topic: copyTopic,
            subtopic: source.subtopic,
            sectionsContent: sanitizeLessonNoteContent(
                source.sectionsContent
            ) as unknown as object,
            status: "DRAFT",
            currentVersion: 1,
        },
    });

    await prisma.lessonNoteRevision.create({
        data: {
            lessonNoteId: copy.id,
            schoolId,
            versionNumber: 1,
            topic: copy.topic,
            subtopic: copy.subtopic,
            sectionsContent: copy.sectionsContent as object,
            savedByUserId: user.id,
            changeNote: `Duplicated from "${source.topic}"`,
        },
    });

    return copy;
}

export async function reviewLessonNote(params: {
    schoolId: string;
    user: {
        id: string;
        name?: string | null;
        role: string;
        adminPermissionScope?: string | null;
        adminPermissions?: string[] | null;
    };
    noteId: string;
    action: "APPROVE" | "RETURN" | "REOPEN";
    comment?: string;
    sectionKey?: string;
}) {
    const { schoolId, user, noteId, action, comment, sectionKey } = params;
    const note = await prisma.lessonNote.findFirst({
        where: { id: noteId, schoolId },
        include: {
            subject: {
                select: {
                    id: true,
                    departmentId: true,
                },
            },
        },
    });
    if (!note) throw new Error("Lesson note not found.");

    const { settings } = await ensureLessonNoteConfigForSchool(schoolId);
    const actorIsAdmin = canUserManageLessonNotesAsAdmin(user);
    const teacherAccess =
        user.role === "TEACHER"
            ? await resolveTeacherLessonAccess(schoolId, user.id)
            : null;
    const actorIsHod = Boolean(
        teacherAccess &&
        note.subject.departmentId &&
        teacherAccess.hodDepartmentIds.has(note.subject.departmentId)
    );

    if (!actorIsAdmin && !actorIsHod) {
        throw new Error(
            "Only the assigned departmental HOD, Principal/Admin, or Director may review lesson notes."
        );
    }

    const cleanComment = comment ? String(comment).trim().slice(0, 1500) : "";
    if (action === "RETURN" && !cleanComment) {
        throw new Error("Please include constructive feedback before returning a lesson note.");
    }

    const decision = computeNextWorkflowStatus({
        currentStatus: note.status,
        approvalMode: settings.approvalMode,
        action,
        actorIsHod,
        actorIsAdmin,
    });
    if (!decision.ok) {
        throw new Error(decision.error);
    }

    const actorName =
        teacherAccess?.teacherName || user.name || (actorIsAdmin ? "Principal / Admin" : "HOD");
    const roleLabel = actorIsAdmin
        ? user.role === "DIRECTOR"
            ? "School Director"
            : "Principal / Admin"
        : "Head of Department (HOD)";

    const updated = await prisma.$transaction(async (tx) => {
        const updateData: Record<string, any> = {
            status: decision.nextStatus,
        };
        if (note.status === "SUBMITTED_HOD" && (actorIsHod || actorIsAdmin)) {
            updateData.hodReviewedById = user.id;
            updateData.hodReviewedAt = new Date();
        }
        if (decision.nextStatus === "APPROVED" && actorIsAdmin) {
            updateData.adminReviewedById = user.id;
            updateData.adminReviewedAt = new Date();
        }
        if (decision.nextStatus === "APPROVED") {
            updateData.approvedAt = new Date();
        }
        if (action === "REOPEN") {
            updateData.approvedAt = null;
        }

        const row = await tx.lessonNote.update({
            where: { id: note.id },
            data: updateData,
        });

        await tx.lessonNoteReview.create({
            data: {
                lessonNoteId: note.id,
                schoolId,
                reviewerUserId: user.id,
                reviewerName: actorName,
                reviewerRoleLabel: roleLabel,
                action:
                    decision.nextStatus === "APPROVED"
                        ? "APPROVED"
                        : action === "APPROVE"
                            ? "FORWARDED_TO_ADMIN"
                            : action === "REOPEN"
                                ? "REOPENED"
                                : "RETURNED",
                comment: cleanComment || null,
                sectionKey: sectionKey ? String(sectionKey).slice(0, 64) : null,
                versionNumber: note.currentVersion,
            },
        });

        return row;
    });

    await recordAuditLog({
        schoolId,
        actorUserId: user.id,
        actorName,
        actorRole: user.role,
        action: `LESSON_NOTE_${action}`,
        resourceType: "LessonNote",
        resourceId: updated.id,
        metadata: {
            previousStatus: note.status,
            nextStatus: updated.status,
            sectionKey: sectionKey || null,
        },
    });

    return updated;
}