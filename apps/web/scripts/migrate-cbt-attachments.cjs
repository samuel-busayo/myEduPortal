/**
 * One-shot CLI script to migrate remaining inline Base64 CBT/CBP/CBE practical attachments
 * from PostgreSQL (`ExamAnswer`) into the private Supabase Storage bucket (`cbt-attachments`),
 * and optionally run `VACUUM (FULL, ANALYZE) "ExamAnswer"` to reclaim TOAST disk space.
 *
 * Usage (from apps/web):
 *   node scripts/migrate-cbt-attachments.cjs
 *   node scripts/migrate-cbt-attachments.cjs --prod
 *   node scripts/migrate-cbt-attachments.cjs --prod --vacuum
 */

const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const useProdEnvFirst = process.argv.includes("--prod");

// 1. Load env files (.env.local overrides .env unless --prod is passed)
const envCandidates = useProdEnvFirst
  ? [
    path.resolve(__dirname, "../.env"),
    path.resolve(__dirname, "../.env.local"),
    path.resolve(__dirname, "../../../.env"),
    path.resolve(__dirname, "../../../.env.local"),
  ]
  : [
    path.resolve(__dirname, "../.env.local"),
    path.resolve(__dirname, "../.env"),
    path.resolve(__dirname, "../../../.env.local"),
    path.resolve(__dirname, "../../../.env"),
  ];
for (const envFile of envCandidates) {
  if (!fs.existsSync(envFile)) continue;
  for (const line of fs.readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "").trim();
    }
  }
}

try {
  const dbHost = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).hostname : "unknown";
  console.log(`Target PostgreSQL host: ${dbHost}`);
} catch {
  // Ignore URL parse error
}

const CBT_BUCKET = process.env.SUPABASE_CBT_BUCKET || "cbt-attachments";
const QUESTION_ASSETS_BUCKET = "institutional-assets";
const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "")
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/, "");
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const runVacuum = process.argv.includes("--vacuum");

if (
  !rawUrl ||
  rawUrl.includes("placeholder.supabase.co") ||
  !serviceKey ||
  serviceKey === "placeholder-key"
) {
  console.error(
    "\n[ERROR] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local / .env.\n" +
    "Add both keys to apps/web/.env.local first, then re-run:\n" +
    "  node scripts/migrate-cbt-attachments.cjs\n"
  );
  process.exit(1);
}

const { PrismaClient } = require("@prisma/client");
const { createClient } = require("@supabase/supabase-js");

const prisma = new PrismaClient();
const supabase = createClient(rawUrl, serviceKey);

const MIME_TO_EXT = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.ms-powerpoint": ".ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "text/plain": ".txt",
  "text/csv": ".csv",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "image/svg+xml": ".svg",
  "application/zip": ".zip",
  "application/x-zip-compressed": ".zip",
};

function parseDataUrl(dataUrl) {
  if (!dataUrl || !dataUrl.startsWith("data:")) return null;
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(5, commaIdx);
  const isBase64 = header.includes(";base64");
  const mimeType = header.split(";")[0] || "application/octet-stream";
  const payload = dataUrl.slice(commaIdx + 1);
  try {
    const buffer = isBase64
      ? Buffer.from(payload, "base64")
      : Buffer.from(decodeURIComponent(payload), "utf-8");
    return { mimeType, buffer };
  } catch {
    return null;
  }
}

function ensureSafeFileName(fileName, mimeType) {
  const safe = ((fileName || "").trim() || "practical-work").replace(
    /[^a-zA-Z0-9._-]/g,
    "_"
  );
  if (path.extname(safe)) return safe;
  return `${safe}${MIME_TO_EXT[(mimeType || "").toLowerCase()] || ""}`;
}

async function uploadToBucket({ buffer, mimeType, fileName, schoolId, examId }) {
  const safeName = ensureSafeFileName(fileName, mimeType);
  const storagePath = `${schoolId}/cbt-${examId}/${randomUUID()}-${safeName}`;
  const { error } = await supabase.storage
    .from(CBT_BUCKET)
    .upload(storagePath, buffer, {
      contentType: mimeType || "application/octet-stream",
      upsert: false,
    });
  if (error) {
    throw new Error(`Upload failed (${storagePath}): ${error.message}`);
  }
  const { data } = supabase.storage.from(CBT_BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

function dedupOpenAnswer(openAnswer, replacementUrl) {
  if (!openAnswer) {
    return { cleanedOpenAnswer: null, extractedDataUrl: null, extractedFileName: null };
  }
  const trimmed = openAnswer.trim();
  if (!trimmed.startsWith("{")) {
    return { cleanedOpenAnswer: openAnswer, extractedDataUrl: null, extractedFileName: null };
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (
      parsed &&
      typeof parsed === "object" &&
      parsed.__multiTool &&
      parsed.fileAttachment &&
      typeof parsed.fileAttachment === "object"
    ) {
      const rawDataUrl =
        typeof parsed.fileAttachment.dataUrl === "string"
          ? parsed.fileAttachment.dataUrl
          : "";
      const extractedDataUrl = rawDataUrl.startsWith("data:") ? rawDataUrl : null;
      const extractedFileName =
        typeof parsed.fileAttachment.name === "string" ? parsed.fileAttachment.name : null;
      const safeReplacement =
        replacementUrl && !replacementUrl.startsWith("data:")
          ? replacementUrl
          : !rawDataUrl.startsWith("data:")
            ? rawDataUrl
            : "";

      return {
        cleanedOpenAnswer: JSON.stringify({
          ...parsed,
          fileAttachment: {
            ...parsed.fileAttachment,
            dataUrl: safeReplacement,
          },
        }),
        extractedDataUrl,
        extractedFileName,
      };
    }
  } catch {
    // Keep as-is if malformed
  }
  return { cleanedOpenAnswer: openAnswer, extractedDataUrl: null, extractedFileName: null };
}

async function offloadPresentationImages(openAnswer, { schoolId, examId }) {
  if (!openAnswer || !openAnswer.includes("data:image/")) return openAnswer;
  try {
    const outer = JSON.parse(openAnswer);
    if (
      !outer ||
      typeof outer !== "object" ||
      !outer.__multiTool ||
      typeof outer.presentation !== "string" ||
      !outer.presentation.includes("data:image/")
    ) {
      return openAnswer;
    }
    const pres = JSON.parse(outer.presentation);
    if (!pres || !Array.isArray(pres.slides)) return openAnswer;

    let changed = false;
    for (const slide of pres.slides) {
      if (!Array.isArray(slide?.elements)) continue;
      for (const el of slide.elements) {
        if (
          el?.type === "image" &&
          typeof el.content === "string" &&
          el.content.startsWith("data:image/") &&
          el.content.length > 8192
        ) {
          const decoded = parseDataUrl(el.content);
          if (decoded) {
            el.content = await uploadToBucket({
              buffer: decoded.buffer,
              mimeType: decoded.mimeType,
              fileName: `slide-image${MIME_TO_EXT[decoded.mimeType] || ".png"}`,
              schoolId,
              examId,
            });
            changed = true;
          }
        }
      }
    }
    if (changed) {
      outer.presentation = JSON.stringify(pres);
      return JSON.stringify(outer);
    }
  } catch {
    // Preserve on parse error
  }
  return openAnswer;
}

async function offloadHtmlImages(html, { schoolId, examId }) {
  if (!html || !html.includes("data:image/")) return html;
  const imgRegex = /\bsrc\s*=\s*(["'])(data:image\/[^"']+)\1/gi;
  const matches = [...html.matchAll(imgRegex)];
  if (!matches.length) return html;

  const uploaded = new Map();
  for (const m of matches) {
    const dataUri = m[2];
    if (!dataUri || uploaded.has(dataUri)) continue;
    const decoded = parseDataUrl(dataUri);
    if (!decoded || decoded.buffer.byteLength === 0) continue;

    const ext = MIME_TO_EXT[decoded.mimeType.toLowerCase()] || ".png";
    const storagePath = `cbt-questions/${schoolId}/exam-${examId}/${randomUUID()}${ext}`;
    const { error } = await supabase.storage
      .from(QUESTION_ASSETS_BUCKET)
      .upload(storagePath, decoded.buffer, {
        contentType: decoded.mimeType || "image/png",
        cacheControl: "31536000",
        upsert: false,
      });
    if (error) {
      throw new Error(`Upload failed (${QUESTION_ASSETS_BUCKET}/${storagePath}): ${error.message}`);
    }
    const { data } = supabase.storage.from(QUESTION_ASSETS_BUCKET).getPublicUrl(storagePath);
    if (data?.publicUrl) {
      uploaded.set(dataUri, data.publicUrl);
    }
  }

  if (!uploaded.size) return html;
  return html.replace(imgRegex, (full, quote, dataUri) => {
    const publicUrl = uploaded.get(dataUri);
    return publicUrl ? `src=${quote}${publicUrl}${quote}` : full;
  });
}

async function getExamAnswerSizes() {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT
      s.n_live_tup::bigint AS live_rows,
      s.n_dead_tup::bigint AS dead_rows,
      pg_size_pretty(pg_relation_size(s.relid)) AS heap_size,
      pg_size_pretty(COALESCE(pg_total_relation_size(c.reltoastrelid), 0)) AS toast_size,
      pg_size_pretty(pg_total_relation_size(s.relid)) AS total_size
    FROM pg_stat_user_tables s
    JOIN pg_class c ON c.oid = s.relid
    WHERE s.relname = 'ExamAnswer';
  `);
  return rows[0] || null;
}

async function withDbRetry(fn, label = "DB call") {
  let lastErr;
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err?.message || "";
      const isTransient =
        err?.code === "P1001" ||
        err?.code === "P1017" ||
        /Can't reach database server|Connection|ECONNRESET|ETIMEDOUT|Server has closed/i.test(msg);
      if (!isTransient || attempt === 6) throw err;
      console.warn(`[WARN] ${label} attempt ${attempt} hit transient connection error; reconnecting in ${attempt * 2}s...`);
      await prisma.$disconnect().catch(() => { });
      await new Promise((r) => setTimeout(r, attempt * 2000));
      await prisma.$connect().catch(() => { });
    }
  }
  throw lastErr;
}

async function main() {
  const buckets = await withDbRetry(
    () =>
      prisma.$queryRawUnsafe(
        `SELECT id, public FROM storage.buckets WHERE id = $1`,
        CBT_BUCKET
      ),
    "checkBucket"
  );
  if (!buckets.length) {
    throw new Error(`Bucket '${CBT_BUCKET}' does not exist in storage.buckets.`);
  }
  console.log(`Target Supabase bucket '${CBT_BUCKET}' (public=${buckets[0].public}).`);

  const beforeSize = await withDbRetry(() => getExamAnswerSizes(), "beforeSize");
  console.log("Before migration ExamAnswer size:", JSON.stringify(beforeSize, (_, v) => typeof v === "bigint" ? v.toString() : v));

  const candidateRows = await withDbRetry(
    () =>
      prisma.$queryRawUnsafe(`
        SELECT id
        FROM "ExamAnswer"
        WHERE left("fileUploadUrl", 5) = 'data:'
           OR (
             "openAnswer" IS NOT NULL
             AND (
               "openAnswer" LIKE '%"dataUrl":"data:%'
               OR (length("openAnswer") > 8192 AND "openAnswer" LIKE '%data:image/%')
             )
           )
        ORDER BY id ASC;
      `),
    "selectExamAnswerCandidates"
  );

  console.log(`Found ${candidateRows.length} ExamAnswer row(s) with inline Base64 data.`);

  let migrated = 0;
  let uploadedFiles = 0;
  let failed = 0;

  for (let i = 0; i < candidateRows.length; i++) {
    const id = candidateRows[i].id;
    try {
      const row = await withDbRetry(
        () =>
          prisma.examAnswer.findUnique({
            where: { id },
            select: {
              id: true,
              openAnswer: true,
              fileUploadUrl: true,
              fileUploadName: true,
              submission: {
                select: {
                  schoolId: true,
                  examId: true,
                },
              },
            },
          }),
        `findUnique(${id})`
      );
      if (!row) continue;

      const dedup = dedupOpenAnswer(row.openAnswer);
      let nextFileUrl = row.fileUploadUrl || dedup.extractedDataUrl || null;
      const nextFileName =
        row.fileUploadName ||
        dedup.extractedFileName ||
        (nextFileUrl ? "practical-attachment" : null);

      if (nextFileUrl && nextFileUrl.startsWith("data:")) {
        const decoded = parseDataUrl(nextFileUrl);
        if (decoded) {
          nextFileUrl = await uploadToBucket({
            buffer: decoded.buffer,
            mimeType: decoded.mimeType,
            fileName: nextFileName || "practical-attachment",
            schoolId: row.submission.schoolId,
            examId: row.submission.examId,
          });
          uploadedFiles++;
        }
      }

      const finalDedup = dedupOpenAnswer(dedup.cleanedOpenAnswer, nextFileUrl);
      const nextOpenAnswer = await offloadPresentationImages(
        finalDedup.cleanedOpenAnswer,
        row.submission
      );

      if (
        nextOpenAnswer !== row.openAnswer ||
        nextFileUrl !== row.fileUploadUrl ||
        nextFileName !== row.fileUploadName
      ) {
        await withDbRetry(
          () =>
            prisma.examAnswer.update({
              where: { id: row.id },
              data: {
                openAnswer: nextOpenAnswer,
                fileUploadUrl: nextFileUrl,
                fileUploadName: nextFileName,
              },
            }),
          `update(${row.id})`
        );
        migrated++;
        console.log(
          `[${i + 1}/${candidateRows.length}] Migrated answer ${row.id} (${nextFileName || "attachment"})`
        );
      }
    } catch (err) {
      failed++;
      console.error(`[ERROR] Answer ${id}:`, err.message);
    }
  }

  const remainingRows = await withDbRetry(
    () =>
      prisma.$queryRawUnsafe(`
        SELECT count(*)::bigint AS count
        FROM "ExamAnswer"
        WHERE left("fileUploadUrl", 5) = 'data:'
           OR (
             "openAnswer" IS NOT NULL
             AND (
               "openAnswer" LIKE '%"dataUrl":"data:%'
               OR (length("openAnswer") > 8192 AND "openAnswer" LIKE '%data:image/%')
             )
           );
      `),
    "countRemaining"
  );
  const remaining = Number(remainingRows[0]?.count ?? 0);

  console.log(
    `\nSummary (ExamAnswer): migrated=${migrated}, uploadedFiles=${uploadedFiles}, failed=${failed}, remaining=${remaining}`
  );

  // Offload inline data:image/... tags from Question.body and Option.body to public `institutional-assets`
  const qCandidates = await withDbRetry(
    () =>
      prisma.$queryRawUnsafe(`
        SELECT q.id, q.body, q."examId", e."schoolId"
        FROM "Question" q
        JOIN "Exam" e ON e.id = q."examId"
        WHERE q.body LIKE '%data:image/%'
        ORDER BY q.id ASC;
      `),
    "selectQuestionCandidates"
  );
  let qMigrated = 0;
  let qFailed = 0;
  for (const q of qCandidates) {
    try {
      const nextBody = await offloadHtmlImages(q.body, {
        schoolId: q.schoolId,
        examId: q.examId,
      });
      if (nextBody !== q.body) {
        await withDbRetry(
          () =>
            prisma.question.update({
              where: { id: q.id },
              data: { body: nextBody },
            }),
          `updateQuestion(${q.id})`
        );
        qMigrated++;
      }
    } catch (err) {
      qFailed++;
      console.error(`[ERROR] Question ${q.id}:`, err.message);
    }
  }

  const oCandidates = await withDbRetry(
    () =>
      prisma.$queryRawUnsafe(`
        SELECT o.id, o.body, q."examId", e."schoolId"
        FROM "Option" o
        JOIN "Question" q ON q.id = o."questionId"
        JOIN "Exam" e ON e.id = q."examId"
        WHERE o.body LIKE '%data:image/%'
        ORDER BY o.id ASC;
      `),
    "selectOptionCandidates"
  );
  let oMigrated = 0;
  let oFailed = 0;
  for (const opt of oCandidates) {
    try {
      const nextBody = await offloadHtmlImages(opt.body, {
        schoolId: opt.schoolId,
        examId: opt.examId,
      });
      if (nextBody !== opt.body) {
        await withDbRetry(
          () =>
            prisma.option.update({
              where: { id: opt.id },
              data: { body: nextBody },
            }),
          `updateOption(${opt.id})`
        );
        oMigrated++;
      }
    } catch (err) {
      oFailed++;
      console.error(`[ERROR] Option ${opt.id}:`, err.message);
    }
  }

  console.log(
    `Summary (Questions/Options): questionsMigrated=${qMigrated}/${qCandidates.length} (failed=${qFailed}), optionsMigrated=${oMigrated}/${oCandidates.length} (failed=${oFailed})`
  );

  if (runVacuum) {
    console.log('\nRunning VACUUM (FULL, ANALYZE) on "ExamAnswer", "Question", and "Option"...');
    await withDbRetry(() => prisma.$executeRawUnsafe(`VACUUM (FULL, ANALYZE) "ExamAnswer";`), "vacuumExamAnswer");
    await withDbRetry(() => prisma.$executeRawUnsafe(`VACUUM (FULL, ANALYZE) "Question";`), "vacuumQuestion");
    await withDbRetry(() => prisma.$executeRawUnsafe(`VACUUM (FULL, ANALYZE) "Option";`), "vacuumOption");
    const afterSize = await withDbRetry(() => getExamAnswerSizes(), "afterSize");
    console.log("After VACUUM FULL ExamAnswer size:", JSON.stringify(afterSize, (_, v) => typeof v === "bigint" ? v.toString() : v));
  } else {
    console.log(
      '\nNext step to reclaim Postgres TOAST disk space (run in Supabase SQL Editor or re-run with --vacuum during quiet hours):\n  VACUUM (FULL, ANALYZE) "ExamAnswer"; VACUUM (FULL, ANALYZE) "Question"; VACUUM (FULL, ANALYZE) "Option";'
    );
  }
}

main()
  .catch((err) => {
    console.error("Migration script failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
