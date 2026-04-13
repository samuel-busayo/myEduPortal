import { PrismaClient } from "../prisma/generated_new";

/**
 * Serializes all tables in the database into a single JSON-friendly object.
 * This is used for both local backups and Vercel Blob exports.
 */
export async function getDatabaseSnapshot(prisma: PrismaClient) {
  const tables = [
    "school",
    "user",
    "academicSession",
    "academicTerm",
    "class",
    "classArm",
    "studentProfile",
    "teacherProfile",
    "subject",
    "teacherSubject",
    "classTeacher",
    "scoreSubmission"
  ];

  const fullBackup: Record<string, any> = {};

  for (const table of tables) {
    try {
      const data = await (prisma as any)[table].findMany();
      fullBackup[table] = data;
    } catch (error) {
      console.warn(`Could not export table ${table}:`, (error as any).message);
    }
  }

  return fullBackup;
}
