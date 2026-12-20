import { NextRequest, NextResponse } from "next/server";
import {
    executeEncryptedPlatformBackup,
    isAuthorizedCronBearer,
} from "@/lib/platform-backup";

export const dynamic = "force-dynamic";

/**
 * Vercel Cron Job: Encrypted Daily Platform Metadata & Integrity Snapshot
 * Stores gzip + AES-256-GCM ciphertext strictly in a private Supabase bucket with 30-day rolling expiration.
 */
export async function GET(req: NextRequest) {
    const authHeader = req.headers.get("authorization");
    if (!isAuthorizedCronBearer(authHeader, process.env.CRON_SECRET)) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const result = await executeEncryptedPlatformBackup({
            runLifecycleSweep: true,
        });
        return NextResponse.json(result);
    } catch (error: any) {
        console.error("[Cron] Encrypted backup failed:", error);
        return NextResponse.json(
            { success: false, error: error?.message || "Backup failed" },
            { status: 500 }
        );
    }
}
