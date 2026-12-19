import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateWebCbtStudent } from "@/lib/cbt-web-auth";
import {
    createSignedCbtAttachmentUpload,
    MAX_CBT_ATTACHMENT_BYTES,
} from "@/lib/cbt-storage";
import { SERVER_DIRECT_UPLOAD_MAX_BYTES } from "@/lib/file-asset-storage";
import {
    presignBatchWithFailover,
    reportAndSanitizeStorageFailure,
} from "@/lib/storage-alerts";

export async function POST(req: Request) {
    let schoolIdForAlert: string | null = null;
    let userIdForAlert: string | null = null;
    let fileNameStr = "";
    let fileSizeNum: number | null = null;

    try {
        const auth = await authenticateWebCbtStudent(req);
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error }, { status: auth.status });
        }

        schoolIdForAlert = auth.student.schoolId;
        userIdForAlert = auth.student.id;

        const body = await req.json();
        const { examId, studentId, fileName, fileSize, supportsBlobFailover } = body || {};

        if (!examId || !fileName) {
            return NextResponse.json(
                { error: "examId and fileName are required." },
                { status: 400 }
            );
        }

        if (studentId && studentId !== auth.student.id) {
            return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }

        fileNameStr = String(fileName);
        fileSizeNum = typeof fileSize === "number" ? fileSize : null;

        if (fileSizeNum !== null && fileSizeNum > MAX_CBT_ATTACHMENT_BYTES) {
            return NextResponse.json(
                { error: "Attachment exceeds maximum allowed size." },
                { status: 400 }
            );
        }

        const exam = await prisma.exam.findFirst({
            where: { id: String(examId), schoolId: auth.student.schoolId },
            select: { id: true },
        });
        if (!exam) {
            return NextResponse.json(
                { error: "Invalid exam or school scope." },
                { status: 403 }
            );
        }

        if (fileSizeNum !== null && fileSizeNum > 0 && fileSizeNum <= SERVER_DIRECT_UPLOAD_MAX_BYTES) {
            return NextResponse.json(
                {
                    provider: "local",
                    storagePath: "local",
                    signedUrl: `/api/cbt/web/attachments/upload?examId=${encodeURIComponent(
                        exam.id
                    )}&studentId=${encodeURIComponent(
                        auth.student.id
                    )}&fileName=${encodeURIComponent(fileNameStr)}`,
                    publicUrl: "",
                },
                { status: 200 }
            );
        }

        const result = await presignBatchWithFailover({
            route: "/api/cbt/web/attachments/presigned",
            context: "cbt",
            schoolId: auth.student.schoolId,
            userId: auth.student.id,
            blobFolder: `cbt/${auth.student.schoolId}/exam-${exam.id}`,
            files: [{ name: fileNameStr, size: fileSizeNum }],
            maxBlobBytes: MAX_CBT_ATTACHMENT_BYTES + 1024 * 1024,
            supportsBlobFailover: Boolean(supportsBlobFailover),
            createPrimarySlot: async (name) => {
                const signed = await createSignedCbtAttachmentUpload({
                    schoolId: auth.student.schoolId,
                    examId: exam.id,
                    fileName: name,
                });
                return {
                    storagePath: signed.storagePath,
                    signedUrl: signed.signedUrl,
                    publicUrl: signed.publicUrl,
                };
            },
        });

        if (!result.ok) {
            return NextResponse.json({ error: result.error }, { status: result.status });
        }

        const slot = result.urls[0]!;
        return NextResponse.json(
            {
                ...slot,
                provider: result.provider,
                publicUrl: slot.publicUrl ?? "",
            },
            { status: 200 }
        );
    } catch (error) {
        const safeMessage = await reportAndSanitizeStorageFailure({
            error,
            provider: "supabase",
            route: "/api/cbt/web/attachments/presigned",
            context: "cbt",
            schoolId: schoolIdForAlert,
            userId: userIdForAlert,
            fileName: fileNameStr || null,
            fileSizeBytes: fileSizeNum,
        });
        return NextResponse.json({ error: safeMessage }, { status: 503 });
    }
}

