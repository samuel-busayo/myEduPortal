import crypto from "crypto";
import { getServerSession } from "next-auth/next";
import { normalizeAdminPermissions } from "@/lib/admin-rbac";
import { prisma } from "@/lib/db";
import { authOptions } from "@/lib/auth";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";
import { evaluateUserAccessState } from "@/lib/personnel-policy";
import { portalJson } from "@/lib/portal-cors";

export { evaluateUserAccessState };
import { enforceSingleTenantApprovalDeadline } from "@/lib/saas-billing-server";
import { wasSchoolIdPurged } from "@/lib/tenant-purge";

export type PortalUserRole =
    | "DIRECTOR"
    | "ADMIN"
    | "TEACHER"
    | "STUDENT"
    | "PARENT"
    | "SUPERADMIN";

export interface PortalSessionClaims {
    sub: string;
    role: string;
    schoolId: string | null;
    groupId?: string | null;
    tv?: number;
    purpose?: string;
    iat: number;
    exp: number;
}

export interface VerifiedPortalApiContext {
    user: {
        id: string;
        name: string;
        email: string;
        role: PortalUserRole;
        schoolId: string | null;
        groupId: string | null;
        subdomain: string | null;
        studentProfileId: string | null;
        teacherProfileId: string | null;
        parentProfileId: string | null;
        directorProfileId: string | null;
        adminProfileId: string | null;
        tokenVersion: number;
        adminPermissionScope: string | null;
        adminPermissions: string[];
        hasClassTeacherRole: boolean;
    };
    /** Effective campus schoolId for the request (equals active campus for Director if selected). */
    activeSchoolId: string | null;
    /** Optional active ClassTeacher assignment ID supplied via X-Active-Class-Id header or query. */
    requestedActiveClassId: string | null;
}

export function getPortalAuthSecret(): string {
    const secret =
        process.env.PORTAL_APP_AUTH_SECRET?.trim() ||
        process.env.INTERNAL_API_SECRET?.trim();
    if (secret) return secret;
    return getRequiredNextAuthSecret();
}

function toBase64Url(input: string | Buffer): string {
    return Buffer.from(input)
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
}

function fromBase64Url(input: string): Buffer {
    const padded =
        input.replace(/-/g, "+").replace(/_/g, "/") +
        "=".repeat((4 - (input.length % 4)) % 4);
    return Buffer.from(padded, "base64");
}

/**
 * Signs an HMAC-SHA256 JWT for unified native app & portal API authentication.
 */
export function signPortalSessionToken(
    claims: Omit<PortalSessionClaims, "iat" | "exp">,
    ttlSeconds: number = 30 * 24 * 60 * 60
): string {
    const now = Math.floor(Date.now() / 1000);
    const fullClaims: PortalSessionClaims = {
        ...claims,
        iat: now,
        exp: now + ttlSeconds,
    };

    const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const payload = toBase64Url(JSON.stringify(fullClaims));
    const signingInput = `${header}.${payload}`;
    const sig = toBase64Url(
        crypto.createHmac("sha256", getPortalAuthSecret()).update(signingInput).digest()
    );
    return `${signingInput}.${sig}`;
}

export function signPortalHandoffToken(claims: {
    sub: string;
    schoolId: string | null;
    groupId: string | null;
    role: string;
    tv?: number;
}): string {
    return signPortalSessionToken(
        {
            sub: claims.sub,
            schoolId: claims.schoolId,
            groupId: claims.groupId,
            role: claims.role,
            tv: claims.tv ?? 1,
            purpose: "PORTAL_HANDOFF",
        },
        90
    );
}

export function portalAuthErrorResponse(
    auth: { status: number; error: string; code?: string },
    req?: Request
) {
    return portalJson(
        {
            error: auth.error,
            ...(auth.code ? { code: auth.code } : {}),
        },
        { status: auth.status },
        req
    );
}

export function verifyPortalSessionToken(
    rawAuthHeader?: string | null
): PortalSessionClaims | null {
    const headerVal = String(rawAuthHeader || "").trim();
    if (!headerVal) return null;
    const token = headerVal.toLowerCase().startsWith("bearer ")
        ? headerVal.slice(7).trim()
        : headerVal;

    const parts = token.split(".");
    if (parts.length !== 3) return null;

    const [encodedHeader, encodedPayload, encodedSig] = parts;
    if (!encodedHeader || !encodedPayload || !encodedSig) return null;

    try {
        const expectedSig = crypto
            .createHmac("sha256", getPortalAuthSecret())
            .update(`${encodedHeader}.${encodedPayload}`)
            .digest();
        const actualSig = fromBase64Url(encodedSig);
        if (
            actualSig.length !== expectedSig.length ||
            !crypto.timingSafeEqual(actualSig, expectedSig)
        ) {
            return null;
        }

        const parsed = JSON.parse(
            fromBase64Url(encodedPayload).toString("utf8")
        ) as PortalSessionClaims;
        const now = Math.floor(Date.now() / 1000);
        if (!parsed?.sub || !parsed?.exp || parsed.exp < now) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}

export function verifyPortalHandoffToken(token: string): PortalSessionClaims | null {
    const claims = verifyPortalSessionToken(token);
    if (!claims || claims.purpose !== "PORTAL_HANDOFF") return null;
    return claims;
}

/**
 * Dual authentication helper supporting BOTH signed UniPort Bearer tokens and NextAuth web sessions.
 * Enforces live account existence, non-suspended school/group checks, admin approval, and multi-campus scoping.
 */
export async function authenticatePortalApiRequest(
    req: Request,
    allowedRoles: PortalUserRole[],
    requestedSchoolId?: string
): Promise<
    | { ok: true; context: VerifiedPortalApiContext }
    | { ok: false; status: number; error: string; code?: string }
> {
    const rawToken =
        req.headers.get("authorization") || req.headers.get("x-portal-token");
    const claims = rawToken ? verifyPortalSessionToken(rawToken) : null;

    let userId: string | null = null;
    let claimTokenVersion: number | null = null;
    if (claims && claims.purpose !== "PORTAL_HANDOFF") {
        userId = claims.sub;
        claimTokenVersion = typeof claims.tv === "number" ? claims.tv : 1;
    } else if (!rawToken) {
        const session = await getServerSession(authOptions).catch(() => null);
        userId = (session?.user as any)?.id || null;
        if (typeof (session?.user as any)?.tv === "number") {
            claimTokenVersion = (session?.user as any).tv;
        }
    }

    if (!userId) {
        return {
            ok: false,
            status: 401,
            error: "Authentication required or session expired. Please sign in again.",
        };
    }

    const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            id: true,
            name: true,
            email: true,
            role: true,
            schoolId: true,
            accessStatus: true,
            tokenVersion: true,
            revokedReason: true,
            suspendedUntil: true,
            school: {
                select: {
                    id: true,
                    subdomain: true,
                    status: true,
                    approvalStatus: true,
                    deletedAt: true,
                    groupId: true,
                    group: {
                        select: {
                            id: true,
                            subdomain: true,
                            status: true,
                            approvalStatus: true,
                            deletedAt: true,
                        },
                    },
                },
            },
            adminProfile: {
                select: {
                    id: true,
                    isApproved: true,
                    permissionScope: true,
                    permissions: true,
                },
            },
            directorProfile: {
                select: {
                    id: true,
                    groupId: true,
                    group: {
                        select: {
                            id: true,
                            subdomain: true,
                            status: true,
                            approvalStatus: true,
                            deletedAt: true,
                        },
                    },
                },
            },
            teacherProfile: {
                select: {
                    id: true,
                    classTeacherRoles: { select: { id: true }, take: 1 },
                },
            },
            studentProfile: { select: { id: true, status: true } },
            parentProfile: {
                select: {
                    id: true,
                    students: {
                        where: { status: "ACTIVE" },
                        select: {
                            schoolId: true,
                            school: {
                                select: {
                                    id: true,
                                    status: true,
                                    deletedAt: true,
                                    groupId: true,
                                },
                            },
                        },
                    },
                },
            },
        },
    });

    if (!user) {
        if (claims?.schoolId) {
            const existingSchool = await prisma.school.findUnique({
                where: { id: claims.schoolId },
                select: { deletedAt: true },
            });
            if (
                existingSchool?.deletedAt !== null && existingSchool?.deletedAt !== undefined ||
                (await wasSchoolIdPurged(claims.schoolId))
            ) {
                return {
                    ok: false,
                    status: 410,
                    code: "TENANT_PURGED",
                    error: "This school portal has been permanently removed. Local offline data will be wiped.",
                };
            }
        }
        return { ok: false, status: 403, error: "Account not found or unavailable." };
    }

    const accessCheck = evaluateUserAccessState({
        accessStatus: user.accessStatus,
        revokedReason: user.revokedReason,
        suspendedUntil: user.suspendedUntil,
        claimTokenVersion,
        dbTokenVersion: user.tokenVersion,
        enforceTokenVersion: true,
    });
    if (!accessCheck.ok) {
        return {
            ok: false,
            status: accessCheck.status,
            code: accessCheck.code,
            error: accessCheck.error,
        };
    }
    if (accessCheck.autoLiftSuspension) {
        await prisma.user
            .update({
                where: { id: user.id },
                data: { accessStatus: "ACTIVE", suspendedUntil: null },
            })
            .catch(() => {});
    }

    const roleUpper = String(user.role || "").toUpperCase() as PortalUserRole;
    if (!allowedRoles.includes(roleUpper)) {
        return {
            ok: false,
            status: 403,
            error: `Forbidden: Requires ${allowedRoles.join(" or ")} access.`,
        };
    }

    const urlParams = new URL(req.url).searchParams;
    const cleanRequestedSchoolId = String(
        requestedSchoolId ||
        urlParams.get("campusId") ||
        req.headers.get("x-portal-campus-id") ||
        req.headers.get("x-campus-id") ||
        ""
    ).trim();
    const requestedActiveClassId =
        String(
            req.headers.get("x-active-class-id") ||
            urlParams.get("activeClassId") ||
            ""
        ).trim() || null;

    if (roleUpper === "DIRECTOR") {
        const groupId = user.directorProfile?.groupId || null;
        if (user.directorProfile?.group?.deletedAt !== null && user.directorProfile?.group?.deletedAt !== undefined) {
            return {
                ok: false,
                status: 410,
                code: "TENANT_PURGED",
                error: "This institution portal has been permanently removed. Local offline data will be wiped.",
            };
        }
        if (user.directorProfile?.group?.approvalStatus === "PENDING") {
            const newlyExpired = await enforceSingleTenantApprovalDeadline({ groupId });
            if (newlyExpired) {
                return {
                    ok: false,
                    status: 403,
                    error: "Onboarding approval window (72h) elapsed without verification. Portal suspended.",
                };
            }
        }
        if (!groupId || user.directorProfile?.group?.status !== "ACTIVE") {
            return {
                ok: false,
                status: 403,
                error: "School Group portal is currently suspended or unavailable.",
            };
        }

        let activeSchoolId: string | null = null;
        if (cleanRequestedSchoolId) {
            const campus = await prisma.school.findFirst({
                where: { id: cleanRequestedSchoolId, groupId, deletedAt: null },
                select: { id: true, status: true },
            });
            if (!campus || campus.status !== "ACTIVE") {
                return {
                    ok: false,
                    status: 403,
                    error: "Selected campus is unavailable or does not belong to this institution.",
                };
            }
            activeSchoolId = campus.id;
        }

        return {
            ok: true,
            context: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: roleUpper,
                    schoolId: null,
                    groupId,
                    subdomain: user.directorProfile?.group?.subdomain || null,
                    studentProfileId: null,
                    teacherProfileId: null,
                    parentProfileId: null,
                    directorProfileId: user.directorProfile?.id || null,
                    adminProfileId: null,
                    tokenVersion: user.tokenVersion ?? 1,
                    adminPermissionScope: null,
                    adminPermissions: ["FULL_ADMIN"],
                    hasClassTeacherRole: false,
                },
                activeSchoolId,
                requestedActiveClassId,
            },
        };
    }

    if (roleUpper === "SUPERADMIN") {
        return {
            ok: true,
            context: {
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: roleUpper,
                    schoolId: cleanRequestedSchoolId || user.schoolId || null,
                    groupId: null,
                    subdomain: null,
                    studentProfileId: null,
                    teacherProfileId: null,
                    parentProfileId: null,
                    directorProfileId: null,
                    adminProfileId: null,
                    tokenVersion: user.tokenVersion ?? 1,
                    adminPermissionScope: null,
                    adminPermissions: ["FULL_ADMIN"],
                    hasClassTeacherRole: false,
                },
                activeSchoolId: cleanRequestedSchoolId || user.schoolId || null,
                requestedActiveClassId,
            },
        };
    }

    // All campus-scoped roles: ADMIN, TEACHER, STUDENT, PARENT
    if (
        user.school?.deletedAt !== null && user.school?.deletedAt !== undefined ||
        (user.school?.group?.deletedAt !== null && user.school?.group?.deletedAt !== undefined)
    ) {
        return {
            ok: false,
            status: 410,
            code: "TENANT_PURGED",
            error: "This school portal has been permanently removed. Local offline data will be wiped.",
        };
    }

    if (
        user.school &&
        (user.school.approvalStatus === "PENDING" || user.school.group?.approvalStatus === "PENDING")
    ) {
        const newlyExpired = await enforceSingleTenantApprovalDeadline({
            schoolId: user.school.id,
            groupId: user.school.groupId,
        });
        if (newlyExpired) {
            return {
                ok: false,
                status: 403,
                error: "Onboarding approval window (72h) elapsed without verification. Portal suspended.",
            };
        }
    }

    if (
        !user.school ||
        user.school.status !== "ACTIVE" ||
        (user.school.group && user.school.group.status !== "ACTIVE")
    ) {
        return {
            ok: false,
            status: 403,
            error: "This school portal is currently suspended or unavailable.",
        };
    }

    if (roleUpper === "ADMIN" && user.adminProfile?.isApproved === false) {
        return {
            ok: false,
            status: 403,
            error: "Your administrator account is awaiting School Director approval.",
        };
    }

    if (roleUpper === "STUDENT" && user.studentProfile?.status === "INACTIVE") {
        return {
            ok: false,
            status: 403,
            error: "This student account is currently inactive.",
        };
    }

    let resolvedActiveSchoolId = user.school.id;
    if (cleanRequestedSchoolId && cleanRequestedSchoolId !== user.school.id) {
        const parentAllowedOnCampus =
            roleUpper === "PARENT" &&
            Boolean(
                user.parentProfile?.students?.some(
                    (s) =>
                        s.schoolId === cleanRequestedSchoolId &&
                        s.school?.status === "ACTIVE" &&
                        s.school?.deletedAt === null &&
                        (!user.school?.groupId || s.school?.groupId === user.school.groupId)
                )
            );
        if (!parentAllowedOnCampus) {
            return {
                ok: false,
                status: 403,
                error: "Forbidden: Account does not belong to the requested campus.",
            };
        }
        resolvedActiveSchoolId = cleanRequestedSchoolId;
    }

    return {
        ok: true,
        context: {
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: roleUpper,
                schoolId: user.school.id,
                groupId: user.school.groupId || null,
                subdomain: user.school.group?.subdomain || user.school.subdomain || null,
                studentProfileId: user.studentProfile?.id || null,
                teacherProfileId: user.teacherProfile?.id || null,
                parentProfileId: user.parentProfile?.id || null,
                directorProfileId: null,
                adminProfileId: user.adminProfile?.id || null,
                tokenVersion: user.tokenVersion ?? 1,
                adminPermissionScope:
                    roleUpper === "ADMIN"
                        ? user.adminProfile?.permissionScope || "FULL_ADMIN"
                        : null,
                adminPermissions:
                    roleUpper === "ADMIN"
                        ? normalizeAdminPermissions(
                            user.adminProfile?.permissions,
                            user.adminProfile?.permissionScope
                        )
                        : [],
                hasClassTeacherRole: Boolean(
                    user.teacherProfile?.classTeacherRoles &&
                    user.teacherProfile.classTeacherRoles.length > 0
                ),
            },
            activeSchoolId: resolvedActiveSchoolId,
            requestedActiveClassId,
        },
    };
}

/**
 * Convenience guard for routes that strictly operate inside one active campus schoolId
 * (either Admin/Teacher/Student/Parent or Director drilling into a campus).
 */
export async function requireCampusPortalAuth(
    req: Request,
    allowedRoles: PortalUserRole[],
    explicitCampusId?: string
): Promise<
    | { ok: true; context: VerifiedPortalApiContext; schoolId: string }
    | { ok: false; response: ReturnType<typeof portalJson> }
> {
    const auth = await authenticatePortalApiRequest(req, allowedRoles, explicitCampusId);
    if (!auth.ok) {
        return {
            ok: false,
            response: portalAuthErrorResponse(auth, req),
        };
    }
    const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
    if (!schoolId) {
        return {
            ok: false,
            response: portalJson(
                { error: "Please select an active campus first." },
                { status: 400 }
            ),
        };
    }
    return { ok: true, context: auth.context, schoolId };
}

