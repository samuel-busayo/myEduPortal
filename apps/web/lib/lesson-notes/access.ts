import { prisma } from "@/lib/db";
import { hasAnyAdminScope } from "@/lib/admin-rbac";
import {
    computeNextWorkflowStatus,
    resolveSubmitTargetStatus,
    sanitizeLessonNoteContent,
    sanitizePresentationRows,
    validateRequiredSectionsForSubmission,
} from "./workflow";

export {
    computeNextWorkflowStatus,
    resolveSubmitTargetStatus,
    sanitizeLessonNoteContent,
    sanitizePresentationRows,
    validateRequiredSectionsForSubmission,
};

export interface ResolvedTeacherLessonAccess {
    teacherId: string;
    teacherName: string;
    email: string;
    assignedSubjectIds: Set<string>;
    classTeacherClassIds: Set<string>;
    classTeacherArmByClassId: Map<string, string | null>;
    hodDepartments: Array<{
        id: string;
        name: string;
        subjectIds: string[];
    }>;
    hodDepartmentIds: Set<string>;
    hodSubjectIds: Set<string>;
}

export async function resolveTeacherLessonAccess(
    schoolId: string,
    userId: string
): Promise<ResolvedTeacherLessonAccess | null> {
    const teacher = await prisma.teacherProfile.findFirst({
        where: { schoolId, userId },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            user: { select: { name: true, email: true } },
            subjectAssignments: { select: { subjectId: true } },
            classTeacherRoles: { select: { classId: true, classArmId: true } },
            hodDepartments: {
                where: { schoolId },
                select: {
                    id: true,
                    name: true,
                    subjects: { select: { id: true } },
                },
            },
        },
    });
    if (!teacher) return null;

    const assignedSubjectIds = new Set(teacher.subjectAssignments.map((s) => s.subjectId));
    const classTeacherClassIds = new Set(teacher.classTeacherRoles.map((c) => c.classId));
    const classTeacherArmByClassId = new Map<string, string | null>();
    for (const ct of teacher.classTeacherRoles) {
        if (!classTeacherArmByClassId.has(ct.classId)) {
            classTeacherArmByClassId.set(ct.classId, ct.classArmId || null);
        }
    }

    const hodDepartments = teacher.hodDepartments.map((d) => ({
        id: d.id,
        name: d.name,
        subjectIds: d.subjects.map((s) => s.id),
    }));
    const hodDepartmentIds = new Set(hodDepartments.map((d) => d.id));
    const hodSubjectIds = new Set(hodDepartments.flatMap((d) => d.subjectIds));

    return {
        teacherId: teacher.id,
        teacherName:
            `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim() ||
            teacher.user.name,
        email: teacher.user.email,
        assignedSubjectIds,
        classTeacherClassIds,
        classTeacherArmByClassId,
        hodDepartments,
        hodDepartmentIds,
        hodSubjectIds,
    };
}

export function canUserManageLessonNotesAsAdmin(user: {
    role?: string | null;
    adminPermissionScope?: string | null;
    adminPermissions?: string[] | null;
}): boolean {
    const role = String(user?.role || "").toUpperCase();
    if (role === "DIRECTOR" || role === "SUPERADMIN") return true;
    if (role !== "ADMIN") return false;
    return hasAnyAdminScope(user, ["ACADEMICS_EXAMS"]);
}

export function isTeacherAssignedToSubject(
    access: ResolvedTeacherLessonAccess,
    subject: { id: string; classId: string; classArmId: string | null }
): boolean {
    if (access.assignedSubjectIds.has(subject.id)) return true;
    if (!access.classTeacherClassIds.has(subject.classId)) return false;
    const armLimit = access.classTeacherArmByClassId.get(subject.classId);
    return !armLimit || !subject.classArmId || armLimit === subject.classArmId;
}
