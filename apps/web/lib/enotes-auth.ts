import { prisma } from "@/lib/db";
import { normalizeArmIds } from "@/lib/enotes-targeting";

export interface ValidateENoteUploadParams {
    role: string;
    userId: string;
    schoolId: string;
    subjectId: string;
    rawTargetArmIds?: unknown;
}

export type ValidateENoteUploadResult =
    | { ok: false; status: number; error: string }
    | { ok: true; subject: any; resolvedArmIds: string[] };

/**
 * Validates that the caller can upload e-notes to the given subject and
 * optional set of class arms, resolving the final `targetArmIds` to persist.
 */
export async function validateENoteUploadTarget({
    role,
    userId,
    schoolId,
    subjectId,
    rawTargetArmIds,
}: ValidateENoteUploadParams): Promise<ValidateENoteUploadResult> {
    const subject = await (prisma as any).subject.findFirst({
        where: { id: subjectId, class: { schoolId } },
        include: {
            class: {
                select: {
                    id: true,
                    schoolId: true,
                    arms: { select: { id: true } },
                },
            },
        },
    });

    if (!subject) {
        return { ok: false, status: 404, error: "Subject not found" };
    }

    const requestedArmIds = normalizeArmIds(rawTargetArmIds);
    const validClassArmIds = new Set<string>(
        (subject.class?.arms || []).map((a: any) => a.id)
    );

    if (requestedArmIds.some((id) => !validClassArmIds.has(id))) {
        return {
            ok: false,
            status: 400,
            error: "One or more selected arms do not belong to the selected class.",
        };
    }

    if (subject.classArmId && requestedArmIds.some((id) => id !== subject.classArmId)) {
        return {
            ok: false,
            status: 400,
            error: "Selected arm does not match this arm-specific subject.",
        };
    }

    let resolvedArmIds = requestedArmIds;

    if (role === "TEACHER") {
        const teacherProfile = await (prisma as any).teacherProfile.findUnique({
            where: { userId },
            select: { id: true },
        });
        if (!teacherProfile) {
            return { ok: false, status: 403, error: "Teacher profile not found" };
        }

        const assignments = await (prisma as any).teacherSubject.findMany({
            where: { teacherId: teacherProfile.id, subjectId },
            select: { classArmId: true },
        });
        if (assignments.length === 0) {
            return {
                ok: false,
                status: 403,
                error: "You are not assigned to this subject",
            };
        }

        const hasWholeClassAccess = assignments.some((a: any) => !a.classArmId);
        const assignedArmIds = Array.from(
            new Set<string>(
                assignments
                    .map((a: any) => a.classArmId)
                    .filter((id: unknown): id is string => typeof id === "string" && id.length > 0)
            )
        );

        if (!hasWholeClassAccess) {
            if (requestedArmIds.length > 0) {
                if (requestedArmIds.some((id) => !assignedArmIds.includes(id))) {
                    return {
                        ok: false,
                        status: 403,
                        error: "You are not assigned to all selected arms.",
                    };
                }
            } else if (
                validClassArmIds.size > 0 &&
                assignedArmIds.length < validClassArmIds.size
            ) {
                resolvedArmIds = assignedArmIds;
            }
        }
    }

    if (
        subject.classArmId &&
        resolvedArmIds.length === 0 &&
        validClassArmIds.has(subject.classArmId)
    ) {
        resolvedArmIds = [subject.classArmId];
    }

    return { ok: true, subject, resolvedArmIds };
}

