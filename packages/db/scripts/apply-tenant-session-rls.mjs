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

const TENANT_ROLE = "myportal_tenant_rls";

const SPECIAL_POLICIES = {
    School: {
        using: `id = public.app_current_school_id()`,
        withCheck: `id = public.app_current_school_id()`,
    },
    User: {
        using: `"schoolId" = public.app_current_school_id() OR EXISTS (SELECT 1 FROM "ParentProfile" pp JOIN "StudentProfile" sp ON sp."parentId" = pp.id WHERE pp."userId" = "User".id AND sp."schoolId" = public.app_current_school_id())`,
        withCheck: `"schoolId" = public.app_current_school_id()`,
    },
    ParentProfile: {
        using: `"schoolId" = public.app_current_school_id() OR EXISTS (SELECT 1 FROM "StudentProfile" sp WHERE sp."parentId" = "ParentProfile".id AND sp."schoolId" = public.app_current_school_id())`,
        withCheck: `"schoolId" = public.app_current_school_id()`,
    },
    StoredAsset: {
        using: `"schoolId" = public.app_current_school_id() OR ("schoolId" IS NULL AND "assetScope" = 'PUBLIC_LOGO'::"AssetScope")`,
        withCheck: `"schoolId" = public.app_current_school_id()`,
    },
    SchoolGroup: {
        using: `EXISTS (SELECT 1 FROM "School" s WHERE s."groupId" = "SchoolGroup".id AND s.id = public.app_current_school_id())`,
        withCheck: `false`,
    },
    DirectorProfile: {
        using: `EXISTS (SELECT 1 FROM "School" s WHERE s."groupId" = "DirectorProfile"."groupId" AND s.id = public.app_current_school_id())`,
        withCheck: `false`,
    },
    DirectorAnnouncement: {
        using: `EXISTS (SELECT 1 FROM "School" s WHERE s."groupId" = "DirectorAnnouncement"."groupId" AND s.id = public.app_current_school_id())`,
        withCheck: `false`,
    },
    SystemAlert: {
        using: `"schoolId" = public.app_current_school_id()`,
        withCheck: `"schoolId" = public.app_current_school_id()`,
    },
    AuditLog: {
        using: `"schoolId" = public.app_current_school_id()`,
        withCheck: `"schoolId" = public.app_current_school_id()`,
    },
    SecurityIncidentNotice: {
        using: `false`,
        withCheck: `false`,
    },
    RegistrationVerificationOtp: {
        using: `false`,
        withCheck: `false`,
    },
    SaaSInvoiceTemplate: {
        using: `false`,
        withCheck: `false`,
    },
    SaaSInvoice: {
        using: `"schoolId" = public.app_current_school_id() OR EXISTS (SELECT 1 FROM "School" s WHERE s."groupId" = "SaaSInvoice"."groupId" AND s.id = public.app_current_school_id())`,
        withCheck: `false`,
    },
};

async function main() {
    hydrateEnvIfMissing();
    if (!process.env.DATABASE_URL) {
        console.warn("[apply-tenant-session-rls] Skipping: DATABASE_URL is not configured.");
        return;
    }

    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();

    try {
        // 1. Ensure restricted NOLOGIN NOBYPASSRLS role exists and CURRENT_USER can assume it via SET LOCAL ROLE
        await prisma.$executeRawUnsafe(`
            DO $$
            BEGIN
                IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${TENANT_ROLE}') THEN
                    CREATE ROLE ${TENANT_ROLE} NOLOGIN NOBYPASSRLS NOSUPERUSER NOCREATEDB NOCREATEROLE;
                END IF;
            END $$;
        `);
        const roleMeta = await prisma.$queryRawUnsafe(
            `SELECT rolsuper, rolbypassrls, rolcanlogin FROM pg_roles WHERE rolname = '${TENANT_ROLE}' LIMIT 1;`
        );
        const r = roleMeta?.[0];
        if (!r || r.rolsuper || r.rolbypassrls || r.rolcanlogin) {
            throw new Error(
                `Role '${TENANT_ROLE}' has unsafe attributes: ${JSON.stringify(r)}`
            );
        }
        await prisma.$executeRawUnsafe(`GRANT ${TENANT_ROLE} TO CURRENT_USER;`);

        // 2. Session context resolver helper
        await prisma.$executeRawUnsafe(`
            CREATE OR REPLACE FUNCTION public.app_current_school_id()
            RETURNS text
            LANGUAGE sql
            STABLE
            AS $$
                SELECT NULLIF(current_setting('app.current_school_id', true), '')
            $$;
        `);

        // 3. Grant DML on public schema exclusively to TENANT_ROLE (leaving anon/authenticated revoked)
        await prisma.$executeRawUnsafe(`GRANT USAGE ON SCHEMA public TO ${TENANT_ROLE};`);
        await prisma.$executeRawUnsafe(
            `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${TENANT_ROLE};`
        );
        await prisma.$executeRawUnsafe(
            `REVOKE UPDATE, DELETE, TRUNCATE ON TABLE public."AuditLog" FROM ${TENANT_ROLE};`
        );
        await prisma.$executeRawUnsafe(
            `GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ${TENANT_ROLE};`
        );

        // 4. Inspect all public tables and enforce scoped policies for TENANT_ROLE
        const tables = await prisma.$queryRawUnsafe(`
            SELECT t.tablename,
                   EXISTS (
                       SELECT 1 FROM information_schema.columns c
                       WHERE c.table_schema = 'public'
                         AND c.table_name = t.tablename
                         AND c.column_name = 'schoolId'
                   ) AS has_school_id
            FROM pg_tables t
            WHERE t.schemaname = 'public'
            ORDER BY t.tablename;
        `);

        let policyCount = 0;
        for (const row of tables) {
            const name = String(row.tablename || "");
            if (!name) continue;
            const quoted = `"${name.replace(/"/g, '""')}"`;

            await prisma.$executeRawUnsafe(`ALTER TABLE public.${quoted} ENABLE ROW LEVEL SECURITY;`);
            await prisma.$executeRawUnsafe(
                `DROP POLICY IF EXISTS tenant_rls_isolation ON public.${quoted};`
            );

            const special = SPECIAL_POLICIES[name];
            if (special) {
                await prisma.$executeRawUnsafe(
                    `CREATE POLICY tenant_rls_isolation ON public.${quoted} AS PERMISSIVE FOR ALL TO ${TENANT_ROLE} USING (${special.using}) WITH CHECK (${special.withCheck});`
                );
                policyCount += 1;
            } else if (row.has_school_id) {
                await prisma.$executeRawUnsafe(
                    `CREATE POLICY tenant_rls_isolation ON public.${quoted} AS PERMISSIVE FOR ALL TO ${TENANT_ROLE} USING ("schoolId" = public.app_current_school_id()) WITH CHECK ("schoolId" = public.app_current_school_id());`
                );
                policyCount += 1;
            }
        }

        // Verify anon & authenticated still have zero policies
        const exposedPolicies = await prisma.$queryRawUnsafe(`
            SELECT tablename, policyname, roles::text
            FROM pg_policies
            WHERE schemaname = 'public'
              AND (roles::text LIKE '%anon%' OR roles::text LIKE '%authenticated%' OR roles::text LIKE '%public%');
        `);

        if (exposedPolicies.length > 0) {
            throw new Error(
                `Unexpected non-deny policies exposed to anon/authenticated/public: ${JSON.stringify(exposedPolicies)}`
            );
        }

        console.log(
            `[apply-tenant-session-rls] Enforced session-var RLS across ${policyCount} public tables for role '${TENANT_ROLE}' with 0 anon/authenticated policies.`
        );
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error("[apply-tenant-session-rls] Failed:", err);
    process.exit(1);
});

