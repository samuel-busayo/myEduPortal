import { NextRequest, NextResponse } from "next/server";
import { prisma as db } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(
    _req: NextRequest,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const cleanId = (id || "").trim();

        if (!cleanId || !/^[a-zA-Z0-9_-]{6,64}$/.test(cleanId)) {
            return NextResponse.json({ error: "Invalid asset id" }, { status: 400 });
        }

        const asset = await db.storedAsset.findUnique({
            where: { id: cleanId },
            select: { data: true, mimeType: true, assetScope: true },
        });

        if (!asset?.data || asset.assetScope !== "PUBLIC_LOGO") {
            return NextResponse.json({ error: "Asset not found" }, { status: 404 });
        }

        const mimeType: string = asset.mimeType || "image/png";
        const headers: Record<string, string> = {
            "Content-Type": mimeType,
            "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
            "Access-Control-Allow-Origin": "*",
            "X-Content-Type-Options": "nosniff",
        };

        if (mimeType === "image/svg+xml") {
            headers["Content-Security-Policy"] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
        }

        return new NextResponse(new Uint8Array(asset.data), {
            status: 200,
            headers,
        });
    } catch (error) {
        console.error("[assets/logos] Failed to serve logo:", error);
        return NextResponse.json({ error: "Failed to load asset" }, { status: 500 });
    }
}

