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

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ answerId: string }> }
) {
    const session = await getServerSession(authOptions);
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const user = session.user as { id?: string; role?: string; schoolId?: string | null };
    const { answerId } = await params;
    const inline = new URL(req.url).searchParams.get("inline") === "1";

    const answer = await prisma.examAnswer.findUnique({
        where: { id: answerId },
        select: {
            id: true,
            openAnswer: true,
            fileUploadUrl: true,
            fileUploadName: true,
            submission: {
                select: {
                    id: true,
                    examId: true,
                    schoolId: true,
                    studentId: true,
                    school: { select: { groupId: true } },
                },
            },
        },
    });

    if (!answer) {
        return NextResponse.json({ error: "Answer not found" }, { status: 404 });
    }

    // Authorize requester across Admin, Teacher, Director, Student, Parent, Superadmin
    let authorized = false;
    if (user.role === "SUPERADMIN") {
        authorized = true;
    } else if (user.role === "ADMIN" || user.role === "TEACHER" || user.role === "CLASS_TEACHER") {
        authorized = Boolean(user.schoolId && user.schoolId === answer.submission.schoolId);
    } else if (user.role === "DIRECTOR" && user.id) {
        const director = await prisma.directorProfile.findUnique({
            where: { userId: user.id },
            select: { groupId: true },
        });
        authorized = Boolean(
            director?.groupId && director.groupId === answer.submission.school?.groupId
        );
    } else if (user.role === "STUDENT" && user.id) {
        const student = await prisma.studentProfile.findUnique({
            where: { userId: user.id },
            select: { id: true },
        });
        authorized = student?.id === answer.submission.studentId;
    } else if (user.role === "PARENT" && user.id) {
        const parent = await prisma.parentProfile.findUnique({
            where: { userId: user.id },
            select: { students: { select: { id: true } } },
        });
        authorized = Boolean(
            parent?.students.some((s) => s.id === answer.submission.studentId)
        );
    }

    if (!authorized) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const dedup = deduplicateOpenAnswerAttachment(answer.openAnswer);
    const rawUrl = answer.fileUploadUrl || dedup.extractedDataUrl || null;
    const fileName =
        answer.fileUploadName || dedup.extractedFileName || "practical-submission";
    const safeFileName = encodeURIComponent(fileName).replace(/%20/g, " ");
    const dispositionType = inline ? "inline" : "attachment";

    if (!rawUrl) {
        return NextResponse.json({ error: "No attachment found" }, { status: 404 });
    }

    // 1. Legacy inline Base64 data URL — decode & stream binary directly (+ opportunistically migrate in prod)
    if (rawUrl.startsWith("data:")) {
        const parsed = parseDataUrl(rawUrl);
        if (!parsed) {
            return NextResponse.json({ error: "Malformed attachment data" }, { status: 500 });
        }

        if (hasSupabaseStorageConfig()) {
            // Opportunistically offload to Supabase Storage in the background so future reads hit CDN
            void uploadCbtAttachmentBuffer({
                buffer: parsed.buffer,
                mimeType: parsed.mimeType,
                fileName,
                schoolId: answer.submission.schoolId,
                examId: answer.submission.examId,
            })
                .then(async (uploadedUrl) => {
                    if (!uploadedUrl) return;
                    const cleaned = deduplicateOpenAnswerAttachment(
                        answer.openAnswer,
                        uploadedUrl
                    );
                    await prisma.examAnswer.update({
                        where: { id: answer.id },
                        data: {
                            fileUploadUrl: uploadedUrl,
                            openAnswer: cleaned.cleanedOpenAnswer,
                        },
                    });
                })
                .catch(() => {});
        }

        return new NextResponse(new Uint8Array(parsed.buffer), {
            status: 200,
            headers: {
                "Content-Type": parsed.mimeType || "application/octet-stream",
                "Content-Length": String(parsed.buffer.byteLength),
                "Content-Disposition": `${dispositionType}; filename="${fileName.replace(/"/g, "")}"; filename*=UTF-8''${safeFileName}`,
                "Cache-Control": "private, max-age=3600",
            },
        });
    }

    // 2. Stored URL (Supabase Storage or local /uploads/...)
    let fetchUrl = rawUrl;
    if (fetchUrl.startsWith("/")) {
        const host = req.headers.get("host") || "localhost:3000";
        const proto = req.headers.get("x-forwarded-proto") || "http";
        fetchUrl = `${proto}://${host}${fetchUrl}`;
    }

    const upstream = await fetch(fetchUrl);
    if (!upstream.ok) {
        return NextResponse.json(
            { error: "Failed to retrieve attachment from storage" },
            { status: 502 }
        );
    }

    const contentType =
        upstream.headers.get("content-type") || "application/octet-stream";

    return new NextResponse(upstream.body, {
        status: 200,
        headers: {
            "Content-Type": contentType,
            "Content-Disposition": `${dispositionType}; filename="${fileName.replace(/"/g, "")}"; filename*=UTF-8''${safeFileName}`,
            "Cache-Control": "private, max-age=3600",
        },
    });
}

