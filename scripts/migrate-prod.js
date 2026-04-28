// Runs `prisma migrate deploy` against Supabase using the correct encoded production URL.
const { execSync } = require("child_process");

// The @ in the password is URL-encoded as %40
const DB_URL = "postgresql://postgres.iuylkjnxydwppyllwkme:%40Genalpha_123@aws-1-eu-north-1.pooler.supabase.com:6543/postgres";

console.log("🚀 Running Prisma migrate deploy → Supabase production...\n");

try {
  const output = execSync(
    `npx prisma migrate deploy --schema=packages/db/prisma/schema.prisma`,
    {
      env: { ...process.env, DATABASE_URL: DB_URL },
      encoding: "utf8",
      stdio: "pipe",
      cwd: "C:/Users/user/myportal"
    }
  );
  console.log(output);
  console.log("✅ Migration complete!");
} catch (err) {
  console.error(err.stdout || err.message);
  process.exit(1);
}
