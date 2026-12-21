import { getServerSession } from "next-auth/next";
import { hasAnyAdminScope, normalizeAdminPermissions } from "@/lib/admin-rbac";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assertActiveServerUserSession } from "@/lib/server-session";

type AuthorizedCaller = {
    userId: string;
    role: "TEACHER" | "ADMIN" | "DIRECTOR" | "SUPERADMIN";
    allowedSchoolIds: string[] | null; // null only for SUPERADMIN
};

async function resolveCaller(): Promise<AuthorizedCaller> {
    const session = await getServerSession(authOptions);
    const user = session?.user as
        | { id?: string; role?: string; schoolId?: string | null; groupId?: string | null; tv?: number }
        | undefined;

    if (!user?.id || !user.role) {
        throw new Error("Unauthorized");
    }

    const role = user.role.toUpperCase();
    if (!["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"].includes(role)) {
        throw new Error("Forbidden");
    }

    if (role !== "SUPERADMIN") {
        await assertActiveServerUserSession(user.id, user.tv);
    }

    if (role === "SUPERADMIN") {
        return { userId: user.id, role: "SUPERADMIN", allowedSchoolIds: null };
    }

    if (role === "DIRECTOR") {
        const dp = await prisma.directorProfile.findUnique({
            where: { userId: user.id },
            select: { groupId: true },
        });
        if (!dp?.groupId) throw new Error("Director institution scope missing");
        const campuses = await prisma.school.findMany({
            where: { groupId: dp.groupId, deletedAt: null },
            select: { id: true },
        });
        return {
            userId: user.id,
            role: "DIRECTOR",
            allowedSchoolIds: campuses.map((c) => c.id),
        };
    }

    if (!user.schoolId) {
        throw new Error("No school workspace bound to account");
    }
    if (role === "ADMIN") {
        const adminProfile = await prisma.adminProfile.findUnique({
            where: { userId: user.id },
            select: { isApproved: true, permissionScope: true, permissions: true },
        });
        if (adminProfile && adminProfile.isApproved === false) {
            throw new Error("Administrator account awaits Director approval");
        }
        const perms = normalizeAdminPermissions(
            adminProfile?.permissions,
            adminProfile?.permissionScope
        );
        if (
            !hasAnyAdminScope(
                {
                    role: "ADMIN",
                    adminPermissionScope: adminProfile?.permissionScope || "FULL_ADMIN",
                    adminPermissions: perms,
                },
                ["ACADEMICS_EXAMS"]
            )
        ) {
            throw new Error("Forbidden: Academics & Exams capability required to access score actions");
        }
    }
    return {
        userId: user.id,
        role: role as "TEACHER" | "ADMIN",
        allowedSchoolIds: [user.schoolId],
    };
}

function assertSchoolAllowed(allowed: string[] | null, targetSchoolId: string) {
    if (allowed !== null && !allowed.includes(targetSchoolId)) {
        throw new Error("Forbidden: target record belongs to another school");
    }
}

export async function authorizeScoreMutation(params: {
    subjectId: string;
    studentIds?: string[];
    sessionId?: string;
    termId?: string;
    mockId?: string;
    classId?: string;
    classArmId?: string | null;
    schoolId?: string;
}): Promise<{ schoolId: string; teacherProfileId: string | null; userId: string; role: string }> {
    const caller = await resolveCaller();

    const subject = await prisma.subject.findUnique({
        where: { id: params.subjectId },
        select: {
            id: true,
            classId: true,
            classArmId: true,
            class: { select: { schoolId: true } },
        },
    });
    if (!subject) {
        throw new Error("Subject not found");
    }

    const schoolId = subject.class.schoolId;
    assertSchoolAllowed(caller.allowedSchoolIds, schoolId);
    if (params.schoolId && params.schoolId !== schoolId) {
        throw new Error("Forbidden: schoolId mismatch");
    }
    if (params.classId && params.classId !== subject.classId) {
        throw new Error("Forbidden: classId mismatch");
    }

    if (params.sessionId) {
        const academicSession = await prisma.academicSession.findFirst({
            where: { id: params.sessionId, schoolId },
            select: { id: true },
        });
        if (!academicSession) throw new Error("Academic session not found in school");
    }

    if (params.termId) {
        const term = await prisma.academicTerm.findFirst({
            where: { id: params.termId, schoolId },
            select: { id: true },
        });
        if (!term) throw new Error("Academic term not found in school");
    }

    if (params.mockId) {
        const mock = await prisma.mockExam.findFirst({
            where: { id: params.mockId, schoolId },
            select: { id: true },
        });
        if (!mock) throw new Error("Mock exam not found in school");
    }

    if (params.studentIds && params.studentIds.length > 0) {
        const uniqueIds = Array.from(new Set(params.studentIds));
        const validCount = await prisma.studentProfile.count({
            where: { id: { in: uniqueIds }, schoolId },
        });
        if (validCount !== uniqueIds.length) {
            throw new Error("Forbidden: one or more students do not belong to this school");
        }
    }

    if (caller.role !== "TEACHER") {
        return { schoolId, teacherProfileId: null, userId: caller.userId, role: caller.role };
    }

    const teacher = await prisma.teacherProfile.findFirst({
        where: { userId: caller.userId, user: { schoolId } },
        select: { id: true },
    });
    if (!teacher) {
        throw new Error("Teacher profile not found");
    }

    const subjectAssignment = await prisma.teacherSubject.findFirst({
        where: {
            teacherId: teacher.id,
            subjectId: subject.id,
            ...(params.classArmId !== undefined && params.classArmId !== null
                ? { OR: [{ classArmId: params.classArmId }, { classArmId: null }] }
                : {}),
        },
        select: { id: true },
    });
    if (subjectAssignment) {
        return { schoolId, teacherProfileId: teacher.id, userId: caller.userId, role: caller.role };
    }

    const classTeacher = await prisma.classTeacher.findFirst({
        where: { teacherId: teacher.id, classId: subject.classId },
        select: { id: true, classArmId: true },
    });
    if (
        classTeacher &&
        (!classTeacher.classArmId ||
            !subject.classArmId ||
            classTeacher.classArmId === subject.classArmId)
    ) {
        return { schoolId, teacherProfileId: teacher.id, userId: caller.userId, role: caller.role };
    }

    throw new Error("Forbidden: you are not assigned to teach this subject or class");
}

export async function authorizeScoreReviewMutation(
    kind: "SCORE" | "MOCK",
    submissionId: string
): Promise<{ schoolId: string; userId: string; role: string }> {
    const caller = await resolveCaller();
    if (caller.role === "TEACHER") {
        throw new Error("Forbidden: only administrators or directors can review score submissions");
    }

    const submission =
        kind === "SCORE"
            ? await prisma.scoreSubmission.findUnique({
                  where: { id: submissionId },
                  select: { schoolId: true },
              })
            : await prisma.mockSubmission.findUnique({
                  where: { id: submissionId },
                  select: { schoolId: true },
              });

    if (!submission) {
        throw new Error("Submission not found");
    }

    assertSchoolAllowed(caller.allowedSchoolIds, submission.schoolId);
    return { schoolId: submission.schoolId, userId: caller.userId, role: caller.role };
}

