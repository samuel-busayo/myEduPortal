import { prisma } from "@/lib/db";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";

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
            (prisma as any).schoolGroup.findFirst({
                where: { subdomain: { equals: cleanSub, mode: "insensitive" } },
                select: {
                    subdomain: true,
                    name: true,
                    status: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    campuses: {
                        where: { status: "ACTIVE", deletedAt: null },
                        orderBy: { createdAt: "asc" },
                        select: { id: true, name: true, campusName: true },
                    },
                },
            }),
            (prisma as any).school.findFirst({
                where: { subdomain: { equals: cleanSub, mode: "insensitive" }, deletedAt: null },
                select: {
                    id: true,
                    subdomain: true,
                    name: true,
                    campusName: true,
                    status: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    group: {
                        select: {
                            status: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
                        },
                    },
                },
            }),
        ]);

        if (group) {
            if (group.status !== "ACTIVE") {
                return portalJson(
                    { error: "This institution portal is currently suspended." },
                    { status: 403 }
                );
            }
            return portalJson({
                isMultiCampus: true,
                subdomain: group.subdomain,
                name: group.name,
                logoUrl: group.logoUrl,
                themePrimary: group.themePrimary,
                themeSecondary: group.themeSecondary,
                campuses: group.campuses.map((c: any) => ({
                    id: c.id,
                    name: c.name,
                    campusName: c.campusName || c.name || "Main Campus",
                })),
            });
        }

        if (!school) {
            return portalJson(
                { error: "School not found. Please verify your School Subdomain / Code." },
                { status: 404 }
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

