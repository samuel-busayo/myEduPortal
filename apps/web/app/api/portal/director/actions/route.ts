import { prisma as db } from "@/lib/db";
import { normalizeAdminPermissions, resolvePrimaryAdminScope } from "@/lib/admin-rbac";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";
import { getPublicUrlFromPath, isProd } from "@/lib/enotes-storage";
import { deleteStoredFileAsset } from "@/lib/file-asset-storage";
import { uploadBrandingLogoAsset } from "@/lib/logo-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import {
    getDirectorAnalyticsData,
    getDirectorStaffVault,
    resolveDirectorGroup,
} from "@/lib/portal-director/analytics-handlers";
import {
    fetchDirectorAdminsDirectory,
    fetchDirectorBroadsheetData,
    fetchDirectorENotesOversight,
    fetchDirectorExamDetail,
    fetchDirectorExamsHub,
    fetchDirectorExamSubmissionScript,
    fetchDirectorReportCardsContext,
    fetchDirectorReportCardStudents,
    fetchDirectorTeachersDirectory,
    updateDirectorStaffPassword,
} from "@/lib/portal-director/oversight-queries";
import {
    ALLOWED_OFFLINE_AUTH_DAYS,
    executePersonnelLifecycleAction,
    getPersonnelTerminationImpact,
} from "@/lib/personnel-lifecycle";
import { authenticatePortalApiRequest, portalAuthErrorResponse } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "SUPERADMIN"]);
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const group = await resolveDirectorGroup(auth.context.user.id, auth.context.user.role);
        if (!group) {
            return portalJson({ error: "School group not found" }, { status: 404 });
        }

        const { searchParams } = new URL(req.url);
        const view = String(searchParams.get("view") || "").toLowerCase();
        const filterCampusId = searchParams.get("campusId") || undefined;

        switch (view) {
            case "staff_vault": {
                const vault = await getDirectorStaffVault(group.id);
                await recordAuditLog({
                    groupId: group.id,
                    actorUserId: auth.context.user.id,
                    actorName: auth.context.user.name,
                    actorEmail: auth.context.user.email,
                    actorRole: auth.context.user.role,
                    action: "STAFF_VAULT_VIEW",
                    resourceType: "STAFF_VAULT",
                    resourceId: group.id,
                    ...extractRequestMeta(req),
                    metadata: {
                        adminCount: vault.admins?.length ?? 0,
                        teacherCount: vault.teachers?.length ?? 0,
                    },
                });
                return portalJson(vault);
            }

            case "admins_directory":
                return portalJson(await fetchDirectorAdminsDirectory(group));

            case "teachers_directory":
                return portalJson(await fetchDirectorTeachersDirectory(group));

            case "exams": {
                const status = searchParams.get("status") || undefined;
                return portalJson(
                    await fetchDirectorExamsHub(group, {
                        campusId: filterCampusId,
                        status,
                    })
                );
            }

            case "exam_detail": {
                const examId = searchParams.get("examId");
                if (!examId) {
                    return portalJson({ error: "examId is required" }, { status: 400 });
                }
                const detail = await fetchDirectorExamDetail(group, examId);
                if (!detail.ok) {
                    return portalJson({ error: detail.error }, { status: detail.status });
                }
                return portalJson({
                    exam: detail.exam,
                    questions: detail.questions,
                    submissions: detail.submissions,
                    stats: detail.stats,
                });
            }

            case "exam_script": {
                const submissionId = searchParams.get("submissionId");
                if (!submissionId) {
                    return portalJson({ error: "submissionId is required" }, { status: 400 });
                }
                const script = await fetchDirectorExamSubmissionScript(group.id, submissionId);
                if (!script.ok) {
                    return portalJson({ error: script.error }, { status: script.status });
                }
                return portalJson({
                    submissionId: script.submissionId,
                    answers: script.answers,
                });
            }

            case "enotes":
                return portalJson(await fetchDirectorENotesOversight(group, filterCampusId));

            case "broadsheet": {
                const includePendingRaw = searchParams.get("includePending");
                return portalJson(
                    await fetchDirectorBroadsheetData(group, {
                        campusId: filterCampusId,
                        sessionId: searchParams.get("sessionId") || undefined,
                        termId: searchParams.get("termId") || undefined,
                        classId: searchParams.get("classId") || undefined,
                        armId: searchParams.get("armId") || undefined,
                        includePending: includePendingRaw === "true" || includePendingRaw === "1",
                    })
                );
            }

            case "report_cards":
                return portalJson(await fetchDirectorReportCardsContext(group));

            case "report_cards_students": {
                const campusId = searchParams.get("campusId") || filterCampusId || "";
                const classId = searchParams.get("classId") || "";
                const classArmId = searchParams.get("classArmId") || null;
                const sessionId = searchParams.get("sessionId") || "";
                const termId = searchParams.get("termId") || "";
                if (!campusId || !classId || !sessionId || !termId) {
                    return portalJson(
                        { error: "campusId, classId, sessionId, and termId are required" },
                        { status: 400 }
                    );
                }
                const result = await fetchDirectorReportCardStudents(group.id, {
                    campusId,
                    classId,
                    classArmId,
                    sessionId,
                    termId,
                });
                if (!result.ok) {
                    return portalJson({ error: result.error }, { status: result.status });
                }
                return portalJson({
                    students: result.students,
                    school: result.school,
                    term: result.term,
                    session: result.session,
                    gradingRules: result.gradingRules,
                    promotionThreshold: result.promotionThreshold,
                });
            }

            case "analytics": {
                const tab = searchParams.get("tab") || "students";
                return portalJson(await getDirectorAnalyticsData(group.id, tab));
            }

            case "personnel_impact": {
                const targetUserId = String(searchParams.get("userId") || "").trim();
                if (!targetUserId) {
                    return portalJson({ error: "userId is required" }, { status: 400 }, req);
                }
                const res = await getPersonnelTerminationImpact({
                    actor: {
                        userId: auth.context.user.id,
                        name: auth.context.user.name,
                        email: auth.context.user.email,
                        role: auth.context.user.role,
                        permissions: ["FULL_ADMIN"],
                    },
                    targetUserId,
                    groupId: group.id,
                });
                if (!res.ok) {
                    return portalJson({ error: res.error }, { status: res.status }, req);
                }
                return portalJson({ impact: res.impact }, { status: 200 }, req);
            }

            default:
                return portalJson({ error: `Unknown director view: ${view}` }, { status: 400 });
        }
    } catch (error: any) {
        console.error("[portal/director/actions GET] Error:", error);
        return portalJson(
            { error: error?.message || "Director data lookup failed" },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const auth = await authenticatePortalApiRequest(req, ["DIRECTOR", "SUPERADMIN"]);
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const group = await resolveDirectorGroup(auth.context.user.id, auth.context.user.role);
        if (!group) {
            return portalJson({ error: "School group not found" }, { status: 404 });
        }

        const body = await req.json();
        const action = String(body?.action || "").toUpperCase();

        switch (action) {
            case "UPDATE_GROUP_BRANDING": {
                const name = String(body?.name || group.name).trim();
                const email = body?.email !== undefined ? String(body.email).trim() || null : group.email;
                const themePrimary =
                    body?.themePrimary && /^#[0-9a-f]{3,8}$/i.test(String(body.themePrimary))
                        ? String(body.themePrimary).trim()
                        : group.themePrimary;
                const themeSecondary =
                    body?.themeSecondary && /^#[0-9a-f]{3,8}$/i.test(String(body.themeSecondary))
                        ? String(body.themeSecondary).trim()
                        : group.themeSecondary;

                let nextLogoUrl = group.logoUrl;
                if (typeof body?.logoBase64 === "string" && body.logoBase64.trim()) {
                    const rawB64 = body.logoBase64.includes(",")
                        ? body.logoBase64.split(",")[1] || ""
                        : body.logoBase64;
                    const mimeType = body.logoMimeType || "image/png";
                    const buf = Buffer.from(rawB64, "base64");
                    const file = new File([buf], body.logoFileName || "group-logo.png", { type: mimeType });
                    const uploadRes = await uploadBrandingLogoAsset(file, `group-${group.id}`);
                    if (uploadRes.error || !uploadRes.url) {
                        return portalJson({ error: uploadRes.error || "Logo upload failed" }, { status: 400 });
                    }
                    nextLogoUrl = uploadRes.url;
                }

                const updatedGroup = await db.schoolGroup.update({
                    where: { id: group.id },
                    data: {
                        name,
                        email,
                        themePrimary,
                        themeSecondary,
                        logoUrl: nextLogoUrl,
                    },
                });

                if (body?.cascadeToCampuses !== false) {
                    await db.school.updateMany({
                        where: { groupId: group.id, deletedAt: null },
                        data: {
                            name,
                            themePrimary,
                            themeSecondary,
                            logoUrl: nextLogoUrl,
                        },
                    });
                }

                try {
                    const { updateTag } = await import("next/cache");
                    updateTag("tenant-branding");
                } catch {
                    // Non-blocking cache invalidation
                }

                return portalJson({ success: true, group: updatedGroup });
            }

            case "RENAME_CAMPUS": {
                const campusId = String(body?.campusId || "").trim();
                const campusName = String(body?.campusName || "").trim();
                if (!campusId || !campusName) {
                    return portalJson({ error: "campusId and campusName are required" }, { status: 400 });
                }
                const updated = await db.school.updateMany({
                    where: { id: campusId, groupId: group.id, deletedAt: null },
                    data: { campusName },
                });
                if (updated.count === 0) {
                    return portalJson({ error: "Campus not found" }, { status: 404 });
                }
                return portalJson({ success: true });
            }

            case "RESET_STAFF_PASSWORD": {
                const targetUserId = String(body?.userId || "").trim();
                if (!targetUserId) {
                    return portalJson({ error: "Target staff user ID is required." }, { status: 400 });
                }
                const customPassword =
                    typeof body?.password === "string"
                        ? body.password
                        : typeof body?.customPassword === "string"
                          ? body.customPassword
                          : undefined;
                const result = await updateDirectorStaffPassword({
                    groupId: group.id,
                    userId: targetUserId,
                    customPassword,
                    requireChangeOnLogin: Boolean(body?.requireChangeOnLogin),
                });
                if (!result.ok) {
                    return portalJson({ error: result.error }, { status: result.status });
                }
                await recordAuditLog({
                    groupId: group.id,
                    actorUserId: auth.context.user.id,
                    actorName: auth.context.user.name,
                    actorEmail: auth.context.user.email,
                    actorRole: auth.context.user.role,
                    action: "STAFF_PASSWORD_RESET",
                    resourceType: "USER",
                    resourceId: targetUserId,
                    ...extractRequestMeta(req),
                    metadata: {
                        channel: "UNIPORT_DIRECTOR",
                        requireChangeOnLogin: Boolean(body?.requireChangeOnLogin),
                    },
                });
                return portalJson({ success: true, password: result.password });
            }

            case "SEND_ANNOUNCEMENT": {
                const title = String(body?.title || "").trim();
                const content = String(body?.content || "").trim();
                const requestedIds: string[] = Array.from(
                    new Set<string>(
                        (Array.isArray(body?.targetAdminIds) ? body.targetAdminIds : [])
                            .map((id: unknown) => (typeof id === "string" ? id.trim() : ""))
                            .filter((id: string): id is string => Boolean(id))
                    )
                );
                const attachment = body?.attachment || null;

                if (!title) {
                    return portalJson({ error: "Announcement headline is required." }, { status: 400 });
                }
                if (!content && !attachment) {
                    return portalJson(
                        { error: "Please enter a message or attach a file (up to 20 MB)." },
                        { status: 400 }
                    );
                }
                if (requestedIds.length === 0) {
                    return portalJson(
                        { error: "Select at least one Campus Administrator recipient." },
                        { status: 400 }
                    );
                }

                const campuses = await db.school.findMany({
                    where: { groupId: group.id, deletedAt: null },
                    select: { id: true, name: true, campusName: true },
                });
                const campusIds = campuses.map((c) => c.id);
                if (campusIds.length === 0) {
                    return portalJson({ error: "No campuses belong to this School Group." }, { status: 400 });
                }
                const campusMap = new Map(campuses.map((c) => [c.id, c.campusName || c.name || "Main Campus"]));

                const validAdmins = await db.user.findMany({
                    where: {
                        id: { in: requestedIds },
                        role: "ADMIN",
                        schoolId: { in: campusIds },
                    },
                    select: {
                        id: true,
                        name: true,
                        schoolId: true,
                        adminProfile: { select: { roleTitle: true } },
                    },
                });

                if (validAdmins.length !== requestedIds.length) {
                    return portalJson(
                        {
                            error: "One or more selected recipients are not valid Campus Admins in your institution.",
                        },
                        { status: 400 }
                    );
                }

                if (attachment && Number(attachment.fileSize || 0) > MAX_ANNOUNCEMENT_FILE_BYTES) {
                    return portalJson({ error: "Attachment exceeds 20 MB limit." }, { status: 400 });
                }

                const rawPathOrUrl = attachment
                    ? attachment.storagePath && attachment.storagePath !== "local"
                        ? String(attachment.storagePath)
                        : String(attachment.fileUrl || "")
                    : "";
                const resolvedUrl = attachment
                    ? rawPathOrUrl.startsWith("/") || rawPathOrUrl.startsWith("http")
                        ? rawPathOrUrl
                        : isProd
                          ? getPublicUrlFromPath(rawPathOrUrl)
                          : rawPathOrUrl
                    : null;

                const created = await db.directorAnnouncement.create({
                    data: {
                        groupId: group.id,
                        senderId: auth.context.user.id,
                        title,
                        content,
                        fileName: attachment ? attachment.fileName : null,
                        fileUrl: resolvedUrl,
                        fileSize: attachment ? Number(attachment.fileSize || 0) : null,
                        mimeType: attachment ? attachment.mimeType || "application/octet-stream" : null,
                        targetAdminIds: validAdmins.map((a) => a.id),
                        readByAdminIds: [],
                    },
                    include: {
                        sender: { select: { name: true } },
                    },
                });

                const validMap = new Map(validAdmins.map((a) => [a.id, a]));
                return portalJson(
                    {
                        success: true,
                        announcement: {
                            ...created,
                            senderName: created.sender?.name || "School Director",
                            downloadUrl: created.fileUrl
                                ? `/api/director/announcements/${created.id}/download`
                                : null,
                            targetAdmins: created.targetAdminIds.map((id) => {
                                const match = validMap.get(id);
                                return {
                                    id,
                                    name: match?.name || "Administrator",
                                    campusName: (match?.schoolId && campusMap.get(match.schoolId)) || "Campus",
                                    roleTitle: match?.adminProfile?.roleTitle || "Campus Administrator",
                                };
                            }),
                        },
                    },
                    { status: 201 }
                );
            }

            case "UPDATE_ADMIN_PERMISSIONS": {
                const adminProfileId = String(body?.adminProfileId || "").trim();
                const userId = String(body?.userId || "").trim();
                const profile = await db.adminProfile.findFirst({
                    where: {
                        ...(adminProfileId ? { id: adminProfileId } : { userId }),
                        school: { groupId: group.id },
                    },
                    select: { id: true },
                });
                if (!profile) {
                    return portalJson({ error: "Administrator profile not found" }, { status: 404 });
                }
                const cleanPerms = normalizeAdminPermissions(body?.permissions, body?.permissionScope);
                const primaryScope = resolvePrimaryAdminScope(cleanPerms);
                const cleanTitle =
                    typeof body?.roleTitle === "string" && body.roleTitle.trim()
                        ? body.roleTitle.trim()
                        : undefined;
                const updated = await db.adminProfile.update({
                    where: { id: profile.id },
                    data: {
                        permissionScope: primaryScope,
                        permissions: cleanPerms,
                        ...(cleanTitle ? { roleTitle: cleanTitle } : {}),
                    },
                    select: {
                        id: true,
                        schoolId: true,
                        userId: true,
                        roleTitle: true,
                        permissionScope: true,
                        permissions: true,
                    },
                });
                await recordAuditLog({
                    schoolId: updated.schoolId,
                    groupId: group.id,
                    actorUserId: auth.context.user.id,
                    actorName: auth.context.user.name,
                    actorEmail: auth.context.user.email,
                    actorRole: auth.context.user.role,
                    action: "ADMIN_PERMISSIONS_UPDATE",
                    resourceType: "ADMIN_PROFILE",
                    resourceId: updated.id,
                    ...extractRequestMeta(req),
                    metadata: {
                        targetUserId: updated.userId,
                        permissionScope: primaryScope,
                        permissions: cleanPerms,
                        roleTitle: cleanTitle ?? null,
                    },
                });
                return portalJson({ success: true, adminProfile: updated });
            }

            case "DELETE_ANNOUNCEMENT": {
                const id = String(body?.announcementId || "").trim();
                const existing = await db.directorAnnouncement.findFirst({
                    where: { id, groupId: group.id },
                    select: { id: true, fileUrl: true },
                });
                if (!existing) {
                    return portalJson({ error: "Announcement not found" }, { status: 404 });
                }
                if (existing.fileUrl) {
                    await deleteStoredFileAsset(existing.fileUrl);
                }
                await db.directorAnnouncement.delete({ where: { id } });
                return portalJson({ success: true });
            }

            case "TERMINATE_STAFF":
            case "SUSPEND_STAFF":
            case "REINSTATE_STAFF":
            case "FORCE_SIGNOUT_STAFF":
            case "DELETE_STAFF": {
                const targetUserId = String(body?.userId || "").trim();
                if (!targetUserId) {
                    return portalJson({ error: "userId is required." }, { status: 400 }, req);
                }
                const mode =
                    action === "TERMINATE_STAFF"
                        ? "TERMINATE"
                        : action === "SUSPEND_STAFF"
                          ? "SUSPEND"
                          : action === "REINSTATE_STAFF"
                            ? "REINSTATE"
                            : action === "FORCE_SIGNOUT_STAFF"
                              ? "FORCE_SIGNOUT"
                              : "HARD_DELETE";
                const suspendedUntil = body?.suspendedUntilIso ? new Date(body.suspendedUntilIso) : null;
                const res = await executePersonnelLifecycleAction({
                    actor: {
                        userId: auth.context.user.id,
                        name: auth.context.user.name,
                        email: auth.context.user.email,
                        role: auth.context.user.role,
                        permissions: ["FULL_ADMIN"],
                    },
                    targetUserId,
                    groupId: group.id,
                    mode,
                    category: body?.category,
                    reason: body?.reason,
                    suspendedUntil: suspendedUntil && !Number.isNaN(suspendedUntil.getTime()) ? suspendedUntil : null,
                    replacementSubjectTeacherId: body?.replacementSubjectTeacherId,
                    replacementClassTeacherId: body?.replacementClassTeacherId,
                    replacementHodTeacherId: body?.replacementHodTeacherId,
                    handoverNotes: body?.handoverNotes,
                });
                if (!res.ok) {
                    return portalJson({ error: res.error }, { status: res.status }, req);
                }
                return portalJson(
                    {
                        success: true,
                        mode: res.mode,
                        accessStatus: res.accessStatus,
                        message: res.message,
                    },
                    { status: 200 },
                    req
                );
            }

            case "UPDATE_OFFLINE_POLICY": {
                const maxDays = Number(body?.offlineAuthMaxDays);
                if (!(ALLOWED_OFFLINE_AUTH_DAYS as readonly number[]).includes(maxDays)) {
                    return portalJson(
                        { error: "Offline verification limit must be Unlimited (0), 7, 14, or 30 days." },
                        { status: 400 },
                        req
                    );
                }
                await db.$transaction([
                    db.schoolGroup.update({
                        where: { id: group.id },
                        data: { offlineAuthMaxDays: maxDays },
                    }),
                    db.school.updateMany({
                        where: { groupId: group.id, deletedAt: null },
                        data: { offlineAuthMaxDays: maxDays },
                    }),
                ]);
                await recordAuditLog({
                    groupId: group.id,
                    actorUserId: auth.context.user.id,
                    actorName: auth.context.user.name,
                    actorEmail: auth.context.user.email,
                    actorRole: auth.context.user.role,
                    action: "OFFLINE_AUTH_POLICY_UPDATED",
                    resourceType: "SCHOOL_GROUP",
                    resourceId: group.id,
                    ...extractRequestMeta(req),
                    metadata: { offlineAuthMaxDays: maxDays },
                });
                return portalJson({ success: true, offlineAuthMaxDays: maxDays }, { status: 200 }, req);
            }

            default:
                return portalJson({ error: `Unsupported director action: ${action}` }, { status: 400 });
        }
    } catch (error: any) {
        console.error("[portal/director/actions POST] Error:", error);
        return portalJson(
            { error: error?.message || "Director operation failed" },
            { status: 500 }
        );
    }
}
