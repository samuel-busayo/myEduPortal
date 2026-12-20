import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");

/**
 * Loads DATABASE_URL / DIRECT_URL from local .env files when running outside Vercel/CI.
 */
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
        console.warn("[apply-deny-all-rls] Skipping: DATABASE_URL is not configured.");
        return;
    }

    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();

    try {
        const tables = await prisma.$queryRawUnsafe(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
        );

        let securedCount = 0;
        for (const row of tables) {
            const name = String(row.tablename || "");
            if (!name) continue;
            const quoted = `"${name.replace(/"/g, '""')}"`;
            await prisma.$executeRawUnsafe(`ALTER TABLE public.${quoted} ENABLE ROW LEVEL SECURITY;`);
            await prisma.$executeRawUnsafe(
                `REVOKE ALL ON TABLE public.${quoted} FROM anon, authenticated;`
            );
            securedCount += 1;
        }

        await prisma
            .$executeRawUnsafe(
                "ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;"
            )
            .catch(() => {});

        // Backfill existing logo StoredAsset rows referenced by School or SchoolGroup as PUBLIC_LOGO
        await prisma.$executeRawUnsafe(`
            UPDATE "StoredAsset" sa
            SET "assetScope" = 'PUBLIC_LOGO'::"AssetScope",
                "schoolId" = COALESCE(sa."schoolId", s."id")
            FROM "School" s
            WHERE s."logoUrl" = ('/api/assets/logos/' || sa."id")
              AND sa."assetScope" <> 'PUBLIC_LOGO'::"AssetScope";
        `).catch(() => {});

        await prisma.$executeRawUnsafe(`
            UPDATE "StoredAsset" sa
            SET "assetScope" = 'PUBLIC_LOGO'::"AssetScope"
            FROM "SchoolGroup" sg
            WHERE sg."logoUrl" = ('/api/assets/logos/' || sa."id")
              AND sa."assetScope" <> 'PUBLIC_LOGO'::"AssetScope";
        `).catch(() => {});

        const remaining = await prisma.$queryRawUnsafe(
            "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = false ORDER BY tablename"
        );

        if (remaining.length > 0) {
            throw new Error(
                `RLS still disabled on tables: ${remaining.map((r) => r.tablename).join(", ")}`
            );
        }

        console.log(
            `[apply-deny-all-rls] Verified ENABLE ROW LEVEL SECURITY and revoked anon/authenticated privileges across all ${securedCount} public tables.`
        );
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error("[apply-deny-all-rls] Failed:", err);
    process.exit(1);
});

