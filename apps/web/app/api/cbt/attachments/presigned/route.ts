import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
    createSignedCbtAttachmentUpload,
    MAX_CBT_ATTACHMENT_BYTES,
} from "@/lib/cbt-storage";

const CORS_HEADERS = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
    return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json();
        const { examId, studentId, fileName, fileSize } = body || {};

        if (!examId || !studentId || !fileName) {
            return NextResponse.json(
                { error: "examId, studentId, and fileName are required." },
                { status: 400, headers: CORS_HEADERS }
            );
        }

        if (typeof fileSize === "number" && fileSize > MAX_CBT_ATTACHMENT_BYTES) {
            return NextResponse.json(
                { error: "Attachment exceeds maximum allowed size." },
                { status: 400, headers: CORS_HEADERS }
            );
        }

        const [student, exam] = await Promise.all([
            prisma.studentProfile.findUnique({
                where: { id: String(studentId) },
                select: { id: true, schoolId: true },
            }),
            prisma.exam.findUnique({
                where: { id: String(examId) },
                select: { id: true, schoolId: true },
            }),
        ]);

        if (!student || !exam || student.schoolId !== exam.schoolId) {
            return NextResponse.json(
                { error: "Invalid exam or student scope." },
                { status: 403, headers: CORS_HEADERS }
            );
        }

        const signed = await createSignedCbtAttachmentUpload({
            schoolId: student.schoolId,
            examId: exam.id,
            fileName: String(fileName),
        });

        let resolvedSignedUrl = signed.signedUrl;
        if (resolvedSignedUrl.startsWith("/")) {
            const host = req.headers.get("host") || "localhost:3000";
            const proto = req.headers.get("x-forwarded-proto") || "http";
            resolvedSignedUrl = `${proto}://${host}${resolvedSignedUrl}`;
        }

        return NextResponse.json(
            {
                provider: signed.provider,
                storagePath: signed.storagePath,
                signedUrl: resolvedSignedUrl,
                publicUrl: signed.publicUrl,
            },
            { status: 200, headers: CORS_HEADERS }
        );
    } catch (error: unknown) {
        const message =
            error instanceof Error ? error.message : "Failed to create upload URL.";
        return NextResponse.json(
            { error: message },
            { status: 500, headers: CORS_HEADERS }
        );
    }
}

