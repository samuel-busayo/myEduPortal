import { NextRequest, NextResponse } from "next/server";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { runControlRoomDiagnostics } from "@/lib/control-room-diagnostics";
import { executeEncryptedPlatformBackup } from "@/lib/platform-backup";
import { getCachedSession } from "@/lib/server-session";

export const dynamic = "force-dynamic";

export async function GET() {
    try {
        const session = await getCachedSession();
        if (!session?.user || (session.user as any).role !== "SUPERADMIN") {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const report = await runControlRoomDiagnostics();
        return NextResponse.json(report);
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Diagnostics failed" },
            { status: 500 }
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const session = await getCachedSession();
        const user = session?.user as
            | { id?: string; name?: string | null; email?: string | null; role?: string }
            | undefined;
        if (!user || user.role !== "SUPERADMIN") {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }

        const backup = await executeEncryptedPlatformBackup({
            runLifecycleSweep: false,
        });

        await recordAuditLog({
            actorUserId: user.id || null,
            actorName: user.name || null,
            actorEmail: user.email || null,
            actorRole: "SUPERADMIN",
            action: "MANUAL_PLATFORM_BACKUP",
            resourceType: "PlatformBackup",
            resourceId: backup.storagePath,
            ...extractRequestMeta(req),
            metadata: {
                storageBucket: backup.storageBucket,
                encryptedBytes: backup.encryptedBytes,
                prunedExpiredCount: backup.prunedExpiredCount,
            },
        });

        const report = await runControlRoomDiagnostics();
        return NextResponse.json({
            success: true,
            backup,
            report,
        });
    } catch (error: any) {
        return NextResponse.json(
            { error: error?.message || "Encrypted backup trigger failed" },
            { status: 500 }
        );
    }
}
