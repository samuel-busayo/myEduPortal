import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
    CBT_BUCKET,
    deduplicateOpenAnswerAttachment,
    hasSupabaseStorageConfig,
    offloadEmbeddedPresentationImages,
    parseDataUrl,
    uploadCbtAttachmentBuffer,
} from "@/lib/cbt-storage";

async function findLegacyCandidateIds(schoolId: string | null, limit: number): Promise<string[]> {
    const rows = schoolId
        ? await prisma.$queryRawUnsafe<Array<{ id: string }>>(
              `
              SELECT a.id
              FROM "ExamAnswer" a
              JOIN "ExamSubmission" s ON s.id = a."submissionId"
              WHERE s."schoolId" = $1
                AND (
                  left(a."fileUploadUrl", 5) = 'data:'
                  OR (
                    a."openAnswer" IS NOT NULL
                    AND (
                      a."openAnswer" LIKE '%"dataUrl":"data:%'
                      OR (length(a."openAnswer") > 8192 AND a."openAnswer" LIKE '%data:image/%')
                    )
                  )
                )
              ORDER BY a.id ASC
              LIMIT $2;
              `,
              schoolId,
              limit
          )
        : await prisma.$queryRawUnsafe<Array<{ id: string }>>(
              `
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
              ORDER BY id ASC
              LIMIT $1;
              `,
              limit
          );
    return rows.map((r) => r.id);
}

async function countLegacyCandidates(schoolId: string | null): Promise<{ count: number; totalChars: number }> {
    const statsRows = schoolId
        ? await prisma.$queryRawUnsafe<Array<{ count: bigint; chars: bigint }>>(
              `
              SELECT
                count(*)::bigint AS count,
                COALESCE(sum(COALESCE(length(a."fileUploadUrl"), 0) + COALESCE(length(a."openAnswer"), 0)), 0)::bigint AS chars
              FROM "ExamAnswer" a
              JOIN "ExamSubmission" s ON s.id = a."submissionId"
              WHERE s."schoolId" = $1
                AND (
                  left(a."fileUploadUrl", 5) = 'data:'
                  OR (
                    a."openAnswer" IS NOT NULL
                    AND (
                      a."openAnswer" LIKE '%"dataUrl":"data:%'
                      OR (length(a."openAnswer") > 8192 AND a."openAnswer" LIKE '%data:image/%')
                    )
                  )
                );
              `,
              schoolId
          )
        : await prisma.$queryRawUnsafe<Array<{ count: bigint; chars: bigint }>>(
              `
              SELECT
                count(*)::bigint AS count,
                COALESCE(sum(COALESCE(length("fileUploadUrl"), 0) + COALESCE(length("openAnswer"), 0)), 0)::bigint AS chars
              FROM "ExamAnswer"
              WHERE left("fileUploadUrl", 5) = 'data:'
                 OR (
                   "openAnswer" IS NOT NULL
                   AND (
                     "openAnswer" LIKE '%"dataUrl":"data:%'
                     OR (length("openAnswer") > 8192 AND "openAnswer" LIKE '%data:image/%')
                   )
                 );
              `
          );

    return {
        count: Number(statsRows[0]?.count ?? 0),
        totalChars: Number(statsRows[0]?.chars ?? 0),
    };
}

/**
 * GET /api/cbt/maintenance/migrate-attachments
 * Reports how many legacy inline Base64 `ExamAnswer` rows remain and whether Supabase Storage is configured.
 */
export async function GET() {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as { role?: string; schoolId?: string | null };
    if (user.role !== "SUPERADMIN" && user.role !== "ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const schoolFilterSql =
        user.role === "ADMIN" && user.schoolId ? user.schoolId : null;

    const stats = await countLegacyCandidates(schoolFilterSql);
    const approxMb = Number(((stats.totalChars * 0.75) / (1024 * 1024)).toFixed(2));

    return NextResponse.json({
        remainingCount: stats.count,
        approxMb,
        storageEnabled: hasSupabaseStorageConfig(),
        bucket: CBT_BUCKET,
    });
}

/**
 * POST /api/cbt/maintenance/migrate-attachments
 * Batch-migrates legacy inline Base64 `ExamAnswer` records (CBP & CBE) into Supabase Storage
 * and strips duplicate `fileAttachment.dataUrl` payloads from `openAnswer`.
 */
export async function POST(req: NextRequest) {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as { role?: string; schoolId?: string | null };
    if (user.role !== "SUPERADMIN" && user.role !== "ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const batchSize = Math.min(25, Math.max(1, Number(body?.batchSize) || 10));
    const schoolFilterSql =
        user.role === "ADMIN" && user.schoolId ? user.schoolId : null;

    const candidateIds = await findLegacyCandidateIds(schoolFilterSql, batchSize);
    const candidates = candidateIds.length
        ? await prisma.examAnswer.findMany({
              where: { id: { in: candidateIds } },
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
          })
        : [];

    let deduplicatedCount = 0;
    let uploadedToStorageCount = 0;
    const canUpload = hasSupabaseStorageConfig();

    for (const row of candidates) {
        const dedup = deduplicateOpenAnswerAttachment(row.openAnswer);
        let nextFileUrl = row.fileUploadUrl || dedup.extractedDataUrl || null;
        const nextFileName =
            row.fileUploadName ||
            dedup.extractedFileName ||
            (nextFileUrl ? "practical-attachment" : null);

        if (canUpload && nextFileUrl && nextFileUrl.startsWith("data:")) {
            const parsed = parseDataUrl(nextFileUrl);
            if (parsed) {
                const publicUrl = await uploadCbtAttachmentBuffer({
                    buffer: parsed.buffer,
                    mimeType: parsed.mimeType,
                    fileName: nextFileName || "practical-attachment",
                    schoolId: row.submission.schoolId,
                    examId: row.submission.examId,
                });
                if (publicUrl) {
                    nextFileUrl = publicUrl;
                    uploadedToStorageCount++;
                }
            }
        }

        const finalDedup = deduplicateOpenAnswerAttachment(
            dedup.cleanedOpenAnswer,
            nextFileUrl
        );

        const nextOpenAnswer = canUpload
            ? await offloadEmbeddedPresentationImages(finalDedup.cleanedOpenAnswer, {
                  schoolId: row.submission.schoolId,
                  examId: row.submission.examId,
              })
            : finalDedup.cleanedOpenAnswer;

        if (
            nextOpenAnswer !== row.openAnswer ||
            nextFileUrl !== row.fileUploadUrl ||
            nextFileName !== row.fileUploadName
        ) {
            await prisma.examAnswer.update({
                where: { id: row.id },
                data: {
                    openAnswer: nextOpenAnswer,
                    fileUploadUrl: nextFileUrl,
                    fileUploadName: nextFileName,
                },
            });
            deduplicatedCount++;
        }
    }

    const remainingStats = await countLegacyCandidates(schoolFilterSql);
    const remainingCount = remainingStats.count;
    const approxMb = Number(((remainingStats.totalChars * 0.75) / (1024 * 1024)).toFixed(2));

    const madeProgress = deduplicatedCount > 0 || uploadedToStorageCount > 0;

    return NextResponse.json({
        success: true,
        processed: candidates.length,
        deduplicatedCount,
        uploadedToStorageCount,
        remainingCount,
        approxMb,
        storageEnabled: canUpload,
        bucket: CBT_BUCKET,
        hasMore: remainingCount > 0 && madeProgress,
    });
}

