import { hasAnyAdminScope } from "@/lib/admin-rbac";

export interface ActingPlannerDepartmentMeta {
    id: string;
    name: string;
    hodTeacherId?: string | null;
    actingPlannerUserId?: string | null;
    actingPlannerExpiresAt?: Date | string | null;
    subjectIds: string[];
}

export function isActingPlannerAssignmentActive(
    department: Pick<
        ActingPlannerDepartmentMeta,
        "actingPlannerUserId" | "actingPlannerExpiresAt"
    >,
    userId: string,
    now = new Date()
): boolean {
    if (!department.actingPlannerUserId || department.actingPlannerUserId !== userId) {
        return false;
    }
    if (!department.actingPlannerExpiresAt) return true;
    const exp =
        department.actingPlannerExpiresAt instanceof Date
            ? department.actingPlannerExpiresAt
            : new Date(String(department.actingPlannerExpiresAt));
    if (Number.isNaN(exp.getTime())) return false;
    return exp.getTime() >= now.getTime();
}

export function canUserManageCurriculumAsAdmin(user: {
    role?: string | null;
    adminPermissionScope?: string | null;
    adminPermissions?: string[] | null;
}): boolean {
    const role = String(user?.role || "").toUpperCase();
    if (role === "DIRECTOR" || role === "SUPERADMIN") return true;
    if (role !== "ADMIN") return false;
    return hasAnyAdminScope(user, ["ACADEMICS_EXAMS"]);
}

export function canUserAuthorScheme(params: {
    userId: string;
    role: string;
    adminPermissionScope?: string | null;
    adminPermissions?: string[] | null;
    teacherId?: string | null;
    hodDepartmentIds?: Set<string>;
    department?: ActingPlannerDepartmentMeta | null;
    now?: Date;
}): { allowed: boolean; isActingPlanner: boolean; reason?: string } {
    const role = String(params.role || "").toUpperCase();

    // 1. Substantive HOD for the subject's department
    if (
        params.teacherId &&
        params.department?.id &&
        params.hodDepartmentIds?.has(params.department.id)
    ) {
        return { allowed: true, isActingPlanner: false };
    }

    // 2. Temporary Acting Academic Planner appointed cleanly on the department
    if (
        params.department &&
        isActingPlannerAssignmentActive(params.department, params.userId, params.now)
    ) {
        return { allowed: true, isActingPlanner: true };
    }

    // 3. Director or Full / Academic Admin can act when HOD is absent or explicitly overseeing
    if (canUserManageCurriculumAsAdmin({
        role,
        adminPermissionScope: params.adminPermissionScope,
        adminPermissions: params.adminPermissions,
    })) {
        const hasHod = Boolean(params.department?.hodTeacherId);
        return {
            allowed: true,
            isActingPlanner: !hasHod,
        };
    }

    return {
        allowed: false,
        isActingPlanner: false,
        reason:
            "Only the department HOD, an appointed Acting Academic Planner, or an Academic Administrator may author this Scheme of Work.",
    };
}

/**
 * Enforces Approval Decision #3:
 * - Non-self-approval is required by default when an acting Academic Admin authors a Scheme.
 * - Director / SuperAdmin can always approve, OR another Academic Admin can approve.
 * - A solo academic admin may self-approve ONLY if the Director enabled `allowSingleAdminSchemeOverride`.
 */
export function validateSchemeApprovalAuthority(params: {
    reviewerUserId: string;
    reviewerRole: string;
    reviewerAdminScope?: string | null;
    reviewerAdminPermissions?: string[] | null;
    isReviewerHodForDepartment: boolean;
    schemeStatus: string;
    authoredByAdminUserId?: string | null;
    authoredByTeacherId?: string | null;
    reviewerTeacherId?: string | null;
    allowSingleAdminSchemeOverride: boolean;
}): { allowed: boolean; reason?: string; usedSingleAdminOverride?: boolean } {
    const role = String(params.reviewerRole || "").toUpperCase();
    const isAdminOrDirector = canUserManageCurriculumAsAdmin({
        role,
        adminPermissionScope: params.reviewerAdminScope,
        adminPermissions: params.reviewerAdminPermissions,
    });

    if (params.schemeStatus === "SUBMITTED_HOD") {
        if (params.isReviewerHodForDepartment || isAdminOrDirector) {
            return { allowed: true };
        }
        return {
            allowed: false,
            reason: "Only the assigned HOD or Academic Administration can review this submission.",
        };
    }

    if (params.schemeStatus === "SUBMITTED_ADMIN") {
        if (!isAdminOrDirector) {
            return {
                allowed: false,
                reason: "Academic leadership approval (Principal / Academic Admin / Director) is required.",
            };
        }

        if (role === "DIRECTOR" || role === "SUPERADMIN") {
            return { allowed: true };
        }

        const isSelfAuthoredAdmin =
            Boolean(params.authoredByAdminUserId) &&
            params.authoredByAdminUserId === params.reviewerUserId;

        if (isSelfAuthoredAdmin && !params.allowSingleAdminSchemeOverride) {
            return {
                allowed: false,
                reason:
                    "Non-self-approval required: a second Academic Administrator or the Director must review a Scheme authored by an Acting Admin (unless Single-Administrator Override is enabled).",
            };
        }

        if (
            params.authoredByTeacherId &&
            params.reviewerTeacherId &&
            params.authoredByTeacherId === params.reviewerTeacherId &&
            !params.allowSingleAdminSchemeOverride
        ) {
            return {
                allowed: false,
                reason: "Authors cannot grant final leadership approval to their own submitted Scheme.",
            };
        }

        return {
            allowed: true,
            usedSingleAdminOverride: isSelfAuthoredAdmin && params.allowSingleAdminSchemeOverride,
        };
    }

    return {
        allowed: false,
        reason: `Scheme in status '${params.schemeStatus}' is not awaiting review.`,
    };
}

