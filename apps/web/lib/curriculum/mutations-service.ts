import { prisma } from "@/lib/db";
import { recordAuditLog } from "@/lib/audit-log";
import { ensureLessonNoteConfigForSchool } from "@/lib/lesson-notes/service";
import { resolveTeacherLessonAccess } from "@/lib/lesson-notes/access";
import {
    canUserAuthorScheme,
    canUserManageCurriculumAsAdmin,
    validateSchemeApprovalAuthority,
} from "./access";
import { sanitizeNonTeachingBlocks } from "./calendar";
import type { CurriculumSourceTypeKey, NonTeachingBlock } from "./constants";
import {
    normalizeObjectivesArray,
    type SchemeWeekSeed,
} from "./diagnostics";
import { dispatchAcademicNotifications } from "./notifications";
import {
    canEditSchemeInPlace,
    computeNextSchemeReviewStatus,
    resolveSchemeSubmitTarget,
} from "./workflow";
import type { CurriculumWorkspaceUser } from "./workspace-service";

export async function saveAcademicTermCalendar(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    payload: {
        termId: string;
        resumptionDate: string;
        officialWeekOneStartDate?: string | null;
        weekOneVerified?: boolean;
        plannedTeachingWeeks?: number;
        nonTeachingBlocks?: NonTeachingBlock[];
        scheduleAdjustedReason?: string | null;
    };
}) {
    const { schoolId, user, payload } = params;
    if (!canUserManageCurriculumAsAdmin(user)) {
        throw new Error(
            "Forbidden: Academics & Exams scope is required to configure term calendars."
        );
    }

    const term = await prisma.academicTerm.findFirst({
        where: { id: payload.termId, schoolId },
        select: { id: true, sessionId: true, name: true, startDate: true },
    });
    if (!term) {
        throw new Error("Academic term not found in active campus.");
    }

    const resumption = payload.resumptionDate
        ? new Date(payload.resumptionDate)
        : term.startDate;
    const officialStart = payload.officialWeekOneStartDate
        ? new Date(payload.officialWeekOneStartDate)
        : null;

    const weekOneVerified = Boolean(payload.weekOneVerified && officialStart);
    const plannedTeachingWeeks = Math.max(
        1,
        Math.min(20, Math.round(Number(payload.plannedTeachingWeeks || 12)))
    );
    const cleanBlocks = sanitizeNonTeachingBlocks(payload.nonTeachingBlocks || []);

    const existing = await prisma.academicTermCalendar.findUnique({
        where: { termId: term.id },
    });

    const calendar = await prisma.academicTermCalendar.upsert({
        where: { termId: term.id },
        create: {
            schoolId,
            sessionId: term.sessionId,
            termId: term.id,
            resumptionDate: resumption,
            officialWeekOneStartDate: officialStart,
            weekOneVerified,
            weekOneVerifiedByUserId: weekOneVerified ? user.id : null,
            weekOneVerifiedAt: weekOneVerified ? new Date() : null,
            plannedTeachingWeeks,
            nonTeachingBlocksJson: cleanBlocks as unknown as object,
            scheduleAdjustedReason: payload.scheduleAdjustedReason?.trim() || null,
        },
        update: {
            resumptionDate: resumption,
            officialWeekOneStartDate: officialStart,
            weekOneVerified,
            weekOneVerifiedByUserId: weekOneVerified
                ? existing?.weekOneVerifiedByUserId || user.id
                : null,
            weekOneVerifiedAt: weekOneVerified
                ? existing?.weekOneVerifiedAt || new Date()
                : null,
            plannedTeachingWeeks,
            nonTeachingBlocksJson: cleanBlocks as unknown as object,
            scheduleAdjustedReason: payload.scheduleAdjustedReason?.trim() || null,
        },
    });

    await recordAuditLog({
        schoolId,
        actorUserId: user.id,
        actorName: user.name || "Academic Admin",
        actorRole: user.role,
        action: weekOneVerified
            ? "TERM_WEEK_ONE_VERIFIED"
            : "TERM_CALENDAR_UPDATED",
        resourceType: "AcademicTermCalendar",
        resourceId: calendar.id,
        metadata: {
            termId: term.id,
            termName: term.name,
            weekOneVerified,
            plannedTeachingWeeks,
            blocksCount: cleanBlocks.length,
        },
    });

    if (weekOneVerified && !existing?.weekOneVerified) {
        const teachers = await prisma.teacherProfile.findMany({
            where: { schoolId, user: { accessStatus: "ACTIVE" } },
            select: { userId: true },
        });
        await dispatchAcademicNotifications({
            schoolId,
            dedupeKey: `week_one_verified:${calendar.id}:${calendar.officialWeekOneStartDate?.toISOString() || ""}`,
            eventType: "WEEK_ONE_VERIFIED",
            recipientUserIds: teachers.map((t) => t.userId),
            title: `Official Week 1 Confirmed (${term.name})`,
            body: `Teaching commencement has been verified starting ${officialStart?.toISOString().slice(0, 10)}. Lesson note & curriculum pacing clocks are now aligned.`,
            routeTab: "curriculum",
        });
    }

    return calendar;
}

export async function saveCurriculumFramework(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    payload: {
        id?: string;
        title: string;
        sourceType?: CurriculumSourceTypeKey;
        sourceAuthorityName?: string | null;
        versionLabel?: string;
        sessionId?: string | null;
        termId?: string | null;
        classId?: string | null;
        subjectId?: string | null;
        departmentId?: string | null;
        verifiedSource?: boolean;
        referenceDocStoragePath?: string | null;
        referenceDocFileName?: string | null;
        referenceDocMimeType?: string | null;
        referenceDocSize?: number | null;
        topics?: Array<{
            id?: string;
            termNumber?: number | null;
            recommendedWeek?: number | null;
            topic: string;
            subtopic?: string | null;
            learningObjectives?: string[] | string;
            contentOutline?: string | null;
        }>;
    };
}) {
    const { schoolId, user, payload } = params;
    const isAdminOrDir = canUserManageCurriculumAsAdmin(user);
    const teacherAccess =
        user.role === "TEACHER"
            ? await resolveTeacherLessonAccess(schoolId, user.id)
            : null;

    if (!isAdminOrDir && !teacherAccess?.hodDepartmentIds.size) {
        throw new Error(
            "Forbidden: Only HODs or Academic Administrators can manage Curriculum Repositories."
        );
    }

    const title = String(payload.title || "").trim().slice(0, 200);
    if (!title) throw new Error("Curriculum title is required.");

    const rawSource = String(payload.sourceType || "SCHOOL_ADAPTED").toUpperCase();
    const sourceType: CurriculumSourceTypeKey =
        rawSource === "NATIONAL_OFFICIAL" || rawSource === "STATE_OFFICIAL"
            ? rawSource
            : "SCHOOL_ADAPTED";

    // Only verified school-level Academic Admins/Directors can mark national/state frameworks verifiedSource=true
    const verifiedSource = Boolean(
        payload.verifiedSource &&
        isAdminOrDir &&
        (sourceType === "NATIONAL_OFFICIAL" || sourceType === "STATE_OFFICIAL")
    );

    const topicsData = (payload.topics || [])
        .map((t, idx) => ({
            topic: String(t.topic || "").trim(),
            subtopic: t.subtopic ? String(t.subtopic).trim() : null,
            termNumber: t.termNumber ? Number(t.termNumber) : null,
            recommendedWeek: t.recommendedWeek ? Number(t.recommendedWeek) : null,
            learningObjectivesJson: normalizeObjectivesArray(t.learningObjectives),
            contentOutline: t.contentOutline ? String(t.contentOutline).trim() : null,
            sortOrder: idx,
        }))
        .filter((t) => Boolean(t.topic));

    const saved = await prisma.$transaction(async (tx) => {
        if (payload.id) {
            const existing = await tx.curriculumFramework.findFirst({
                where: { id: payload.id, schoolId },
            });
            if (!existing) throw new Error("Curriculum framework not found.");

            await tx.curriculumFramework.update({
                where: { id: existing.id },
                data: {
                    title,
                    sourceType,
                    sourceAuthorityName: payload.sourceAuthorityName?.trim() || null,
                    versionLabel: payload.versionLabel?.trim() || existing.versionLabel,
                    sessionId: payload.sessionId ?? existing.sessionId,
                    termId: payload.termId ?? existing.termId,
                    classId: payload.classId ?? existing.classId,
                    subjectId: payload.subjectId ?? existing.subjectId,
                    departmentId: payload.departmentId ?? existing.departmentId,
                    verifiedSource,
                    ...(payload.referenceDocStoragePath !== undefined
                        ? {
                            referenceDocStoragePath: payload.referenceDocStoragePath,
                            referenceDocFileName: payload.referenceDocFileName || null,
                            referenceDocMimeType: payload.referenceDocMimeType || null,
                            referenceDocSize: payload.referenceDocSize || null,
                        }
                        : {}),
                },
            });

            if (payload.topics) {
                await tx.curriculumTopicItem.deleteMany({
                    where: { frameworkId: existing.id, schoolId },
                });
                if (topicsData.length > 0) {
                    await tx.curriculumTopicItem.createMany({
                        data: topicsData.map((td) => ({
                            ...td,
                            schoolId,
                            frameworkId: existing.id,
                        })),
                    });
                }
            }

            return tx.curriculumFramework.findUnique({
                where: { id: existing.id },
                include: { topics: { orderBy: { sortOrder: "asc" } } },
            });
        }

        return tx.curriculumFramework.create({
            data: {
                schoolId,
                title,
                sourceType,
                sourceAuthorityName: payload.sourceAuthorityName?.trim() || null,
                versionLabel: payload.versionLabel?.trim() || "2026.1",
                sessionId: payload.sessionId || null,
                termId: payload.termId || null,
                classId: payload.classId || null,
                subjectId: payload.subjectId || null,
                departmentId: payload.departmentId || null,
                verifiedSource,
                referenceDocStoragePath: payload.referenceDocStoragePath || null,
                referenceDocFileName: payload.referenceDocFileName || null,
                referenceDocMimeType: payload.referenceDocMimeType || null,
                referenceDocSize: payload.referenceDocSize || null,
                createdByUserId: user.id,
                topics: {
                    create: topicsData.map((td) => ({
                        ...td,
                        schoolId,
                    })),
                },
            },
            include: { topics: { orderBy: { sortOrder: "asc" } } },
        });
    });

    await recordAuditLog({
        schoolId,
        actorUserId: user.id,
        actorName: user.name || "Curriculum Planner",
        actorRole: user.role,
        action: payload.id ? "CURRICULUM_UPDATED" : "CURRICULUM_CREATED",
        resourceType: "CurriculumFramework",
        resourceId: saved?.id,
        metadata: {
            title,
            sourceType,
            topicsCount: topicsData.length,
        },
    });

    return saved;
}

export async function saveSchemeOfWork(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    payload: {
        id?: string;
        sessionId: string;
        termId: string;
        classId: string;
        subjectId: string;
        appliesToAllClassArms?: boolean;
        classArmId?: string | null;
        curriculumFrameworkId?: string | null;
        title?: string | null;
        totalWeeks?: number;
        weeks: SchemeWeekSeed[];
        submitForReview?: boolean;
        copiedFromSchemeId?: string | null;
        initiateRevision?: boolean;
        revisionSummary?: string | null;
    };
}) {
    const { schoolId, user, payload } = params;
    const subject = await prisma.subject.findFirst({
        where: { id: payload.subjectId, schoolId },
        include: {
            department: {
                select: {
                    id: true,
                    name: true,
                    hodTeacherId: true,
                    actingPlannerUserId: true,
                    actingPlannerExpiresAt: true,
                    subjects: { select: { id: true } },
                },
            },
            class: { select: { id: true, name: true } },
        },
    });
    if (!subject) throw new Error("Subject not found in active school.");

    const teacherAccess =
        user.role === "TEACHER"
            ? await resolveTeacherLessonAccess(schoolId, user.id)
            : null;

    const deptMeta = subject.department
        ? {
            id: subject.department.id,
            name: subject.department.name,
            hodTeacherId: subject.department.hodTeacherId,
            actingPlannerUserId: subject.department.actingPlannerUserId,
            actingPlannerExpiresAt: subject.department.actingPlannerExpiresAt,
            subjectIds: subject.department.subjects.map((s) => s.id),
        }
        : null;

    const authCheck = canUserAuthorScheme({
        userId: user.id,
        role: user.role,
        adminPermissionScope: user.adminPermissionScope,
        adminPermissions: user.adminPermissions,
        teacherId: teacherAccess?.teacherId,
        hodDepartmentIds: teacherAccess?.hodDepartmentIds,
        department: deptMeta,
    });
    if (!authCheck.allowed) {
        throw new Error(authCheck.reason || "Forbidden to author Scheme of Work.");
    }

    const appliesToAllClassArms = payload.appliesToAllClassArms !== false && !payload.classArmId;
    const resolvedArmId = appliesToAllClassArms ? null : payload.classArmId || null;
    const armScopeKey = appliesToAllClassArms ? "ALL" : resolvedArmId || "ALL";
    const totalWeeks = Math.max(
        1,
        Math.min(20, Math.round(Number(payload.totalWeeks || 12)))
    );

    const existing = payload.id
        ? await prisma.schemeOfWork.findFirst({
            where: { id: payload.id, schoolId },
            include: { weeks: { orderBy: { weekNumber: "asc" } } },
        })
        : await prisma.schemeOfWork.findUnique({
            where: {
                schoolId_sessionId_termId_classId_subjectId_armScopeKey: {
                    schoolId,
                    sessionId: payload.sessionId,
                    termId: payload.termId,
                    classId: payload.classId,
                    subjectId: payload.subjectId,
                    armScopeKey,
                },
            },
            include: { weeks: { orderBy: { weekNumber: "asc" } } },
        });

    const isRevision = Boolean(
        existing && existing.status === "APPROVED" && payload.initiateRevision
    );

    if (
        existing &&
        !isRevision &&
        !canEditSchemeInPlace(existing.status)
    ) {
        throw new Error(
            `Scheme is '${existing.status}' and locked against silent edits. Initiate a Formal Amendment/Revision instead.`
        );
    }

    const cleanWeeks = (payload.weeks || [])
        .map((w, idx) => ({
            weekNumber: Math.max(1, Math.min(20, Math.round(Number(w.weekNumber || idx + 1)))),
            topic: String(w.topic || "").trim(),
            subtopic: w.subtopic ? String(w.subtopic).trim().slice(0, 220) : null,
            learningObjectivesJson: normalizeObjectivesArray(w.learningObjectives),
            contentOutline: w.contentOutline ? String(w.contentOutline).trim() : null,
            suggestedActivities: w.suggestedActivities
                ? String(w.suggestedActivities).trim()
                : null,
            teachingResources: w.teachingResources
                ? String(w.teachingResources).trim()
                : null,
            evaluationPrompt: w.evaluationPrompt ? String(w.evaluationPrompt).trim() : null,
            curriculumTopicItemId: w.curriculumTopicItemId || null,
            isMilestoneWeek: Boolean(w.isMilestoneWeek),
            sortOrder: idx,
        }))
        .filter((w) => w.weekNumber >= 1);

    if (payload.submitForReview && cleanWeeks.filter((w) => w.topic.length > 0).length === 0) {
        throw new Error("Add at least one weekly topic before submitting this Scheme for review.");
    }

    const authoredByHOD = Boolean(
        teacherAccess?.hodDepartmentIds.has(subject.departmentId || "")
    );
    const authoredByAdmin = canUserManageCurriculumAsAdmin(user);
    const targetStatus = payload.submitForReview
        ? resolveSchemeSubmitTarget({
            hasDepartmentHod: Boolean(subject.department?.hodTeacherId),
            authoredByHOD,
            authoredByAdmin,
        })
        : "DRAFT";

    const nextVersion = isRevision ? existing!.currentVersion + 1 : existing?.currentVersion || 1;
    const saved = await prisma.$transaction(async (tx) => {
        let schemeId: string;
        if (existing) {
            if (isRevision) {
                // Freeze immutable pre-amendment snapshot if not already saved
                const snapExists = await tx.schemeVersion.findUnique({
                    where: {
                        schemeId_versionNumber: {
                            schemeId: existing.id,
                            versionNumber: existing.currentVersion,
                        },
                    },
                });
                if (!snapExists) {
                    await tx.schemeVersion.create({
                        data: {
                            schoolId,
                            schemeId: existing.id,
                            versionNumber: existing.currentVersion,
                            snapshotJson: existing.weeks as unknown as object,
                            changeSummary:
                                payload.revisionSummary?.trim() || "Approved Snapshot",
                            createdByUserId: user.id,
                            createdByName: user.name || "Planner",
                        },
                    });
                }
            }

            const updated = await tx.schemeOfWork.update({
                where: { id: existing.id },
                data: {
                    departmentId: subject.departmentId,
                    appliesToAllClassArms,
                    classArmId: resolvedArmId,
                    armScopeKey,
                    curriculumFrameworkId:
                        payload.curriculumFrameworkId !== undefined
                            ? payload.curriculumFrameworkId
                            : existing.curriculumFrameworkId,
                    title: payload.title?.trim() || existing.title,
                    totalWeeks,
                    status: targetStatus,
                    currentVersion: nextVersion,
                    isActingPlanner: authCheck.isActingPlanner,
                    ...(authoredByAdmin && !existing.authoredByTeacherId
                        ? { authoredByAdminUserId: user.id }
                        : {}),
                    submittedByUserId: payload.submitForReview ? user.id : existing.submittedByUserId,
                    submittedAt: payload.submitForReview ? new Date() : existing.submittedAt,
                },
            });
            schemeId = updated.id;

            // Update or create SchemeWeek by weekNumber cleanly so existing LessonNote.schemeWeekId links preserve IDs!
            const existingByWeekNum = new Map(
                existing.weeks.map((ew) => [ew.weekNumber, ew])
            );
            const incomingNums = new Set(cleanWeeks.map((w) => w.weekNumber));

            for (const wk of cleanWeeks) {
                const match = existingByWeekNum.get(wk.weekNumber);
                if (match) {
                    await tx.schemeWeek.update({
                        where: { id: match.id },
                        data: wk,
                    });
                } else {
                    await tx.schemeWeek.create({
                        data: { ...wk, schoolId, schemeId },
                    });
                }
            }
            for (const ew of existing.weeks) {
                if (!incomingNums.has(ew.weekNumber)) {
                    await tx.schemeWeek.delete({ where: { id: ew.id } });
                }
            }
        } else {
            const created = await tx.schemeOfWork.create({
                data: {
                    schoolId,
                    sessionId: payload.sessionId,
                    termId: payload.termId,
                    classId: payload.classId,
                    subjectId: payload.subjectId,
                    departmentId: subject.departmentId,
                    appliesToAllClassArms,
                    classArmId: resolvedArmId,
                    armScopeKey,
                    curriculumFrameworkId: payload.curriculumFrameworkId || null,
                    title:
                        payload.title?.trim() ||
                        `${subject.name} — ${subject.class.name}`,
                    totalWeeks,
                    status: targetStatus,
                    currentVersion: 1,
                    authoredByTeacherId: teacherAccess?.teacherId || null,
                    authoredByAdminUserId: authoredByAdmin ? user.id : null,
                    isActingPlanner: authCheck.isActingPlanner,
                    submittedByUserId: payload.submitForReview ? user.id : null,
                    submittedAt: payload.submitForReview ? new Date() : null,
                    copiedFromSchemeId: payload.copiedFromSchemeId || null,
                    weeks: {
                        create: cleanWeeks.map((wk) => ({
                            ...wk,
                            schoolId,
                        })),
                    },
                },
            });
            schemeId = created.id;
        }

        if (payload.submitForReview) {
            await tx.schemeReview.create({
                data: {
                    schoolId,
                    schemeId,
                    versionNumber: nextVersion,
                    action: isRevision ? "RESUBMITTED_AMENDMENT" : "SUBMITTED",
                    reviewerUserId: user.id,
                    reviewerName: teacherAccess?.teacherName || user.name || "Academic Officer",
                    reviewerRole: authCheck.isActingPlanner
                        ? "Acting Academic Planner"
                        : authoredByHOD
                            ? "Head of Department (HOD)"
                            : "Academic Admin",
                    comments: payload.revisionSummary?.trim() || null,
                },
            });
        }

        return tx.schemeOfWork.findUnique({
            where: { id: schemeId },
            include: { weeks: { orderBy: { weekNumber: "asc" } } },
        });
    });

    await recordAuditLog({
        schoolId,
        actorUserId: user.id,
        actorName: user.name || "Scheme Author",
        actorRole: user.role,
        action: isRevision
            ? "SCHEME_AMENDMENT_INITIATED"
            : payload.submitForReview
                ? "SCHEME_SUBMITTED"
                : "SCHEME_SAVED",
        resourceType: "SchemeOfWork",
        resourceId: saved?.id,
        metadata: {
            subjectId: payload.subjectId,
            classId: payload.classId,
            status: targetStatus,
            version: nextVersion,
            isActingPlanner: authCheck.isActingPlanner,
        },
    });

    if (payload.submitForReview && saved) {
        const admins = await prisma.user.findMany({
            where: { schoolId, role: { in: ["ADMIN", "DIRECTOR"] } },
            select: { id: true },
        });
        await dispatchAcademicNotifications({
            schoolId,
            dedupeKey: `scheme_submit:${saved.id}:v${saved.currentVersion}:${targetStatus}`,
            eventType: "SCHEME_SUBMITTED",
            recipientUserIds: admins.map((a) => a.id),
            title: `Scheme Submitted for Review: ${subject.name} (${subject.class.name})`,
            body: `Version ${saved.currentVersion} was submitted by ${user.name || "Academic Planner"} and is awaiting review.`,
            routeTab: "curriculum",
        });
    }

    return saved;
}

export async function reviewSchemeOfWork(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    payload: {
        schemeId: string;
        action: "APPROVE" | "RETURN";
        comments?: string | null;
        approveAndPublish?: boolean;
    };
}) {
    const { schoolId, user, payload } = params;
    const scheme = await prisma.schemeOfWork.findFirst({
        where: { id: payload.schemeId, schoolId },
        include: {
            subject: {
                select: {
                    id: true,
                    name: true,
                    departmentId: true,
                },
            },
            class: { select: { name: true } },
            weeks: { orderBy: { weekNumber: "asc" } },
            authoredByTeacher: { select: { userId: true } },
        },
    });
    if (!scheme) throw new Error("Scheme of Work not found.");

    const { settings } = await ensureLessonNoteConfigForSchool(schoolId);
    const teacherAccess =
        user.role === "TEACHER"
            ? await resolveTeacherLessonAccess(schoolId, user.id)
            : null;
    const isReviewerHodForDepartment = Boolean(
        teacherAccess &&
        scheme.subject.departmentId &&
        teacherAccess.hodDepartmentIds.has(scheme.subject.departmentId)
    );

    const authority = validateSchemeApprovalAuthority({
        reviewerUserId: user.id,
        reviewerRole: user.role,
        reviewerAdminScope: user.adminPermissionScope,
        reviewerAdminPermissions: user.adminPermissions,
        isReviewerHodForDepartment,
        schemeStatus: scheme.status,
        authoredByAdminUserId: scheme.authoredByAdminUserId,
        authoredByTeacherId: scheme.authoredByTeacherId,
        reviewerTeacherId: teacherAccess?.teacherId,
        allowSingleAdminSchemeOverride: settings.allowSingleAdminSchemeOverride,
    });

    if (!authority.allowed) {
        throw new Error(authority.reason || "Forbidden to review this Scheme.");
    }

    const cleanComment = payload.comments ? String(payload.comments).trim() : "";
    if (payload.action === "RETURN" && !cleanComment) {
        throw new Error("Please include feedback before returning this Scheme of Work.");
    }

    const nextStatus = computeNextSchemeReviewStatus({
        currentStatus: scheme.status as any,
        action: payload.action,
    });

    const willPublish =
        nextStatus === "APPROVED" && Boolean(payload.approveAndPublish);

    const updated = await prisma.$transaction(async (tx) => {
        const row = await tx.schemeOfWork.update({
            where: { id: scheme.id },
            data: {
                status: nextStatus,
                ...(nextStatus === "APPROVED"
                    ? {
                        approvedByUserId: user.id,
                        approvedAt: new Date(),
                        ...(willPublish
                            ? {
                                publishedToStudents: true,
                                publishedToParents: true,
                                publishedAt: new Date(),
                            }
                            : {}),
                    }
                    : {}),
            },
        });

        await tx.schemeReview.create({
            data: {
                schoolId,
                schemeId: scheme.id,
                versionNumber: scheme.currentVersion,
                action:
                    nextStatus === "APPROVED"
                        ? willPublish
                            ? "APPROVED_AND_PUBLISHED"
                            : "APPROVED"
                        : payload.action === "APPROVE"
                            ? "FORWARDED_TO_ADMIN"
                            : "RETURNED",
                reviewerUserId: user.id,
                reviewerName: user.name || "Reviewer",
                reviewerRole:
                    user.role === "DIRECTOR"
                        ? "School Director"
                        : isReviewerHodForDepartment
                            ? "Head of Department (HOD)"
                            : "Principal / Academic Admin",
                comments: cleanComment || null,
            },
        });

        if (nextStatus === "APPROVED") {
            await tx.schemeVersion.upsert({
                where: {
                    schemeId_versionNumber: {
                        schemeId: scheme.id,
                        versionNumber: scheme.currentVersion,
                    },
                },
                create: {
                    schoolId,
                    schemeId: scheme.id,
                    versionNumber: scheme.currentVersion,
                    snapshotJson: scheme.weeks as unknown as object,
                    changeSummary: cleanComment || `Approved v${scheme.currentVersion}`,
                    createdByUserId: user.id,
                    createdByName: user.name || "Academic Approver",
                },
                update: {
                    snapshotJson: scheme.weeks as unknown as object,
                    changeSummary: cleanComment || `Approved v${scheme.currentVersion}`,
                },
            });
        }

        return row;
    });

    await recordAuditLog({
        schoolId,
        actorUserId: user.id,
        actorName: user.name || "Scheme Reviewer",
        actorRole: user.role,
        action:
            nextStatus === "APPROVED"
                ? "SCHEME_APPROVED"
                : payload.action === "RETURN"
                    ? "SCHEME_RETURNED"
                    : "SCHEME_FORWARDED",
        resourceType: "SchemeOfWork",
        resourceId: scheme.id,
        metadata: {
            previousStatus: scheme.status,
            nextStatus,
            published: willPublish,
            usedSingleAdminOverride: Boolean(authority.usedSingleAdminOverride),
        },
    });

    const recipientIds = [
        scheme.authoredByTeacher?.userId,
        scheme.authoredByAdminUserId,
        scheme.submittedByUserId,
    ].filter((x): x is string => Boolean(x && x !== user.id));

    await dispatchAcademicNotifications({
        schoolId,
        dedupeKey: `scheme_review:${scheme.id}:v${scheme.currentVersion}:${nextStatus}`,
        eventType: nextStatus === "RETURNED" ? "SCHEME_RETURNED" : "SCHEME_APPROVED",
        recipientUserIds: recipientIds,
        title:
            nextStatus === "RETURNED"
                ? `Scheme Returned: ${scheme.subject.name} (${scheme.class.name})`
                : `Scheme Approved: ${scheme.subject.name} (${scheme.class.name})`,
        body:
            nextStatus === "RETURNED"
                ? cleanComment
                : `Version ${scheme.currentVersion} approved${willPublish ? " and published to Students & Parents" : ""}.`,
        routeTab: "curriculum",
    });

    return updated;
}

export async function toggleSchemePublication(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    schemeId: string;
    publishedToStudents: boolean;
    publishedToParents: boolean;
}) {
    if (!canUserManageCurriculumAsAdmin(params.user)) {
        throw new Error(
            "Forbidden: Only Principal / Academic Admin / Director can publish schemes to students and parents."
        );
    }

    const scheme = await prisma.schemeOfWork.findFirst({
        where: { id: params.schemeId, schoolId: params.schoolId },
    });
    if (!scheme) throw new Error("Scheme of Work not found.");
    if (scheme.status !== "APPROVED") {
        throw new Error("Only an APPROVED Scheme of Work can be published to Students and Parents.");
    }

    const updated = await prisma.schemeOfWork.update({
        where: { id: scheme.id },
        data: {
            publishedToStudents: Boolean(params.publishedToStudents),
            publishedToParents: Boolean(params.publishedToParents),
            publishedAt:
                params.publishedToStudents || params.publishedToParents
                    ? scheme.publishedAt || new Date()
                    : null,
        },
    });

    await recordAuditLog({
        schoolId: params.schoolId,
        actorUserId: params.user.id,
        actorName: params.user.name || "Academic Admin",
        actorRole: params.user.role,
        action: "SCHEME_PUBLICATION_UPDATED",
        resourceType: "SchemeOfWork",
        resourceId: scheme.id,
        metadata: {
            publishedToStudents: updated.publishedToStudents,
            publishedToParents: updated.publishedToParents,
        },
    });

    return updated;
}

export async function upsertTeachingProgress(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    payload: {
        schemeWeekId: string;
        classId: string;
        classArmId?: string | null;
        status:
        | "NOT_STARTED"
        | "IN_PROGRESS"
        | "TAUGHT"
        | "RESCHEDULED"
        | "SKIPPED_HOLIDAY";
        actualTaughtDate?: string | null;
        lessonNoteId?: string | null;
        completionNotes?: string | null;
        verifyByHod?: boolean;
    };
}) {
    const { schoolId, user, payload } = params;
    const isAdminOrDir = canUserManageCurriculumAsAdmin(user);
    const teacherAccess =
        user.role === "TEACHER"
            ? await resolveTeacherLessonAccess(schoolId, user.id)
            : null;

    if (!isAdminOrDir && !teacherAccess) {
        throw new Error("Unauthorized to record weekly teaching progress.");
    }

    const schemeWeek = await prisma.schemeWeek.findFirst({
        where: { id: payload.schemeWeekId, schoolId },
        include: {
            scheme: {
                select: {
                    id: true,
                    subjectId: true,
                    classId: true,
                    departmentId: true,
                    authoredByTeacherId: true,
                },
            },
        },
    });
    if (!schemeWeek) throw new Error("Scheme week not found.");

    const subject = await prisma.subject.findFirst({
        where: { id: schemeWeek.scheme.subjectId, schoolId },
        select: { id: true, classId: true, classArmId: true },
    });
    if (!subject) throw new Error("Subject not found.");

    const isAssigned = teacherAccess
        ? teacherAccess.assignedSubjectIds.has(subject.id) ||
        teacherAccess.classTeacherClassIds.has(payload.classId)
        : false;
    const isHodForDept = Boolean(
        teacherAccess &&
        schemeWeek.scheme.departmentId &&
        teacherAccess.hodDepartmentIds.has(schemeWeek.scheme.departmentId)
    );

    if (!isAdminOrDir && !isAssigned && !isHodForDept) {
        throw new Error("You are not assigned to teach or supervise this subject.");
    }

    // Resolve teacherId reliably (for Admin marking delivery, attribute to the first subject teacher or author)
    let resolvedTeacherId = teacherAccess?.teacherId || null;
    if (!resolvedTeacherId) {
        const assignedTeacher = await prisma.teacherSubject.findFirst({
            where: {
                schoolId,
                subjectId: subject.id,
                classId: payload.classId,
                ...(payload.classArmId ? { classArmId: payload.classArmId } : {}),
            },
            select: { teacherId: true },
        });
        resolvedTeacherId =
            assignedTeacher?.teacherId || schemeWeek.scheme.authoredByTeacherId;
    }
    if (!resolvedTeacherId) {
        throw new Error(
            "Assign a subject teacher before recording classroom delivery progress."
        );
    }

    const armScopeKey = payload.classArmId ? String(payload.classArmId) : "ALL";
    const status = payload.status;
    const completedAt = status === "TAUGHT" ? new Date() : null;
    const actualTaughtDate = payload.actualTaughtDate
        ? new Date(payload.actualTaughtDate)
        : status === "TAUGHT"
            ? new Date()
            : null;

    return prisma.teachingProgress.upsert({
        where: {
            schemeWeekId_teacherId_classId_armScopeKey: {
                schemeWeekId: schemeWeek.id,
                teacherId: resolvedTeacherId,
                classId: payload.classId,
                armScopeKey,
            },
        },
        create: {
            schoolId,
            schemeId: schemeWeek.scheme.id,
            schemeWeekId: schemeWeek.id,
            teacherId: resolvedTeacherId,
            classId: payload.classId,
            classArmId: payload.classArmId || null,
            armScopeKey,
            status,
            actualTaughtDate,
            completedAt,
            lessonNoteId: payload.lessonNoteId || null,
            completionNotes: payload.completionNotes?.trim() || null,
            verifiedByHodTeacherId:
                payload.verifyByHod && isHodForDept ? teacherAccess?.teacherId || null : null,
            verifiedAt: payload.verifyByHod && isHodForDept ? new Date() : null,
        },
        update: {
            status,
            actualTaughtDate,
            completedAt,
            lessonNoteId: payload.lessonNoteId ?? undefined,
            completionNotes:
                payload.completionNotes !== undefined
                    ? payload.completionNotes?.trim() || null
                    : undefined,
            ...(payload.verifyByHod && isHodForDept
                ? {
                    verifiedByHodTeacherId: teacherAccess?.teacherId || null,
                    verifiedAt: new Date(),
                }
                : {}),
        },
    });
}

export async function updateActingPlannerDelegation(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    departmentId: string;
    actingPlannerUserId?: string | null;
    actingPlannerExpiresAt?: string | null;
}) {
    if (!canUserManageCurriculumAsAdmin(params.user)) {
        throw new Error("Forbidden: Academic Admin or Director required.");
    }
    const dept = await prisma.academicDepartment.findFirst({
        where: { id: params.departmentId, schoolId: params.schoolId },
    });
    if (!dept) throw new Error("Department not found.");

    let expiresAt: Date | null = null;
    if (params.actingPlannerUserId && params.actingPlannerExpiresAt) {
        const parsed = new Date(params.actingPlannerExpiresAt);
        if (!Number.isNaN(parsed.getTime())) expiresAt = parsed;
    }

    const updated = await prisma.academicDepartment.update({
        where: { id: dept.id },
        data: {
            actingPlannerUserId: params.actingPlannerUserId || null,
            actingPlannerExpiresAt: expiresAt,
        },
    });

    await recordAuditLog({
        schoolId: params.schoolId,
        actorUserId: params.user.id,
        actorName: params.user.name || "Director / Admin",
        actorRole: params.user.role,
        action: "ACTING_PLANNER_UPDATED",
        resourceType: "AcademicDepartment",
        resourceId: dept.id,
        metadata: {
            departmentName: dept.name,
            actingPlannerUserId: updated.actingPlannerUserId,
        },
    });

    return updated;
}

export async function updateSingleAdminSchemeOverride(params: {
    schoolId: string;
    user: CurriculumWorkspaceUser;
    allowSingleAdminSchemeOverride: boolean;
}) {
    const role = String(params.user.role || "").toUpperCase();
    if (role !== "DIRECTOR" && role !== "SUPERADMIN") {
        throw new Error(
            "Forbidden: Only the School Director may toggle Single-Administrator Scheme Override."
        );
    }

    await ensureLessonNoteConfigForSchool(params.schoolId);
    const updated = await prisma.lessonNoteSettings.update({
        where: { schoolId: params.schoolId },
        data: {
            allowSingleAdminSchemeOverride: Boolean(
                params.allowSingleAdminSchemeOverride
            ),
        },
    });

    await recordAuditLog({
        schoolId: params.schoolId,
        actorUserId: params.user.id,
        actorName: params.user.name || "Director",
        actorRole: params.user.role,
        action: "SINGLE_ADMIN_SCHEME_OVERRIDE_TOGGLED",
        resourceType: "LessonNoteSettings",
        resourceId: updated.id,
        metadata: {
            allowSingleAdminSchemeOverride: updated.allowSingleAdminSchemeOverride,
        },
    });

    return updated;
}

