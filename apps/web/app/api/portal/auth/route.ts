import bcrypt from "bcryptjs";
import { recordPortalActivity, resolveUniPortClientTelemetry } from "@/lib/activity-tracker";
import { normalizeAdminPermissions } from "@/lib/admin-rbac";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { signPortalSessionToken } from "@/lib/portal-token";
import {
    hydrateStudentsPassportPhotos,
    resolveProtectedMediaUrl,
} from "@/lib/private-asset-urls";
import { enforceSingleTenantApprovalDeadline } from "@/lib/saas-billing-server";
import { wasSubdomainPurged } from "@/lib/tenant-purge";
import { decryptTotpSecret, matchAndConsumeBackupCode, verifyTotpCode } from "@/lib/totp";

export async function OPTIONS() {
    return portalOptionsResponse();
}

function cleanSubdomainInput(raw: unknown): string {
    let clean = String(raw || "").trim().toLowerCase();
    clean = clean.replace(/^https?:\/\//i, "").split(/[/?#]/)[0] || "";
    clean = clean.replace(/:\d+$/, "").replace(/^www\./, "");
    clean = clean.replace(/\.(?:schmgtportal\.com|localhost)$/i, "");
    if (clean.includes(".")) clean = clean.split(".")[0] || clean;
    return clean.replace(/[^a-z0-9-]/g, "");
}

const PORTAL_USER_SELECT = {
    id: true,
    name: true,
    email: true,
    role: true,
    schoolId: true,
    accessStatus: true,
    tokenVersion: true,
    revokedReason: true,
    suspendedUntil: true,
    school: { select: { id: true, groupId: true } },
    hashedPassword: true,
    mustChangePassword: true,
    adminProfile: { select: { id: true, isApproved: true, roleTitle: true, permissionScope: true, permissions: true } },
    directorProfile: { select: { id: true, groupId: true } },
    teacherProfile: {
        select: {
            id: true,
            classTeacherRoles: {
                include: {
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                },
                orderBy: { createdAt: "asc" as const },
            },
        },
    },
    studentProfile: {
        select: {
            id: true,
            firstName: true,
            lastName: true,
            admissionNumber: true,
            classId: true,
            classArmId: true,
            status: true,
            passportPhoto: true,
            class: { select: { name: true } },
            classArm: { select: { name: true } },
        },
    },
    parentProfile: {
        select: {
            id: true,
            students: {
                where: { status: "ACTIVE" },
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    admissionNumber: true,
                    schoolId: true,
                    classId: true,
                    classArmId: true,
                    school: { select: { id: true, name: true, campusName: true, groupId: true } },
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                },
            },
        },
    },
} as const;

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const {
            subdomain,
            email,
            identifier,
            admissionNumber,
            password,
            pin,
            campusId,
            loginMode,
            totpCode,
        } = body || {};

        const cleanSubdomain = cleanSubdomainInput(subdomain);
        const cleanIdentifier = String(identifier || email || admissionNumber || "").trim();
        const cleanPassword = String(password || pin || "").trim();
        const cleanCampusId = String(campusId || "").trim();
        const requestedMode = String(loginMode || "").trim().toUpperCase();

        if (!cleanSubdomain || !cleanIdentifier || !cleanPassword) {
            return portalJson(
                { error: "School code, Email or Admission No., and Password are required." },
                { status: 400 }
            );
        }

        const isEmail = cleanIdentifier.includes("@");

        const [group, schoolDirect] = await Promise.all([
            prisma.schoolGroup.findFirst({
                where: { subdomain: { equals: cleanSubdomain, mode: "insensitive" } },
                select: {
                    id: true,
                    subdomain: true,
                    name: true,
                    status: true,
                    deletedAt: true,
                    requireAdmin2FA: true,
                    offlineAuthMaxDays: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    campuses: {
                        where: { status: "ACTIVE", deletedAt: null },
                        orderBy: { createdAt: "asc" },
                        select: {
                            id: true,
                            subdomain: true,
                            name: true,
                            campusName: true,
                            requireAdmin2FA: true,
                            offlineAuthMaxDays: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
                        },
                    },
                },
            }),
            prisma.school.findFirst({
                where: { subdomain: { equals: cleanSubdomain, mode: "insensitive" } },
                select: {
                    id: true,
                    subdomain: true,
                    name: true,
                    campusName: true,
                    status: true,
                    deletedAt: true,
                    requireAdmin2FA: true,
                    offlineAuthMaxDays: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    group: {
                        select: {
                            id: true,
                            subdomain: true,
                            name: true,
                            status: true,
                            deletedAt: true,
                            requireAdmin2FA: true,
                            offlineAuthMaxDays: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
                        },
                    },
                },
            }),
        ]);

        let targetSchool: any = null;
        let user: any = null;

        if (group) {
            if (group.deletedAt !== null) {
                return portalJson(
                    {
                        code: "TENANT_PURGED",
                        error: "This school portal network has been permanently deleted.",
                    },
                    { status: 410 }
                );
            }
            if (group.status === "ACTIVE") {
                const expired = await enforceSingleTenantApprovalDeadline({ groupId: group.id });
                if (expired) {
                    return portalJson(
                        { error: "Onboarding approval window (72h) elapsed without verification. Trial forfeited and portal suspended." },
                        { status: 403 }
                    );
                }
            }
            if (group.status !== "ACTIVE") {
                return portalJson(
                    { error: "This school portal network is currently suspended." },
                    { status: 403 }
                );
            }

            const emailUser = isEmail
                ? await prisma.user.findFirst({
                    where: { email: { equals: cleanIdentifier, mode: "insensitive" } },
                    select: PORTAL_USER_SELECT,
                })
                : null;

            const directorCandidate =
                isEmail &&
                    emailUser?.role === "DIRECTOR" &&
                    emailUser.directorProfile?.groupId === group.id
                    ? emailUser
                    : null;

            if (
                requestedMode === "DIRECTOR" ||
                (directorCandidate && requestedMode !== "CAMPUS" && !cleanCampusId)
            ) {
                user = directorCandidate;
                if (!user) {
                    return portalJson(
                        { error: "Invalid School Director email or password for this institution." },
                        { status: 401 }
                    );
                }
            } else {
                const inferredCampusId =
                    isEmail && emailUser?.schoolId
                        ? group.campuses.find((c: any) => c.id === emailUser.schoolId)?.id || ""
                        : isEmail && emailUser?.role === "PARENT"
                          ? group.campuses.find((c: any) =>
                                emailUser.parentProfile?.students?.some((s: any) => s.schoolId === c.id)
                            )?.id || ""
                          : "";

                const campusIdToUse =
                    cleanCampusId ||
                    inferredCampusId ||
                    (group.campuses.length === 1 ? group.campuses[0]?.id : "");

                if (!campusIdToUse) {
                    return portalJson(
                        {
                            error: directorCandidate
                                ? "This is a School Director account. Leave campus unselected or choose Director mode."
                                : isEmail
                                    ? "No matching account found for that email on this institution."
                                    : "Please select your campus before signing in.",
                            code: directorCandidate
                                ? "DIRECTOR_MODE_REQUIRED"
                                : isEmail
                                    ? "ACCOUNT_NOT_FOUND"
                                    : "CAMPUS_REQUIRED",
                        },
                        { status: isEmail && !directorCandidate ? 401 : 400 }
                    );
                }

                const matchedCampus = group.campuses.find((c: any) => c.id === campusIdToUse);
                if (!matchedCampus) {
                    return portalJson(
                        {
                            error: "The selected campus is unavailable. Please re-select your campus.",
                            code: "CAMPUS_INVALID",
                        },
                        { status: 400 }
                    );
                }
                targetSchool = matchedCampus;

                if (isEmail) {
                    const directCampusMatch =
                        emailUser && emailUser.schoolId === targetSchool.id;
                    const parentCampusWardMatch =
                        emailUser?.role === "PARENT" &&
                        emailUser.school?.groupId === group.id &&
                        Boolean(
                            emailUser.parentProfile?.students?.some(
                                (s: any) => s.schoolId === targetSchool.id
                            )
                        );
                    user = directCampusMatch || parentCampusWardMatch ? emailUser : null;
                } else {
                    const stu = await prisma.studentProfile.findFirst({
                        where: {
                            admissionNumber: { equals: cleanIdentifier, mode: "insensitive" },
                            schoolId: targetSchool.id,
                        },
                        select: { user: { select: PORTAL_USER_SELECT } },
                    });
                    if (stu?.user) user = stu.user;
                }
            }
        } else {
            targetSchool = schoolDirect;
            if (!targetSchool) {
                if (await wasSubdomainPurged(cleanSubdomain)) {
                    return portalJson(
                        {
                            code: "TENANT_PURGED",
                            error: "This school portal has been permanently deleted.",
                        },
                        { status: 410 }
                    );
                }
                return portalJson({ error: "School not found." }, { status: 404 });
            }
            if (targetSchool.deletedAt !== null || targetSchool.group?.deletedAt !== null && targetSchool.group?.deletedAt !== undefined) {
                return portalJson(
                    {
                        code: "TENANT_PURGED",
                        error: "This school portal has been permanently deleted.",
                    },
                    { status: 410 }
                );
            }
            if (targetSchool.status === "ACTIVE") {
                const expired = await enforceSingleTenantApprovalDeadline({
                    schoolId: targetSchool.id,
                    groupId: targetSchool.group?.id || null,
                });
                if (expired) {
                    return portalJson(
                        { error: "Onboarding approval window (72h) elapsed without verification. Trial forfeited and portal suspended." },
                        { status: 403 }
                    );
                }
            }
            if (targetSchool.status !== "ACTIVE" || (targetSchool.group && targetSchool.group.status !== "ACTIVE")) {
                return portalJson(
                    { error: "This school portal is currently suspended." },
                    { status: 403 }
                );
            }

            if (isEmail) {
                const directGroupId = targetSchool.group?.id || null;
                const emailUser = await prisma.user.findFirst({
                    where: { email: { equals: cleanIdentifier, mode: "insensitive" } },
                    select: PORTAL_USER_SELECT,
                });
                if (
                    directGroupId &&
                    emailUser?.role === "DIRECTOR" &&
                    emailUser.directorProfile?.groupId === directGroupId
                ) {
                    user = emailUser;
                } else if (
                    emailUser &&
                    (emailUser.schoolId === targetSchool.id ||
                        (emailUser.role === "PARENT" &&
                            directGroupId &&
                            emailUser.school?.groupId === directGroupId &&
                            Boolean(
                                emailUser.parentProfile?.students?.some(
                                    (s: any) => s.schoolId === targetSchool.id
                                )
                            )))
                ) {
                    user = emailUser;
                }
            } else {
                const stu = await prisma.studentProfile.findFirst({
                    where: {
                        admissionNumber: { equals: cleanIdentifier, mode: "insensitive" },
                        schoolId: targetSchool.id,
                    },
                    select: { user: { select: PORTAL_USER_SELECT } },
                });
                if (stu?.user) user = stu.user;
            }
        }

        if (!user) {
            await recordAuditLog({
                schoolId: targetSchool?.id ?? null,
                groupId: group?.id ?? null,
                actorEmail: cleanIdentifier,
                actorRole: "UNKNOWN",
                action: "AUTH_LOGIN_FAILED",
                resourceType: "AUTH_SESSION",
                ...extractRequestMeta(req),
                metadata: { channel: "UNIPORT", subdomain: cleanSubdomain, reason: "ACCOUNT_NOT_FOUND" },
            });
            return portalJson(
                { error: "No matching account found for that Email / Admission No. and school." },
                { status: 401 }
            );
        }

        const roleUpper = String(user.role || "").toUpperCase();
        if (roleUpper === "SUPERADMIN") {
            return portalJson(
                { error: "SuperAdmin accounts must sign in via the web Control Room." },
                { status: 403 }
            );
        }

        if (!["DIRECTOR", "ADMIN", "TEACHER", "STUDENT", "PARENT"].includes(roleUpper)) {
            return portalJson({ error: "Unsupported portal role." }, { status: 403 });
        }

        if (roleUpper === "ADMIN" && user.adminProfile?.isApproved === false) {
            return portalJson(
                { error: "Your administrator account is pending approval by the School Director." },
                { status: 403 }
            );
        }

        if (roleUpper === "STUDENT" && user.studentProfile?.status === "INACTIVE") {
            return portalJson(
                { error: "This student profile is currently inactive. Contact your school admin." },
                { status: 403 }
            );
        }

        const uniPortNow = new Date();
        if (user.accessStatus === "TERMINATED") {
            await recordAuditLog({
                schoolId: targetSchool?.id ?? user.schoolId ?? null,
                groupId: group?.id ?? user.directorProfile?.groupId ?? user.school?.groupId ?? null,
                actorUserId: user.id,
                actorName: user.name,
                actorEmail: user.email,
                actorRole: roleUpper,
                action: "AUTH_LOGIN_FAILED",
                resourceType: "AUTH_SESSION",
                resourceId: user.id,
                ...extractRequestMeta(req),
                metadata: { channel: "UNIPORT", subdomain: cleanSubdomain, reason: "ACCOUNT_TERMINATED" },
            });
            return portalJson(
                {
                    code: "ACCOUNT_TERMINATED",
                    error: user.revokedReason
                        ? `Your portal access has been revoked: ${user.revokedReason}`
                        : "Your portal access has been terminated by your school administrator.",
                },
                { status: 403 }
            );
        }

        if (user.accessStatus === "SUSPENDED") {
            if (user.suspendedUntil && user.suspendedUntil <= uniPortNow) {
                await prisma.user
                    .update({
                        where: { id: user.id },
                        data: { accessStatus: "ACTIVE", suspendedUntil: null },
                    })
                    .catch(() => {});
            } else {
                await recordAuditLog({
                    schoolId: targetSchool?.id ?? user.schoolId ?? null,
                    groupId: group?.id ?? user.directorProfile?.groupId ?? user.school?.groupId ?? null,
                    actorUserId: user.id,
                    actorName: user.name,
                    actorEmail: user.email,
                    actorRole: roleUpper,
                    action: "AUTH_LOGIN_FAILED",
                    resourceType: "AUTH_SESSION",
                    resourceId: user.id,
                    ...extractRequestMeta(req),
                    metadata: { channel: "UNIPORT", subdomain: cleanSubdomain, reason: "ACCOUNT_SUSPENDED" },
                });
                const untilTxt = user.suspendedUntil
                    ? ` until ${user.suspendedUntil.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`
                    : "";
                return portalJson(
                    {
                        code: "ACCOUNT_SUSPENDED",
                        error: user.revokedReason
                            ? `Your account is suspended${untilTxt}: ${user.revokedReason}`
                            : `Your account is suspended${untilTxt}. Please contact your school administrator.`,
                    },
                    { status: 403 }
                );
            }
        }

        if (!user.hashedPassword || !(await bcrypt.compare(cleanPassword, user.hashedPassword))) {
            await recordAuditLog({
                schoolId: targetSchool?.id ?? user.schoolId ?? null,
                groupId: group?.id ?? user.directorProfile?.groupId ?? user.school?.groupId ?? null,
                actorUserId: user.id,
                actorName: user.name,
                actorEmail: user.email,
                actorRole: roleUpper,
                action: "AUTH_LOGIN_FAILED",
                resourceType: "AUTH_SESSION",
                resourceId: user.id,
                ...extractRequestMeta(req),
                metadata: { channel: "UNIPORT", subdomain: cleanSubdomain, reason: "INVALID_PASSWORD" },
            });
            return portalJson(
                { error: "Incorrect password. Please try again." },
                { status: 401 }
            );
        }

        // Enforce RFC 6238 TOTP 2FA when enabled on ADMIN / DIRECTOR
        const totpRow = await prisma.user.findUnique({
            where: { id: user.id },
            select: {
                totpEnabled: true,
                totpSecretEncrypted: true,
                totpBackupCodesHash: true,
            },
        });
        if (totpRow?.totpEnabled && totpRow.totpSecretEncrypted) {
            const cleanTotp = String(totpCode || "").trim();
            if (!cleanTotp) {
                return portalJson(
                    {
                        code: "TWO_FACTOR_REQUIRED",
                        error: "Two-factor authentication is enabled. Enter your 6-digit authenticator or backup code.",
                    },
                    { status: 401 }
                );
            }
            const secret = decryptTotpSecret(totpRow.totpSecretEncrypted);
            const totpValid = secret ? verifyTotpCode(secret, cleanTotp) : false;
            const backupCheck = totpValid
                ? { matched: false, remainingHashes: totpRow.totpBackupCodesHash }
                : matchAndConsumeBackupCode(cleanTotp, totpRow.totpBackupCodesHash || []);

            if (!totpValid && !backupCheck.matched) {
                await recordAuditLog({
                    schoolId: targetSchool?.id ?? user.schoolId ?? null,
                    groupId: group?.id ?? user.directorProfile?.groupId ?? user.school?.groupId ?? null,
                    actorUserId: user.id,
                    actorName: user.name,
                    actorEmail: user.email,
                    actorRole: roleUpper,
                    action: "AUTH_LOGIN_FAILED",
                    resourceType: "AUTH_SESSION",
                    resourceId: user.id,
                    ...extractRequestMeta(req),
                    metadata: { channel: "UNIPORT", subdomain: cleanSubdomain, reason: "INVALID_2FA_CODE" },
                });
                return portalJson(
                    { error: "Invalid authenticator or backup recovery code." },
                    { status: 401 }
                );
            }
            if (backupCheck.matched) {
                await prisma.user.update({
                    where: { id: user.id },
                    data: { totpBackupCodesHash: backupCheck.remainingHashes },
                });
            }
        }

        if (roleUpper === "DIRECTOR") {
            const directorGroup =
                group ||
                (await prisma.schoolGroup.findUnique({
                    where: { id: user.directorProfile?.groupId || targetSchool?.group?.id },
                    select: {
                        id: true,
                        subdomain: true,
                        name: true,
                        logoUrl: true,
                        themePrimary: true,
                        themeSecondary: true,
                        offlineAuthMaxDays: true,
                        campuses: {
                            where: { status: "ACTIVE", deletedAt: null },
                            orderBy: { createdAt: "asc" },
                            select: {
                                id: true,
                                name: true,
                                campusName: true,
                                subdomain: true,
                                logoUrl: true,
                                themePrimary: true,
                                themeSecondary: true,
                            },
                        },
                    },
                }));

            const token = signPortalSessionToken({
                sub: user.id,
                role: "DIRECTOR",
                schoolId: null,
                groupId: directorGroup?.id || user.directorProfile?.groupId || null,
                tv: user.tokenVersion ?? 1,
            });

            const mappedCampuses = (directorGroup?.campuses || []).map((c: any) => ({
                id: c.id,
                name: c.name,
                campusName: c.campusName || c.name || "Campus",
                subdomain: c.subdomain,
                logoUrl: c.logoUrl || directorGroup?.logoUrl || null,
                themePrimary: c.themePrimary || directorGroup?.themePrimary || null,
                themeSecondary: c.themeSecondary || directorGroup?.themeSecondary || null,
            }));

            const telemetry = resolveUniPortClientTelemetry(req);
            await Promise.all([
                recordPortalActivity({
                    userId: user.id,
                    schoolId: null,
                    groupId: directorGroup?.id || user.directorProfile?.groupId || null,
                    platform: telemetry.platform,
                    clientVersion: telemetry.clientVersion,
                }),
                recordAuditLog({
                    schoolId: null,
                    groupId: directorGroup?.id || user.directorProfile?.groupId || null,
                    actorUserId: user.id,
                    actorName: user.name,
                    actorEmail: user.email,
                    actorRole: "DIRECTOR",
                    action: "AUTH_LOGIN_SUCCESS",
                    resourceType: "AUTH_SESSION",
                    resourceId: user.id,
                    ...extractRequestMeta(req),
                    metadata: {
                        channel: "UNIPORT",
                        subdomain: directorGroup?.subdomain || cleanSubdomain,
                        clientVersion: telemetry.clientVersion,
                    },
                }),
            ]);

            return portalJson({
                token,
                school: {
                    id: mappedCampuses[0]?.id || "",
                    name: directorGroup?.name || targetSchool?.name || "School Network",
                    subdomain: directorGroup?.subdomain || cleanSubdomain,
                    groupId: directorGroup?.id || null,
                    groupName: directorGroup?.name || null,
                    isMultiCampus: true,
                    campuses: mappedCampuses,
                    themePrimary: directorGroup?.themePrimary || "#1e3a5f",
                    themeSecondary: directorGroup?.themeSecondary || "#c8a84b",
                    logoUrl: directorGroup?.logoUrl || null,
                    offlineAuthMaxDays: Number(directorGroup?.offlineAuthMaxDays ?? 0),
                },
                user: {
                    id: user.id,
                    userId: user.id,
                    name: user.name || cleanIdentifier,
                    email: user.email,
                    role: "DIRECTOR",
                    roleTitle: "School Director",
                    schoolName: directorGroup?.name || targetSchool?.name || "School Network",
                    schoolId: null,
                    groupId: directorGroup?.id || null,
                    directorProfileId: user.directorProfile?.id || null,
                    subdomain: directorGroup?.subdomain || cleanSubdomain,
                    campusName: "Executive Network",
                    schoolLogoUrl: directorGroup?.logoUrl || null,
                    themePrimary: directorGroup?.themePrimary || null,
                    themeSecondary: directorGroup?.themeSecondary || null,
                    mustChangePassword: Boolean(user.mustChangePassword),
                    mustSetup2FA: false,
                    campuses: mappedCampuses,
                },
            });
        }

        const schoolLogoUrl =
            targetSchool.logoUrl || group?.logoUrl || targetSchool.group?.logoUrl || null;
        const themePrimary =
            targetSchool.themePrimary || group?.themePrimary || targetSchool.group?.themePrimary || null;
        const themeSecondary =
            targetSchool.themeSecondary || group?.themeSecondary || targetSchool.group?.themeSecondary || null;

        const token = signPortalSessionToken({
            sub: user.id,
            role: roleUpper,
            schoolId: roleUpper === "PARENT" ? user.schoolId || targetSchool.id : targetSchool.id,
            groupId: group?.id || targetSchool.group?.id || null,
            tv: user.tokenVersion ?? 1,
        });

        const studentClassName = user.studentProfile
            ? user.studentProfile.classArm
                ? `${user.studentProfile.class?.name || ""} ${user.studentProfile.classArm.name}`
                : user.studentProfile.class?.name || "Unassigned"
            : null;

        const mappedClassTeacherRoles = (user.teacherProfile?.classTeacherRoles || []).map((r: any) => ({
            id: r.id,
            classId: r.classId,
            className: r.class?.name || "",
            classArmId: r.classArmId ?? null,
            classArmName: r.classArm?.name || null,
        }));

        const rawParentChildren = (user.parentProfile?.students || []).map((s: any) => ({
            id: s.id,
            name: `${s.firstName} ${s.lastName}`.trim(),
            firstName: s.firstName,
            lastName: s.lastName,
            admissionNumber: s.admissionNumber,
            schoolId: s.schoolId,
            campusName: s.school?.campusName || s.school?.name || targetSchool.campusName || targetSchool.name,
            classId: s.classId,
            classArmId: s.classArmId ?? null,
            className: s.classArm
                ? `${s.class?.name || ""} ${s.classArm.name}`
                : s.class?.name || "",
            classArmName: s.classArm?.name || null,
            passportPhoto: s.passportPhoto ?? null,
        }));
        const [signedStudentPhoto, mappedParentChildren] = await Promise.all([
            resolveProtectedMediaUrl(user.studentProfile?.passportPhoto, {
                schoolId: targetSchool.id,
            }),
            hydrateStudentsPassportPhotos(rawParentChildren),
        ]);

        const resolvedSubdomain =
            group?.subdomain ||
            targetSchool.group?.subdomain ||
            targetSchool.subdomain ||
            cleanSubdomain;

        const resolvedCampuses = (group?.campuses || [targetSchool]).map((c: any) => ({
            id: c.id,
            name: c.name,
            campusName: c.campusName || c.name || "Campus",
            subdomain: c.subdomain,
            logoUrl: c.logoUrl || group?.logoUrl || targetSchool.group?.logoUrl || null,
            themePrimary:
                c.themePrimary || group?.themePrimary || targetSchool.group?.themePrimary || null,
            themeSecondary:
                c.themeSecondary ||
                group?.themeSecondary ||
                targetSchool.group?.themeSecondary ||
                null,
        }));

        const campusTelemetry = resolveUniPortClientTelemetry(req);
        await Promise.all([
            recordPortalActivity({
                userId: user.id,
                schoolId: targetSchool.id,
                groupId: group?.id || targetSchool.group?.id || null,
                platform: campusTelemetry.platform,
                clientVersion: campusTelemetry.clientVersion,
            }),
            recordAuditLog({
                schoolId: targetSchool.id,
                groupId: group?.id || targetSchool.group?.id || null,
                actorUserId: user.id,
                actorName: user.name,
                actorEmail: user.email,
                actorRole: roleUpper,
                action: "AUTH_LOGIN_SUCCESS",
                resourceType: "AUTH_SESSION",
                resourceId: user.id,
                ...extractRequestMeta(req),
                metadata: {
                    channel: "UNIPORT",
                    subdomain: resolvedSubdomain,
                    clientVersion: campusTelemetry.clientVersion,
                },
            }),
        ]);

        return portalJson({
            token,
            school: {
                id: targetSchool.id,
                name: group?.name || targetSchool.name,
                campusName: targetSchool.campusName || null,
                subdomain: resolvedSubdomain,
                groupId: group?.id || targetSchool.group?.id || null,
                groupName: group?.name || targetSchool.group?.name || null,
                isMultiCampus: Boolean(group && resolvedCampuses.length > 1),
                campuses: resolvedCampuses,
                themePrimary: themePrimary || "#1e3a5f",
                themeSecondary: themeSecondary || "#c8a84b",
                logoUrl: schoolLogoUrl,
                offlineAuthMaxDays: Number(
                    targetSchool.offlineAuthMaxDays ||
                        group?.offlineAuthMaxDays ||
                        targetSchool.group?.offlineAuthMaxDays ||
                        0
                ),
            },
            user: {
                id: user.id,
                userId: user.id,
                name: user.name || cleanIdentifier,
                email: user.email,
                role: roleUpper,
                roleTitle:
                    roleUpper === "ADMIN"
                        ? user.adminProfile?.roleTitle || "School Admin"
                        : roleUpper === "TEACHER"
                            ? user.teacherProfile?.classTeacherRoles?.length
                                ? "Class Teacher & Educator"
                                : "Subject Teacher"
                            : roleUpper === "STUDENT"
                                ? user.studentProfile?.admissionNumber || "Student"
                                : "Parent / Guardian",
                schoolName: targetSchool.name,
                schoolId: targetSchool.id,
                groupId: group?.id || targetSchool.group?.id || null,
                subdomain: resolvedSubdomain,
                campusName: targetSchool.campusName || null,
                schoolLogoUrl,
                themePrimary,
                themeSecondary,
                mustChangePassword: Boolean(user.mustChangePassword),
                mustSetup2FA:
                    roleUpper === "ADMIN" &&
                    !totpRow?.totpEnabled &&
                    Boolean(
                        targetSchool?.requireAdmin2FA ||
                            group?.requireAdmin2FA ||
                            targetSchool?.group?.requireAdmin2FA
                    ),
                adminProfileId: user.adminProfile?.id || null,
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
                directorProfileId: null,
                teacherProfileId: user.teacherProfile?.id || null,
                studentProfileId: user.studentProfile?.id || null,
                parentProfileId: user.parentProfile?.id || null,
                admissionNumber: user.studentProfile?.admissionNumber || null,
                classId: user.studentProfile?.classId || null,
                classArmId: user.studentProfile?.classArmId ?? null,
                className: user.studentProfile?.class?.name || null,
                classArmName: user.studentProfile?.classArm?.name || null,
                passportPhoto: signedStudentPhoto,
                hasClassTeacherRole: mappedClassTeacherRoles.length > 0,
                classTeacherRoles: mappedClassTeacherRoles,
                classTeacherAssignments: mappedClassTeacherRoles,
                children: mappedParentChildren,
                studentProfile: user.studentProfile
                    ? {
                        id: user.studentProfile.id,
                        name: user.name || `${user.studentProfile.firstName} ${user.studentProfile.lastName}`.trim(),
                        admissionNumber: user.studentProfile.admissionNumber,
                        schoolName: targetSchool.name,
                        schoolId: targetSchool.id,
                        classId: user.studentProfile.classId,
                        classArmId: user.studentProfile.classArmId ?? null,
                        class: studentClassName || "Unassigned",
                        passportPhoto: signedStudentPhoto,
                    }
                    : null,
                parentChildren: mappedParentChildren,
            },
        });
    } catch (error) {
        console.error("[UniPort Auth] Error:", error);
        return portalJson(
            { error: "Server error during sign in." },
            { status: 500 }
        );
    }
}

