import { NextRequest, NextResponse } from "next/server";
import { prisma as db } from "@/lib/db";
import {
    getCorsHeadersForOrigin,
    portalJson,
    portalOptionsResponse,
} from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import { verifyAssetAccessToken } from "@/lib/private-asset-urls";

export const runtime = "nodejs";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

export async function GET(
    req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const cleanId = (id || "").trim();

        if (!cleanId || !/^[a-zA-Z0-9_-]{6,64}$/.test(cleanId)) {
            return portalJson({ error: "Invalid asset id" }, { status: 400 }, req);
        }

        const tokenParam = req.nextUrl.searchParams.get("st");
        const tokenClaims = tokenParam ? verifyAssetAccessToken(tokenParam, cleanId) : null;

        let portalAuth: Awaited<ReturnType<typeof authenticatePortalApiRequest>> | null = null;
        if (!tokenClaims) {
            portalAuth = await authenticatePortalApiRequest(req, [
                "DIRECTOR",
                "ADMIN",
                "TEACHER",
                "STUDENT",
                "PARENT",
                "SUPERADMIN",
            ]);
            if (!portalAuth.ok) {
                return portalJson(
                    { error: portalAuth.error },
                    { status: portalAuth.status },
                    req
                );
            }
        }

        const asset = await db.storedAsset.findUnique({
            where: { id: cleanId },
            select: {
                data: true,
                mimeType: true,
                size: true,
                schoolId: true,
                assetScope: true,
            },
        });

        if (!asset?.data) {
            return portalJson({ error: "Asset not found" }, { status: 404 }, req);
        }

        if (tokenClaims) {
            if (
                tokenClaims.schoolId &&
                asset.schoolId &&
                tokenClaims.schoolId !== asset.schoolId
            ) {
                return portalJson({ error: "Forbidden" }, { status: 403 }, req);
            }
        } else if (portalAuth?.ok && asset.assetScope !== "PUBLIC_LOGO" && asset.schoolId) {
            const user = portalAuth.context.user;
            let allowed = false;
            if (user.role === "SUPERADMIN") {
                allowed = true;
            } else if (user.role === "DIRECTOR") {
                const school = await db.school.findUnique({
                    where: { id: asset.schoolId },
                    select: { groupId: true },
                });
                allowed = Boolean(user.groupId && school?.groupId === user.groupId);
            } else if (user.role === "PARENT") {
                if (user.schoolId === asset.schoolId) {
                    allowed = true;
                } else if (user.parentProfileId) {
                    const wardInSchool = await db.studentProfile.findFirst({
                        where: {
                            parentId: user.parentProfileId,
                            schoolId: asset.schoolId,
                            status: "ACTIVE",
                        },
                        select: { id: true },
                    });
                    allowed = Boolean(wardInSchool);
                }
            } else {
                allowed = user.schoolId === asset.schoolId;
            }

            if (!allowed) {
                return portalJson({ error: "Forbidden" }, { status: 403 }, req);
            }
        }

        const mimeType: string = asset.mimeType || "application/octet-stream";
        const headers: Record<string, string> = {
            ...getCorsHeadersForOrigin(req.headers.get("origin")),
            "Content-Type": mimeType,
            "Content-Length": String(asset.size || asset.data.byteLength),
            "Cache-Control": "private, no-store, max-age=0",
            "Vary": "Authorization, Cookie, Origin",
            "X-Content-Type-Options": "nosniff",
        };

        if (mimeType === "image/svg+xml" || mimeType === "text/html") {
            headers["Content-Security-Policy"] =
                "default-src 'none'; style-src 'unsafe-inline'; sandbox";
        }

        return new NextResponse(new Uint8Array(asset.data), {
            status: 200,
            headers,
        });
    } catch (error) {
        console.error("[assets/files] Failed to serve asset:", error);
        return portalJson({ error: "Failed to load asset" }, { status: 500 }, req);
    }
}

