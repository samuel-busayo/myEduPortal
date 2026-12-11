import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateWebCbtStudent } from "@/lib/cbt-web-auth";
import {
    createSignedCbtAttachmentUpload,
    MAX_CBT_ATTACHMENT_BYTES,
} from "@/lib/cbt-storage";

export async function POST(req: Request) {
    try {
        const auth = await authenticateWebCbtStudent(req);
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error }, { status: auth.status });
        }

        const body = await req.json();
        const { examId, studentId, fileName, fileSize } = body || {};

        if (!examId || !fileName) {
            return NextResponse.json(
                { error: "examId and fileName are required." },
                { status: 400 }
            );
        }

        if (studentId && studentId !== auth.student.id) {
            return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }

        if (typeof fileSize === "number" && fileSize > MAX_CBT_ATTACHMENT_BYTES) {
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

        const signed = await createSignedCbtAttachmentUpload({
            schoolId: auth.student.schoolId,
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
            { status: 200 }
        );
    } catch (error) {
        const message =
            error instanceof Error ? error.message : "Failed to create upload URL.";
        return NextResponse.json({ error: message }, { status: 500 });
    }
}

