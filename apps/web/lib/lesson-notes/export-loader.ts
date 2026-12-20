import { prisma } from "@/lib/db";
import { fetchSchoolBroadsheetBranding } from "@/lib/broadsheet-branding";
import { SchoolBroadsheetBranding } from "@/lib/portal-broadsheet";
import {
    canUserManageLessonNotesAsAdmin,
    resolveTeacherLessonAccess,
} from "./access";
import { normalizeTemplateSections } from "./constants";
import { LessonNoteDocxItem } from "./export-docx";
import { sanitizeLessonNoteContent } from "./workflow";

export async function loadAuthorizedLessonNotesForExport(params: {
    schoolId: string;
    user: {
        id: string;
        role: string;
        adminPermissionScope?: string | null;
        adminPermissions?: string[] | null;
    };
    noteId?: string | null;
    noteIds?: string[];
    filters?: {
        sessionId?: string | null;
        termId?: string | null;
        classId?: string | null;
        subjectId?: string | null;
        teacherId?: string | null;
        status?: string | null;
    };
}): Promise<{
    branding: SchoolBroadsheetBranding;
    items: LessonNoteDocxItem[];
}> {
    const { schoolId, user, noteId, noteIds, filters = {} } = params;
    const isAdminOrDir = canUserManageLessonNotesAsAdmin(user);
    const teacherAccess =
        user.role === "TEACHER"
            ? await resolveTeacherLessonAccess(schoolId, user.id)
            : null;

    if (!isAdminOrDir && !teacherAccess) {
        throw new Error("Unauthorized to export lesson notes.");
    }

    const where: Record<string, any> = { schoolId };
    if (noteId) {
        where.id = noteId;
    } else if (Array.isArray(noteIds) && noteIds.length > 0) {
        where.id = { in: noteIds.slice(0, 60) };
    } else {
        if (filters.sessionId) where.sessionId = filters.sessionId;
        if (filters.termId) where.termId = filters.termId;
        if (filters.classId) where.classId = filters.classId;
        if (filters.subjectId) where.subjectId = filters.subjectId;
        if (filters.teacherId) where.teacherId = filters.teacherId;
        if (filters.status && filters.status !== "ALL") where.status = filters.status;
    }

    if (!isAdminOrDir && teacherAccess) {
        if (teacherAccess.hodDepartmentIds.size > 0) {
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
    }

    const [branding, rows, defaultTpl] = await Promise.all([
        fetchSchoolBroadsheetBranding(schoolId, true),
        prisma.lessonNote.findMany({
            where,
            include: {
                teacher: { include: { user: { select: { name: true } } } },
                subject: {
                    select: {
                        name: true,
                        department: { select: { name: true } },
                    },
                },
                class: { select: { name: true } },
                classArm: { select: { name: true } },
                session: { select: { name: true } },
                term: { select: { name: true } },
                template: { select: { sectionsJson: true } },
            },
            orderBy: [{ weekNumber: "asc" }, { updatedAt: "desc" }],
            take: 60,
        }),
        prisma.lessonNoteTemplate.findFirst({
            where: { schoolId, isDefault: true },
            select: { sectionsJson: true },
        }),
    ]);

    const items: LessonNoteDocxItem[] = rows.map((row) => ({
        id: row.id,
        schoolName: branding.schoolName,
        campusName: branding.campusName,
        schoolAddress: branding.address,
        teacherName:
            `${row.teacher.firstName || ""} ${row.teacher.lastName || ""}`.trim() ||
            row.teacher.user.name,
        subjectName: row.subject.name,
        departmentName: row.subject.department?.name || null,
        className: row.class.name,
        classArmName: row.classArm?.name || null,
        sessionName: row.session.name,
        termName: row.term.name,
        weekNumber: row.weekNumber,
        lessonDate: row.lessonDate,
        durationMinutes: row.durationMinutes,
        periodLabel: row.periodLabel,
        topic: row.topic,
        subtopic: row.subtopic,
        status: row.status,
        currentVersion: row.currentVersion,
        approvedAt: row.approvedAt,
        content: sanitizeLessonNoteContent(row.sectionsContent),
        templateSections: normalizeTemplateSections(
            row.template?.sectionsJson || defaultTpl?.sectionsJson
        ),
    }));

    return { branding, items };
}

