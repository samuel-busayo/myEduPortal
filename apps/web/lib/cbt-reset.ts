import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type BulkResetMode = "SELECTED" | "ALL" | "ARM";

export interface ResetExamSubmissionsInput {
    examId: string;
    schoolId: string;
    user: { id: string; role: string };
    mode: BulkResetMode;
    submissionIds?: string[];
    classArmId?: string | null;
}

export type ResetExamSubmissionsResult =
    | { ok: false; status: number; error: string }
    | { ok: true; resetCount: number; deletedIds: string[]; examId: string };

/**
 * Atomically resets multiple or all candidate attempts for an assessment (CBT, CBP, or CBE;
 * Assignment or Test/Exam). Cascades ExamAnswer deletions and enforces Teacher arm scoping.
 */
export async function resetExamSubmissionsBulk(
    input: ResetExamSubmissionsInput
): Promise<ResetExamSubmissionsResult> {
    const cleanExamId = String(input.examId || "").trim();
    if (!cleanExamId) {
        return { ok: false, status: 400, error: "Assessment ID is required." };
    }

    const exam = await prisma.exam.findFirst({
        where: { id: cleanExamId, schoolId: input.schoolId },
        select: {
            id: true,
            title: true,
            subjectId: true,
            classId: true,
            createdBy: true,
        },
    });
    if (!exam) {
        return { ok: false, status: 404, error: "Assessment not found." };
    }

    let restrictedArmIds: string[] | null = null;
    if (input.user.role === "TEACHER") {
        const assignments = await prisma.teacherSubject.findMany({
            where: {
                teacher: { userId: input.user.id },
                subjectId: exam.subjectId,
                classId: exam.classId,
            },
            select: { classArmId: true },
        });
        if (assignments.length === 0 && exam.createdBy !== input.user.id) {
            return {
                ok: false,
                status: 403,
                error: "You are not assigned to this assessment's subject and class.",
            };
        }

        const hasFullClassAccess =
            exam.createdBy === input.user.id ||
            assignments.some((a) => !a.classArmId);
        if (!hasFullClassAccess) {
            restrictedArmIds = assignments
                .map((a) => a.classArmId)
                .filter((id): id is string => Boolean(id));
            if (restrictedArmIds.length === 0) {
                return {
                    ok: false,
                    status: 403,
                    error: "No assigned class arm found for this assessment.",
                };
            }
        }
    }

    const submissionWhere: Prisma.ExamSubmissionWhereInput = {
        examId: exam.id,
        schoolId: input.schoolId,
    };

    const studentFilters: Prisma.StudentProfileWhereInput[] = [];
    if (restrictedArmIds) {
        studentFilters.push({ classArmId: { in: restrictedArmIds } });
    }

    if (input.mode === "SELECTED") {
        const cleanIds = Array.from(
            new Set(
                (Array.isArray(input.submissionIds) ? input.submissionIds : [])
                    .map((id) => String(id || "").trim())
                    .filter(Boolean)
            )
        );
        if (cleanIds.length === 0) {
            return {
                ok: false,
                status: 400,
                error: "Select at least one student attempt to reset.",
            };
        }
        submissionWhere.id = { in: cleanIds };
    } else if (input.mode === "ARM") {
        const rawArm = String(input.classArmId || "").trim();
        if (!rawArm) {
            return {
                ok: false,
                status: 400,
                error: "Class arm filter is required for arm-scoped reset.",
            };
        }
        if (rawArm === "__UNASSIGNED__") {
            studentFilters.push({ classArmId: null });
        } else {
            studentFilters.push({ classArmId: rawArm });
        }
    }

    if (studentFilters.length === 1) {
        submissionWhere.student = studentFilters[0];
    } else if (studentFilters.length > 1) {
        submissionWhere.student = { AND: studentFilters };
    }

    const deletedIds = await prisma.$transaction(async (tx) => {
        const targets = await tx.examSubmission.findMany({
            where: submissionWhere,
            select: { id: true },
        });
        const ids = targets.map((t) => t.id);
        if (ids.length === 0) return [];

        await tx.examSubmission.deleteMany({
            where: { id: { in: ids } },
        });
        return ids;
    });

    return {
        ok: true,
        resetCount: deletedIds.length,
        deletedIds,
        examId: exam.id,
    };
}
