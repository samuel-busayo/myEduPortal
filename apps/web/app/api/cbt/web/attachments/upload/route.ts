import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { authenticateWebCbtStudent } from "@/lib/cbt-web-auth";
import {
    MAX_CBT_ATTACHMENT_BYTES,
    uploadCbtAttachmentBuffer,
} from "@/lib/cbt-storage";
import { reportAndSanitizeStorageFailure } from "@/lib/storage-alerts";

export async function PUT(req: Request) {
    let schoolIdForAlert: string | null = null;
    let userIdForAlert: string | null = null;
    let fileNameForAlert: string | null = null;

    try {
        const auth = await authenticateWebCbtStudent(req);
        if (!auth.ok) {
            return NextResponse.json({ error: auth.error }, { status: auth.status });
        }

        schoolIdForAlert = auth.student.schoolId;
        userIdForAlert = auth.student.id;

        const { searchParams } = new URL(req.url);
        const examId = searchParams.get("examId");
        const studentId = searchParams.get("studentId");
        const fileName = searchParams.get("fileName");
        fileNameForAlert = fileName;

        if (!examId || !fileName) {
            return NextResponse.json({ error: "Missing parameters." }, { status: 400 });
        }

        if (studentId && studentId !== auth.student.id) {
            return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }

        const exam = await prisma.exam.findFirst({
            where: { id: examId, schoolId: auth.student.schoolId },
            select: { id: true },
        });
        if (!exam) {
            return NextResponse.json({ error: "Forbidden." }, { status: 403 });
        }

        const arrayBuffer = await req.arrayBuffer();
        if (arrayBuffer.byteLength > MAX_CBT_ATTACHMENT_BYTES) {
            return NextResponse.json(
                { error: "File exceeds maximum allowed size." },
                { status: 400 }
            );
        }

        const mimeType = req.headers.get("content-type") || "application/octet-stream";
        const uploadedUrl = await uploadCbtAttachmentBuffer({
            buffer: Buffer.from(arrayBuffer),
            mimeType,
            fileName,
            schoolId: auth.student.schoolId,
            examId: exam.id,
        });

        if (!uploadedUrl) {
            const safeMessage = await reportAndSanitizeStorageFailure({
                error: "Primary and backup attachment storage returned empty URL",
                provider: "supabase",
                route: "/api/cbt/web/attachments/upload",
                context: "cbt",
                schoolId: auth.student.schoolId,
                userId: auth.student.id,
                fileName,
                fileSizeBytes: arrayBuffer.byteLength,
            });
            return NextResponse.json({ error: safeMessage }, { status: 503 });
        }

        let publicUrl = uploadedUrl;
        if (publicUrl.startsWith("/")) {
            const host = req.headers.get("host") || "localhost:3000";
            const proto = req.headers.get("x-forwarded-proto") || "http";
            publicUrl = `${proto}://${host}${publicUrl}`;
        }

        return NextResponse.json(
            { publicUrl, storagePath: uploadedUrl },
            { status: 200 }
        );
    } catch (error) {
        const safeMessage = await reportAndSanitizeStorageFailure({
            error,
            provider: "supabase",
            route: "/api/cbt/web/attachments/upload",
            context: "cbt",
            schoolId: schoolIdForAlert,
            userId: userIdForAlert,
            fileName: fileNameForAlert,
        });
        return NextResponse.json({ error: safeMessage }, { status: 503 });
    }
}

