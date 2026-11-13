import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma as db } from "@/lib/db";
import { createSignedENotePath, isProd } from "@/lib/enotes-storage";
import { MAX_ANNOUNCEMENT_FILE_BYTES } from "@/lib/announcements";

export async function POST(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as any;
    if (!["DIRECTOR", "SUPERADMIN"].includes(user.role)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    let groupId: string | null = null;
    if (user.role === "DIRECTOR") {
        const profile = await db.directorProfile.findUnique({
            where: { userId: user.id },
            select: { groupId: true },
        });
        groupId = profile?.groupId ?? null;
    } else {
        const firstGroup = await db.schoolGroup.findFirst({
            orderBy: { createdAt: "asc" },
            select: { id: true },
        });
        groupId = firstGroup?.id ?? null;
    }

    if (!groupId) {
        return NextResponse.json({ error: "No school group found for director" }, { status: 403 });
    }

    let body: { fileName?: string; fileSize?: number };
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const { fileName, fileSize } = body;
    if (!fileName) {
        return NextResponse.json({ error: "fileName is required" }, { status: 400 });
    }

    if (typeof fileSize === "number" && fileSize > MAX_ANNOUNCEMENT_FILE_BYTES) {
        return NextResponse.json(
            { error: "File exceeds the maximum allowed size of 20 MB." },
            { status: 400 }
        );
    }

    if (isProd) {
        try {
            const signed = await createSignedENotePath(
                `director-${groupId}`,
                "announcements",
                fileName
            );
            return NextResponse.json({
                provider: "supabase",
                storagePath: signed.storagePath,
                signedUrl: signed.signedUrl,
            });
        } catch (error: any) {
            return NextResponse.json({ error: error.message }, { status: 500 });
        }
    }

    return NextResponse.json({
        provider: "local",
        storagePath: "local",
        signedUrl: `/api/director/announcements/local-upload?groupId=${encodeURIComponent(
            groupId
        )}&fileName=${encodeURIComponent(fileName)}`,
    });
}

