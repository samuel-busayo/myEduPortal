import { PrismaClient } from "../prisma/generated_new";
import * as fs from "fs";
import * as path from "path";
import { getDatabaseSnapshot } from "../lib/backup-utils";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting Database Export...");

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = path.join(process.cwd(), "backups");
  
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir);
  }

  const backupPath = path.join(backupDir, `backup-${timestamp}.json`);
  
  process.stdout.write(`Fetching database snapshot... `);
  const fullBackup = await getDatabaseSnapshot(prisma);
  console.log("Done.");

  fs.writeFileSync(backupPath, JSON.stringify(fullBackup, null, 2));
  
  console.log(`\n✅ Backup completed successfully!`);
  console.log(`Location: ${backupPath}`);
}

main()
  .catch((e) => {
    console.error("Export failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
