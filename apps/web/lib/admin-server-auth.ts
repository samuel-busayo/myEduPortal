import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
    AdminPermissionScope,
    formatAdminScopeError,
    hasAnyAdminScope,
    normalizeAdminPermissions,
} from "@/lib/admin-rbac";
import { portalJson } from "@/lib/portal-cors";

export interface ScopedServerAdminContext {
    userId: string;
    role: string;
    schoolId: string;
    userName: string;
    permissions: AdminPermissionScope[];
}

/**
 * Checks whether an authenticated portal API user meets one of the required Admin scopes.
 * Non-ADMIN allowed roles (DIRECTOR, SUPERADMIN, TEACHER, etc.) pass without admin-scope checks.
 * Returns a 403 Response if an ADMIN lacks the required capability scope, or null when authorized.
 */
export function checkApiAdminScope(
    user: {
        role?: string | null;
        adminPermissionScope?: string | null;
        adminPermissions?: string[] | null;
    },
    allowedScopes: AdminPermissionScope[]
) {
    const role = String(user?.role || "").toUpperCase();
    if (role !== "ADMIN") return null;
    if (hasAnyAdminScope(user, allowedScopes)) return null;
    return portalJson({ error: formatAdminScopeError(allowedScopes) }, { status: 403 });
}

/**
 * Server Action & RSC helper validating NextAuth session and reading live `AdminProfile`
 * permissions directly from PostgreSQL so capability updates apply immediately.
 */
export async function requireServerAdminScope(
    allowedScopes: AdminPermissionScope[]
): Promise<ScopedServerAdminContext> {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        throw new Error("Unauthorized");
    }

    const user = session.user as any;
    const role = String(user.role || "").toUpperCase();
    if (role !== "ADMIN" && role !== "SUPERADMIN" && role !== "DIRECTOR") {
        throw new Error("Forbidden");
    }

    const schoolId = String(user.schoolId || "").trim();
    if (!schoolId && role !== "SUPERADMIN") {
        throw new Error("No school bound");
    }

    if (role !== "ADMIN") {
        return {
            userId: String(user.id),
            role,
            schoolId,
            userName: String(user.name || "Administrator"),
            permissions: ["FULL_ADMIN"],
        };
    }

    const adminProfile = await prisma.adminProfile.findUnique({
        where: { userId: String(user.id) },
        select: { isApproved: true, permissionScope: true, permissions: true },
    });

    if (adminProfile && adminProfile.isApproved === false) {
        throw new Error("Your administrator account is awaiting School Director approval.");
    }

    const permissions = normalizeAdminPermissions(
        adminProfile?.permissions,
        adminProfile?.permissionScope
    );

    if (
        !hasAnyAdminScope(
            {
                role: "ADMIN",
                adminPermissionScope: adminProfile?.permissionScope || "FULL_ADMIN",
                adminPermissions: permissions,
            },
            allowedScopes
        )
    ) {
        throw new Error(formatAdminScopeError(allowedScopes));
    }

    return {
        userId: String(user.id),
        role,
        schoolId,
        userName: String(user.name || "Administrator"),
        permissions,
    };
}

