import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { buildSchoolPortabilityArchive } from "@/lib/portability-export";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/control-room/export/[schoolId]
 *
 * Downloads a complete NDPA portability ZIP archive containing JSON & CSV datasets
 * strictly scoped to `schoolId`. Restricted to authenticated SUPERADMIN on Control Room.
 */
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ schoolId: string }> }
) {
    const session = await getServerSession(authOptions);
    if (!session?.user || (session.user as any).role !== "SUPERADMIN") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { schoolId } = await params;
    const archive = await buildSchoolPortabilityArchive(schoolId);
    if (!archive) {
        return NextResponse.json({ error: "School not found." }, { status: 404 });
    }

    const actor = session.user as any;
    await recordAuditLog({
        schoolId,
        actorUserId: actor.id || null,
        actorName: actor.name || "SuperAdmin",
        actorEmail: actor.email || null,
        actorRole: "SUPERADMIN",
        action: "EXPORT_CONTROL_ROOM_ZIP",
        resourceType: "SCHOOL",
        resourceId: schoolId,
        ...extractRequestMeta(req),
        metadata: {
            schoolName: archive.manifest.school?.name,
            subdomain: archive.manifest.school?.subdomain,
            filename: archive.filename,
            recordCounts: archive.manifest.recordCounts,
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
