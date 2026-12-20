import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { buildSchoolGroupPortabilityArchive } from "@/lib/portability-export";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/control-room/export-group/[groupId]
 * Downloads a multi-campus institution-wide portability archive ZIP for Control Room operators.
 */
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ groupId: string }> }
) {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "SUPERADMIN") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { groupId } = await params;
    const archive = await buildSchoolGroupPortabilityArchive(groupId);
    if (!archive) {
        return NextResponse.json({ error: "Institution group not found." }, { status: 404 });
    }

    const actor = session.user as any;
    await recordAuditLog({
        groupId,
        actorUserId: actor.id || null,
        actorName: actor.name || "SuperAdmin",
        actorEmail: actor.email || null,
        actorRole: "SUPERADMIN",
        action: "EXPORT_CONTROL_ROOM_GROUP_ZIP",
        resourceType: "SCHOOL_GROUP",
        resourceId: groupId,
        ...extractRequestMeta(req),
        metadata: {
            filename: archive.filename,
            campusCount: archive.manifest.group?.campusCount ?? 0,
        },
    });

    return new NextResponse(new Uint8Array(archive.zipBuffer), {
        status: 200,
        headers: {
            "Content-Type": "application/zip",
            "Content-Disposition": `attachment; filename="${archive.filename}"`,
            "Content-Length": archive.zipBuffer.byteLength.toString(),
            "Cache-Control": "no-store",
        },
    });
}

