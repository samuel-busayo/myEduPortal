import { prisma } from "@/lib/db";
import {
    canUserManageLessonNotesAsAdmin,
    resolveTeacherLessonAccess,
} from "@/lib/lesson-notes/access";
import {
    getLessonNoteSingle,
    reviewLessonNote,
    saveLessonNote,
} from "@/lib/lesson-notes/service";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
    return portalOptionsResponse(req);
}

export async function GET(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const { searchParams } = new URL(req.url);
        const auth = await authenticatePortalApiRequest(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }
        const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No active campus selected" }, { status: 400 }, req);
        }
        if (
            auth.context.user.role === "ADMIN" &&
            !canUserManageLessonNotesAsAdmin(auth.context.user)
        ) {
            return portalJson({ error: "Forbidden" }, { status: 403 }, req);
        }

        const note = await getLessonNoteSingle({
            schoolId,
            noteId: id,
            user: auth.context.user,
        });
        if (!note) {
            return portalJson({ error: "Lesson note not found" }, { status: 404 }, req);
        }
        return portalJson({ ok: true, note }, { status: 200 }, req);
    } catch (err: any) {
        return portalJson(
            { error: err?.message || "Failed to fetch lesson note" },
            { status: 500 },
            req
        );
    }
}

export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const body = await req.json();
        const auth = await authenticatePortalApiRequest(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            body?.campusId || undefined
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }
        const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No active campus selected" }, { status: 400 }, req);
        }

        if (body?.decision && ["APPROVE", "RETURN", "REOPEN"].includes(String(body.decision).toUpperCase())) {
            const updated = await reviewLessonNote({
                schoolId,
                user: auth.context.user,
                noteId: id,
                action: String(body.decision).toUpperCase() as "APPROVE" | "RETURN" | "REOPEN",
                comment: body.comment,
                sectionKey: body.sectionKey,
            });
            return portalJson({ ok: true, id: updated.id, note: updated }, { status: 200 }, req);
        }

        const saved = await saveLessonNote({
            schoolId,
            user: auth.context.user,
            payload: {
                ...body,
                id,
            },
        });
        return portalJson(
            {
                ok: true,
                id: saved.note.id,
                note: saved.note,
                duplicateWarning: saved.duplicateWarning,
            },
            { status: 200 },
            req
        );
    } catch (err: any) {
        return portalJson(
            { error: err?.message || "Failed to update lesson note" },
            { status: 400 },
            req
        );
    }
}

export async function DELETE(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await context.params;
        const { searchParams } = new URL(req.url);
        const auth = await authenticatePortalApiRequest(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }
        const schoolId = auth.context.activeSchoolId || auth.context.user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No active campus selected" }, { status: 400 }, req);
        }

        const note = await prisma.lessonNote.findFirst({
            where: { id, schoolId },
            select: { id: true, teacherId: true, status: true },
        });
        if (!note) {
            return portalJson({ error: "Lesson note not found" }, { status: 404 }, req);
        }

        const isAdminOrDir = canUserManageLessonNotesAsAdmin(auth.context.user);
        if (!isAdminOrDir) {
            const access = await resolveTeacherLessonAccess(schoolId, auth.context.user.id);
            if (!access || note.teacherId !== access.teacherId) {
                return portalJson({ error: "Forbidden" }, { status: 403 }, req);
            }
            if (note.status !== "DRAFT") {
                return portalJson(
                    { error: "Only DRAFT lesson notes may be deleted by a teacher." },
                    { status: 400 },
                    req
                );
            }
        }

        await prisma.lessonNote.delete({ where: { id: note.id } });
        return portalJson({ ok: true }, { status: 200 }, req);
    } catch (err: any) {
        return portalJson(
            { error: err?.message || "Failed to delete lesson note" },
            { status: 500 },
            req
        );
    }
}

