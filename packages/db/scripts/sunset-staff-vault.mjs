import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");

function hydrateEnvIfMissing() {
    if (process.env.DATABASE_URL) return;
    for (const p of [
        path.join(REPO_ROOT, "packages/db/.env"),
        path.join(REPO_ROOT, "apps/web/.env.local"),
        path.join(REPO_ROOT, "apps/web/.env"),
        path.join(REPO_ROOT, ".env"),
    ]) {
        if (!fs.existsSync(p)) continue;
        for (const line of fs.readFileSync(p, "utf8").split(/\r?\n/)) {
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
        console.warn("[sunset-staff-vault] Skipping: DATABASE_URL is not configured.");
        return;
    }

    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();

    try {
        const privRes = await prisma.user.updateMany({
            where: {
                role: { in: ["ADMIN", "DIRECTOR", "SUPERADMIN"] },
                encryptedPassword: { not: null },
            },
            data: { encryptedPassword: null },
        });

        // Clear any vault copy on staff who have already set a personal password (STUDENT kept untouched per policy)
        const activeStaffRes = await prisma.user.updateMany({
            where: {
                role: { in: ["TEACHER", "PARENT"] },
                mustChangePassword: false,
                encryptedPassword: { not: null },
            },
            data: { encryptedPassword: null },
        });

        console.log(
            `[sunset-staff-vault] Cleared ${privRes.count} Admin/Director/SuperAdmin vault entries and ${activeStaffRes.count} active Teacher/Parent vault entries.`
        );
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error("[sunset-staff-vault] Failed:", err);
    process.exit(1);
});

