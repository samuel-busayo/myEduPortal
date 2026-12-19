import { prisma as db } from "@/lib/db";
import { resolveServerPdfImageSrc } from "@/lib/logo-storage";
import type { SchoolBroadsheetBranding } from "@/lib/portal-broadsheet";

/**
 * Fetches complete school branding (official report name, campus name, logo data URI,
 * primary & secondary theme colors, motto/slogan, contact metadata, promotion threshold)
 * for branded broadsheet PDF exports.
 */
export async function fetchSchoolBroadsheetBranding(
    schoolId: string,
    resolveLogo = true
): Promise<SchoolBroadsheetBranding> {
    const [school, reportSettings] = await Promise.all([
        db.school.findUnique({
            where: { id: schoolId },
            select: {
                name: true,
                campusName: true,
                logoUrl: true,
                email: true,
                themePrimary: true,
                themeSecondary: true,
                group: {
                    select: {
                        name: true,
                        logoUrl: true,
                        email: true,
                        themePrimary: true,
                        themeSecondary: true,
                    },
                },
            },
        }),
        db.reportSettings.findUnique({
            where: { schoolId },
            select: {
                reportSchoolName: true,
                slogan: true,
                address: true,
                telephone: true,
                email: true,
                promotionThreshold: true,
            },
        }),
    ]);

    const resolvedSchoolName =
        reportSettings?.reportSchoolName?.trim() || school?.name || "School System";
    const resolvedLogoUrl = school?.logoUrl || school?.group?.logoUrl || null;
    const logoDataUrl =
        resolveLogo && resolvedLogoUrl
            ? await resolveServerPdfImageSrc(resolvedLogoUrl)
            : null;

    return {
        schoolName: resolvedSchoolName,
        reportSchoolName: reportSettings?.reportSchoolName || null,
        campusName: school?.campusName || null,
        motto: reportSettings?.slogan || null,
        address: reportSettings?.address || null,
        telephone: reportSettings?.telephone || null,
        email: reportSettings?.email || school?.email || school?.group?.email || null,
        logoUrl: resolvedLogoUrl,
        logoDataUrl,
        themePrimary: school?.themePrimary || school?.group?.themePrimary || "#141f52",
        themeSecondary: school?.themeSecondary || school?.group?.themeSecondary || "#f59e0b",
        promotionThreshold: reportSettings?.promotionThreshold ?? 40,
    };
}

