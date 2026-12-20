import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import {
    authenticateCbtStudentRequest,
    verifyLocalCbtUploadSignature,
} from "@/lib/cbt-api-auth";
import {
    MAX_CBT_ATTACHMENT_BYTES,
    uploadCbtAttachmentBuffer,
} from "@/lib/cbt-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { reportAndSanitizeStorageFailure } from "@/lib/storage-alerts";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

export async function PUT(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get("schoolId");
    const examId = searchParams.get("examId");
    const fileName = searchParams.get("fileName");
    const expRaw = searchParams.get("exp");
    const sigRaw = searchParams.get("sig");

    try {
        if (!schoolId || !examId || !fileName) {
            return portalJson(
                { error: "Missing parameters." },
                { status: 400 },
                req
            );
        }

        const hasValidUploadSig = verifyLocalCbtUploadSignature({
            schoolId,
            examId,
            fileName,
            expRaw,
            sigRaw,
        });

        if (!hasValidUploadSig) {
            const studentIdParam = searchParams.get("studentId");
            const auth = await authenticateCbtStudentRequest(req, studentIdParam);
            if (!auth.ok || auth.schoolId !== schoolId) {
                return portalJson(
                    { error: "Unauthorized or expired upload signature." },
                    { status: 401 },
                    req
                );
            }
        }

        const exam = await prisma.exam.findFirst({
            where: { id: examId, schoolId },
            select: { id: true },
        });
        if (!exam) {
            return portalJson(
                { error: "Forbidden." },
                { status: 403 },
                req
            );
        }

        const arrayBuffer = await req.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_CBT_ATTACHMENT_BYTES) {
            return portalJson(
                { error: "File exceeds maximum allowed size." },
                { status: 400 },
                req
            );
        }

        const mimeType = req.headers.get("content-type") || "application/octet-stream";
        const uploadedUrl = await uploadCbtAttachmentBuffer({
            buffer: Buffer.from(arrayBuffer),
            mimeType,
            fileName,
            schoolId,
            examId,
        });

        if (!uploadedUrl) {
            const safeMessage = await reportAndSanitizeStorageFailure({
                error: "Primary and backup attachment storage returned empty URL",
                provider: "supabase",
                route: "/api/cbt/attachments/local-upload",
                context: "cbt",
                schoolId,
                fileName,
                fileSizeBytes: arrayBuffer.byteLength,
            });
            return portalJson(
                { error: safeMessage },
                { status: 503 },
                req
            );
        }

        let publicUrl = uploadedUrl;
        if (publicUrl.startsWith("/")) {
            const host = req.headers.get("host") || "localhost:3000";
            const proto = req.headers.get("x-forwarded-proto") || "http";
            publicUrl = `${proto}://${host}${publicUrl}`;
        }

        return portalJson(
            { publicUrl, storagePath: uploadedUrl },
            { status: 200 },
            req
        );
    } catch (error: unknown) {
        const safeMessage = await reportAndSanitizeStorageFailure({
            error,
            provider: "supabase",
            route: "/api/cbt/attachments/local-upload",
            context: "cbt",
            schoolId,
            fileName,
        });
        return portalJson(
            { error: safeMessage },
            { status: 503 },
            req
        );
    }
}
