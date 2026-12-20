import { prisma } from "@/lib/db";
import { hasAnyAdminScope, normalizeAdminPermissions } from "@/lib/admin-rbac";
import { recordAuditLog } from "@/lib/audit-log";
import { resolveParentScope } from "@/lib/parent-workspace";

export interface ConsentFlagsState {
    consentCoreProcessing: boolean;
    consentMediaPublicity: boolean;
    consentThirdPartyEdtech: boolean;
    consentAcademicAnalytics: boolean;
}

export const DEFAULT_STUDENT_CONSENT: ConsentFlagsState = {
    consentCoreProcessing: true,
    consentMediaPublicity: false,
    consentThirdPartyEdtech: false,
    consentAcademicAnalytics: true,
};

export function normalizeConsentFlagsInput(
    raw: Partial<Record<keyof ConsentFlagsState, unknown>>,
    fallback: ConsentFlagsState = DEFAULT_STUDENT_CONSENT
): ConsentFlagsState {
    const toBool = (val: unknown, fb: boolean) => {
        if (typeof val === "boolean") return val;
        if (typeof val === "string") {
            const clean = val.trim().toLowerCase();
            if (clean === "true" || clean === "1" || clean === "on" || clean === "yes") return true;
            if (clean === "false" || clean === "0" || clean === "off" || clean === "no") return false;
        }
        return fb;
    };

    return {
        // Core educational & statutory record processing remains enabled when attested
        consentCoreProcessing: toBool(raw.consentCoreProcessing, fallback.consentCoreProcessing),
        consentMediaPublicity: toBool(raw.consentMediaPublicity, fallback.consentMediaPublicity),
        consentThirdPartyEdtech: toBool(
            raw.consentThirdPartyEdtech,
            fallback.consentThirdPartyEdtech
        ),
        consentAcademicAnalytics: toBool(
            raw.consentAcademicAnalytics,
            fallback.consentAcademicAnalytics
        ),
    };
}

export interface ConsentActor {
    userId: string;
    name: string;
    email?: string | null;
    role: string;
    schoolId: string | null;
    groupId: string | null;
    parentProfileId?: string | null;
    ipAddress?: string | null;
    userAgent?: string | null;
}

export async function getAuthorizedWardConsents(params: {
    actor: ConsentActor;
    studentId?: string | null;
}) {
    const { actor, studentId } = params;
    const role = String(actor.role || "").toUpperCase();

    let targetStudentIds: string[] = [];

    if (role === "PARENT") {
        const scope = await resolveParentScope(actor.userId);
        if (!scope) {
            return { ok: false as const, status: 404, error: "Parent profile not found." };
        }
        const ownedIds = scope.students.map((s) => s.id);
        if (studentId && !ownedIds.includes(studentId)) {
            return {
                ok: false as const,
                status: 403,
                error: "Forbidden: Student is not linked to your parent profile.",
            };
        }
        targetStudentIds = studentId ? [studentId] : ownedIds;
    } else if (role === "ADMIN" || role === "DIRECTOR" || role === "SUPERADMIN") {
        if (role === "ADMIN") {
            const adminProfile = await prisma.adminProfile.findUnique({
                where: { userId: actor.userId },
                select: { permissionScope: true, permissions: true, isApproved: true },
            });
            if (adminProfile && adminProfile.isApproved === false) {
                return { ok: false as const, status: 403, error: "Administrator approval required." };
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
                    ["USERS_MANAGE", "COMPLIANCE_EXPORT"]
                )
            ) {
                return {
                    ok: false as const,
                    status: 403,
                    error: "Forbidden: Roster or Compliance capability required.",
                };
            }
        }
        if (!studentId) {
            return { ok: false as const, status: 400, error: "studentId is required." };
        }
        const st = await prisma.studentProfile.findUnique({
            where: { id: studentId },
            select: { id: true, schoolId: true, school: { select: { groupId: true } } },
        });
        if (!st) {
            return { ok: false as const, status: 404, error: "Student profile not found." };
        }
        if (role === "ADMIN" && st.schoolId !== actor.schoolId) {
            return { ok: false as const, status: 403, error: "Cross-campus access denied." };
        }
        if (role === "DIRECTOR" && (!actor.groupId || st.school.groupId !== actor.groupId)) {
            return { ok: false as const, status: 403, error: "Cross-institution access denied." };
        }
        targetStudentIds = [st.id];
    } else {
        return { ok: false as const, status: 403, error: "Unauthorized role for consent review." };
    }

    if (targetStudentIds.length === 0) {
        return { ok: true as const, wards: [] };
    }

    const students = await prisma.studentProfile.findMany({
        where: { id: { in: targetStudentIds } },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            admissionNumber: true,
            schoolId: true,
            consentCoreProcessing: true,
            consentMediaPublicity: true,
            consentThirdPartyEdtech: true,
            consentAcademicAnalytics: true,
            consentUpdatedAt: true,
            consentMethod: true,
            class: { select: { name: true } },
            classArm: { select: { name: true } },
            school: { select: { id: true, name: true, campusName: true } },
            consentEvents: {
                orderBy: { createdAt: "desc" },
                take: 15,
            },
        },
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
    });

    return {
        ok: true as const,
        wards: students.map((s) => ({
            studentId: s.id,
            fullName: `${s.firstName} ${s.lastName}`.trim(),
            admissionNumber: s.admissionNumber,
            className: s.classArm?.name ? `${s.class.name} (${s.classArm.name})` : s.class.name,
            schoolId: s.schoolId,
            campusName: s.school.campusName || s.school.name,
            consentCoreProcessing: s.consentCoreProcessing,
            consentMediaPublicity: s.consentMediaPublicity,
            consentThirdPartyEdtech: s.consentThirdPartyEdtech,
            consentAcademicAnalytics: s.consentAcademicAnalytics,
            consentUpdatedAt: s.consentUpdatedAt?.toISOString() || null,
            consentMethod: s.consentMethod || "ENROLLMENT_ATTESTATION",
            history: s.consentEvents.map((ev) => ({
                id: ev.id,
                actorName: ev.actorName,
                actorRole: ev.actorRole,
                consentCoreProcessing: ev.consentCoreProcessing,
                consentMediaPublicity: ev.consentMediaPublicity,
                consentThirdPartyEdtech: ev.consentThirdPartyEdtech,
                consentAcademicAnalytics: ev.consentAcademicAnalytics,
                method: ev.method,
                createdAt: ev.createdAt.toISOString(),
            })),
        })),
    };
}

export async function updateAuthorizedWardConsent(params: {
    actor: ConsentActor;
    studentId: string;
    flags: Partial<Record<keyof ConsentFlagsState, unknown>>;
    method?: string;
}) {
    const { actor, studentId, flags } = params;
    const check = await getAuthorizedWardConsents({ actor, studentId });
    if (!check.ok) return check;
    const targetWard = check.wards[0];
    if (!targetWard) {
        return { ok: false as const, status: 404, error: "Ward profile not found." };
    }

    const role = String(actor.role || "").toUpperCase();
    const normalized = normalizeConsentFlagsInput(flags, {
        consentCoreProcessing: targetWard.consentCoreProcessing,
        consentMediaPublicity: targetWard.consentMediaPublicity,
        consentThirdPartyEdtech: targetWard.consentThirdPartyEdtech,
        consentAcademicAnalytics: targetWard.consentAcademicAnalytics,
    });
    const method =
        params.method ||
        (role === "PARENT"
            ? "PARENT_PORTAL"
            : role === "DIRECTOR"
              ? "DIRECTOR_VERIFIED"
              : "ADMIN_VERIFIED");

    const now = new Date();
    const [updated, event] = await prisma.$transaction([
        prisma.studentProfile.update({
            where: { id: targetWard.studentId },
            data: {
                ...normalized,
                consentUpdatedAt: now,
                consentMethod: method,
            },
            select: {
                id: true,
                schoolId: true,
                consentCoreProcessing: true,
                consentMediaPublicity: true,
                consentThirdPartyEdtech: true,
                consentAcademicAnalytics: true,
                consentUpdatedAt: true,
                consentMethod: true,
            },
        }),
        prisma.parentalConsentEvent.create({
            data: {
                studentId: targetWard.studentId,
                schoolId: targetWard.schoolId,
                parentId: actor.parentProfileId || null,
                actorUserId: actor.userId,
                actorName: actor.name || "Parent / Guardian",
                actorRole: role,
                ...normalized,
                method,
                ipAddress: actor.ipAddress || null,
            },
        }),
    ]);

    await recordAuditLog({
        schoolId: targetWard.schoolId,
        groupId: actor.groupId,
        actorUserId: actor.userId,
        actorName: actor.name,
        actorEmail: actor.email || null,
        actorRole: role,
        action: "PARENTAL_CONSENT_UPDATE",
        resourceType: "Consent",
        resourceId: targetWard.studentId,
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        metadata: {
            studentName: targetWard.fullName,
            method,
            ...normalized,
        },
    });

    return {
        ok: true as const,
        consent: updated,
        event: {
            id: event.id,
            actorName: event.actorName,
            actorRole: event.actorRole,
            consentCoreProcessing: event.consentCoreProcessing,
            consentMediaPublicity: event.consentMediaPublicity,
            consentThirdPartyEdtech: event.consentThirdPartyEdtech,
            consentAcademicAnalytics: event.consentAcademicAnalytics,
            method: event.method,
            createdAt: event.createdAt.toISOString(),
        },
    };
}

