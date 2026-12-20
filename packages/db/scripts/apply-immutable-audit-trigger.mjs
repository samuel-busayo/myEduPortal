import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");

function hydrateEnvIfMissing() {
    if (process.env.DATABASE_URL) return;
    const candidates = [
        path.join(REPO_ROOT, "packages/db/.env"),
        path.join(REPO_ROOT, "apps/web/.env.local"),
        path.join(REPO_ROOT, "apps/web/.env"),
        path.join(REPO_ROOT, ".env.local"),
        path.join(REPO_ROOT, ".env"),
    ];
    for (const envPath of candidates) {
        if (!fs.existsSync(envPath)) continue;
        for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith("#")) continue;
            const match = /^(DATABASE_URL|DIRECT_URL)=(.+)$/.exec(trimmed);
            if (!match) continue;
            if (!process.env[match[1]]) {
                process.env[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, "$2");
            }
        }
    }
}

async function main() {
    hydrateEnvIfMissing();
    if (!process.env.DATABASE_URL) {
        console.warn("[apply-immutable-audit-trigger] Skipping: DATABASE_URL is not configured.");
        return;
    }

    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();

    try {
        await prisma.$executeRawUnsafe(`
            CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
            RETURNS trigger
            LANGUAGE plpgsql
            AS $$
            BEGIN
                RAISE EXCEPTION 'AuditLog is strictly append-only (NDPA immutability enforcement)'
                    USING ERRCODE = '42501';
            END;
            $$;
        `);

        await prisma.$executeRawUnsafe(`
            DROP TRIGGER IF EXISTS trg_audit_log_immutable ON public."AuditLog";
        `);

        await prisma.$executeRawUnsafe(`
            CREATE TRIGGER trg_audit_log_immutable
            BEFORE UPDATE OR DELETE ON public."AuditLog"
            FOR EACH ROW
            EXECUTE FUNCTION public.prevent_audit_log_mutation();
        `);

        await prisma.$executeRawUnsafe(`
            REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."AuditLog" FROM myportal_tenant_rls;
        `).catch(() => {});

        const triggers = await prisma.$queryRawUnsafe(`
            SELECT tgname
            FROM pg_trigger
            WHERE tgrelid = 'public."AuditLog"'::regclass
              AND NOT tgisinternal;
        `);

        if (!triggers.some((t) => t.tgname === "trg_audit_log_immutable")) {
            throw new Error("AuditLog immutability trigger failed to attach.");
        }

        console.log(
            "[apply-immutable-audit-trigger] Verified append-only trigger 'trg_audit_log_immutable' on public.\"AuditLog\"."
        );
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error("[apply-immutable-audit-trigger] Failed:", err);
    process.exit(1);
});

