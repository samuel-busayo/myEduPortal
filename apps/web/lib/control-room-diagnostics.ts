import { recordAuditLog } from "@/lib/audit-log";
import {
    extractAssetIdsFromTextOrUrl,
    type ProbeStatus,
    worstProbeStatus,
} from "@/lib/control-room-health-utils";
import { prisma } from "@/lib/db";
import { supabase } from "@/lib/supabase";

export type { ProbeStatus };

export interface DiagnosticCheckItem {
    id: string;
    label: string;
    category: "DATABASE" | "SECURITY" | "STORAGE" | "BACKEND" | "EMAIL";
    status: ProbeStatus;
    latencyMs: number | null;
    summary: string;
    detail?: string;
}

export interface TableSizeStat {
    tableName: string;
    totalBytes: number;
    rowEstimate: number;
}

export interface HealthDiagnosticsReport {
    checkedAt: string;
    overallStatus: ProbeStatus;
    checks: DiagnosticCheckItem[];
    topTables: TableSizeStat[];
    openAlertsCount: number;
    latestBackup: {
        fileName: string | null;
        createdAt: string | null;
        ageHours: number | null;
        sizeBytes: number | null;
    };
}

const DEFAULT_RENDER_API_URL = "https://my-edu-portal-api.onrender.com";

export { extractAssetIdsFromTextOrUrl };

export async function runControlRoomDiagnostics(): Promise<HealthDiagnosticsReport> {
    const checks: DiagnosticCheckItem[] = [];
    let topTables: TableSizeStat[] = [];
    let latestBackup: HealthDiagnosticsReport["latestBackup"] = {
        fileName: null,
        createdAt: null,
        ageHours: null,
        sizeBytes: null,
    };

    // 1. PostgreSQL / Supavisor latency check
    const dbStart = Date.now();
    try {
        await prisma.$queryRaw`SELECT 1`;
        const latencyMs = Date.now() - dbStart;
        checks.push({
            id: "postgres-ping",
            label: "PostgreSQL & Supavisor Pool",
            category: "DATABASE",
            status: latencyMs > 1800 ? "WARNING" : "HEALTHY",
            latencyMs,
            summary: `Connected (${latencyMs} ms roundtrip)`,
            detail: "Primary AWS eu-north-1 (Stockholm) pooler responding normally.",
        });
    } catch (err: any) {
        checks.push({
            id: "postgres-ping",
            label: "PostgreSQL & Supavisor Pool",
            category: "DATABASE",
            status: "CRITICAL",
            latencyMs: Date.now() - dbStart,
            summary: "Database connection failed",
            detail: err?.message || "Unable to query primary PostgreSQL instance.",
        });
    }

    // 2. RLS & AuditLog Trigger Integrity check
    const rlsStart = Date.now();
    try {
        const [rlsSummary, exposedPolicies, auditTriggers] = await Promise.all([
            prisma.$queryRaw<Array<{ total_tables: number; rls_enabled: number }>>`
                SELECT
                    count(*)::int AS total_tables,
                    count(*) FILTER (WHERE c.relrowsecurity = true)::int AS rls_enabled
                FROM pg_class c
                JOIN pg_namespace n ON n.oid = c.relnamespace
                WHERE n.nspname = 'public'
                  AND c.relkind = 'r'
                  AND c.relname <> '_prisma_migrations'
            `,
            prisma.$queryRaw<Array<{ cnt: number }>>`
                SELECT count(*)::int AS cnt
                FROM pg_policies
                WHERE schemaname = 'public'
                  AND (roles::text LIKE '%anon%' OR roles::text LIKE '%authenticated%' OR roles::text LIKE '%public%')
            `,
            prisma.$queryRaw<Array<{ tgname: string; tgenabled: string }>>`
                SELECT tgname, tgenabled::text AS tgenabled
                FROM pg_trigger
                WHERE tgrelid = 'public."AuditLog"'::regclass
                  AND tgname = 'trg_audit_log_immutable'
                  AND NOT tgisinternal
            `,
        ]);

        const totalTables = Number(rlsSummary?.[0]?.total_tables ?? 0);
        const rlsEnabled = Number(rlsSummary?.[0]?.rls_enabled ?? 0);
        const exposedCount = Number(exposedPolicies?.[0]?.cnt ?? 0);
        const triggerActive = auditTriggers?.[0]?.tgenabled === "O";

        const allLocked = totalTables > 0 && rlsEnabled === totalTables && exposedCount === 0 && triggerActive;
        checks.push({
            id: "rls-audit-integrity",
            label: "Postgres RLS & Immutable Audit Trigger",
            category: "SECURITY",
            status: allLocked ? "HEALTHY" : "CRITICAL",
            latencyMs: Date.now() - rlsStart,
            summary: `${rlsEnabled}/${totalTables} tables RLS-locked · ${exposedCount} public policies · Audit trigger ${triggerActive ? "active" : "MISSING"}`,
            detail: allLocked
                ? "Zero anon/authenticated PostgREST policies exposed; AuditLog append-only trigger is enforcing SQLSTATE 42501."
                : "Drift detected! Re-run prebuild RLS & immutable trigger scripts immediately.",
        });
    } catch (err: any) {
        checks.push({
            id: "rls-audit-integrity",
            label: "Postgres RLS & Immutable Audit Trigger",
            category: "SECURITY",
            status: "WARNING",
            latencyMs: Date.now() - rlsStart,
            summary: "Unable to verify RLS catalog",
            detail: err?.message,
        });
    }

    // 3. Supabase Private Buckets & Automated Backup Recency check
    const supaConfigured = Boolean(
        process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
    );
    const supaStart = Date.now();
    if (!supaConfigured) {
        checks.push({
            id: "supabase-storage",
            label: "Supabase Private Buckets & Cron Backups",
            category: "STORAGE",
            status: "UNCONFIGURED",
            latencyMs: null,
            summary: "Supabase storage credentials missing",
        });
    } else {
        try {
            const requiredBuckets = [
                "student-passports",
                "e-notes",
                "cbt-attachments",
                "platform-backups",
            ];
            const { data: buckets, error: listBucketsErr } = await supabase.storage.listBuckets();
            if (listBucketsErr) {
                throw new Error(listBucketsErr.message);
            }

            const bucketMap = new Map<string, { public: boolean }>();
            for (const b of buckets || []) {
                bucketMap.set(b.name, { public: Boolean(b.public) });
            }
            const publicExposed = requiredBuckets.filter((name) => bucketMap.get(name)?.public === true);
            const missingBuckets = requiredBuckets.filter((name) => !bucketMap.has(name));

            const { data: backupFiles } = await supabase.storage
                .from("platform-backups")
                .list("daily", { limit: 10, sortBy: { column: "created_at", order: "desc" } });

            const newest = (backupFiles || []).find(
                (f: any) => f.name && f.name !== ".emptyFolderPlaceholder"
            ) as any;

            if (newest) {
                const createdMs = newest.created_at ? new Date(newest.created_at).getTime() : 0;
                const ageHours =
                    createdMs > 0
                        ? Math.round(((Date.now() - createdMs) / (60 * 60 * 1000)) * 10) / 10
                        : null;
                latestBackup = {
                    fileName: newest.name,
                    createdAt: newest.created_at || null,
                    ageHours,
                    sizeBytes: typeof newest.metadata?.size === "number" ? newest.metadata.size : null,
                };
            }

            const backupStale =
                latestBackup.ageHours === null || latestBackup.ageHours > 28;

            const bucketStatus: ProbeStatus =
                publicExposed.length > 0
                    ? "CRITICAL"
                    : missingBuckets.length > 0 || backupStale
                        ? "WARNING"
                        : "HEALTHY";

            checks.push({
                id: "supabase-storage",
                label: "Supabase Private Buckets & Cron Backups",
                category: "STORAGE",
                status: bucketStatus,
                latencyMs: Date.now() - supaStart,
                summary:
                    publicExposed.length > 0
                        ? `EXPOSED PUBLIC BUCKETS: ${publicExposed.join(", ")}`
                        : missingBuckets.length > 0
                            ? `Missing bucket(s): ${missingBuckets.join(", ")}`
                            : latestBackup.ageHours !== null
                                ? `All buckets private · Latest encrypted backup ${latestBackup.ageHours}h ago`
                                : "All buckets private · No cron backup snapshot found yet",
                detail: latestBackup.fileName
                    ? `Snapshot: ${latestBackup.fileName} (AES-256-GCM)`
                    : "Ensure CRON_SECRET and daily /api/cron/backup schedule are active.",
            });
        } catch (err: any) {
            checks.push({
                id: "supabase-storage",
                label: "Supabase Private Buckets & Cron Backups",
                category: "STORAGE",
                status: "WARNING",
                latencyMs: Date.now() - supaStart,
                summary: "Supabase Storage probe failed (check quota/egress)",
                detail: err?.message,
            });
        }
    }

    // 4. Render CBT Backend (/health) probe
    const renderBaseUrl = (
        process.env.NEXT_PUBLIC_CBT_API_URL || DEFAULT_RENDER_API_URL
    ).replace(/\/+$/, "");
    const renderStart = Date.now();
    try {
        const res = await fetch(`${renderBaseUrl}/health`, {
            cache: "no-store",
            signal: AbortSignal.timeout(6000),
        });
        const latencyMs = Date.now() - renderStart;
        const body = await res.json().catch(() => ({}));
        const ok = res.ok && body?.status === "ok";
        checks.push({
            id: "render-cbt-api",
            label: "Render CBT Sync Service (apps/api)",
            category: "BACKEND",
            status: ok ? (latencyMs > 3000 ? "WARNING" : "HEALTHY") : "WARNING",
            latencyMs,
            summary: ok
                ? `Online (${latencyMs} ms · Frankfurt)`
                : `Unexpected status HTTP ${res.status}`,
            detail: `${renderBaseUrl}/health`,
        });
    } catch (err: any) {
        checks.push({
            id: "render-cbt-api",
            label: "Render CBT Sync Service (apps/api)",
            category: "BACKEND",
            status: "WARNING",
            latencyMs: Date.now() - renderStart,
            summary: "Render endpoint slow, sleeping, or unreachable",
            detail: err?.message || renderBaseUrl,
        });
    }

    // 5. Vercel Blob, Resend & Cron Secret configuration checks
    const hasBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
    const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
    const hasCron = Boolean(process.env.CRON_SECRET?.trim());
    checks.push({
        id: "platform-providers",
        label: "Vercel Blob, Resend Email & Cron Guard",
        category: "EMAIL",
        status: hasBlob && hasResend && hasCron ? "HEALTHY" : "WARNING",
        latencyMs: null,
        summary: `Blob: ${hasBlob ? "Ready" : "Missing"} · Resend: ${hasResend ? "Ready" : "Missing"} · Cron Secret: ${hasCron ? "Set" : "Missing"}`,
        detail: !hasCron
            ? "Add CRON_SECRET to Vercel Production environment variables so daily /api/cron/backup runs cleanly; institutional logos prefer Vercel Blob and emails require RESEND_API_KEY."
            : "Vercel Cron validates Bearer CRON_SECRET on /api/cron/backup; institutional logos prefer Vercel Blob and transactional emails use RESEND_API_KEY.",
    });

    // 6. Table footprint & open alert count
    const [rawSizes, openAlertsCount] = await Promise.all([
        prisma
            .$queryRaw<
                Array<{
                    table_name: string;
                    total_bytes: bigint | number;
                    row_estimate: bigint | number;
                }>
            >`
            SELECT
                c.relname AS table_name,
                pg_total_relation_size(c.oid)::bigint AS total_bytes,
                GREATEST(c.reltuples::bigint, 0) AS row_estimate
            FROM pg_class c
            JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public'
              AND c.relkind = 'r'
              AND c.relname <> '_prisma_migrations'
            ORDER BY pg_total_relation_size(c.oid) DESC
            LIMIT 10
        `
            .catch(() => []),
        prisma.systemAlert.count({ where: { status: "OPEN" } }).catch(() => 0),
    ]);

    topTables = rawSizes.map((r) => ({
        tableName: String(r.table_name),
        totalBytes: Number(r.total_bytes || 0),
        rowEstimate: Number(r.row_estimate || 0),
    }));

    return {
        checkedAt: new Date().toISOString(),
        overallStatus: worstProbeStatus(checks.map((c) => c.status)),
        checks,
        topTables,
        openAlertsCount,
        latestBackup,
    };
}

export async function findOrphanedStoredAssetIds(): Promise<{
    totalStoredAssets: number;
    totalBytes: number;
    orphanIds: string[];
    orphanBytes: number;
}> {
    const [
        allAssets,
        schools,
        groups,
        students,
        enotes,
        commentCategories,
        parentMessages,
        dirAnnouncements,
        questions,
        options,
        answers,
    ] = await Promise.all([
        prisma.storedAsset.findMany({
            select: { id: true, size: true },
        }),
        prisma.school.findMany({
            where: { logoUrl: { not: null } },
            select: { logoUrl: true },
        }),
        prisma.schoolGroup.findMany({
            where: { logoUrl: { not: null } },
            select: { logoUrl: true },
        }),
        prisma.studentProfile.findMany({
            where: { passportPhoto: { not: null } },
            select: { passportPhoto: true },
        }),
        prisma.eNote.findMany({
            select: { fileUrl: true },
        }),
        prisma.commentCategory.findMany({
            where: { signatureUrl: { not: null } },
            select: { signatureUrl: true },
        }),
        prisma.parentMessage.findMany({
            where: { content: { contains: "/api/assets/" } },
            select: { content: true },
        }),
        prisma.directorAnnouncement.findMany({
            where: { OR: [{ fileUrl: { not: null } }, { content: { contains: "/api/assets/" } }] },
            select: { fileUrl: true, content: true },
        }),
        prisma.question.findMany({
            select: { imageUrl: true, filePrompt: true, body: true },
        }),
        prisma.option.findMany({
            where: { OR: [{ imageUrl: { not: null } }, { body: { contains: "/api/assets/" } }] },
            select: { imageUrl: true, body: true },
        }),
        prisma.examAnswer.findMany({
            where: { OR: [{ fileUploadUrl: { not: null } }, { openAnswer: { contains: "/api/assets/" } }] },
            select: { fileUploadUrl: true, openAnswer: true },
        }),
    ]);

    const referencedIds = new Set<string>();
    for (const s of schools) extractAssetIdsFromTextOrUrl(s.logoUrl, referencedIds);
    for (const g of groups) extractAssetIdsFromTextOrUrl(g.logoUrl, referencedIds);
    for (const st of students) extractAssetIdsFromTextOrUrl(st.passportPhoto, referencedIds);
    for (const n of enotes) extractAssetIdsFromTextOrUrl(n.fileUrl, referencedIds);
    for (const c of commentCategories) extractAssetIdsFromTextOrUrl(c.signatureUrl, referencedIds);
    for (const m of parentMessages) extractAssetIdsFromTextOrUrl(m.content, referencedIds);
    for (const d of dirAnnouncements) {
        extractAssetIdsFromTextOrUrl(d.fileUrl, referencedIds);
        extractAssetIdsFromTextOrUrl(d.content, referencedIds);
    }
    for (const q of questions) {
        extractAssetIdsFromTextOrUrl(q.imageUrl, referencedIds);
        extractAssetIdsFromTextOrUrl(q.filePrompt, referencedIds);
        extractAssetIdsFromTextOrUrl(q.body, referencedIds);
    }
    for (const o of options) {
        extractAssetIdsFromTextOrUrl(o.imageUrl, referencedIds);
        extractAssetIdsFromTextOrUrl(o.body, referencedIds);
    }
    for (const ans of answers) {
        extractAssetIdsFromTextOrUrl(ans.fileUploadUrl, referencedIds);
        extractAssetIdsFromTextOrUrl(ans.openAnswer, referencedIds);
    }

    let totalBytes = 0;
    let orphanBytes = 0;
    const orphanIds: string[] = [];

    for (const asset of allAssets) {
        const size = Number(asset.size || 0);
        totalBytes += size;
        if (!referencedIds.has(asset.id)) {
            orphanIds.push(asset.id);
            orphanBytes += size;
        }
    }

    return {
        totalStoredAssets: allAssets.length,
        totalBytes,
        orphanIds,
        orphanBytes,
    };
}

export async function purgeOrphanedStoredAssets(actor: {
    userId?: string | null;
    name?: string | null;
    email?: string | null;
}) {
    const scan = await findOrphanedStoredAssetIds();
    if (scan.orphanIds.length === 0) {
        return { deletedCount: 0, freedBytes: 0 };
    }

    const deleted = await prisma.storedAsset.deleteMany({
        where: { id: { in: scan.orphanIds } },
    });

    await recordAuditLog({
        actorUserId: actor.userId || null,
        actorName: actor.name || "SuperAdmin",
        actorEmail: actor.email || null,
        actorRole: "SUPERADMIN",
        action: "ORPHAN_ASSETS_PURGED",
        resourceType: "STORED_ASSET",
        metadata: {
            deletedCount: deleted.count,
            freedBytes: scan.orphanBytes,
        },
    });

    return {
        deletedCount: deleted.count,
        freedBytes: scan.orphanBytes,
    };
}
