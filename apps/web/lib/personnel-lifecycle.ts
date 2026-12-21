import { normalizeAdminPermissions } from "@/lib/admin-rbac";
import { recordAuditLog } from "@/lib/audit-log";
import { prisma as db } from "@/lib/db";
import { sendDirectorPersonnelAlertEmail } from "@/lib/email";
import {
    ALLOWED_OFFLINE_AUTH_DAYS,
    ALLOWED_TERMINATION_CATEGORIES,
    buildPreservedRecordSummary,
    canActorManagePersonnel,
    type PersonnelActor,
    type PersonnelLifecycleMode,
    type PersonnelPreservedRecordCounts,
    type TerminationCategory,
} from "@/lib/personnel-policy";

export {
    ALLOWED_OFFLINE_AUTH_DAYS,
    ALLOWED_TERMINATION_CATEGORIES,
    buildPreservedRecordSummary,
    canActorManagePersonnel,
    type PersonnelActor,
    type PersonnelLifecycleMode,
    type PersonnelPreservedRecordCounts,
    type TerminationCategory,
};

async function resolveScopedTargetUser(params: {
    targetUserId: string;
    schoolId?: string | null;
    groupId?: string | null;
}) {
    const target = await db.user.findUnique({
        where: { id: params.targetUserId },
        include: {
            school: { select: { id: true, name: true, campusName: true, groupId: true } },
            adminProfile: true,
            teacherProfile: {
                include: {
                    subjectAssignments: {
                        include: {
                            subject: { select: { id: true, name: true } },
                            class: { select: { id: true, name: true } },
                            classArm: { select: { id: true, name: true } },
                        },
                    },
                    classTeacherRoles: {
                        include: {
                            class: { select: { id: true, name: true } },
                            classArm: { select: { id: true, name: true } },
                        },
                    },
                    hodDepartments: {
                        select: { id: true, name: true },
                    },
                },
            },
        },
    });

    if (!target) return null;

    if (params.groupId) {
        if (target.school?.groupId !== params.groupId) return null;
    } else if (params.schoolId) {
        if (target.schoolId !== params.schoolId) return null;
    } else {
        return null;
    }

    return target;
}

async function computeTargetPreservedCounts(userId: string, teacherProfileId?: string | null) {
    const [
        examsCreated,
        eNotesUploaded,
        lessonNotesReviewed,
        schemesAdminAuthored,
        lessonNotesAuthored,
        schemesTeacherAuthored,
        scoreSubmissions,
        mockSubmissions,
        teachingProgress,
        verifiedTeachingProgress,
    ] = await Promise.all([
        db.exam.count({ where: { createdBy: userId } }),
        db.eNote.count({ where: { uploaderId: userId } }),
        db.lessonNote.count({
            where: {
                OR: [{ hodReviewedById: userId }, { adminReviewedById: userId }],
            },
        }),
        db.schemeOfWork.count({ where: { authoredByAdminUserId: userId } }),
        teacherProfileId
            ? db.lessonNote.count({ where: { teacherId: teacherProfileId } })
            : Promise.resolve(0),
        teacherProfileId
            ? db.schemeOfWork.count({ where: { authoredByTeacherId: teacherProfileId } })
            : Promise.resolve(0),
        teacherProfileId
            ? db.scoreSubmission.count({ where: { teacherId: teacherProfileId } })
            : Promise.resolve(0),
        teacherProfileId
            ? db.mockSubmission.count({ where: { teacherId: teacherProfileId } })
            : Promise.resolve(0),
        teacherProfileId
            ? db.teachingProgress.count({ where: { teacherId: teacherProfileId } })
            : Promise.resolve(0),
        teacherProfileId
            ? db.teachingProgress.count({ where: { verifiedByHodTeacherId: teacherProfileId } })
            : Promise.resolve(0),
    ]);

    return buildPreservedRecordSummary({
        examsCreated,
        eNotesUploaded,
        lessonNotesAuthored,
        lessonNotesReviewed,
        schemesAuthored: schemesAdminAuthored + schemesTeacherAuthored,
        scoreSubmissions,
        mockSubmissions,
        teachingProgress,
        verifiedTeachingProgress,
    });
}

export async function getPersonnelTerminationImpact(params: {
    actor: PersonnelActor;
    targetUserId: string;
    schoolId?: string | null;
    groupId?: string | null;
}) {
    const target = await resolveScopedTargetUser({
        targetUserId: params.targetUserId,
        schoolId: params.schoolId,
        groupId: params.groupId,
    });

    if (!target) {
        return { ok: false as const, status: 404, error: "Staff member not found in your institution." };
    }

    const permCheck = canActorManagePersonnel({
        actorUserId: params.actor.userId,
        actorRole: params.actor.role,
        actorPermissions: params.actor.permissions,
        isMultiCampusSchool: Boolean(target.school?.groupId),
        targetUserId: target.id,
        targetRole: target.role,
    });
    if (!permCheck.ok) return permCheck;

    const tpId = target.teacherProfile?.id || null;
    const campusId = target.schoolId!;

    const [
        records,
        actingPlannerDepts,
        pendingLessonNotesCount,
        pendingSchemesCount,
        replacementCandidates,
    ] = await Promise.all([
        computeTargetPreservedCounts(target.id, tpId),
        db.academicDepartment.findMany({
            where: { actingPlannerUserId: target.id, schoolId: campusId },
            select: { id: true, name: true },
        }),
        tpId
            ? db.lessonNote.count({
                  where: {
                      teacherId: tpId,
                      status: { in: ["DRAFT", "SUBMITTED_HOD", "RETURNED", "SUBMITTED_ADMIN"] },
                  },
              })
            : Promise.resolve(0),
        db.schemeOfWork.count({
            where: {
                schoolId: campusId,
                status: { in: ["DRAFT", "SUBMITTED_HOD", "RETURNED", "SUBMITTED_ADMIN"] },
                OR: [
                    ...(tpId ? [{ authoredByTeacherId: tpId }] : []),
                    { authoredByAdminUserId: target.id },
                ],
            },
        }),
        target.role === "TEACHER"
            ? db.teacherProfile.findMany({
                  where: {
                      user: {
                          schoolId: campusId,
                          accessStatus: "ACTIVE",
                          id: { not: target.id },
                      },
                  },
                  select: {
                      id: true,
                      userId: true,
                      firstName: true,
                      lastName: true,
                      user: { select: { name: true, email: true } },
                  },
                  orderBy: { user: { name: "asc" } },
              })
            : Promise.resolve([]),
    ]);

    return {
        ok: true as const,
        impact: {
            userId: target.id,
            name: target.name,
            email: target.email,
            role: target.role,
            accessStatus: target.accessStatus,
            campusName: target.school?.campusName || target.school?.name || "Campus",
            records,
            subjectAssignments: (target.teacherProfile?.subjectAssignments || []).map((sa) => ({
                id: sa.id,
                subjectId: sa.subjectId,
                subjectName: sa.subject.name,
                classId: sa.classId,
                className: sa.class.name,
                classArmId: sa.classArmId,
                classArmName: sa.classArm?.name || null,
            })),
            classTeacherRoles: (target.teacherProfile?.classTeacherRoles || []).map((ct) => ({
                id: ct.id,
                classId: ct.classId,
                className: ct.class.name,
                classArmId: ct.classArmId,
                classArmName: ct.classArm?.name || null,
            })),
            hodDepartments: target.teacherProfile?.hodDepartments || [],
            actingPlannerDepartments: actingPlannerDepts,
            pendingLessonNotesCount,
            pendingSchemesCount,
            replacementCandidates: replacementCandidates.map((rc) => ({
                teacherProfileId: rc.id,
                userId: rc.userId,
                name: rc.user.name || `${rc.firstName} ${rc.lastName}`.trim(),
                email: rc.user.email,
            })),
        },
    };
}

export async function executePersonnelLifecycleAction(params: {
    actor: PersonnelActor;
    targetUserId: string;
    schoolId?: string | null;
    groupId?: string | null;
    mode: PersonnelLifecycleMode;
    category?: string | null;
    reason?: string | null;
    suspendedUntil?: Date | null;
    replacementSubjectTeacherId?: string | null;
    replacementClassTeacherId?: string | null;
    replacementHodTeacherId?: string | null;
    handoverNotes?: string | null;
}): Promise<
    | { ok: true; mode: PersonnelLifecycleMode; accessStatus: string; message: string }
    | { ok: false; status: number; error: string }
> {
    const target = await resolveScopedTargetUser({
        targetUserId: params.targetUserId,
        schoolId: params.schoolId,
        groupId: params.groupId,
    });

    if (!target) {
        return { ok: false, status: 404, error: "Staff member not found in your institution." };
    }

    const permCheck = canActorManagePersonnel({
        actorUserId: params.actor.userId,
        actorRole: params.actor.role,
        actorPermissions: params.actor.permissions,
        isMultiCampusSchool: Boolean(target.school?.groupId),
        targetUserId: target.id,
        targetRole: target.role,
    });
    if (!permCheck.ok) return permCheck;

    const campusId = target.schoolId!;
    const resolvedGroupId = target.school?.groupId ?? null;
    const now = new Date();
    const cleanReason = params.reason ? String(params.reason).trim().slice(0, 500) : null;
    const cleanNotes = params.handoverNotes ? String(params.handoverNotes).trim().slice(0, 1000) : null;
    const rawCat = String(params.category || "RESIGNED").trim().toUpperCase();
    const category: TerminationCategory = (ALLOWED_TERMINATION_CATEGORIES as readonly string[]).includes(rawCat)
        ? (rawCat as TerminationCategory)
        : "RESIGNED";

    // Anti-lockout guard for standalone FULL_ADMIN
    if (
        target.role === "ADMIN" &&
        !resolvedGroupId &&
        target.accessStatus === "ACTIVE" &&
        ["TERMINATE", "SUSPEND", "HARD_DELETE"].includes(params.mode)
    ) {
        const targetPerms = normalizeAdminPermissions(
            target.adminProfile?.permissions,
            target.adminProfile?.permissionScope
        );
        if (targetPerms.includes("FULL_ADMIN")) {
            const otherAdmins = await db.user.findMany({
                where: {
                    schoolId: campusId,
                    role: "ADMIN",
                    accessStatus: "ACTIVE",
                    id: { not: target.id },
                },
                select: {
                    id: true,
                    adminProfile: { select: { permissionScope: true, permissions: true } },
                },
            });
            const remainingFullAdmins = otherAdmins.filter((a) =>
                normalizeAdminPermissions(a.adminProfile?.permissions, a.adminProfile?.permissionScope).includes("FULL_ADMIN")
            ).length;
            if (remainingFullAdmins === 0) {
                return {
                    ok: false,
                    status: 400,
                    error: "Cannot suspend or terminate the only active Full Administrator of a standalone school.",
                };
            }
        }
    }

    if (params.mode === "FORCE_SIGNOUT") {
        await db.user.update({
            where: { id: target.id },
            data: { tokenVersion: { increment: 1 } },
        });
        await recordAuditLog({
            schoolId: campusId,
            groupId: resolvedGroupId,
            actorUserId: params.actor.userId,
            actorName: params.actor.name,
            actorEmail: params.actor.email ?? null,
            actorRole: params.actor.role,
            action: "PERSONNEL_FORCE_SIGNOUT",
            resourceType: "USER",
            resourceId: target.id,
            metadata: { targetName: target.name, targetRole: target.role },
        });
        return {
            ok: true,
            mode: params.mode,
            accessStatus: target.accessStatus,
            message: `${target.name} has been signed out across all Web and UniPort devices.`,
        };
    }

    if (params.mode === "SUSPEND") {
        await db.user.update({
            where: { id: target.id },
            data: {
                accessStatus: "SUSPENDED",
                tokenVersion: { increment: 1 },
                accessRevokedAt: now,
                revokedByUserId: params.actor.userId,
                revokedByName: params.actor.name,
                revokedReason: cleanReason || "Temporarily suspended by administration.",
                suspendedUntil: params.suspendedUntil ?? null,
            },
        });
        await recordAuditLog({
            schoolId: campusId,
            groupId: resolvedGroupId,
            actorUserId: params.actor.userId,
            actorName: params.actor.name,
            actorEmail: params.actor.email ?? null,
            actorRole: params.actor.role,
            action: "PERSONNEL_SUSPENDED",
            resourceType: "USER",
            resourceId: target.id,
            metadata: {
                targetName: target.name,
                targetRole: target.role,
                suspendedUntil: params.suspendedUntil?.toISOString() ?? null,
                reason: cleanReason,
            },
        });

        if (resolvedGroupId && params.actor.role.toUpperCase() === "ADMIN" && target.role === "TEACHER") {
            void notifyDirectorOfCampusAction({
                groupId: resolvedGroupId,
                campusName: target.school?.campusName || target.school?.name || "Campus",
                actorName: params.actor.name,
                targetName: target.name,
                targetEmail: target.email,
                actionLabel: "Suspended Teacher Access",
                reason: cleanReason,
            });
        }

        return {
            ok: true,
            mode: params.mode,
            accessStatus: "SUSPENDED",
            message: `${target.name} is now suspended. Active sessions have been revoked while keeping assignments intact.`,
        };
    }

    if (params.mode === "REINSTATE") {
        await db.$transaction(async (tx) => {
            await tx.user.update({
                where: { id: target.id },
                data: {
                    accessStatus: "ACTIVE",
                    tokenVersion: { increment: 1 },
                    accessRevokedAt: null,
                    revokedReason: null,
                    suspendedUntil: null,
                    reinstatedAt: now,
                    reinstatedByUserId: params.actor.userId,
                },
            });
            if (target.teacherProfile) {
                await tx.teacherProfile.update({
                    where: { id: target.teacherProfile.id },
                    data: { terminatedAt: null },
                });
            }
            if (target.adminProfile) {
                await tx.adminProfile.update({
                    where: { id: target.adminProfile.id },
                    data: { terminatedAt: null },
                });
            }
        });

        await recordAuditLog({
            schoolId: campusId,
            groupId: resolvedGroupId,
            actorUserId: params.actor.userId,
            actorName: params.actor.name,
            actorEmail: params.actor.email ?? null,
            actorRole: params.actor.role,
            action: "PERSONNEL_REINSTATED",
            resourceType: "USER",
            resourceId: target.id,
            metadata: { targetName: target.name, targetRole: target.role, reason: cleanReason },
        });
        return {
            ok: true,
            mode: params.mode,
            accessStatus: "ACTIVE",
            message: `${target.name} has been reinstated and may sign in again.`,
        };
    }

    if (params.mode === "HARD_DELETE") {
        const counts = await computeTargetPreservedCounts(target.id, target.teacherProfile?.id);
        if (!counts.canHardDelete) {
            return {
                ok: false,
                status: 409,
                error: `Cannot permanently delete ${target.name}: they own ${counts.totalPreservedRecords} institutional record(s) (exams, E-Notes, lesson notes, schemes, or score submissions). Use Terminate & Revoke Access instead so historical records are preserved.`,
            };
        }

        await db.$transaction(async (tx) => {
            await tx.academicDepartment.updateMany({
                where: { actingPlannerUserId: target.id, schoolId: campusId },
                data: { actingPlannerUserId: null, actingPlannerExpiresAt: null },
            });
            if (target.teacherProfile) {
                await tx.academicDepartment.updateMany({
                    where: { hodTeacherId: target.teacherProfile.id, schoolId: campusId },
                    data: { hodTeacherId: null },
                });
            }
            await tx.user.delete({ where: { id: target.id } });
        });

        await recordAuditLog({
            schoolId: campusId,
            groupId: resolvedGroupId,
            actorUserId: params.actor.userId,
            actorName: params.actor.name,
            actorEmail: params.actor.email ?? null,
            actorRole: params.actor.role,
            action: "PERSONNEL_HARD_DELETED",
            resourceType: "USER",
            resourceId: target.id,
            metadata: { targetName: target.name, targetEmail: target.email, targetRole: target.role },
        });

        return {
            ok: true,
            mode: params.mode,
            accessStatus: "DELETED",
            message: `Unused staff entry ${target.name} was permanently deleted.`,
        };
    }

    // Mode: TERMINATE
    const tp = target.teacherProfile;
    const validateReplacementTeacher = async (repId?: string | null): Promise<string | null> => {
        const clean = String(repId || "").trim();
        if (!clean || !tp) return null;
        if (clean === tp.id) throw new Error("A departing teacher cannot be assigned as their own replacement.");
        const valid = await db.teacherProfile.findFirst({
            where: {
                id: clean,
                user: { schoolId: campusId, accessStatus: "ACTIVE" },
            },
            select: { id: true },
        });
        if (!valid) {
            throw new Error("Selected replacement teacher must be an active teacher on the same campus.");
        }
        return valid.id;
    };

    const repSubjectId = await validateReplacementTeacher(params.replacementSubjectTeacherId);
    const repClassId = await validateReplacementTeacher(params.replacementClassTeacherId);
    const repHodId = await validateReplacementTeacher(params.replacementHodTeacherId);

    let reassignedSubjectsCount = 0;
    let reassignedClassesCount = 0;
    let transferredHodsCount = 0;

    await db.$transaction(async (tx) => {
        // 1. Revoke access, bump tokenVersion, and scrub vault/2FA secrets
        await tx.user.update({
            where: { id: target.id },
            data: {
                accessStatus: "TERMINATED",
                tokenVersion: { increment: 1 },
                accessRevokedAt: now,
                revokedByUserId: params.actor.userId,
                revokedByName: params.actor.name,
                revokedReason: cleanReason || `Terminated (${category})`,
                suspendedUntil: null,
                encryptedPassword: null,
                totpEnabled: false,
                totpSecretEncrypted: null,
                totpVerifiedAt: null,
                totpBackupCodesHash: [],
            },
        });

        if (tp) {
            await tx.teacherProfile.update({
                where: { id: tp.id },
                data: {
                    terminatedAt: now,
                    terminationCategory: category,
                    handoverNotes: cleanNotes,
                },
            });

            // Handover Subject Assignments
            if (tp.subjectAssignments.length > 0) {
                if (repSubjectId) {
                    const existingRepAssignments = await tx.teacherSubject.findMany({
                        where: { teacherId: repSubjectId, schoolId: campusId },
                        select: { subjectId: true, classId: true, classArmId: true },
                    });
                    const existingKeys = new Set(
                        existingRepAssignments.map(
                            (e) => `${e.subjectId}:${e.classId}:${e.classArmId || "NULL"}`
                        )
                    );
                    for (const sa of tp.subjectAssignments) {
                        const k = `${sa.subjectId}:${sa.classId}:${sa.classArmId || "NULL"}`;
                        if (!existingKeys.has(k)) {
                            await tx.teacherSubject.create({
                                data: {
                                    teacherId: repSubjectId,
                                    subjectId: sa.subjectId,
                                    classId: sa.classId,
                                    classArmId: sa.classArmId,
                                    schoolId: campusId,
                                },
                            });
                            existingKeys.add(k);
                            reassignedSubjectsCount += 1;
                        }
                    }
                }
                await tx.teacherSubject.deleteMany({
                    where: { teacherId: tp.id, schoolId: campusId },
                });
            }

            // Handover Class Teacher Assignments
            if (tp.classTeacherRoles.length > 0) {
                if (repClassId) {
                    const existingRepClasses = await tx.classTeacher.findMany({
                        where: { teacherId: repClassId, schoolId: campusId },
                        select: { classId: true, classArmId: true },
                    });
                    const existingClassKeys = new Set(
                        existingRepClasses.map((e) => `${e.classId}:${e.classArmId || "NULL"}`)
                    );
                    for (const ct of tp.classTeacherRoles) {
                        const k = `${ct.classId}:${ct.classArmId || "NULL"}`;
                        if (!existingClassKeys.has(k)) {
                            await tx.classTeacher.create({
                                data: {
                                    teacherId: repClassId,
                                    classId: ct.classId,
                                    classArmId: ct.classArmId,
                                    schoolId: campusId,
                                },
                            });
                            existingClassKeys.add(k);
                            reassignedClassesCount += 1;
                        }
                    }
                }
                await tx.classTeacher.deleteMany({
                    where: { teacherId: tp.id, schoolId: campusId },
                });
            }

            // Handover HOD positions
            const hodRes = await tx.academicDepartment.updateMany({
                where: { hodTeacherId: tp.id, schoolId: campusId },
                data: { hodTeacherId: repHodId },
            });
            transferredHodsCount = hodRes.count;
        }

        if (target.adminProfile) {
            await tx.adminProfile.update({
                where: { id: target.adminProfile.id },
                data: {
                    terminatedAt: now,
                    terminationCategory: category,
                    handoverNotes: cleanNotes,
                },
            });
        }

        // Clear any temporary acting planner delegation
        await tx.academicDepartment.updateMany({
            where: { actingPlannerUserId: target.id, schoolId: campusId },
            data: { actingPlannerUserId: null, actingPlannerExpiresAt: null },
        });
    });

    await recordAuditLog({
        schoolId: campusId,
        groupId: resolvedGroupId,
        actorUserId: params.actor.userId,
        actorName: params.actor.name,
        actorEmail: params.actor.email ?? null,
        actorRole: params.actor.role,
        action: "PERSONNEL_TERMINATED",
        resourceType: "USER",
        resourceId: target.id,
        metadata: {
            targetName: target.name,
            targetRole: target.role,
            category,
            reason: cleanReason,
            reassignedSubjectsCount,
            reassignedClassesCount,
            transferredHodsCount,
        },
    });

    if (resolvedGroupId && params.actor.role.toUpperCase() === "ADMIN" && target.role === "TEACHER") {
        void notifyDirectorOfCampusAction({
            groupId: resolvedGroupId,
            campusName: target.school?.campusName || target.school?.name || "Campus",
            actorName: params.actor.name,
            targetName: target.name,
            targetEmail: target.email,
            actionLabel: `Terminated Teacher (${category})`,
            reason: cleanReason,
        });
    }

    return {
        ok: true,
        mode: params.mode,
        accessStatus: "TERMINATED",
        message: `${target.name} has been terminated and portal access revoked across all devices. All historical academic records remain safely preserved.`,
    };
}

async function notifyDirectorOfCampusAction(input: {
    groupId: string;
    campusName: string;
    actorName: string;
    targetName: string;
    targetEmail: string;
    actionLabel: string;
    reason?: string | null;
}) {
    try {
        const [group, directors] = await Promise.all([
            db.schoolGroup.findUnique({
                where: { id: input.groupId },
                select: { name: true, email: true },
            }),
            db.directorProfile.findMany({
                where: {
                    groupId: input.groupId,
                    user: { accessStatus: "ACTIVE" },
                },
                select: { user: { select: { name: true, email: true } } },
            }),
        ]);
        const recipients = [
            ...directors.map((d) => ({ name: d.user.name, email: d.user.email })),
            ...(group?.email ? [{ name: `${group.name} Directorate`, email: group.email }] : []),
        ].filter((r) => r.email);

        if (recipients.length === 0) return;

        await sendDirectorPersonnelAlertEmail({
            recipients,
            groupName: group?.name || "School Network",
            campusName: input.campusName,
            actorName: input.actorName,
            targetName: input.targetName,
            targetEmail: input.targetEmail,
            actionLabel: input.actionLabel,
            reason: input.reason || null,
        });
    } catch {
        // Best effort alert
    }
}
