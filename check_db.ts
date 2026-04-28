import { PrismaClient } from "@repo/db";
import dotenv from "dotenv";
import path from "path";

async function main() {
    dotenv.config({ path: path.resolve("packages/db/.env") });
    
    const prisma = new PrismaClient();
    // Find duplicate submissions: same examId+studentId with multiple records
    const allSubmissions = await prisma.examSubmission.findMany({
        select: { id: true, examId: true, studentId: true, status: true, createdAt: true }
    });
    console.log(`Total submissions: ${allSubmissions.length}`);
    console.log(JSON.stringify(allSubmissions, null, 2));
}

main().catch(console.error);
