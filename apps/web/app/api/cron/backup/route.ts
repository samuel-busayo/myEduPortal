import { NextRequest, NextResponse } from "next/server";
import { gzipSync } from "zlib";
import { encryptBackupPayload } from "@/lib/backup-crypto";
import { prisma } from "@/lib/db";
import { runBillingAndApprovalLifecycleSweep } from "@/lib/saas-billing-server";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const BACKUP_BUCKET = "platform-backups";
const RETENTION_DAYS = 30;

async function ensurePrivateBackupBucket() {
    const { data: existing } = await supabase.storage.getBucket(BACKUP_BUCKET);
    if (!existing) {
        await supabase.storage.createBucket(BACKUP_BUCKET, {
            public: false,
            fileSizeLimit: 50 * 1024 * 1024,
        });
    } else if (existing.public) {
        await supabase.storage.updateBucket(BACKUP_BUCKET, { public: false });
    }
}

async function pruneExpiredBackups(): Promise<number> {
    const cutoffMs = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
    const { data: files } = await supabase.storage.from(BACKUP_BUCKET).list("daily", {
        limit: 200,
    });
    if (!files || files.length === 0) return 0;

    const expiredPaths = files
        .filter((f: any) => {
            if (!f.name || f.name === ".emptyFolderPlaceholder") return false;
            const ts = f.created_at ? new Date(f.created_at).getTime() : 0;
            return ts > 0 && ts < cutoffMs;
        })
        .map((f: any) => `daily/${f.name}`);

    if (expiredPaths.length === 0) return 0;
    await supabase.storage.from(BACKUP_BUCKET).remove(expiredPaths);
    return expiredPaths.length;
}

/**
 * Vercel Cron Job: Encrypted Daily Platform Metadata & Integrity Snapshot
 * Stores gzip + AES-256-GCM ciphertext strictly in a private Supabase bucket with 30-day rolling expiration.
 */
export async function GET(req: NextRequest) {
    const authHeader = req.headers.get("authorization");
    const expectedSecret = process.env.CRON_SECRET?.trim();
    if (!expectedSecret || authHeader !== `Bearer ${expectedSecret}`) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    try {
        const now = new Date();
        const timestamp = now.toISOString().replace(/[:.]/g, "-");
        const storagePath = `daily/snapshot-${timestamp}.enc`;

        const [schools, groups, totals] = await Promise.all([
            prisma.school.findMany({
                select: {
                    id: true,
                    name: true,
                    subdomain: true,
                    status: true,
                    groupId: true,
                    deletedAt: true,
                    deletionScheduledFor: true,
                    createdAt: true,
                },
            }),
            prisma.schoolGroup.findMany({
                select: {
                    id: true,
                    name: true,
                    subdomain: true,
                    status: true,
                    maxCampuses: true,
                    deletedAt: true,
                    createdAt: true,
                },
            }),
            Promise.all([
                prisma.user.count(),
                prisma.studentProfile.count(),
                prisma.teacherProfile.count(),
                prisma.examSubmission.count(),
                prisma.score.count(),
                prisma.auditLog.count(),
            ]),
        ]);

        const snapshotPayload = {
            format: "SchMgtPortal Encrypted Snapshot v2",
            generatedAt: now.toISOString(),
            retentionDays: RETENTION_DAYS,
            counts: {
                schools: schools.length,
                schoolGroups: groups.length,
                users: totals[0],
                students: totals[1],
                teachers: totals[2],
                examSubmissions: totals[3],
                scores: totals[4],
                auditLogs: totals[5],
            },
            schoolGroups: groups,
            schools,
        };

        const compressed = gzipSync(Buffer.from(JSON.stringify(snapshotPayload), "utf8"));
        const encryptedBuffer = encryptBackupPayload(compressed);

        await ensurePrivateBackupBucket();
        const { error: uploadErr } = await supabase.storage
            .from(BACKUP_BUCKET)
            .upload(storagePath, encryptedBuffer, {
                contentType: "application/octet-stream",
                upsert: false,
            });

        if (uploadErr) {
            throw new Error(`Private backup upload failed: ${uploadErr.message}`);
        }

        const prunedCount = await pruneExpiredBackups().catch(() => 0);
        const billingSweep = await runBillingAndApprovalLifecycleSweep(now).catch((err) => {
            console.error("[Cron] Billing/approval sweep failed:", err);
            return null;
        });

        return NextResponse.json({
            success: true,
            storageBucket: BACKUP_BUCKET,
            storagePath,
            encryptedBytes: encryptedBuffer.byteLength,
            retentionDays: RETENTION_DAYS,
            prunedExpiredCount: prunedCount,
            billingSweep,
        });
    } catch (error: any) {
        console.error("[Cron] Encrypted backup failed:", error);
        return NextResponse.json(
            { success: false, error: error?.message || "Backup failed" },
            { status: 500 }
        );
    }
}
