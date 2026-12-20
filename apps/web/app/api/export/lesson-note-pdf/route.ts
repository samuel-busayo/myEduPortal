import React from "react";
import { NextRequest, NextResponse } from "next/server";
import { extractRequestMeta, recordAuditLog } from "@/lib/audit-log";
import { loadAuthorizedLessonNotesForExport } from "@/lib/lesson-notes/export-loader";
import {
    PORTAL_CORS_HEADERS,
    portalJson,
    portalOptionsResponse,
} from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

async function handleExport(req: NextRequest, bodyPayload?: any) {
    const { searchParams } = new URL(req.url);
    const campusId = bodyPayload?.campusId || searchParams.get("campusId") || undefined;
    const auth = await authenticatePortalApiRequest(
        req,
        ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
        campusId
    );
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status }, req);
    }

    const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
    if (!schoolId) {
        return portalJson({ error: "No active campus selected" }, { status: 400 }, req);
    }

    const noteId = bodyPayload?.noteId || searchParams.get("noteId");
    const rawIds = bodyPayload?.noteIds || searchParams.get("noteIds");
    const noteIds = Array.isArray(rawIds)
        ? rawIds.map((x: unknown) => String(x))
        : typeof rawIds === "string" && rawIds.trim()
          ? rawIds.split(",").map((x) => x.trim()).filter(Boolean)
          : undefined;

    const { branding, items } = await loadAuthorizedLessonNotesForExport({
        schoolId,
        user: auth.context.user,
        noteId,
        noteIds,
        filters: {
            sessionId: bodyPayload?.sessionId || searchParams.get("sessionId"),
            termId: bodyPayload?.termId || searchParams.get("termId"),
            classId: bodyPayload?.classId || searchParams.get("classId"),
            subjectId: bodyPayload?.subjectId || searchParams.get("subjectId"),
            teacherId: bodyPayload?.teacherId || searchParams.get("teacherId"),
            status: bodyPayload?.status || searchParams.get("status"),
        },
    });

    if (items.length === 0) {
        return portalJson({ error: "No lesson notes matched the export filter." }, { status: 404 }, req);
    }

    const [{ renderToBuffer }, { LessonNotePdfDocument }] = await Promise.all([
        import("@react-pdf/renderer"),
        import("@/lib/lesson-notes/export-pdf"),
    ]);

    const pdfBuffer = await renderToBuffer(
        React.createElement(LessonNotePdfDocument, { notes: items, branding }) as React.ReactElement<any>
    );
    const first = items[0]!;
    const safeName =
        items.length === 1
            ? `LessonNote_Wk${first.weekNumber}_${first.subjectName}_${first.className}`
                  .replace(/[^a-zA-Z0-9_-]/g, "_")
                  .slice(0, 64)
            : `LessonNotes_Batch_${items.length}`;
    const filename = `${safeName}.pdf`;

    await recordAuditLog({
        schoolId,
        groupId: auth.context.user.groupId,
        actorUserId: auth.context.user.id,
        actorName: auth.context.user.name,
        actorRole: auth.context.user.role,
        action: "EXPORT_LESSON_NOTE_PDF",
        resourceType: "LESSON_NOTE",
        ...extractRequestMeta(req),
        metadata: { count: items.length, filename },
    });

    return new NextResponse(new Uint8Array(pdfBuffer), {
        status: 200,
        headers: {
            ...PORTAL_CORS_HEADERS,
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${filename}"`,
            "Content-Length": String(pdfBuffer.byteLength),
        },
    });
}

export async function GET(req: NextRequest) {
    try {
        return await handleExport(req);
    } catch (err: any) {
        console.error("[lesson-note-pdf GET] Error:", err);
        return portalJson(
            { error: err?.message || "Failed to generate Lesson Note PDF" },
            { status: 500 },
            req
        );
    }
}

export async function POST(req: NextRequest) {
    try {
        const body = await req.json().catch(() => ({}));
        return await handleExport(req, body);
    } catch (err: any) {
        console.error("[lesson-note-pdf POST] Error:", err);
        return portalJson(
            { error: err?.message || "Failed to generate Lesson Note PDF" },
            { status: 500 },
            req
        );
    }
}

