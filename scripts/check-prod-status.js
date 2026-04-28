const { execSync } = require("child_process");
const DB_URL = "postgresql://postgres.iuylkjnxydwppyllwkme:%40Genalpha_123@db.iuylkjnxydwppyllwkme.supabase.co:5432/postgres";

try {
  const output = execSync(
    `C:\\Users\\user\\myportal\\node_modules\\.bin\\prisma.cmd migrate status --schema=packages/db/prisma/schema.prisma`,
    {
      env: { ...process.env, DATABASE_URL: DB_URL },
      encoding: "utf8",
      stdio: "pipe",
      cwd: "C:/Users/user/myportal"
    }
  );
  console.log(output);
} catch (err) {
  console.error(err.stdout || err.message);
}
