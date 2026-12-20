import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { wasSubdomainPurged } from "@/lib/tenant-purge";

export async function OPTIONS() {
    return portalOptionsResponse();
}

function cleanSubdomainParam(raw: string): string {
    let s = decodeURIComponent(String(raw || "")).trim().toLowerCase();
    s = s.replace(/^https?:\/\//i, "").split(/[/?#]/)[0] || "";
    s = s.replace(/:\d+$/, "").replace(/^www\./, "");
    s = s.replace(/\.(?:schmgtportal\.com|localhost)$/i, "");
    if (s.includes(".")) s = s.split(".")[0] || s;
    return s.replace(/[^a-z0-9-]/g, "");
}

export async function GET(
    _req: Request,
    context: { params: Promise<{ subdomain: string }> }
) {
    try {
        const { subdomain } = await context.params;
        const cleanSub = cleanSubdomainParam(subdomain);

        if (!cleanSub) {
            return portalJson({ error: "School subdomain is required." }, { status: 400 });
        }

        const [group, school] = await Promise.all([
            prisma.schoolGroup.findFirst({
                where: { subdomain: { equals: cleanSub, mode: "insensitive" } },
                select: {
                    id: true,
                    subdomain: true,
                    name: true,
                    status: true,
                    deletedAt: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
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
            }),
            prisma.school.findFirst({
                where: { subdomain: { equals: cleanSub, mode: "insensitive" } },
                select: {
                    id: true,
                    subdomain: true,
                    name: true,
                    campusName: true,
                    status: true,
                    deletedAt: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    group: {
                        select: {
                            id: true,
                            name: true,
                            subdomain: true,
                            status: true,
                            deletedAt: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
                        },
                    },
                },
            }),
        ]);

        if (group) {
            if (group.deletedAt !== null) {
                return portalJson(
                    {
                        code: "TENANT_PURGED",
                        error: "This school portal has been permanently removed. Local offline data will be wiped.",
                    },
                    { status: 410 }
                );
            }
            if (group.status !== "ACTIVE") {
                return portalJson(
                    { error: "This institution portal is currently suspended." },
                    { status: 403 }
                );
            }
            return portalJson({
                isMultiCampus: true,
                schoolId: group.campuses[0]?.id || "",
                groupId: group.id,
                groupName: group.name,
                subdomain: group.subdomain,
                name: group.name,
                logoUrl: group.logoUrl,
                themePrimary: group.themePrimary,
                themeSecondary: group.themeSecondary,
                campuses: group.campuses.map((c: any) => ({
                    id: c.id,
                    name: c.name,
                    campusName: c.campusName || c.name || "Main Campus",
                    subdomain: c.subdomain,
                    logoUrl: c.logoUrl || group.logoUrl || null,
                    themePrimary: c.themePrimary || group.themePrimary || null,
                    themeSecondary: c.themeSecondary || group.themeSecondary || null,
                })),
            });
        }

        if (!school) {
            if (await wasSubdomainPurged(cleanSub)) {
                return portalJson(
                    {
                        code: "TENANT_PURGED",
                        error: "This school portal has been permanently removed. Local offline data will be wiped.",
                    },
                    { status: 410 }
                );
            }
            return portalJson(
                { error: "School not found. Please verify your School Subdomain / Code." },
                { status: 404 }
            );
        }

        if (school.deletedAt !== null || school.group?.deletedAt !== null && school.group?.deletedAt !== undefined) {
            return portalJson(
                {
                    code: "TENANT_PURGED",
                    error: "This school portal has been permanently removed. Local offline data will be wiped.",
                },
                { status: 410 }
            );
        }

        if (school.status !== "ACTIVE" || (school.group && school.group.status !== "ACTIVE")) {
            return portalJson(
                { error: "This school portal is currently suspended." },
                { status: 403 }
            );
        }

        return portalJson({
            isMultiCampus: false,
            schoolId: school.id,
            groupId: school.group?.id || null,
            groupName: school.group?.name || null,
            subdomain: school.subdomain,
            name: school.name,
            campusName: school.campusName || null,
            logoUrl: school.logoUrl || school.group?.logoUrl || null,
            themePrimary: school.themePrimary || school.group?.themePrimary || null,
            themeSecondary: school.themeSecondary || school.group?.themeSecondary || null,
            campuses: [],
        });
    } catch (error) {
        console.error("[UniPort Provision] Error:", error);
        return portalJson(
            { error: "Server error during school provisioning." },
            { status: 500 }
        );
    }
}

