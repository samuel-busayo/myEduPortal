import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
    MAX_CBT_ATTACHMENT_BYTES,
    uploadCbtAttachmentBuffer,
} from "@/lib/cbt-storage";
import { reportAndSanitizeStorageFailure } from "@/lib/storage-alerts";

const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
    return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function PUT(req: NextRequest) {
    const { searchParams } = new URL(req.url);
    const schoolId = searchParams.get("schoolId");
    const examId = searchParams.get("examId");
    const fileName = searchParams.get("fileName");

    try {
        if (!schoolId || !examId || !fileName) {
            return NextResponse.json(
                { error: "Missing parameters." },
                { status: 400, headers: CORS_HEADERS }
            );
        }

        const exam = await prisma.exam.findFirst({
            where: { id: examId, schoolId },
            select: { id: true },
        });
        if (!exam) {
            return NextResponse.json(
                { error: "Forbidden." },
                { status: 403, headers: CORS_HEADERS }
            );
        }

        const arrayBuffer = await req.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_CBT_ATTACHMENT_BYTES) {
            return NextResponse.json(
                { error: "File exceeds maximum allowed size." },
                { status: 400, headers: CORS_HEADERS }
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
            return NextResponse.json(
                { error: safeMessage },
                { status: 503, headers: CORS_HEADERS }
            );
        }

        let publicUrl = uploadedUrl;
        if (publicUrl.startsWith("/")) {
            const host = req.headers.get("host") || "localhost:3000";
            const proto = req.headers.get("x-forwarded-proto") || "http";
            publicUrl = `${proto}://${host}${publicUrl}`;
        }

        return NextResponse.json(
            { publicUrl, storagePath: uploadedUrl },
            { status: 200, headers: CORS_HEADERS }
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
        return NextResponse.json(
            { error: safeMessage },
            { status: 503, headers: CORS_HEADERS }
        );
    }
}

