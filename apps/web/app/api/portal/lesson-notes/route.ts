import { prisma } from "@/lib/db";
import { recordPortalActivity, resolveUniPortClientTelemetry } from "@/lib/activity-tracker";
import { sendLessonNoteStatusEmail } from "@/lib/email";
import { storeFileAsset } from "@/lib/file-asset-storage";
import {
    LESSON_NOTE_STATUS_META,
    normalizeTemplateSections,
} from "@/lib/lesson-notes/constants";
import {
    canUserManageLessonNotesAsAdmin,
    resolveTeacherLessonAccess,
} from "@/lib/lesson-notes/access";
import { buildLessonNoteDocxBuffer } from "@/lib/lesson-notes/export-docx";
import {
    duplicateLessonNote,
    getLessonNoteSingle,
    getLessonNoteWorkspace,
    reviewLessonNote,
    saveLessonNote,
} from "@/lib/lesson-notes/service";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
    return portalOptionsResponse(req);
}

async function notifyWorkflowRecipients(params: {
    schoolId: string;
    subjectId: string;
    teacherId: string;
    weekNumber: number;
    topic: string;
    status: string;
    actorName: string;
    comment?: string | null;
}) {
    try {
        const [school, subject, teacher] = await Promise.all([
            prisma.school.findUnique({
                where: { id: params.schoolId },
                select: { name: true },
            }),
            prisma.subject.findUnique({
                where: { id: params.subjectId },
                select: {
                    name: true,
                    class: { select: { name: true } },
                    department: {
                        select: {
                            hodTeacher: {
                                select: { user: { select: { name: true, email: true } } },
                            },
                        },
                    },
                },
            }),
            prisma.teacherProfile.findUnique({
                where: { id: params.teacherId },
                select: { user: { select: { name: true, email: true } } },
            }),
        ]);

        const recipients: Array<{ email: string; name: string }> = [];
        if (params.status === "SUBMITTED_HOD" && subject?.department?.hodTeacher?.user?.email) {
            recipients.push(subject.department.hodTeacher.user);
        } else if (params.status === "SUBMITTED_ADMIN") {
            const admins = await prisma.user.findMany({
                where: {
                    schoolId: params.schoolId,
                    role: { in: ["ADMIN", "DIRECTOR"] },
                },
                select: { name: true, email: true },
                take: 4,
            });
            for (const a of admins) {
                if (a.email) recipients.push(a);
            }
        } else if (
            (params.status === "RETURNED" || params.status === "APPROVED") &&
            teacher?.user?.email
        ) {
            recipients.push(teacher.user);
        }

        if (recipients.length === 0) return;

        await sendLessonNoteStatusEmail({
            recipients,
            schoolName: school?.name || "SchMgtPortal",
            topic: params.topic,
            subjectName: subject?.name || "Subject",
            className: subject?.class?.name || "Class",
            weekNumber: params.weekNumber,
            statusLabel: LESSON_NOTE_STATUS_META[params.status]?.label || params.status,
            actorName: params.actorName,
            comment: params.comment,
        });
    } catch (err) {
        console.warn("[lesson-notes] Workflow email alert skipped:", err);
    }
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const campusId = searchParams.get("campusId") || undefined;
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
            return portalJson({ error: "No active campus selected" }, { status: 400 }, req);
        }

        if (user.role === "ADMIN" && !canUserManageLessonNotesAsAdmin(user)) {
            return portalJson(
                { error: "Academics & Exams scope is required for Lesson Note Oversight." },
                { status: 403 },
                req
            );
        }

        const weekRaw = searchParams.get("weekNumber");
        const scopeRaw = searchParams.get("scope");
        const scope =
            scopeRaw === "hod_queue" || scopeRaw === "all" ? scopeRaw : "my";

        const workspace = await getLessonNoteWorkspace({
            schoolId,
            user,
            filters: {
                sessionId: searchParams.get("sessionId") || undefined,
                termId: searchParams.get("termId") || undefined,
                classId: searchParams.get("classId") || undefined,
                subjectId: searchParams.get("subjectId") || undefined,
                departmentId: searchParams.get("departmentId") || undefined,
                teacherId: searchParams.get("teacherId") || undefined,
                weekNumber: weekRaw ? Number(weekRaw) : undefined,
                status: searchParams.get("status") || undefined,
                search: searchParams.get("search") || undefined,
                scope,
            },
        });

        return portalJson({ ok: true, ...workspace }, { status: 200 }, req);
    } catch (err: any) {
        console.error("[lesson-notes GET] Error:", err);
        return portalJson(
            { error: err?.message || "Failed to load lesson note workspace" },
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
            return portalJson({ error: "No active campus selected" }, { status: 400 }, req);
        }

        const action = String(body?.action || "").trim().toUpperCase();
        const isAdminOrDir = canUserManageLessonNotesAsAdmin(user);

        if (user.role === "ADMIN" && !isAdminOrDir) {
            return portalJson(
                { error: "Academics & Exams scope is required for Lesson Note management." },
                { status: 403 },
                req
            );
        }

        const telemetry = resolveUniPortClientTelemetry(req);
        void recordPortalActivity({
            userId: user.id,
            schoolId,
            groupId: user.groupId,
            platform: telemetry.platform,
            clientVersion: telemetry.clientVersion,
        });

        if (action === "SAVE_DRAFT" || action === "SUBMIT_NOTE") {
            const result = await saveLessonNote({
                schoolId,
                user,
                payload: {
                    id: body.id,
                    sessionId: body.sessionId,
                    termId: body.termId,
                    classId: body.classId,
                    classArmId: body.classArmId || null,
                    targetArmIds: body.targetArmIds,
                    subjectId: body.subjectId,
                    templateId: body.templateId || null,
                    weekNumber: Number(body.weekNumber || 1),
                    lessonDate: body.lessonDate || null,
                    durationMinutes: Number(body.durationMinutes || 40),
                    periodLabel: body.periodLabel || null,
                    topic: body.topic,
                    subtopic: body.subtopic || null,
                    sectionsContent: body.sectionsContent,
                    submitForReview: action === "SUBMIT_NOTE" || Boolean(body.submitForReview),
                    allowDuplicateWeek: Boolean(body.allowDuplicateWeek),
                    changeNote: body.changeNote,
                    schemeWeekId: body.schemeWeekId || null,
                    deviationReason: body.deviationReason || null,
                },
            });

            if (action === "SUBMIT_NOTE") {
                void notifyWorkflowRecipients({
                    schoolId,
                    subjectId: result.note.subjectId,
                    teacherId: result.note.teacherId,
                    weekNumber: result.note.weekNumber,
                    topic: result.note.topic,
                    status: result.note.status,
                    actorName: user.name,
                });
            }

            return portalJson(
                {
                    ok: true,
                    id: result.note.id,
                    note: result.note,
                    duplicateWarning: result.duplicateWarning,
                },
                { status: 200 },
                req
            );
        }

        if (action === "DUPLICATE_NOTE") {
            const copy = await duplicateLessonNote({
                schoolId,
                user,
                sourceNoteId: String(body.sourceNoteId || body.id || ""),
                overrides: body.overrides || {},
            });
            return portalJson({ ok: true, id: copy.id, note: copy }, { status: 200 }, req);
        }

        if (action === "REVIEW_NOTE") {
            const decision = String(body.decision || "").toUpperCase() as
                | "APPROVE"
                | "RETURN"
                | "REOPEN";
            if (!["APPROVE", "RETURN", "REOPEN"].includes(decision)) {
                return portalJson({ error: "Invalid review decision" }, { status: 400 }, req);
            }
            const updated = await reviewLessonNote({
                schoolId,
                user,
                noteId: String(body.noteId || body.id || ""),
                action: decision,
                comment: body.comment,
                sectionKey: body.sectionKey,
            });

            void notifyWorkflowRecipients({
                schoolId,
                subjectId: updated.subjectId,
                teacherId: updated.teacherId,
                weekNumber: updated.weekNumber,
                topic: updated.topic,
                status: updated.status,
                actorName: user.name,
                comment: body.comment,
            });

            return portalJson({ ok: true, id: updated.id, note: updated }, { status: 200 }, req);
        }

        if (action === "BATCH_APPROVE") {
            const noteIds: string[] = Array.isArray(body.noteIds)
                ? body.noteIds.slice(0, 100).map((x: unknown) => String(x))
                : [];
            let approvedCount = 0;
            const errors: Array<{ id: string; error: string }> = [];
            for (const noteId of noteIds) {
                try {
                    const updated = await reviewLessonNote({
                        schoolId,
                        user,
                        noteId,
                        action: "APPROVE",
                        comment: body.comment,
                    });
                    approvedCount += 1;
                    void notifyWorkflowRecipients({
                        schoolId,
                        subjectId: updated.subjectId,
                        teacherId: updated.teacherId,
                        weekNumber: updated.weekNumber,
                        topic: updated.topic,
                        status: updated.status,
                        actorName: user.name,
                    });
                } catch (err: any) {
                    errors.push({ id: noteId, error: err?.message || "Review failed" });
                }
            }
            return portalJson({ ok: true, approvedCount, errors }, { status: 200 }, req);
        }

        if (action === "PUSH_TO_ENOTES") {
            const noteId = String(body.noteId || body.id || "");
            const note = await getLessonNoteSingle({ schoolId, noteId, user });
            if (!note) {
                return portalJson({ error: "Lesson note not found" }, { status: 404 }, req);
            }
            if (note.status !== "APPROVED" && !isAdminOrDir) {
                return portalJson(
                    { error: "Only approved lesson notes can be published to Student E-Notes." },
                    { status: 400 },
                    req
                );
            }
            const teacherName =
                `${note.teacher.firstName || ""} ${note.teacher.lastName || ""}`.trim() ||
                note.teacher.user.name;

            const docxBuf = await buildLessonNoteDocxBuffer([
                {
                    id: note.id,
                    schoolName: note.school.name,
                    campusName: note.school.campusName,
                    teacherName,
                    subjectName: note.subject.name,
                    departmentName: note.subject.department?.name || null,
                    className: note.class.name,
                    classArmName: note.classArm?.name || null,
                    sessionName: note.session.name,
                    termName: note.term.name,
                    weekNumber: note.weekNumber,
                    lessonDate: note.lessonDate,
                    durationMinutes: note.durationMinutes,
                    periodLabel: note.periodLabel,
                    topic: note.topic,
                    subtopic: note.subtopic,
                    status: note.status,
                    currentVersion: note.currentVersion,
                    approvedAt: note.approvedAt,
                    content: note.content,
                    templateSections: note.templateSections,
                },
            ]);

            const safeTopic = note.topic.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 48) || "Lesson";
            const fileName = `Week_${note.weekNumber}_${safeTopic}.docx`;
            const uploaded = await storeFileAsset({
                buffer: docxBuf,
                fileName,
                mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                schoolFolder: schoolId,
                subFolder: note.subjectId,
                schoolId,
            });

            const eNote = await prisma.eNote.create({
                data: {
                    schoolId,
                    subjectId: note.subjectId,
                    uploaderId: user.id,
                    title: String(body.title || `Week ${note.weekNumber}: ${note.topic}`).trim(),
                    description:
                        String(
                            body.description ||
                                `${note.subtopic ? `${note.subtopic} — ` : ""}Student study handout derived from approved lesson note.`
                        ).trim(),
                    fileName,
                    fileUrl: uploaded.fileUrl,
                    fileSize: docxBuf.byteLength,
                    mimeType:
                        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                    targetArmIds: note.targetArmIds.length > 0 ? note.targetArmIds : note.classArmId ? [note.classArmId] : [],
                },
            });

            return portalJson({ ok: true, eNote }, { status: 200 }, req);
        }

        // ── Admin / Director Management Actions ─────────────────────────────
        if (!isAdminOrDir) {
            return portalJson(
                { error: "Principal / Academics Admin or Director access required." },
                { status: 403 },
                req
            );
        }

        if (action === "SAVE_SETTINGS") {
            const validModes = ["DIRECT_TO_ADMIN", "HOD_THEN_ADMIN", "HOD_FINAL"];
            const approvalMode = validModes.includes(String(body.approvalMode))
                ? (body.approvalMode as "DIRECT_TO_ADMIN" | "HOD_THEN_ADMIN" | "HOD_FINAL")
                : "HOD_THEN_ADMIN";
            const defaultWeeksPerTerm = Math.max(
                4,
                Math.min(20, Math.round(Number(body.defaultWeeksPerTerm) || 12))
            );
            const updated = await prisma.lessonNoteSettings.upsert({
                where: { schoolId },
                update: {
                    approvalMode,
                    defaultWeeksPerTerm,
                    preventDuplicateWeekNote: Boolean(body.preventDuplicateWeekNote),
                    autoLockAfterApproval: body.autoLockAfterApproval !== false,
                    useStructuredPresentationTable: body.useStructuredPresentationTable !== false,
                },
                create: {
                    schoolId,
                    approvalMode,
                    defaultWeeksPerTerm,
                    preventDuplicateWeekNote: Boolean(body.preventDuplicateWeekNote),
                    autoLockAfterApproval: body.autoLockAfterApproval !== false,
                    useStructuredPresentationTable: body.useStructuredPresentationTable !== false,
                },
            });
            return portalJson({ ok: true, settings: updated }, { status: 200 }, req);
        }

        if (action === "SAVE_DEPARTMENT") {
            const name = String(body.name || "").trim();
            if (!name) {
                return portalJson({ error: "Department name is required" }, { status: 400 }, req);
            }
            const hodTeacherId = body.hodTeacherId ? String(body.hodTeacherId).trim() : null;
            if (hodTeacherId) {
                const validTeacher = await prisma.teacherProfile.findFirst({
                    where: { id: hodTeacherId, schoolId },
                    select: { id: true },
                });
                if (!validTeacher) {
                    return portalJson({ error: "Selected HOD does not belong to this school" }, { status: 400 }, req);
                }
            }

            const subjectIds: string[] = Array.isArray(body.subjectIds)
                ? body.subjectIds.map((x: unknown) => String(x)).filter(Boolean)
                : [];

            const dept = await prisma.$transaction(async (tx) => {
                let row;
                if (body.id) {
                    const existing = await tx.academicDepartment.findFirst({
                        where: { id: String(body.id), schoolId },
                        select: { id: true },
                    });
                    if (!existing) throw new Error("Department not found");
                    row = await tx.academicDepartment.update({
                        where: { id: existing.id },
                        data: { name, hodTeacherId },
                    });
                } else {
                    row = await tx.academicDepartment.create({
                        data: { schoolId, name, hodTeacherId },
                    });
                }

                await tx.subject.updateMany({
                    where: { schoolId, departmentId: row.id },
                    data: { departmentId: null },
                });
                if (subjectIds.length > 0) {
                    await tx.subject.updateMany({
                        where: { schoolId, id: { in: subjectIds } },
                        data: { departmentId: row.id },
                    });
                }
                return row;
            });

            return portalJson({ ok: true, id: dept.id, department: dept }, { status: 200 }, req);
        }

        if (action === "DELETE_DEPARTMENT") {
            const deptId = String(body.id || body.departmentId || "").trim();
            if (!deptId) {
                return portalJson({ error: "Department ID is required" }, { status: 400 }, req);
            }
            const existing = await prisma.academicDepartment.findFirst({
                where: { id: deptId, schoolId },
                select: { id: true },
            });
            if (!existing) {
                return portalJson({ error: "Department not found" }, { status: 404 }, req);
            }
            await prisma.academicDepartment.delete({ where: { id: existing.id } });
            return portalJson({ ok: true }, { status: 200 }, req);
        }

        if (action === "SAVE_TEMPLATE") {
            const name = String(body.name || "").trim();
            if (!name) {
                return portalJson({ error: "Template name is required" }, { status: 400 }, req);
            }
            const sections = normalizeTemplateSections(body.sections);
            const departmentId = body.departmentId ? String(body.departmentId).trim() : null;
            if (departmentId) {
                const validDept = await prisma.academicDepartment.findFirst({
                    where: { id: departmentId, schoolId },
                    select: { id: true },
                });
                if (!validDept) {
                    return portalJson({ error: "Department not found" }, { status: 400 }, req);
                }
            }
            const isDefault = Boolean(body.isDefault);

            const tpl = await prisma.$transaction(async (tx) => {
                if (isDefault) {
                    await tx.lessonNoteTemplate.updateMany({
                        where: { schoolId, departmentId },
                        data: { isDefault: false },
                    });
                }
                if (body.id) {
                    const existing = await tx.lessonNoteTemplate.findFirst({
                        where: { id: String(body.id), schoolId },
                        select: { id: true },
                    });
                    if (!existing) throw new Error("Template not found");
                    return tx.lessonNoteTemplate.update({
                        where: { id: existing.id },
                        data: {
                            name,
                            description: body.description ? String(body.description).trim() : null,
                            departmentId,
                            isDefault,
                            sectionsJson: sections as unknown as object,
                        },
                    });
                }
                return tx.lessonNoteTemplate.create({
                    data: {
                        schoolId,
                        name,
                        description: body.description ? String(body.description).trim() : null,
                        departmentId,
                        isDefault,
                        sectionsJson: sections as unknown as object,
                        createdById: user.id,
                    },
                });
            });

            return portalJson({ ok: true, id: tpl.id, template: tpl }, { status: 200 }, req);
        }

        if (action === "DELETE_TEMPLATE") {
            const tplId = String(body.id || body.templateId || "").trim();
            const existing = await prisma.lessonNoteTemplate.findFirst({
                where: { id: tplId, schoolId },
            });
            if (!existing) {
                return portalJson({ error: "Template not found" }, { status: 404 }, req);
            }
            if (existing.isDefault) {
                return portalJson(
                    { error: "Cannot delete the default template. Set another template as default first." },
                    { status: 400 },
                    req
                );
            }
            await prisma.lessonNoteTemplate.delete({ where: { id: existing.id } });
            return portalJson({ ok: true }, { status: 200 }, req);
        }

        return portalJson({ error: `Unsupported action: ${action}` }, { status: 400 }, req);
    } catch (err: any) {
        console.error("[lesson-notes POST] Error:", err);
        return portalJson(
            { error: err?.message || "Failed to process lesson note action" },
            { status: 400 },
            req
        );
    }
}

