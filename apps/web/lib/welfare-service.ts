import { prisma, withTenantRls } from "@/lib/db";
import { hasAnyAdminScope, normalizeAdminPermissions } from "@/lib/admin-rbac";
import { recordAuditLog } from "@/lib/audit-log";
import { decryptWelfareText, encryptWelfareText } from "@/lib/welfare-crypto";

export interface WelfareActor {
    userId: string;
    name: string;
    role: string;
    schoolId: string | null;
    groupId: string | null;
    parentProfileId?: string | null;
    adminPermissionScope?: string | null;
    adminPermissions?: string[] | null;
    ipAddress?: string | null;
    userAgent?: string | null;
}

export interface SerializedHealthRecord {
    id: string;
    studentId: string;
    bloodGroup: string | null;
    genotype: string | null;
    allergies: string | null;
    medicalConditions: string | null;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
    emergencyInstructions: string | null;
    shareAllergyBannerWithClassTeacher: boolean;
    hasAllergyFlag: boolean;
    restrictedByPolicy?: boolean;
    updatedAt: string;
}

export interface SerializedDisciplinaryNote {
    id: string;
    studentId: string;
    category: string;
    severity: string;
    title: string;
    summary: string;
    actionTaken: string | null;
    visibleToParent: boolean;
    visibleToClassTeacher: boolean;
    recordedByName: string;
    incidentDate: string;
    createdAt: string;
}

export interface StudentWelfarePayload {
    studentId: string;
    studentName: string;
    admissionNumber: string;
    permissions: {
        canViewHealth: boolean;
        canEditHealth: boolean;
        canViewDiscipline: boolean;
        canEditDiscipline: boolean;
        audience: "MANAGEMENT" | "CLASS_TEACHER" | "PARENT";
    };
    healthRecord: SerializedHealthRecord | null;
    disciplinaryNotes: SerializedDisciplinaryNote[];
}

export type WelfareServiceResult<T> =
    | { ok: true; data: T }
    | { ok: false; status: 400 | 403 | 404; error: string };

const VALID_CATEGORIES = new Set([
    "ATTENDANCE",
    "BEHAVIOUR",
    "ACADEMIC_INTEGRITY",
    "COMMENDATION",
    "OTHER",
]);
const VALID_SEVERITIES = new Set(["LOW", "MODERATE", "HIGH", "CRITICAL"]);

async function resolveWelfareTarget(
    actor: WelfareActor,
    studentId: string
): Promise<
    | { ok: false; status: 400 | 403 | 404; error: string }
    | {
          ok: true;
          student: {
              id: string;
              schoolId: string;
              firstName: string;
              lastName: string;
              admissionNumber: string;
              classId: string;
              classArmId: string | null;
              parentId: string | null;
          };
          audience: "MANAGEMENT" | "CLASS_TEACHER" | "PARENT";
          canEdit: boolean;
      }
> {
    const cleanStudentId = String(studentId || "").trim();
    if (!cleanStudentId) {
        return { ok: false, status: 400, error: "studentId is required." };
    }

    const role = String(actor.role || "").toUpperCase();

    if (role === "ADMIN") {
        let perms = actor.adminPermissions;
        let scope = actor.adminPermissionScope;
        if (!perms || perms.length === 0) {
            const adminProfile = await prisma.adminProfile.findUnique({
                where: { userId: actor.userId },
                select: { permissionScope: true, permissions: true, isApproved: true },
            });
            if (adminProfile && adminProfile.isApproved === false) {
                return { ok: false, status: 403, error: "Administrator approval required." };
            }
            scope = adminProfile?.permissionScope || "FULL_ADMIN";
            perms = normalizeAdminPermissions(adminProfile?.permissions, scope);
        }

        if (
            !hasAnyAdminScope(
                { role: "ADMIN", adminPermissionScope: scope, adminPermissions: perms },
                ["WELFARE_HEALTH"]
            )
        ) {
            return {
                ok: false,
                status: 403,
                error: "Forbidden: Student Health & Conduct capability scope (WELFARE_HEALTH) is required.",
            };
        }
    } else if (!["DIRECTOR", "SUPERADMIN", "TEACHER", "PARENT"].includes(role)) {
        return {
            ok: false,
            status: 403,
            error: "Forbidden: Unauthorized role for student welfare records.",
        };
    }

    const student = await prisma.studentProfile.findUnique({
        where: { id: cleanStudentId },
        select: {
            id: true,
            schoolId: true,
            firstName: true,
            lastName: true,
            admissionNumber: true,
            classId: true,
            classArmId: true,
            parentId: true,
            school: { select: { groupId: true, deletedAt: true } },
        },
    });

    if (!student || student.school.deletedAt !== null) {
        return { ok: false, status: 404, error: "Student profile not found." };
    }

    if (role === "SUPERADMIN") {
        return { ok: true, student, audience: "MANAGEMENT", canEdit: true };
    }

    if (role === "DIRECTOR") {
        if (!actor.groupId || student.school.groupId !== actor.groupId) {
            return {
                ok: false,
                status: 403,
                error: "Forbidden: Student belongs to another institution.",
            };
        }
        return { ok: true, student, audience: "MANAGEMENT", canEdit: true };
    }

    if (role === "ADMIN") {
        if (!actor.schoolId || student.schoolId !== actor.schoolId) {
            return {
                ok: false,
                status: 403,
                error: "Forbidden: Student belongs to another campus.",
            };
        }
        return { ok: true, student, audience: "MANAGEMENT", canEdit: true };
    }

    if (role === "TEACHER") {
        if (!actor.schoolId || student.schoolId !== actor.schoolId) {
            return { ok: false, status: 403, error: "Forbidden: Cross-campus access denied." };
        }
        const ct = await prisma.classTeacher.findFirst({
            where: {
                schoolId: student.schoolId,
                classId: student.classId,
                teacher: { userId: actor.userId },
                OR: [
                    { classArmId: null },
                    ...(student.classArmId ? [{ classArmId: student.classArmId }] : []),
                ],
            },
            select: { id: true },
        });
        if (!ct) {
            return {
                ok: false,
                status: 403,
                error: "Forbidden: Only the assigned Class Teacher may view ward allergy/conduct banners.",
            };
        }
        return { ok: true, student, audience: "CLASS_TEACHER", canEdit: false };
    }

    // PARENT role: must be linked guardian of this student
    const parentProfileId =
        actor.parentProfileId ||
        (
            await prisma.parentProfile.findUnique({
                where: { userId: actor.userId },
                select: { id: true },
            })
        )?.id;

    if (!parentProfileId || student.parentId !== parentProfileId) {
        return {
            ok: false,
            status: 403,
            error: "Forbidden: Student is not linked to your parent profile.",
        };
    }
    return { ok: true, student, audience: "PARENT", canEdit: false };
}

export async function getAuthorizedStudentWelfare(
    actor: WelfareActor,
    studentId: string
): Promise<WelfareServiceResult<StudentWelfarePayload>> {
    const target = await resolveWelfareTarget(actor, studentId);
    if (!target.ok) return target;

    const { student, audience, canEdit } = target;

    const { health, notes } = await withTenantRls(student.schoolId, async (tx) => {
        const [healthRow, noteRows] = await Promise.all([
            tx.studentHealthRecord.findUnique({
                where: { studentId: student.id },
            }),
            tx.studentDisciplinaryNote.findMany({
                where: {
                    studentId: student.id,
                    schoolId: student.schoolId,
                    ...(audience === "CLASS_TEACHER" ? { visibleToClassTeacher: true } : {}),
                    ...(audience === "PARENT" ? { visibleToParent: true } : {}),
                },
                orderBy: [{ incidentDate: "desc" }, { createdAt: "desc" }],
            }),
        ]);
        return { health: healthRow, notes: noteRows };
    });

    let serializedHealth: SerializedHealthRecord | null = null;
    if (health) {
        if (audience === "CLASS_TEACHER" && !health.shareAllergyBannerWithClassTeacher) {
            serializedHealth = {
                id: health.id,
                studentId: health.studentId,
                bloodGroup: null,
                genotype: null,
                allergies: null,
                medicalConditions: null,
                emergencyContactName: null,
                emergencyContactPhone: null,
                emergencyInstructions: null,
                shareAllergyBannerWithClassTeacher: false,
                hasAllergyFlag: health.hasAllergyFlag,
                restrictedByPolicy: true,
                updatedAt: health.updatedAt.toISOString(),
            };
        } else {
            serializedHealth = {
                id: health.id,
                studentId: health.studentId,
                bloodGroup: health.bloodGroup,
                genotype: health.genotype,
                allergies: decryptWelfareText(health.allergiesEncrypted),
                // Chronic conditions reserved strictly for MANAGEMENT and PARENT
                medicalConditions:
                    audience === "CLASS_TEACHER"
                        ? null
                        : decryptWelfareText(health.medicalConditionsEncrypted),
                emergencyContactName: health.emergencyContactName,
                emergencyContactPhone: health.emergencyContactPhone,
                emergencyInstructions: decryptWelfareText(health.emergencyInstructionsEncrypted),
                shareAllergyBannerWithClassTeacher: health.shareAllergyBannerWithClassTeacher,
                hasAllergyFlag: health.hasAllergyFlag,
                updatedAt: health.updatedAt.toISOString(),
            };
        }
    }

    const serializedNotes: SerializedDisciplinaryNote[] = notes.map((n) => ({
        id: n.id,
        studentId: n.studentId,
        category: n.category,
        severity: n.severity,
        title: n.title,
        summary: decryptWelfareText(n.summaryEncrypted) || "",
        actionTaken: decryptWelfareText(n.actionTakenEncrypted),
        visibleToParent: n.visibleToParent,
        visibleToClassTeacher: n.visibleToClassTeacher,
        recordedByName: n.recordedByName,
        incidentDate: n.incidentDate.toISOString(),
        createdAt: n.createdAt.toISOString(),
    }));

    await recordAuditLog({
        schoolId: student.schoolId,
        groupId: actor.groupId ?? null,
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: "WELFARE_RECORD_VIEW",
        resourceType: "STUDENT_WELFARE",
        resourceId: student.id,
        ipAddress: actor.ipAddress ?? null,
        userAgent: actor.userAgent ?? null,
        metadata: {
            audience,
            hasHealthRecord: Boolean(serializedHealth),
            noteCount: serializedNotes.length,
        },
    });

    return {
        ok: true,
        data: {
            studentId: student.id,
            studentName: `${student.firstName} ${student.lastName}`.trim(),
            admissionNumber: student.admissionNumber,
            permissions: {
                canViewHealth: true,
                canEditHealth: canEdit,
                canViewDiscipline: true,
                canEditDiscipline: canEdit,
                audience,
            },
            healthRecord: serializedHealth,
            disciplinaryNotes: serializedNotes,
        },
    };
}

export async function upsertStudentHealthRecord(
    actor: WelfareActor,
    input: {
        studentId: string;
        bloodGroup?: string | null;
        genotype?: string | null;
        allergies?: string | null;
        medicalConditions?: string | null;
        emergencyContactName?: string | null;
        emergencyContactPhone?: string | null;
        emergencyInstructions?: string | null;
        shareAllergyBannerWithClassTeacher?: boolean;
    }
): Promise<WelfareServiceResult<SerializedHealthRecord>> {
    const target = await resolveWelfareTarget(actor, input.studentId);
    if (!target.ok) return target;
    if (!target.canEdit) {
        return {
            ok: false,
            status: 403,
            error: "Forbidden: Only authorized Welfare Administrators or Directors may update health records.",
        };
    }

    const { student } = target;
    const cleanAllergies = input.allergies ? String(input.allergies).trim() : "";
    const hasAllergyFlag = cleanAllergies.length > 0 && !/^(none|nil|n\/a|no)$/i.test(cleanAllergies);

    const saved = await withTenantRls(student.schoolId, async (tx) => {
        const data = {
            schoolId: student.schoolId,
            bloodGroup: input.bloodGroup ? String(input.bloodGroup).trim().slice(0, 12) : null,
            genotype: input.genotype ? String(input.genotype).trim().slice(0, 12) : null,
            allergiesEncrypted: encryptWelfareText(cleanAllergies),
            medicalConditionsEncrypted: encryptWelfareText(input.medicalConditions),
            emergencyContactName: input.emergencyContactName
                ? String(input.emergencyContactName).trim().slice(0, 120)
                : null,
            emergencyContactPhone: input.emergencyContactPhone
                ? String(input.emergencyContactPhone).trim().slice(0, 40)
                : null,
            emergencyInstructionsEncrypted: encryptWelfareText(input.emergencyInstructions),
            shareAllergyBannerWithClassTeacher:
                input.shareAllergyBannerWithClassTeacher === undefined
                    ? true
                    : Boolean(input.shareAllergyBannerWithClassTeacher),
            hasAllergyFlag,
            updatedById: actor.userId,
        };

        return tx.studentHealthRecord.upsert({
            where: { studentId: student.id },
            create: {
                studentId: student.id,
                ...data,
            },
            update: data,
        });
    });

    await recordAuditLog({
        schoolId: student.schoolId,
        groupId: actor.groupId ?? null,
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: "WELFARE_HEALTH_UPSERT",
        resourceType: "STUDENT_HEALTH_RECORD",
        resourceId: saved.id,
        ipAddress: actor.ipAddress ?? null,
        userAgent: actor.userAgent ?? null,
        metadata: {
            studentId: student.id,
            hasAllergyFlag: saved.hasAllergyFlag,
            shareAllergyBannerWithClassTeacher: saved.shareAllergyBannerWithClassTeacher,
        },
    });

    return {
        ok: true,
        data: {
            id: saved.id,
            studentId: saved.studentId,
            bloodGroup: saved.bloodGroup,
            genotype: saved.genotype,
            allergies: decryptWelfareText(saved.allergiesEncrypted),
            medicalConditions: decryptWelfareText(saved.medicalConditionsEncrypted),
            emergencyContactName: saved.emergencyContactName,
            emergencyContactPhone: saved.emergencyContactPhone,
            emergencyInstructions: decryptWelfareText(saved.emergencyInstructionsEncrypted),
            shareAllergyBannerWithClassTeacher: saved.shareAllergyBannerWithClassTeacher,
            hasAllergyFlag: saved.hasAllergyFlag,
            updatedAt: saved.updatedAt.toISOString(),
        },
    };
}

export async function createStudentDisciplinaryNote(
    actor: WelfareActor,
    input: {
        studentId: string;
        category?: string;
        severity?: string;
        title: string;
        summary: string;
        actionTaken?: string | null;
        visibleToParent?: boolean;
        visibleToClassTeacher?: boolean;
        incidentDate?: string | null;
    }
): Promise<WelfareServiceResult<SerializedDisciplinaryNote>> {
    const target = await resolveWelfareTarget(actor, input.studentId);
    if (!target.ok) return target;
    if (!target.canEdit) {
        return {
            ok: false,
            status: 403,
            error: "Forbidden: Only authorized Welfare Administrators or Directors may record disciplinary logs.",
        };
    }

    const title = String(input.title || "").trim();
    const summary = String(input.summary || "").trim();
    if (!title || !summary) {
        return { ok: false, status: 400, error: "Title and incident summary are required." };
    }

    const categoryRaw = String(input.category || "BEHAVIOUR").trim().toUpperCase();
    const severityRaw = String(input.severity || "LOW").trim().toUpperCase();
    const category = VALID_CATEGORIES.has(categoryRaw) ? categoryRaw : "BEHAVIOUR";
    const severity = VALID_SEVERITIES.has(severityRaw) ? severityRaw : "LOW";
    const parsedDate = input.incidentDate ? new Date(input.incidentDate) : new Date();
    const incidentDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    const { student } = target;
    const summaryEncrypted = encryptWelfareText(summary) || summary;
    const actionTakenEncrypted = encryptWelfareText(input.actionTaken);

    const created = await withTenantRls(student.schoolId, async (tx) => {
        return tx.studentDisciplinaryNote.create({
            data: {
                studentId: student.id,
                schoolId: student.schoolId,
                category,
                severity,
                title: title.slice(0, 160),
                summaryEncrypted,
                actionTakenEncrypted,
                visibleToParent: Boolean(input.visibleToParent),
                visibleToClassTeacher:
                    input.visibleToClassTeacher === undefined
                        ? true
                        : Boolean(input.visibleToClassTeacher),
                recordedById: actor.userId,
                recordedByName: actor.name || "School Welfare Team",
                incidentDate,
            },
        });
    });

    await recordAuditLog({
        schoolId: student.schoolId,
        groupId: actor.groupId ?? null,
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: "WELFARE_NOTE_CREATE",
        resourceType: "STUDENT_DISCIPLINARY_NOTE",
        resourceId: created.id,
        ipAddress: actor.ipAddress ?? null,
        userAgent: actor.userAgent ?? null,
        metadata: {
            studentId: student.id,
            category: created.category,
            severity: created.severity,
            visibleToParent: created.visibleToParent,
            visibleToClassTeacher: created.visibleToClassTeacher,
        },
    });

    return {
        ok: true,
        data: {
            id: created.id,
            studentId: created.studentId,
            category: created.category,
            severity: created.severity,
            title: created.title,
            summary,
            actionTaken: decryptWelfareText(created.actionTakenEncrypted),
            visibleToParent: created.visibleToParent,
            visibleToClassTeacher: created.visibleToClassTeacher,
            recordedByName: created.recordedByName,
            incidentDate: created.incidentDate.toISOString(),
            createdAt: created.createdAt.toISOString(),
        },
    };
}

export async function deleteStudentDisciplinaryNote(
    actor: WelfareActor,
    noteId: string
): Promise<WelfareServiceResult<{ id: string }>> {
    const cleanId = String(noteId || "").trim();
    if (!cleanId) {
        return { ok: false, status: 400, error: "noteId is required." };
    }

    const note = await prisma.studentDisciplinaryNote.findUnique({
        where: { id: cleanId },
        select: { id: true, studentId: true, schoolId: true },
    });
    if (!note) {
        return { ok: false, status: 404, error: "Disciplinary record not found." };
    }

    const target = await resolveWelfareTarget(actor, note.studentId);
    if (!target.ok) return target;
    if (!target.canEdit) {
        return { ok: false, status: 403, error: "Forbidden." };
    }

    await withTenantRls(note.schoolId, async (tx) => {
        await tx.studentDisciplinaryNote.delete({ where: { id: note.id } });
    });

    await recordAuditLog({
        schoolId: note.schoolId,
        groupId: actor.groupId ?? null,
        actorUserId: actor.userId,
        actorName: actor.name,
        actorRole: actor.role,
        action: "WELFARE_NOTE_DELETE",
        resourceType: "STUDENT_DISCIPLINARY_NOTE",
        resourceId: note.id,
        ipAddress: actor.ipAddress ?? null,
        userAgent: actor.userAgent ?? null,
        metadata: { studentId: note.studentId },
    });

    return { ok: true, data: { id: note.id } };
}

