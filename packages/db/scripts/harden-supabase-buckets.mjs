import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");

const PRIVATE_BUCKET_SPECS = [
    { id: "student-passports", public: false, file_size_limit: 5 * 1024 * 1024 },
    { id: "e-notes", public: false, file_size_limit: 55 * 1024 * 1024 },
    { id: "cbt-attachments", public: false, file_size_limit: 20 * 1024 * 1024 },
];

function hydrateEnvIfMissing() {
    const keys = [
        "DATABASE_URL",
        "DIRECT_URL",
        "NEXT_PUBLIC_SUPABASE_URL",
        "SUPABASE_SERVICE_ROLE_KEY",
    ];
    if (keys.every((k) => Boolean(process.env[k]))) return;

    const candidates = [
        path.join(REPO_ROOT, "packages/db/.env"),
        path.join(REPO_ROOT, "apps/web/.env.local"),
        path.join(REPO_ROOT, "apps/web/.env"),
        path.join(REPO_ROOT, ".env.local"),
        path.join(REPO_ROOT, ".env"),
    ];
    const regex = new RegExp(`^(${keys.join("|")})=(.+)$`);
    for (const envPath of candidates) {
        if (!fs.existsSync(envPath)) continue;
        for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith("#")) continue;
            const match = regex.exec(trimmed);
            if (!match) continue;
            if (!process.env[match[1]]) {
                process.env[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, "$2");
            }
        }
    }
}

async function enforceViaPostgres() {
    if (!process.env.DATABASE_URL) return null;
    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();
    try {
        await prisma.$executeRawUnsafe(
            `UPDATE storage.buckets SET public = false WHERE id IN ('student-passports', 'e-notes', 'cbt-attachments') AND public = true`
        );

        // Drop permissive anon/public/unscoped storage.objects policies for private buckets
        const permissivePoliciesToDrop = [
            "Public Access",
            "Public Read for Passports",
            "Teacher Delete Access",
            "Teacher Update Access",
            "Teacher Upload Access",
        ];
        for (const policyName of permissivePoliciesToDrop) {
            const safeName = policyName.replace(/"/g, '""');
            await prisma
                .$executeRawUnsafe(`DROP POLICY IF EXISTS "${safeName}" ON storage.objects;`)
                .catch((err) => {
                    console.warn(
                        `[harden-supabase-buckets] Could not drop policy "${policyName}" on storage.objects:`,
                        err?.message || err
                    );
                });
        }

        const [rows, policies] = await Promise.all([
            prisma.$queryRawUnsafe(
                `SELECT id, public, file_size_limit::text AS max_bytes FROM storage.buckets ORDER BY id`
            ),
            prisma.$queryRawUnsafe(
                `SELECT policyname, cmd, roles::text[] AS roles, qual FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' ORDER BY policyname`
            ),
        ]);
        return { buckets: rows, policies };
    } finally {
        await prisma.$disconnect();
    }
}

async function enforceViaRestApi(supabaseUrl, serviceKey) {
    const headers = {
        apikey: serviceKey,
        authorization: `Bearer ${serviceKey}`,
        "content-type": "application/json",
    };

    const listRes = await fetch(`${supabaseUrl}/storage/v1/bucket`, { headers });
    if (!listRes.ok) {
        throw new Error(`REST list failed (HTTP ${listRes.status}): ${await listRes.text()}`);
    }
    const existing = await listRes.json();
    const byId = new Map((Array.isArray(existing) ? existing : []).map((b) => [b.id, b]));

    for (const spec of PRIVATE_BUCKET_SPECS) {
        const current = byId.get(spec.id);
        if (!current) {
            const createRes = await fetch(`${supabaseUrl}/storage/v1/bucket`, {
                method: "POST",
                headers,
                body: JSON.stringify({
                    id: spec.id,
                    name: spec.id,
                    public: false,
                    file_size_limit: spec.file_size_limit,
                }),
            });
            if (!createRes.ok) {
                throw new Error(`REST create failed for ${spec.id}: ${await createRes.text()}`);
            }
        } else if (current.public !== false) {
            const updateRes = await fetch(
                `${supabaseUrl}/storage/v1/bucket/${encodeURIComponent(spec.id)}`,
                {
                    method: "PUT",
                    headers,
                    body: JSON.stringify({
                        id: spec.id,
                        name: spec.id,
                        public: false,
                        file_size_limit: current.file_size_limit ?? spec.file_size_limit,
                    }),
                }
            );
            if (!updateRes.ok) {
                throw new Error(`REST update failed for ${spec.id}: ${await updateRes.text()}`);
            }
        }
    }

    const verifyRes = await fetch(`${supabaseUrl}/storage/v1/bucket`, { headers });
    if (!verifyRes.ok) {
        throw new Error(`REST verify failed (HTTP ${verifyRes.status})`);
    }
    const verified = await verifyRes.json();
    return (Array.isArray(verified) ? verified : []).map((b) => ({
        id: b.id,
        public: b.public,
        max_bytes: b.file_size_limit ? String(b.file_size_limit) : null,
    }));
}

async function main() {
    hydrateEnvIfMissing();
    const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

    let sqlSummary = null;
    try {
        sqlSummary = await enforceViaPostgres();
        if (sqlSummary) {
            console.log("[harden-supabase-buckets] Postgres storage.buckets verified:", JSON.stringify(sqlSummary));
        }
    } catch (sqlErr) {
        console.warn("[harden-supabase-buckets] Postgres fallback check failed:", sqlErr?.message || sqlErr);
    }

    if (supabaseUrl && serviceKey && !supabaseUrl.includes("placeholder.supabase.co")) {
        try {
            const restSummary = await enforceViaRestApi(supabaseUrl, serviceKey);
            console.log("[harden-supabase-buckets] REST storage buckets verified:", JSON.stringify(restSummary));
        } catch (restErr) {
            if (sqlSummary) {
                console.warn(
                    "[harden-supabase-buckets] REST API unavailable (already enforced via Postgres):",
                    restErr?.message || restErr
                );
            } else {
                throw restErr;
            }
        }
    }
}

main().catch((err) => {
    console.error("[harden-supabase-buckets] ERROR:", err);
    process.exit(1);
});
