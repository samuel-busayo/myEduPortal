import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
    authenticatePortalApiRequest,
    signPortalSessionToken,
    verifyPortalSessionToken,
} from "@/lib/portal-token";

export interface WebCbtCampusOption {
    id: string;
    name: string;
    campusName: string;
}

export interface WebCbtSchoolConfig {
    subdomain: string;
    name: string;
    logoUrl?: string;
    themePrimary?: string;
    isMultiCampus?: boolean;
    campuses?: WebCbtCampusOption[];
    campusId?: string;
}

export interface WebCbtStudent {
    id: string;
    name: string;
    admissionNumber: string;
    schoolName: string;
    schoolId: string;
    classId: string;
    classArmId: string | null;
    class: string;
}

export function cleanCbtSubdomainParam(raw: unknown): string {
    let s = decodeURIComponent(String(raw || "")).trim().toLowerCase();
    s = s.replace(/^https?:\/\//i, "").split(/[/?#]/)[0] || "";
    s = s.replace(/:\d+$/, "").replace(/^www\./, "");
    s = s.replace(/\.(?:schmgtportal\.com|localhost)$/i, "");
    if (s.includes(".")) s = s.split(".")[0] || s;
    return s.replace(/[^a-z0-9-]/g, "");
}

export interface ResolvedWebCbtGroup {
    id: string;
    subdomain: string;
    name: string;
    status: string;
    logoUrl: string | null;
    themePrimary: string | null;
    campuses: {
        id: string;
        name: string;
        campusName: string | null;
        subdomain: string;
        logoUrl: string | null;
        themePrimary: string | null;
        status: string;
    }[];
}

export interface ResolvedWebCbtSchool {
    id: string;
    subdomain: string;
    name: string;
    campusName: string | null;
    status: string;
    logoUrl: string | null;
    themePrimary: string | null;
    group: {
        id: string;
        name: string;
        subdomain: string;
        status: string;
        logoUrl: string | null;
        themePrimary: string | null;
    } | null;
}

export async function resolveWebCbtSchoolMetadata(cleanSub: string): Promise<
    | { ok: false; status: number; error: string }
    | {
        ok: true;
        schoolConfig: WebCbtSchoolConfig;
        group: ResolvedWebCbtGroup | null;
        directSchool: ResolvedWebCbtSchool | null;
    }
> {
    const [group, directSchool] = await Promise.all([
        prisma.schoolGroup.findFirst({
            where: { subdomain: { equals: cleanSub, mode: "insensitive" }, deletedAt: null },
            select: {
                id: true,
                subdomain: true,
                name: true,
                status: true,
                logoUrl: true,
                themePrimary: true,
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
                        status: true,
                    },
                },
            },
        }),
        prisma.school.findFirst({
            where: { subdomain: { equals: cleanSub, mode: "insensitive" }, deletedAt: null },
            select: {
                id: true,
                subdomain: true,
                name: true,
                campusName: true,
                status: true,
                logoUrl: true,
                themePrimary: true,
                group: {
                    select: {
                        id: true,
                        name: true,
                        subdomain: true,
                        status: true,
                        deletedAt: true,
                        logoUrl: true,
                        themePrimary: true,
                    },
                },
            },
        }),
    ]);

    if (group) {
        if (group.status !== "ACTIVE") {
            return { ok: false, status: 403, error: "This institution portal is currently suspended." };
        }
        return {
            ok: true,
            group,
            directSchool: null,
            schoolConfig: {
                subdomain: group.subdomain,
                name: group.name,
                logoUrl: group.logoUrl ?? undefined,
                themePrimary: group.themePrimary ?? undefined,
                isMultiCampus: true,
                campuses: group.campuses.map((c) => ({
                    id: c.id,
                    name: c.name,
                    campusName: c.campusName || c.name,
                })),
            },
        };
    }

    if (!directSchool) {
        return {
            ok: false,
            status: 404,
            error: `School "${cleanSub}" was not found. Please verify your School ID.`,
        };
    }

    if (
        directSchool.status !== "ACTIVE" ||
        (directSchool.group &&
            (directSchool.group.status !== "ACTIVE" || directSchool.group.deletedAt))
    ) {
        return { ok: false, status: 403, error: "This school portal is currently suspended." };
    }

    return {
        ok: true,
        group: null,
        directSchool,
        schoolConfig: {
            subdomain: directSchool.subdomain,
            name: directSchool.name,
            logoUrl: directSchool.logoUrl ?? directSchool.group?.logoUrl ?? undefined,
            themePrimary: directSchool.themePrimary ?? directSchool.group?.themePrimary ?? undefined,
            isMultiCampus: false,
        },
    };
}

export async function loadWebCbtStudentContextByUserId(userId: string): Promise<{
    student: WebCbtStudent;
    schoolConfig: WebCbtSchoolConfig;
    excludedSubjectIds: Set<string>;
} | null> {
    const profile = await prisma.studentProfile.findUnique({
        where: { userId },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            admissionNumber: true,
            status: true,
            schoolId: true,
            classId: true,
            classArmId: true,
            class: { select: { name: true } },
            classArm: { select: { name: true } },
            subjectExclusions: { select: { subjectId: true } },
            school: {
                select: {
                    id: true,
                    name: true,
                    campusName: true,
                    subdomain: true,
                    logoUrl: true,
                    themePrimary: true,
                    groupId: true,
                    group: {
                        select: {
                            id: true,
                            name: true,
                            subdomain: true,
                            logoUrl: true,
                            themePrimary: true,
                            campuses: {
                                where: { status: "ACTIVE", deletedAt: null },
                                orderBy: { createdAt: "asc" },
                                select: { id: true, name: true, campusName: true },
                            },
                        },
                    },
                },
            },
        },
    });

    if (!profile || profile.status === "INACTIVE") {
        return null;
    }

    const group = profile.school.group;
    const isMultiCampus = Boolean(group && group.campuses.length > 1);
    const schoolDisplayName = isMultiCampus
        ? `${group!.name} (${profile.school.campusName || profile.school.name})`
        : profile.school.name;

    const student: WebCbtStudent = {
        id: profile.id,
        name: `${profile.firstName} ${profile.lastName}`.trim(),
        admissionNumber: profile.admissionNumber,
        schoolName: schoolDisplayName,
        schoolId: profile.schoolId,
        classId: profile.classId,
        classArmId: profile.classArmId,
        class: profile.classArm?.name
            ? `${profile.class.name} (${profile.classArm.name})`
            : profile.class.name,
    };

    const schoolConfig: WebCbtSchoolConfig = isMultiCampus && group
        ? {
            subdomain: group.subdomain,
            name: group.name,
            logoUrl: profile.school.logoUrl ?? group.logoUrl ?? undefined,
            themePrimary: profile.school.themePrimary ?? group.themePrimary ?? undefined,
            isMultiCampus: true,
            campuses: group.campuses.map((c) => ({
                id: c.id,
                name: c.name,
                campusName: c.campusName || c.name,
            })),
            campusId: profile.school.id,
        }
        : {
            subdomain: profile.school.subdomain,
            name: profile.school.name,
            logoUrl: profile.school.logoUrl ?? group?.logoUrl ?? undefined,
            themePrimary: profile.school.themePrimary ?? group?.themePrimary ?? undefined,
            isMultiCampus: false,
        };

    const excludedSubjectIds = new Set(profile.subjectExclusions.map((e) => e.subjectId));

    return { student, schoolConfig, excludedSubjectIds };
}

export async function authenticateWebCbtStudent(req: Request): Promise<
    | { ok: false; status: number; error: string }
    | {
        ok: true;
        userId: string;
        student: WebCbtStudent;
        schoolConfig: WebCbtSchoolConfig;
        excludedSubjectIds: Set<string>;
    }
> {
    const auth = await authenticatePortalApiRequest(req, ["STUDENT"]);
    if (!auth.ok) {
        return auth;
    }

    const loaded = await loadWebCbtStudentContextByUserId(auth.context.user.id);
    if (!loaded) {
        return { ok: false, status: 403, error: "Active student profile not found." };
    }

    return {
        ok: true,
        userId: auth.context.user.id,
        ...loaded,
    };
}

export async function authenticateWebCbtStudentFast(req: Request): Promise<
    | { ok: false; status: number; error: string }
    | { ok: true; userId: string; studentId: string; schoolId: string }
> {
    const rawToken = req.headers.get("authorization") || req.headers.get("x-portal-token");
    const claims = rawToken ? verifyPortalSessionToken(rawToken) : null;

    let userId: string | null = null;
    if (claims && claims.purpose !== "PORTAL_HANDOFF") {
        if (claims.role && claims.role.toUpperCase() !== "STUDENT") {
            return { ok: false, status: 403, error: "Forbidden: Requires STUDENT access." };
        }
        userId = claims.sub;
    } else if (!rawToken) {
        const session = await getServerSession(authOptions).catch(() => null);
        const sessionUser = session?.user as { id?: string; role?: string } | undefined;
        if (sessionUser?.id) {
            if (sessionUser.role && sessionUser.role.toUpperCase() !== "STUDENT") {
                return { ok: false, status: 403, error: "Forbidden: Requires STUDENT access." };
            }
            userId = sessionUser.id;
        }
    }

    if (!userId) {
        return {
            ok: false,
            status: 401,
            error: "Authentication required or session expired. Please sign in again.",
        };
    }

    const profile = await prisma.studentProfile.findUnique({
        where: { userId },
        select: {
            id: true,
            status: true,
            schoolId: true,
            user: { select: { accessStatus: true, tokenVersion: true } },
            school: {
                select: {
                    status: true,
                    deletedAt: true,
                    group: { select: { status: true } },
                },
            },
        },
    });

    if (!profile || profile.status === "INACTIVE" || profile.user?.accessStatus !== "ACTIVE") {
        return { ok: false, status: 403, error: "Active student profile not found." };
    }
    if (
        claims &&
        claims.purpose !== "PORTAL_HANDOFF" &&
        typeof profile.user?.tokenVersion === "number" &&
        (claims.tv ?? 1) !== profile.user.tokenVersion
    ) {
        return { ok: false, status: 401, error: "Session revoked. Please sign in again." };
    }

    if (
        !profile.school ||
        profile.school.deletedAt !== null ||
        profile.school.status !== "ACTIVE" ||
        (profile.school.group && profile.school.group.status !== "ACTIVE")
    ) {
        return {
            ok: false,
            status: 403,
            error: "This school portal is currently suspended or unavailable.",
        };
    }

    return {
        ok: true,
        userId,
        studentId: profile.id,
        schoolId: profile.schoolId,
    };
}

export function issueWebCbtToken(params: {
    userId: string;
    schoolId: string;
    groupId?: string | null;
    tokenVersion?: number;
}): string {
    return signPortalSessionToken(
        {
            sub: params.userId,
            role: "STUDENT",
            schoolId: params.schoolId,
            groupId: params.groupId ?? null,
            tv: params.tokenVersion ?? 1,
            purpose: "CBT_WEB",
        },
        12 * 60 * 60
    );
}
