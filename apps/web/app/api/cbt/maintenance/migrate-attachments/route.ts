import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
    deduplicateOpenAnswerAttachment,
    hasSupabaseStorageConfig,
    parseDataUrl,
    uploadCbtAttachmentBuffer,
} from "@/lib/cbt-storage";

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

    const candidates = await prisma.examAnswer.findMany({
        where: {
            ...(user.role === "ADMIN" && user.schoolId
                ? { submission: { schoolId: user.schoolId } }
                : {}),
            OR: [
                { fileUploadUrl: { startsWith: "data:" } },
                { openAnswer: { contains: '"dataUrl":"data:' } },
            ],
        },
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
        take: batchSize,
    });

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

        if (
            finalDedup.cleanedOpenAnswer !== row.openAnswer ||
            nextFileUrl !== row.fileUploadUrl ||
            nextFileName !== row.fileUploadName
        ) {
            await prisma.examAnswer.update({
                where: { id: row.id },
                data: {
                    openAnswer: finalDedup.cleanedOpenAnswer,
                    fileUploadUrl: nextFileUrl,
                    fileUploadName: nextFileName,
                },
            });
            deduplicatedCount++;
        }
    }

    return NextResponse.json({
        success: true,
        processed: candidates.length,
        deduplicatedCount,
        uploadedToStorageCount,
        storageEnabled: canUpload,
        hasMore: candidates.length === batchSize,
    });
}

