import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
    authenticateCbtStudentRequest,
    signLocalCbtUploadSignature,
} from "@/lib/cbt-api-auth";
import {
    createSignedCbtAttachmentUpload,
    MAX_CBT_ATTACHMENT_BYTES,
} from "@/lib/cbt-storage";
import { SERVER_DIRECT_UPLOAD_MAX_BYTES } from "@/lib/file-asset-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import {
    presignBatchWithFailover,
    reportAndSanitizeStorageFailure,
} from "@/lib/storage-alerts";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

export async function POST(req: NextRequest) {
    let examIdStr = "";
    let studentIdStr = "";
    let fileNameStr = "";
    let fileSizeNum: number | null = null;
    let schoolIdForAlert: string | null = null;

    try {
        const body = await req.json();
        const { examId, studentId, fileName, fileSize, supportsBlobFailover } = body || {};

        if (!examId || !studentId || !fileName) {
            return portalJson(
                { error: "examId, studentId, and fileName are required." },
                { status: 400 },
                req
            );
        }

        examIdStr = String(examId);
        studentIdStr = String(studentId);
        fileNameStr = String(fileName);
        fileSizeNum = typeof fileSize === "number" ? fileSize : null;

        const auth = await authenticateCbtStudentRequest(req, studentIdStr);
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        if (fileSizeNum !== null && fileSizeNum > MAX_CBT_ATTACHMENT_BYTES) {
            return portalJson(
                { error: "Attachment exceeds maximum allowed size." },
                { status: 400 },
                req
            );
        }

        const [student, exam] = await Promise.all([
            prisma.studentProfile.findUnique({
                where: { id: auth.studentId },
                select: { id: true, schoolId: true, userId: true },
            }),
            prisma.exam.findUnique({
                where: { id: examIdStr },
                select: { id: true, schoolId: true },
            }),
        ]);

        if (!student || !exam || student.schoolId !== exam.schoolId || student.schoolId !== auth.schoolId) {
            return portalJson(
                { error: "Invalid exam or student scope." },
                { status: 403 },
                req
            );
        }

        schoolIdForAlert = student.schoolId;

        const host = req.headers.get("host") || "localhost:3000";
        const proto = req.headers.get("x-forwarded-proto") || "http";
        const toAbsolute = (url: string) => (url.startsWith("/") ? `${proto}://${host}${url}` : url);

        // Prefer direct server fallback for <= 4 MB files to avoid cloud storage egress
        if (fileSizeNum !== null && fileSizeNum > 0 && fileSizeNum <= SERVER_DIRECT_UPLOAD_MAX_BYTES) {
            const exp = Date.now() + 15 * 60 * 1000;
            const sig = signLocalCbtUploadSignature({
                schoolId: student.schoolId,
                examId: exam.id,
                fileName: fileNameStr,
                exp,
            });
            const localPath = `/api/cbt/attachments/local-upload?schoolId=${encodeURIComponent(
                student.schoolId
            )}&examId=${encodeURIComponent(exam.id)}&fileName=${encodeURIComponent(fileNameStr)}&exp=${exp}&sig=${encodeURIComponent(sig)}`;
            return portalJson(
                {
                    provider: "local",
                    storagePath: "local",
                    signedUrl: toAbsolute(localPath),
                    publicUrl: "",
                },
                { status: 200 },
                req
            );
        }

        const result = await presignBatchWithFailover({
            route: "/api/cbt/attachments/presigned",
            context: "cbt",
            schoolId: student.schoolId,
            userId: student.userId,
            blobFolder: `cbt/${student.schoolId}/exam-${exam.id}`,
            files: [{ name: fileNameStr, size: fileSizeNum }],
            maxBlobBytes: MAX_CBT_ATTACHMENT_BYTES + 1024 * 1024,
            supportsBlobFailover: Boolean(supportsBlobFailover),
            createPrimarySlot: async (name) => {
                const signed = await createSignedCbtAttachmentUpload({
                    schoolId: student.schoolId,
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
            return portalJson(
                { error: result.error },
                { status: result.status },
                req
            );
        }

        const slot = result.urls[0]!;
        return portalJson(
            {
                ...slot,
                provider: result.provider,
                signedUrl: toAbsolute(slot.signedUrl),
                publicUrl: slot.publicUrl ?? "",
            },
            { status: 200 },
            req
        );
    } catch (error: unknown) {
        const safeMessage = await reportAndSanitizeStorageFailure({
            error,
            provider: "supabase",
            route: "/api/cbt/attachments/presigned",
            context: "cbt",
            schoolId: schoolIdForAlert,
            userId: studentIdStr || null,
            fileName: fileNameStr || null,
            fileSizeBytes: fileSizeNum,
        });
        return portalJson(
            { error: safeMessage },
            { status: 503 },
            req
        );
    }
}
