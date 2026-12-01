import { NextRequest, NextResponse } from "next/server";
import { prisma as db } from "@/lib/db";
import { PORTAL_CORS_HEADERS, portalOptionsResponse } from "@/lib/portal-cors";

export const runtime = "nodejs";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const cleanId = (id || "").trim();

        if (!cleanId || !/^[a-zA-Z0-9_-]{6,64}$/.test(cleanId)) {
            return NextResponse.json(
                { error: "Invalid asset id" },
                { status: 400, headers: PORTAL_CORS_HEADERS }
            );
        }

        const asset = await db.storedAsset.findUnique({
            where: { id: cleanId },
            select: { data: true, mimeType: true, size: true },
        });

        if (!asset?.data) {
            return NextResponse.json(
                { error: "Asset not found" },
                { status: 404, headers: PORTAL_CORS_HEADERS }
            );
        }

        const mimeType: string = asset.mimeType || "application/octet-stream";
        const headers: Record<string, string> = {
            ...PORTAL_CORS_HEADERS,
            "Content-Type": mimeType,
            "Content-Length": String(asset.size || asset.data.byteLength),
            "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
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
        return NextResponse.json(
            { error: "Failed to load asset" },
            { status: 500, headers: PORTAL_CORS_HEADERS }
        );
    }
}

