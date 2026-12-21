import { prisma } from "@/lib/db";
import { recordPortalActivity, resolveUniPortClientTelemetry } from "@/lib/activity-tracker";
import { recordAuditLog } from "@/lib/audit-log";
import { resolveTeacherLessonAccess } from "@/lib/lesson-notes/access";
import { canUserManageCurriculumAsAdmin } from "@/lib/curriculum/access";
import { distributeTopicsAcrossWeeks } from "@/lib/curriculum/diagnostics";
import { dispatchAcademicNotifications } from "@/lib/curriculum/notifications";
import {
    getCurriculumWorkspace,
    getDirectorCurriculumOverview,
    reviewSchemeOfWork,
    saveAcademicTermCalendar,
    saveCurriculumFramework,
    saveSchemeOfWork,
    toggleSchemePublication,
    updateActingPlannerDelegation,
    updateSingleAdminSchemeOverride,
    upsertTeachingProgress,
} from "@/lib/curriculum/service";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
    return portalOptionsResponse(req);
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const campusId = searchParams.get("campusId") || undefined;
        const view = searchParams.get("view") || "";

        const auth = await authenticatePortalApiRequest(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            campusId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const { user, activeSchoolId } = auth.context;

        if (view === "director") {
            if (!["DIRECTOR", "SUPERADMIN"].includes(user.role) || !user.groupId) {
                return portalJson(
                    { error: "Director institutional group access required." },
                    { status: 403 },
                    req
                );
            }
            const overview = await getDirectorCurriculumOverview({
                groupId: user.groupId,
                user,
                campusId: campusId || null,
            });
            return portalJson({ ok: true, ...overview }, { status: 200 }, req);
        }

        const schoolId = activeSchoolId || user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No active campus selected." }, { status: 400 }, req);
        }

        if (user.role === "ADMIN" && !canUserManageCurriculumAsAdmin(user)) {
            return portalJson(
                { error: "Forbidden: Academics & Exams scope is required for Curriculum Hub." },
                { status: 403 },
                req
            );
        }

        const workspace = await getCurriculumWorkspace({
            schoolId,
            user,
            filters: {
                sessionId: searchParams.get("sessionId") || undefined,
                termId: searchParams.get("termId") || undefined,
                classId: searchParams.get("classId") || undefined,
                subjectId: searchParams.get("subjectId") || undefined,
                departmentId: searchParams.get("departmentId") || undefined,
            },
        });

        return portalJson({ ok: true, ...workspace }, { status: 200 }, req);
    } catch (err: any) {
        console.error("[curriculum GET] Error:", err);
        return portalJson(
            { error: err?.message || "Failed to load curriculum hub" },
            { status: 500 },
            req
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const campusId = body?.campusId || undefined;
        const auth = await authenticatePortalApiRequest(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            campusId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const { user, activeSchoolId } = auth.context;
        const schoolId = activeSchoolId || user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No active campus selected." }, { status: 400 }, req);
        }

        if (user.role === "ADMIN" && !canUserManageCurriculumAsAdmin(user)) {
            return portalJson(
                { error: "Forbidden: Academics & Exams scope is required for Curriculum Hub." },
                { status: 403 },
                req
            );
        }

        const action = String(body?.action || "").trim().toUpperCase();
        const telemetry = resolveUniPortClientTelemetry(req);
        void recordPortalActivity({
            userId: user.id,
            schoolId,
            groupId: user.groupId,
            platform: telemetry.platform,
            clientVersion: telemetry.clientVersion,
        });

        switch (action) {
            case "SAVE_CALENDAR": {
                const calendar = await saveAcademicTermCalendar({
                    schoolId,
                    user,
                    payload: body,
                });
                return portalJson({ ok: true, id: calendar.id, calendar }, { status: 200 }, req);
            }

            case "SAVE_CURRICULUM": {
                const framework = await saveCurriculumFramework({
                    schoolId,
                    user,
                    payload: body,
                });
                return portalJson(
                    { ok: true, id: framework?.id, framework },
                    { status: 200 },
                    req
                );
            }

            case "COPY_CURRICULUM": {
                const src = await prisma.curriculumFramework.findFirst({
                    where: { id: String(body?.sourceFrameworkId || ""), schoolId },
                    include: { topics: { orderBy: { sortOrder: "asc" } } },
                });
                if (!src) {
                    return portalJson({ error: "Source curriculum not found." }, { status: 404 }, req);
                }
                const copied = await saveCurriculumFramework({
                    schoolId,
                    user,
                    payload: {
                        title: body?.title?.trim() || `${src.title} (Copy)`,
                        sourceType: src.sourceType as any,
                        sourceAuthorityName: src.sourceAuthorityName,
                        versionLabel: body?.versionLabel || src.versionLabel,
                        sessionId: body?.sessionId ?? src.sessionId,
                        termId: body?.termId ?? src.termId,
                        classId: body?.classId ?? src.classId,
                        subjectId: body?.subjectId ?? src.subjectId,
                        departmentId: body?.departmentId ?? src.departmentId,
                        verifiedSource: false,
                        topics: src.topics.map((t) => ({
                            termNumber: t.termNumber,
                            recommendedWeek: t.recommendedWeek,
                            topic: t.topic,
                            subtopic: t.subtopic,
                            learningObjectives: Array.isArray(t.learningObjectivesJson)
                                ? (t.learningObjectivesJson as string[])
                                : [],
                            contentOutline: t.contentOutline,
                        })),
                    },
                });
                return portalJson(
                    { ok: true, id: copied?.id, framework: copied },
                    { status: 200 },
                    req
                );
            }

            case "DELETE_CURRICULUM": {
                const isAdminOrDir = canUserManageCurriculumAsAdmin(user);
                if (!isAdminOrDir) {
                    const ta = await resolveTeacherLessonAccess(schoolId, user.id);
                    if (!ta?.hodDepartmentIds.size) {
                        return portalJson({ error: "Forbidden." }, { status: 403 }, req);
                    }
                }
                const id = String(body?.frameworkId || "");
                const existing = await prisma.curriculumFramework.findFirst({
                    where: { id, schoolId },
                });
                if (!existing) {
                    return portalJson({ error: "Curriculum not found." }, { status: 404 }, req);
                }
                await prisma.curriculumFramework.delete({ where: { id: existing.id } });
                return portalJson({ ok: true, deletedId: existing.id }, { status: 200 }, req);
            }

            case "SAVE_SCHEME":
            case "SUBMIT_SCHEME":
            case "INITIATE_SCHEME_REVISION": {
                const scheme = await saveSchemeOfWork({
                    schoolId,
                    user,
                    payload: {
                        ...body,
                        submitForReview:
                            action === "SUBMIT_SCHEME" || Boolean(body?.submitForReview),
                        initiateRevision:
                            action === "INITIATE_SCHEME_REVISION" ||
                            Boolean(body?.initiateRevision),
                    },
                });
                return portalJson({ ok: true, id: scheme?.id, scheme }, { status: 200 }, req);
            }

            case "COPY_SCHEME": {
                const source = await prisma.schemeOfWork.findFirst({
                    where: { id: String(body?.sourceSchemeId || ""), schoolId },
                    include: { weeks: { orderBy: { weekNumber: "asc" } } },
                });
                if (!source) {
                    return portalJson({ error: "Source scheme not found." }, { status: 404 }, req);
                }
                const targetSessionId = String(body?.sessionId || source.sessionId);
                const targetTermId = String(body?.termId || source.termId);
                const targetClassId = String(body?.classId || source.classId);
                const targetSubjectId = String(body?.subjectId || source.subjectId);
                const scheme = await saveSchemeOfWork({
                    schoolId,
                    user,
                    payload: {
                        sessionId: targetSessionId,
                        termId: targetTermId,
                        classId: targetClassId,
                        subjectId: targetSubjectId,
                        appliesToAllClassArms: body?.appliesToAllClassArms ?? true,
                        classArmId: body?.classArmId || null,
                        curriculumFrameworkId: source.curriculumFrameworkId,
                        totalWeeks: Number(body?.totalWeeks || source.totalWeeks),
                        copiedFromSchemeId: source.id,
                        weeks: source.weeks.map((w) => ({
                            weekNumber: w.weekNumber,
                            topic: w.topic,
                            subtopic: w.subtopic,
                            learningObjectives: Array.isArray(w.learningObjectivesJson)
                                ? (w.learningObjectivesJson as string[])
                                : [],
                            contentOutline: w.contentOutline,
                            suggestedActivities: w.suggestedActivities,
                            teachingResources: w.teachingResources,
                            evaluationPrompt: w.evaluationPrompt,
                            curriculumTopicItemId: w.curriculumTopicItemId,
                            isMilestoneWeek: w.isMilestoneWeek,
                        })),
                        submitForReview: false,
                    },
                });
                return portalJson({ ok: true, id: scheme?.id, scheme }, { status: 200 }, req);
            }

            case "DISTRIBUTE_TOPICS": {
                const frameworkId = String(body?.curriculumFrameworkId || "");
                const framework = await prisma.curriculumFramework.findFirst({
                    where: { id: frameworkId, schoolId },
                    include: { topics: { orderBy: { sortOrder: "asc" } } },
                });
                if (!framework) {
                    return portalJson({ error: "Curriculum framework not found." }, { status: 404 }, req);
                }
                const weeks = distributeTopicsAcrossWeeks({
                    topics: framework.topics.map((t) => ({
                        id: t.id,
                        recommendedWeek: t.recommendedWeek,
                        topic: t.topic,
                        subtopic: t.subtopic,
                        learningObjectives: Array.isArray(t.learningObjectivesJson)
                            ? (t.learningObjectivesJson as string[])
                            : [],
                        contentOutline: t.contentOutline,
                    })),
                    plannedTeachingWeeks: Number(body?.totalWeeks || 12),
                    existingWeeks: Array.isArray(body?.existingWeeks) ? body.existingWeeks : [],
                });
                return portalJson({ ok: true, weeks }, { status: 200 }, req);
            }

            case "REVIEW_SCHEME": {
                const updated = await reviewSchemeOfWork({
                    schoolId,
                    user,
                    payload: {
                        schemeId: String(body?.schemeId || ""),
                        action: body?.reviewAction === "RETURN" ? "RETURN" : "APPROVE",
                        comments: body?.comments,
                        approveAndPublish: Boolean(body?.approveAndPublish),
                    },
                });
                return portalJson({ ok: true, id: updated.id, scheme: updated }, { status: 200 }, req);
            }

            case "TOGGLE_PUBLICATION": {
                const updated = await toggleSchemePublication({
                    schoolId,
                    user,
                    schemeId: String(body?.schemeId || ""),
                    publishedToStudents: Boolean(body?.publishedToStudents),
                    publishedToParents: Boolean(body?.publishedToParents),
                });
                return portalJson({ ok: true, id: updated.id, scheme: updated }, { status: 200 }, req);
            }

            case "UPSERT_PROGRESS": {
                const progress = await upsertTeachingProgress({
                    schoolId,
                    user,
                    payload: body,
                });
                return portalJson(
                    { ok: true, id: progress.id, progress },
                    { status: 200 },
                    req
                );
            }

            case "DELEGATE_ACTING_PLANNER": {
                const dept = await updateActingPlannerDelegation({
                    schoolId,
                    user,
                    departmentId: String(body?.departmentId || ""),
                    actingPlannerUserId: body?.actingPlannerUserId || null,
                    actingPlannerExpiresAt: body?.actingPlannerExpiresAt || null,
                });
                return portalJson({ ok: true, id: dept.id, department: dept }, { status: 200 }, req);
            }

            case "TOGGLE_SINGLE_ADMIN_OVERRIDE": {
                const settings = await updateSingleAdminSchemeOverride({
                    schoolId,
                    user,
                    allowSingleAdminSchemeOverride: Boolean(
                        body?.allowSingleAdminSchemeOverride
                    ),
                });
                return portalJson({ ok: true, settings }, { status: 200 }, req);
            }

            case "REVIEW_DEVIATION": {
                const noteId = String(body?.lessonNoteId || "");
                const note = await prisma.lessonNote.findFirst({
                    where: { id: noteId, schoolId },
                    include: {
                        subject: { select: { name: true, departmentId: true } },
                        teacher: { select: { userId: true } },
                    },
                });
                if (!note) {
                    return portalJson({ error: "Lesson note not found." }, { status: 404 }, req);
                }
                const isAdminOrDir = canUserManageCurriculumAsAdmin(user);
                const ta =
                    user.role === "TEACHER"
                        ? await resolveTeacherLessonAccess(schoolId, user.id)
                        : null;
                const isHod = Boolean(
                    ta &&
                        note.subject.departmentId &&
                        ta.hodDepartmentIds.has(note.subject.departmentId)
                );
                if (!isAdminOrDir && !isHod) {
                    return portalJson({ error: "Forbidden." }, { status: 403 }, req);
                }
                const nextDev = body?.decision === "REJECTED" ? "REJECTED" : "APPROVED";
                const updated = await prisma.lessonNote.update({
                    where: { id: note.id },
                    data: {
                        deviationStatus: nextDev,
                        deviationReviewedByUserId: user.id,
                    },
                });
                await recordAuditLog({
                    schoolId,
                    actorUserId: user.id,
                    actorName: user.name || "Reviewer",
                    actorRole: user.role,
                    action: `LESSON_DEVIATION_${nextDev}`,
                    resourceType: "LessonNote",
                    resourceId: note.id,
                    metadata: {
                        weekNumber: note.weekNumber,
                        plannedTopicSnapshot: note.plannedTopicSnapshot,
                        actualTopic: note.topic,
                    },
                });
                await dispatchAcademicNotifications({
                    schoolId,
                    dedupeKey: `deviation:${note.id}:${nextDev}`,
                    eventType: "DEVIATION_REVIEWED",
                    recipientUserIds: [note.teacher.userId],
                    title: `Topic Deviation ${nextDev === "APPROVED" ? "Approved" : "Declined"}: Week ${note.weekNumber}`,
                    body: `${note.subject.name}: "${note.topic}" vs planned "${note.plannedTopicSnapshot || "Scheme Topic"}".`,
                    routeTab: "lesson_notes",
                });
                return portalJson({ ok: true, lessonNote: updated }, { status: 200 }, req);
            }

            default:
                return portalJson(
                    { error: `Unknown curriculum action: ${action}` },
                    { status: 400 },
                    req
                );
        }
    } catch (err: any) {
        const msg = err?.message || "Curriculum action failed";
        const status = /forbidden|unauthorized|only /i.test(msg)
            ? 403
            : /not found/i.test(msg)
              ? 404
              : 400;
        return portalJson({ error: msg }, { status }, req);
    }
}

