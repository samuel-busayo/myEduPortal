import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { promises as fs } from "fs";
import path from "path";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
    deduplicateOpenAnswerAttachment,
    downloadCbtStorageObject,
    hasSupabaseStorageConfig,
    inferMimeTypeFromFileName,
    parseDataUrl,
    parseSupabaseStorageLocation,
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

    // 2. Private / authenticated Supabase Storage object (downloads via service role)
    const storageLoc = parseSupabaseStorageLocation(rawUrl);
    if (storageLoc && hasSupabaseStorageConfig()) {
        const downloaded = await downloadCbtStorageObject(rawUrl);
        if (!downloaded) {
            return NextResponse.json(
                { error: "Failed to retrieve attachment from storage" },
                { status: 502 }
            );
        }

        return new NextResponse(new Uint8Array(downloaded.buffer), {
            status: 200,
            headers: {
                "Content-Type": downloaded.mimeType,
                "Content-Length": String(downloaded.buffer.byteLength),
                "Content-Disposition": `${dispositionType}; filename="${fileName.replace(/"/g, "")}"; filename*=UTF-8''${safeFileName}`,
                "Cache-Control": "private, max-age=3600",
            },
        });
    }

    // 3. Local dev `/uploads/...` disk file (no self-HTTP roundtrip)
    if (rawUrl.startsWith("/uploads/")) {
        if (process.env.NODE_ENV === "production") {
            return NextResponse.json({ error: "Local attachment file missing" }, { status: 404 });
        }
        const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
        const resolved = path.resolve(uploadsRoot, rawUrl.slice("/uploads/".length));
        if (!resolved.startsWith(uploadsRoot + path.sep)) {
            return NextResponse.json({ error: "Invalid attachment path" }, { status: 400 });
        }
        try {
            const buffer = await fs.readFile(resolved);
            return new NextResponse(new Uint8Array(buffer), {
                status: 200,
                headers: {
                    "Content-Type": inferMimeTypeFromFileName(fileName),
                    "Content-Length": String(buffer.byteLength),
                    "Content-Disposition": `${dispositionType}; filename="${fileName.replace(/"/g, "")}"; filename*=UTF-8''${safeFileName}`,
                    "Cache-Control": "private, max-age=3600",
                },
            });
        } catch {
            return NextResponse.json({ error: "Local attachment file missing" }, { status: 404 });
        }
    }

    // 4. External HTTP fallback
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

