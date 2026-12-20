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

async function main() {
    hydrateEnvIfMissing();
    if (!process.env.DATABASE_URL) {
        throw new Error("DATABASE_URL is not configured.");
    }

    const { PrismaClient } = require("@prisma/client");
    const prisma = new PrismaClient();

    try {
        const statements = [
            {
                table: "TeacherProfile",
                sql: `UPDATE "TeacherProfile" t SET "schoolId" = u."schoolId" FROM "User" u WHERE t."userId" = u.id AND t."schoolId" IS NULL AND u."schoolId" IS NOT NULL;`,
            },
            {
                table: "ClassArm",
                sql: `UPDATE "ClassArm" ca SET "schoolId" = c."schoolId" FROM "Class" c WHERE ca."classId" = c.id AND ca."schoolId" IS NULL;`,
            },
            {
                table: "Subject",
                sql: `UPDATE "Subject" s SET "schoolId" = c."schoolId" FROM "Class" c WHERE s."classId" = c.id AND s."schoolId" IS NULL;`,
            },
            {
                table: "TeacherSubject",
                sql: `UPDATE "TeacherSubject" ts SET "schoolId" = c."schoolId" FROM "Class" c WHERE ts."classId" = c.id AND ts."schoolId" IS NULL;`,
            },
            {
                table: "ClassTeacher",
                sql: `UPDATE "ClassTeacher" ct SET "schoolId" = c."schoolId" FROM "Class" c WHERE ct."classId" = c.id AND ct."schoolId" IS NULL;`,
            },
            {
                table: "Score",
                sql: `UPDATE "Score" sc SET "schoolId" = sp."schoolId" FROM "StudentProfile" sp WHERE sc."studentId" = sp.id AND sc."schoolId" IS NULL;`,
            },
            {
                table: "StudentSubjectExclusion",
                sql: `UPDATE "StudentSubjectExclusion" sse SET "schoolId" = sp."schoolId" FROM "StudentProfile" sp WHERE sse."studentId" = sp.id AND sse."schoolId" IS NULL;`,
            },
            {
                table: "GradeRule",
                sql: `UPDATE "GradeRule" gr SET "schoolId" = gs."schoolId" FROM "GradingSystem" gs WHERE gr."gradingSystemId" = gs.id AND gr."schoolId" IS NULL;`,
            },
            {
                table: "StudentReportStatus",
                sql: `UPDATE "StudentReportStatus" srs SET "schoolId" = sp."schoolId" FROM "StudentProfile" sp WHERE srs."studentId" = sp.id AND srs."schoolId" IS NULL;`,
            },
            {
                table: "MockScore",
                sql: `UPDATE "MockScore" ms SET "schoolId" = me."schoolId" FROM "MockExam" me WHERE ms."mockId" = me.id AND ms."schoolId" IS NULL;`,
            },
            {
                table: "CommentTemplate",
                sql: `UPDATE "CommentTemplate" ct SET "schoolId" = cc."schoolId" FROM "CommentCategory" cc WHERE ct."categoryId" = cc.id AND ct."schoolId" IS NULL;`,
            },
            {
                table: "Question",
                sql: `UPDATE "Question" q SET "schoolId" = e."schoolId" FROM "Exam" e WHERE q."examId" = e.id AND q."schoolId" IS NULL;`,
            },
            {
                table: "Option",
                sql: `UPDATE "Option" o SET "schoolId" = q."schoolId" FROM "Question" q WHERE o."questionId" = q.id AND o."schoolId" IS NULL AND q."schoolId" IS NOT NULL;`,
            },
            {
                table: "ExamAnswer",
                sql: `UPDATE "ExamAnswer" ea SET "schoolId" = es."schoolId" FROM "ExamSubmission" es WHERE ea."submissionId" = es.id AND ea."schoolId" IS NULL;`,
            },
            {
                table: "BillItem",
                sql: `UPDATE "BillItem" bi SET "schoolId" = sb."schoolId" FROM "SchoolBill" sb WHERE bi."billId" = sb.id AND bi."schoolId" IS NULL;`,
            },
            {
                table: "ParentMessageRead",
                sql: `UPDATE "ParentMessageRead" pmr SET "schoolId" = pm."schoolId" FROM "ParentMessage" pm WHERE pmr."parentMessageId" = pm.id AND pmr."schoolId" IS NULL;`,
            },
            {
                table: "PasswordResetToken (nullable for Directors)",
                nullableAllowed: true,
                sql: `UPDATE "PasswordResetToken" prt SET "schoolId" = u."schoolId" FROM "User" u WHERE LOWER(prt.email) = LOWER(u.email) AND prt."schoolId" IS NULL AND u."schoolId" IS NOT NULL;`,
            },
        ];

        for (const item of statements) {
            const updated = await prisma.$executeRawUnsafe(item.sql);
            console.log(`[backfill] ${item.table}: updated ${updated} row(s)`);
        }

        const singleCampusTables = statements
            .filter((s) => !s.nullableAllowed)
            .map((s) => s.table);

        const nulls = [];
        for (const table of singleCampusTables) {
            const res = await prisma.$queryRawUnsafe(
                `SELECT count(*)::int AS c FROM "${table}" WHERE "schoolId" IS NULL;`
            );
            const count = Number(res?.[0]?.c || 0);
            if (count > 0) {
                nulls.push({ table, count });
            }
        }

        if (nulls.length > 0) {
            throw new Error(
                `[backfill] Remaining NULL schoolId rows prevent tightening NOT NULL: ${JSON.stringify(nulls)}`
            );
        }

        console.log(
            `[backfill] Verified 0 NULL schoolId rows across all ${singleCampusTables.length} single-campus child tables.`
        );
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((err) => {
    console.error(err);
    process.exit(1);
});

