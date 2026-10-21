/**
 * Helper script to verify and apply Supabase Data API grants
 * Reference: https://github.com/orgs/supabase/discussions/45329
 *
 * Runs explicit grants for `service_role` and public schema usage,
 * ensuring forward compatibility if PostgREST, GraphQL, or Supabase Client Data API is ever used.
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const DEFAULT_DB_URL = "postgresql://postgres.iuylkjnxydwppyllwkme:%40Genalpha_123@db.iuylkjnxydwppyllwkme.supabase.co:5432/postgres";
const dbUrl = process.env.DATABASE_URL || DEFAULT_DB_URL;

async function run() {
  console.log("🔌 Connecting to Supabase via Prisma Client...");
  const prisma = new PrismaClient({
    datasources: {
      db: {
        url: dbUrl,
      },
    },
  });

  try {
    // 1. Query existing tables in schema public
    const tables = await prisma.$queryRawUnsafe(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);

    console.log(`📊 Found ${tables.length} tables in 'public' schema.`);

    // 2. Read SQL file
    const sqlPath = path.join(__dirname, '../packages/db/prisma/supabase_data_api_compatibility.sql');
    if (!fs.existsSync(sqlPath)) {
      throw new Error(`SQL file not found at: ${sqlPath}`);
    }

    const sqlContent = fs.readFileSync(sqlPath, 'utf8');

    // Split SQL by semicolons (excluding comments) to execute each statement
    const statements = sqlContent
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0 && !s.startsWith('--'));

    console.log(`🚀 Executing ${statements.length} grant statements against Supabase...`);

    for (const stmt of statements) {
      if (stmt.trim()) {
        await prisma.$executeRawUnsafe(stmt);
      }
    }

    console.log("✅ All privileges successfully applied!");
    console.log("ℹ️  'service_role' now has explicit ALL PRIVILEGES on all tables, sequences, and routines in 'public'.");
    console.log("ℹ️  Future objects created by 'postgres' will automatically grant access to 'service_role'.");
  } catch (err) {
    console.error("❌ Error applying grants:", err.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

run();
