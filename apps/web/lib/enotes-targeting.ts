/**
 * Shared arm-targeting utilities for E-Notes.
 * An empty `targetArmIds` array means the resource applies to all arms of the class.
 */

export interface ArmOption {
    id: string;
    name: string;
}

export interface TeacherSubjectAssignmentScope {
    subjectId: string;
    classArmId?: string | null;
}

export function normalizeArmIds(rawArmIds: unknown): string[] {
    if (!Array.isArray(rawArmIds)) return [];
    const cleaned = rawArmIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter(Boolean);
    return Array.from(new Set(cleaned));
}

export function buildStudentENoteArmWhere(classArmId?: string | null) {
    const conditions: Record<string, unknown>[] = [
        { targetArmIds: { isEmpty: true } },
        { targetArmIds: { equals: [] } },
    ];
    if (classArmId) {
        conditions.push({ targetArmIds: { has: classArmId } });
    }
    return { OR: conditions };
}

export function isNoteVisibleToArm(
    targetArmIds: string[] | null | undefined,
    armId?: string | null
): boolean {
    if (!targetArmIds || targetArmIds.length === 0) return true;
    if (!armId) return false;
    return targetArmIds.includes(armId);
}

export function isNoteRelevantToTeacher(
    note: { uploaderId: string; subjectId: string; targetArmIds?: string[] | null },
    assignments: TeacherSubjectAssignmentScope[],
    userId: string
): boolean {
    if (note.uploaderId === userId) return true;
    if (!note.targetArmIds || note.targetArmIds.length === 0) return true;

    const matching = assignments.filter((a) => a.subjectId === note.subjectId);
    if (matching.some((a) => !a.classArmId)) return true;

    return matching.some(
        (a) => Boolean(a.classArmId) && note.targetArmIds!.includes(a.classArmId!)
    );
}

export function resolveNoteArmNames(
    targetArmIds: string[] | null | undefined,
    classArms: ArmOption[] = []
): string[] {
    if (!targetArmIds || targetArmIds.length === 0) return [];
    const byId = new Map(classArms.map((a) => [a.id, a.name]));
    return targetArmIds.map((id) => byId.get(id)).filter((name): name is string => Boolean(name));
}

