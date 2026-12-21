import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getPortalRole } from "@/app/actions/user-role";
import { evaluateUserAccessState } from "@/lib/portal-token";

/**
 * Request-deduplicated NextAuth session reader for Server Components & Layouts.
 */
export const getCachedSession = cache(async () => {
    return getServerSession(authOptions);
});

/**
 * Request-deduplicated portal role resolver (avoids redundant classTeacher lookups across nested layouts).
 */
export const getCachedPortalRole = cache(
    async (userId: string, baseRole: string) => {
        return getPortalRole(userId, baseRole);
    }
);

export interface PortalBrandingData {
    schoolName: string;
    schoolLogoUrl: string | null;
    isSuspended: boolean;
    suspensionReason: string | null;
    themePrimary: string | null;
    themeSecondary: string | null;
}

const DEFAULT_BRANDING: PortalBrandingData = {
    schoolName: "SchMgtPortal System",
    schoolLogoUrl: null,
    isSuspended: false,
    suspensionReason: null,
    themePrimary: null,
    themeSecondary: null,
};

const fetchSchoolBrandingCached = unstable_cache(
    async (schoolId: string): Promise<PortalBrandingData> => {
        const sch = await (prisma as any).school.findUnique({
            where: { id: schoolId },
            select: {
                name: true,
                campusName: true,
                logoUrl: true,
                themePrimary: true,
                themeSecondary: true,
                status: true,
                suspensionReason: true,
                group: {
                    select: {
                        name: true,
                        logoUrl: true,
                        themePrimary: true,
                        themeSecondary: true,
                        status: true,
                        suspensionReason: true,
                    },
                },
            },
        });

        if (!sch) return DEFAULT_BRANDING;

        const grp = sch.group;
        return {
            schoolName: sch.campusName ? `${grp?.name || sch.name} — ${sch.campusName}` : sch.name,
            schoolLogoUrl: sch.logoUrl || grp?.logoUrl || null,
            themePrimary: sch.themePrimary || grp?.themePrimary || null,
            themeSecondary: sch.themeSecondary || grp?.themeSecondary || null,
            isSuspended: sch.status === "SUSPENDED" || grp?.status === "SUSPENDED",
            suspensionReason: sch.suspensionReason || grp?.suspensionReason || null,
        };
    },
    ["portal-school-branding"],
    { revalidate: 120, tags: ["tenant-branding"] }
);

const fetchGroupBrandingCached = unstable_cache(
    async (groupId: string): Promise<PortalBrandingData> => {
        const grp = await (prisma as any).schoolGroup.findUnique({
            where: { id: groupId },
            select: {
                name: true,
                logoUrl: true,
                themePrimary: true,
                themeSecondary: true,
                status: true,
                suspensionReason: true,
            },
        });

        if (!grp) return DEFAULT_BRANDING;

        return {
            schoolName: grp.name,
            schoolLogoUrl: grp.logoUrl,
            themePrimary: grp.themePrimary,
            themeSecondary: grp.themeSecondary,
            isSuspended: grp.status === "SUSPENDED",
            suspensionReason: grp.suspensionReason,
        };
    },
    ["portal-group-branding"],
    { revalidate: 120, tags: ["tenant-branding"] }
);

/**
 * Fetches cached school or institutional group branding & suspension status for PortalLayout.
 */
export async function getPortalBranding(
    userId: string | undefined,
    baseRole: string | undefined,
    schoolId: string | null | undefined,
    groupId: string | null | undefined
): Promise<PortalBrandingData> {
    const upperRole = (baseRole || "").toUpperCase();

    if (upperRole === "DIRECTOR") {
        if (groupId) {
            return fetchGroupBrandingCached(groupId);
        }
        if (userId) {
            const profile = await (prisma as any).directorProfile.findUnique({
                where: { userId },
                select: { groupId: true },
            });
            if (profile?.groupId) {
                return fetchGroupBrandingCached(profile.groupId);
            }
        }
        return DEFAULT_BRANDING;
    }

    if (schoolId) {
        return fetchSchoolBrandingCached(schoolId);
    }

    return DEFAULT_BRANDING;
}

/**
 * Verifies live `accessStatus` and `tokenVersion` inside Server Actions so revoked or
 * terminated users cannot execute any mutation even with a cached NextAuth cookie.
 */
export async function assertActiveServerUserSession(userId: string, claimTokenVersion?: unknown) {
    const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: {
            accessStatus: true,
            tokenVersion: true,
            revokedReason: true,
            suspendedUntil: true,
        },
    });
    if (!dbUser) {
        throw new Error("Unauthorized");
    }
    const check = evaluateUserAccessState({
        accessStatus: dbUser.accessStatus,
        revokedReason: dbUser.revokedReason,
        suspendedUntil: dbUser.suspendedUntil,
        claimTokenVersion: typeof claimTokenVersion === "number" ? claimTokenVersion : 1,
        dbTokenVersion: dbUser.tokenVersion,
        enforceTokenVersion: true,
    });
    if (!check.ok) {
        throw new Error(check.error);
    }
    if (check.autoLiftSuspension) {
        await prisma.user
            .update({
                where: { id: userId },
                data: { accessStatus: "ACTIVE", suspendedUntil: null },
            })
            .catch(() => {});
    }
}

