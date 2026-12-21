import { prisma } from "@/lib/db";
import { hasAnyAdminScope } from "@/lib/admin-rbac";
import { ensureLessonNoteConfigForSchool } from "@/lib/lesson-notes/service";
import {
    isTeacherAssignedToSubject,
    resolveTeacherLessonAccess,
} from "@/lib/lesson-notes/access";
import {
    canUserManageCurriculumAsAdmin,
    isActingPlannerAssignmentActive,
} from "./access";
import {
    computeTermTeachingSchedule,
    sanitizeNonTeachingBlocks,
} from "./calendar";
import {
    analyzeSchemeDiagnostics,
    normalizeObjectivesArray,
} from "./diagnostics";
import {
    aggregateComplianceSummaries,
    computeSubjectSchemeCompliance,
} from "./metrics";

export interface CurriculumWorkspaceUser {
    id: string;
    name?: string | null;
    role: string;
    groupId?: string | null;
    adminPermissionScope?: string | null;
    adminPermissions?: string[] | null;
}

export interface CurriculumWorkspaceFilters {
    sessionId?: string;
    termId?: string;
    classId?: string;
    subjectId?: string;
    departmentId?: string;
}

export async function getCurriculumWorkspace(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    filters?: CurriculumWorkspaceFilters;
}) {
    const { schoolId, user, filters = {} } = params;
    const isAdminOrDirector = canUserManageCurriculumAsAdmin(user);
    const teacherAccess =
        user.role === "TEACHER"
            ? await resolveTeacherLessonAccess(schoolId, user.id)
            : null;

    if (!isAdminOrDirector && !teacherAccess) {
        throw new Error(
            "Forbidden: Only authorized Academic Administrators, Directors, HODs, or Teachers may access Curriculum Hub."
        );
    }

    const [
        { settings },
        sessions,
        classes,
        subjects,
        departments,
        calendars,
        frameworks,
        rawSchemes,
        adminProfiles,
    ] = await Promise.all([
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
                department: {
                    select: {
                        id: true,
                        name: true,
                        hodTeacherId: true,
                        actingPlannerUserId: true,
                        actingPlannerExpiresAt: true,
                    },
                },
            },
            orderBy: { name: "asc" },
        }),
        prisma.academicDepartment.findMany({
            where: { schoolId },
            include: {
                hodTeacher: {
                    include: { user: { select: { id: true, name: true, email: true } } },
                },
                subjects: { select: { id: true, name: true, classId: true } },
            },
            orderBy: { name: "asc" },
        }),
        prisma.academicTermCalendar.findMany({
            where: { schoolId },
            orderBy: { updatedAt: "desc" },
        }),
        prisma.curriculumFramework.findMany({
            where: { schoolId },
            include: {
                topics: { orderBy: [{ sortOrder: "asc" }, { recommendedWeek: "asc" }] },
                subject: { select: { id: true, name: true } },
                class: { select: { id: true, name: true } },
                department: { select: { id: true, name: true } },
            },
            orderBy: { updatedAt: "desc" },
            take: 150,
        }),
        prisma.schemeOfWork.findMany({
            where: { schoolId },
            include: {
                session: { select: { id: true, name: true } },
                term: { select: { id: true, name: true } },
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
                subject: {
                    select: {
                        id: true,
                        name: true,
                        departmentId: true,
                        department: {
                            select: {
                                id: true,
                                name: true,
                                hodTeacherId: true,
                                actingPlannerUserId: true,
                                actingPlannerExpiresAt: true,
                            },
                        },
                    },
                },
                authoredByTeacher: {
                    include: { user: { select: { id: true, name: true } } },
                },
                curriculumFramework: {
                    select: { id: true, title: true, sourceType: true },
                },
                weeks: {
                    orderBy: { weekNumber: "asc" },
                },
                reviews: {
                    orderBy: { createdAt: "desc" },
                    take: 10,
                },
                versions: {
                    orderBy: { versionNumber: "desc" },
                    take: 8,
                    select: {
                        id: true,
                        versionNumber: true,
                        changeSummary: true,
                        createdByName: true,
                        createdAt: true,
                    },
                },
                teachingProgress: true,
            },
            orderBy: { updatedAt: "desc" },
            take: 250,
        }),
        isAdminOrDirector
            ? prisma.adminProfile.findMany({
                  where: { schoolId, isApproved: true, user: { accessStatus: "ACTIVE" } },
                  include: { user: { select: { id: true, name: true, email: true } } },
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

    const termCalendar = activeTerm
        ? calendars.find((c) => c.termId === activeTerm.id) || null
        : null;

    const schedule = activeTerm
        ? computeTermTeachingSchedule({
              termStartDate: activeTerm.startDate,
              termEndDate: activeTerm.endDate,
              resumptionDate: termCalendar?.resumptionDate || activeTerm.startDate,
              officialWeekOneStartDate: termCalendar?.officialWeekOneStartDate,
              weekOneVerified: Boolean(termCalendar?.weekOneVerified),
              plannedTeachingWeeks:
                  termCalendar?.plannedTeachingWeeks ?? settings.defaultWeeksPerTerm,
              nonTeachingBlocks: sanitizeNonTeachingBlocks(
                  termCalendar?.nonTeachingBlocksJson
              ),
          })
        : null;

    const actingDeptIds = new Set<string>();
    for (const dept of departments) {
        if (isActingPlannerAssignmentActive(dept, user.id)) {
            actingDeptIds.add(dept.id);
        }
    }

    // Fetch LessonNote linkage coverage for active session/term metrics
    const lessonNotesInTerm =
        activeSession && activeTerm
            ? await prisma.lessonNote.findMany({
                  where: {
                      schoolId,
                      sessionId: activeSession.id,
                      termId: activeTerm.id,
                  },
                  select: {
                      id: true,
                      subjectId: true,
                      classId: true,
                      weekNumber: true,
                      status: true,
                      topic: true,
                      plannedTopicSnapshot: true,
                      deviationReason: true,
                      schemeWeekId: true,
                      deviationStatus: true,
                      class: { select: { name: true } },
                      subject: { select: { id: true, name: true, departmentId: true } },
                      teacher: {
                          select: {
                              id: true,
                              firstName: true,
                              lastName: true,
                              user: { select: { name: true } },
                          },
                      },
                  },
                  orderBy: { updatedAt: "desc" },
              })
            : [];

    const filteredSchemes = rawSchemes.filter((sch) => {
        if (activeSession && sch.sessionId !== activeSession.id) return false;
        if (activeTerm && sch.termId !== activeTerm.id) return false;
        if (filters.classId && sch.classId !== filters.classId) return false;
        if (filters.subjectId && sch.subjectId !== filters.subjectId) return false;
        if (filters.departmentId && sch.departmentId !== filters.departmentId) return false;

        if (!isAdminOrDirector && teacherAccess) {
            const isAssigned = subjects.some(
                (sub) =>
                    sub.id === sch.subjectId &&
                    isTeacherAssignedToSubject(teacherAccess, sub)
            );
            const isHodDept = Boolean(
                sch.subject.departmentId &&
                    (teacherAccess.hodDepartmentIds.has(sch.subject.departmentId) ||
                        actingDeptIds.has(sch.subject.departmentId))
            );
            return isAssigned || isHodDept;
        }
        return true;
    });

    const frameworkMap = new Map(frameworks.map((f) => [f.id, f]));

    const schemes = filteredSchemes.map((sch) => {
        const linkedFramework = sch.curriculumFrameworkId
            ? frameworkMap.get(sch.curriculumFrameworkId)
            : null;
        const normalizedWeeks = sch.weeks.map((w) => ({
            id: w.id,
            weekNumber: w.weekNumber,
            topic: w.topic,
            subtopic: w.subtopic,
            learningObjectives: normalizeObjectivesArray(w.learningObjectivesJson),
            contentOutline: w.contentOutline,
            suggestedActivities: w.suggestedActivities,
            teachingResources: w.teachingResources,
            evaluationPrompt: w.evaluationPrompt,
            curriculumTopicItemId: w.curriculumTopicItemId,
            isMilestoneWeek: w.isMilestoneWeek,
        }));

        const diagnostics = analyzeSchemeDiagnostics({
            weeks: normalizedWeeks,
            plannedTeachingWeeks: sch.totalWeeks,
            curriculumTopics: linkedFramework?.topics.map((t) => ({
                id: t.id,
                recommendedWeek: t.recommendedWeek,
                topic: t.topic,
                subtopic: t.subtopic,
                learningObjectives: normalizeObjectivesArray(t.learningObjectivesJson),
                contentOutline: t.contentOutline,
            })),
        });

        const schemeNotes = lessonNotesInTerm.filter(
            (n) => n.subjectId === sch.subjectId && n.classId === sch.classId
        );
        const weekIds = new Set(sch.weeks.map((w) => w.id));
        const taughtWeekIds = new Set(
            sch.teachingProgress
                .filter((p) => p.status === "TAUGHT" && weekIds.has(p.schemeWeekId))
                .map((p) => p.schemeWeekId)
        );

        const compliance = computeSubjectSchemeCompliance({
            schemeId: sch.id,
            subjectId: sch.subjectId,
            subjectName: sch.subject.name,
            classId: sch.classId,
            className: sch.class.name,
            departmentId: sch.departmentId,
            departmentName: sch.subject.department?.name || null,
            hasHod: Boolean(sch.subject.department?.hodTeacherId),
            schemeStatus: sch.status,
            submittedAt: sch.submittedAt,
            plannedTeachingWeeks: sch.totalWeeks,
            verifiedActiveWeeksToDate: schedule?.activeExpectedWeeksToDate ?? 0,
            weekOneVerified: Boolean(schedule?.weekOneVerified),
            preparedWeekNumbers: schemeNotes.map((n) => n.weekNumber),
            submittedNoteCount: schemeNotes.filter(
                (n) =>
                    n.status === "SUBMITTED_HOD" ||
                    n.status === "SUBMITTED_ADMIN" ||
                    n.status === "APPROVED"
            ).length,
            approvedNoteCount: schemeNotes.filter((n) => n.status === "APPROVED").length,
            taughtWeekCount: taughtWeekIds.size,
        });

        return {
            id: sch.id,
            schoolId: sch.schoolId,
            sessionId: sch.sessionId,
            sessionName: sch.session.name,
            termId: sch.termId,
            termName: sch.term.name,
            classId: sch.classId,
            className: sch.class.name,
            classArmId: sch.classArmId,
            classArmName: sch.classArm?.name || null,
            appliesToAllClassArms: sch.appliesToAllClassArms,
            armScopeKey: sch.armScopeKey,
            subjectId: sch.subjectId,
            subjectName: sch.subject.name,
            departmentId: sch.departmentId,
            departmentName: sch.subject.department?.name || null,
            hasHod: Boolean(sch.subject.department?.hodTeacherId),
            curriculumFrameworkId: sch.curriculumFrameworkId,
            curriculumTitle: sch.curriculumFramework?.title || null,
            curriculumSourceType: sch.curriculumFramework?.sourceType || null,
            title: sch.title || `${sch.subject.name} — ${sch.class.name}`,
            totalWeeks: sch.totalWeeks,
            status: sch.status,
            currentVersion: sch.currentVersion,
            authoredByTeacherId: sch.authoredByTeacherId,
            authoredByTeacherName: sch.authoredByTeacher?.user?.name || null,
            authoredByAdminUserId: sch.authoredByAdminUserId,
            isActingPlanner: sch.isActingPlanner,
            submittedAt: sch.submittedAt ? sch.submittedAt.toISOString() : null,
            approvedAt: sch.approvedAt ? sch.approvedAt.toISOString() : null,
            publishedToStudents: sch.publishedToStudents,
            publishedToParents: sch.publishedToParents,
            publishedAt: sch.publishedAt ? sch.publishedAt.toISOString() : null,
            updatedAt: sch.updatedAt.toISOString(),
            weeks: normalizedWeeks,
            reviews: sch.reviews,
            versions: sch.versions,
            teachingProgress: sch.teachingProgress,
            diagnostics,
            compliance,
        };
    });

    const summary = aggregateComplianceSummaries(schemes.map((s) => s.compliance));
    summary.publishedSchemes = schemes.filter(
        (s) => s.status === "APPROVED" && (s.publishedToStudents || s.publishedToParents)
    ).length;

    const plannerCandidates = adminProfiles
        .filter((ap) =>
            hasAnyAdminScope(
                {
                    role: "ADMIN",
                    adminPermissionScope: ap.permissionScope,
                    adminPermissions: ap.permissions,
                },
                ["ACADEMICS_EXAMS"]
            )
        )
        .map((ap) => ({
            userId: ap.userId,
            name: ap.user.name,
            email: ap.user.email,
            roleTitle: ap.roleTitle || ap.permissionScope,
        }));

    const pendingDeviations = lessonNotesInTerm
        .filter((n) => {
            if (n.deviationStatus !== "PENDING_HOD") return false;
            if (isAdminOrDirector) return true;
            if (!teacherAccess) return false;
            return Boolean(
                (n.subject.departmentId &&
                    (teacherAccess.hodDepartmentIds.has(n.subject.departmentId) ||
                        actingDeptIds.has(n.subject.departmentId))) ||
                    n.teacher.id === teacherAccess.teacherId
            );
        })
        .map((n) => ({
            lessonNoteId: n.id,
            subjectId: n.subjectId,
            subjectName: n.subject.name,
            classId: n.classId,
            className: n.class.name,
            teacherId: n.teacher.id,
            teacherName:
                `${n.teacher.firstName || ""} ${n.teacher.lastName || ""}`.trim() ||
                n.teacher.user.name,
            weekNumber: n.weekNumber,
            plannedTopicSnapshot: n.plannedTopicSnapshot,
            actualTopic: n.topic,
            deviationReason: n.deviationReason,
            canReview: Boolean(
                isAdminOrDirector ||
                    (n.subject.departmentId &&
                        teacherAccess?.hodDepartmentIds.has(n.subject.departmentId))
            ),
        }));

    return {
        sessions,
        activeSessionId: activeSession?.id || null,
        activeTermId: activeTerm?.id || null,
        termCalendar,
        schedule,
        classes,
        subjects,
        departments: departments.map((d) => ({
            id: d.id,
            name: d.name,
            hodTeacherId: d.hodTeacherId,
            hodTeacherName: d.hodTeacher
                ? `${d.hodTeacher.firstName || ""} ${d.hodTeacher.lastName || ""}`.trim() ||
                  d.hodTeacher.user.name
                : null,
            actingPlannerUserId: d.actingPlannerUserId,
            actingPlannerExpiresAt: d.actingPlannerExpiresAt
                ? d.actingPlannerExpiresAt.toISOString()
                : null,
            subjectCount: d.subjects.length,
            subjectIds: d.subjects.map((s) => s.id),
        })),
        frameworks: frameworks.map((f) => ({
            id: f.id,
            title: f.title,
            sourceType: f.sourceType,
            sourceAuthorityName: f.sourceAuthorityName,
            versionLabel: f.versionLabel,
            sessionId: f.sessionId,
            termId: f.termId,
            classId: f.classId,
            className: f.class?.name || null,
            subjectId: f.subjectId,
            subjectName: f.subject?.name || null,
            departmentId: f.departmentId,
            departmentName: f.department?.name || null,
            verifiedSource: f.verifiedSource,
            hasReferenceDoc: Boolean(f.referenceDocStoragePath),
            referenceDocFileName: f.referenceDocFileName,
            referenceDocMimeType: f.referenceDocMimeType,
            referenceDocSize: f.referenceDocSize,
            updatedAt: f.updatedAt.toISOString(),
            topics: f.topics.map((t) => ({
                id: t.id,
                termNumber: t.termNumber,
                recommendedWeek: t.recommendedWeek,
                topic: t.topic,
                subtopic: t.subtopic,
                learningObjectives: normalizeObjectivesArray(t.learningObjectivesJson),
                contentOutline: t.contentOutline,
                sortOrder: t.sortOrder,
            })),
        })),
        schemes,
        summary,
        pendingDeviations,
        plannerCandidates,
        permissions: {
            role: user.role,
            isAdminOrDirector,
            isDirector: user.role === "DIRECTOR" || user.role === "SUPERADMIN",
            allowSingleAdminSchemeOverride: settings.allowSingleAdminSchemeOverride,
            hodDepartmentIds: teacherAccess
                ? Array.from(teacherAccess.hodDepartmentIds)
                : [],
            actingDepartmentIds: Array.from(actingDeptIds),
            assignedSubjectIds: teacherAccess
                ? Array.from(teacherAccess.assignedSubjectIds)
                : [],
            teacherId: teacherAccess?.teacherId || null,
            userId: user.id,
        },
    };
}

export async function getDirectorCurriculumOverview(params: {
    groupId: string;
    user: CurriculumWorkspaceUser;
    campusId?: string | null;
}) {
    const campuses = await prisma.school.findMany({
        where: {
            groupId: params.groupId,
            deletedAt: null,
            ...(params.campusId ? { id: params.campusId } : {}),
        },
        select: {
            id: true,
            name: true,
            campusName: true,
        },
        orderBy: { name: "asc" },
    });

    const perCampus = await Promise.all(
        campuses.map(async (c) => {
            const ws = await getCurriculumWorkspace({
                schoolId: c.id,
                user: params.user,
            });
            return {
                campusId: c.id,
                campusName: c.campusName ? `${c.name} — ${c.campusName}` : c.name,
                weekOneVerified: Boolean(ws.schedule?.weekOneVerified),
                currentVerifiedWeekNumber: ws.schedule?.currentVerifiedWeekNumber ?? null,
                allowSingleAdminSchemeOverride:
                    ws.permissions.allowSingleAdminSchemeOverride,
                summary: ws.summary,
                pendingSchemes: ws.schemes.filter(
                    (s) => s.status === "SUBMITTED_HOD" || s.status === "SUBMITTED_ADMIN"
                ),
                actingSchemesCount: ws.schemes.filter((s) => s.isActingPlanner).length,
                deviationsCount: ws.pendingDeviations.length,
            };
        })
    );

    const campusIds = campuses.map((c) => c.id);
    const pendingDeviations = campusIds.length
        ? await prisma.lessonNote.findMany({
              where: {
                  schoolId: { in: campusIds },
                  deviationStatus: "PENDING_HOD",
              },
              include: {
                  school: { select: { id: true, name: true, campusName: true } },
                  class: { select: { name: true } },
                  subject: { select: { name: true } },
                  teacher: { include: { user: { select: { name: true } } } },
              },
              orderBy: { updatedAt: "desc" },
              take: 50,
          })
        : [];

    return {
        campuses: perCampus,
        pendingDeviations: pendingDeviations.map((d) => ({
            lessonNoteId: d.id,
            campusId: d.schoolId,
            campusName: d.school.campusName || d.school.name,
            subjectName: d.subject.name,
            className: d.class.name,
            teacherName: d.teacher.user.name,
            weekNumber: d.weekNumber,
            plannedTopicSnapshot: d.plannedTopicSnapshot,
            actualTopic: d.topic,
            deviationReason: d.deviationReason,
        })),
    };
}
