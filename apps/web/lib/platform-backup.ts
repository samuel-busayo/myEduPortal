import { gzipSync } from "zlib";
import { encryptBackupPayload } from "@/lib/backup-crypto";
import { isAuthorizedCronBearer } from "@/lib/cron-auth";
import { prisma } from "@/lib/db";
import { runBillingAndApprovalLifecycleSweep } from "@/lib/saas-billing-server";
import { supabase } from "@/lib/supabase";

export const BACKUP_BUCKET = "platform-backups";
export const BACKUP_RETENTION_DAYS = 30;
export { isAuthorizedCronBearer };

export async function ensurePrivateBackupBucket(): Promise<void> {
    const { data: existing } = await supabase.storage.getBucket(BACKUP_BUCKET);
    if (!existing) {
        const { error: createErr } = await supabase.storage.createBucket(BACKUP_BUCKET, {
            public: false,
            fileSizeLimit: 50 * 1024 * 1024,
        });
        if (createErr && !/already exists/i.test(createErr.message)) {
            throw new Error(`Failed to create private bucket '${BACKUP_BUCKET}': ${createErr.message}`);
        }
        return;
    }

    if (existing.public) {
        const { error: updateErr } = await supabase.storage.updateBucket(BACKUP_BUCKET, {
            public: false,
        });
        if (updateErr) {
            throw new Error(`Failed to lock bucket '${BACKUP_BUCKET}' private: ${updateErr.message}`);
        }
    }
}

export async function pruneExpiredBackups(nowMs: number = Date.now()): Promise<number> {
    const cutoffMs = nowMs - BACKUP_RETENTION_DAYS * 24 * 60 * 60 * 1000;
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

export interface PlatformBackupExecutionResult {
    success: true;
    storageBucket: string;
    storagePath: string;
    encryptedBytes: number;
    retentionDays: number;
    prunedExpiredCount: number;
    billingSweep: Awaited<ReturnType<typeof runBillingAndApprovalLifecycleSweep>> | null;
}

export async function executeEncryptedPlatformBackup(options?: {
    runLifecycleSweep?: boolean;
    now?: Date;
}): Promise<PlatformBackupExecutionResult> {
    const now = options?.now ?? new Date();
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
        retentionDays: BACKUP_RETENTION_DAYS,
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

    const prunedCount = await pruneExpiredBackups(now.getTime()).catch(() => 0);
    const billingSweep = options?.runLifecycleSweep
        ? await runBillingAndApprovalLifecycleSweep(now).catch((err) => {
              console.error("[Cron] Billing/approval sweep failed:", err);
              return null;
          })
        : null;

    return {
        success: true,
        storageBucket: BACKUP_BUCKET,
        storagePath,
        encryptedBytes: encryptedBuffer.byteLength,
        retentionDays: BACKUP_RETENTION_DAYS,
        prunedExpiredCount: prunedCount,
        billingSweep,
    };
}

