import { NextRequest } from "next/server";
import { canUserManageCurriculumAsAdmin } from "@/lib/curriculum/access";
import { storeFileAsset } from "@/lib/file-asset-storage";
import { resolveTeacherLessonAccess } from "@/lib/lesson-notes/access";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT_RE = /\.(pdf|doc|docx|txt|csv|xlsx|xls)$/i;

export async function OPTIONS(req: NextRequest) {
    return portalOptionsResponse(req);
}

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const campusId = (formData.get("campusId") as string) || undefined;
        const auth = await authenticatePortalApiRequest(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            campusId
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const { user, activeSchoolId } = auth.context;
        const schoolId = activeSchoolId || user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No active campus selected." }, { status: 400 }, req);
        }

        if (user.role === "ADMIN" && !canUserManageCurriculumAsAdmin(user)) {
            return portalJson(
                { error: "Forbidden: Academics & Exams scope required." },
                { status: 403 },
                req
            );
        }
        if (user.role === "TEACHER") {
            const ta = await resolveTeacherLessonAccess(schoolId, user.id);
            if (!ta?.hodDepartmentIds.size) {
                return portalJson(
                    { error: "Only HODs or Academic Admins may upload curriculum reference files." },
                    { status: 403 },
                    req
                );
            }
        }

        const file = formData.get("file");
        if (!file || !(file instanceof File)) {
            return portalJson({ error: "Curriculum reference file is required." }, { status: 400 }, req);
        }
        if (file.size <= 0 || file.size > MAX_BYTES) {
            return portalJson(
                { error: "Reference document must be between 1 byte and 10 MB." },
                { status: 400 },
                req
            );
        }
        if (!ALLOWED_EXT_RE.test(file.name)) {
            return portalJson(
                { error: "Only PDF, Word (.doc/.docx), Excel (.xlsx/.csv), or TXT reference documents are allowed." },
                { status: 400 },
                req
            );
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const stored = await storeFileAsset({
            buffer,
            fileName: file.name,
            mimeType: file.type || "application/octet-stream",
            schoolFolder: schoolId,
            subFolder: "curriculum",
            schoolId,
        });

        return portalJson(
            {
                ok: true,
                storagePath: stored.fileUrl,
                fileName: file.name,
                mimeType: file.type || "application/octet-stream",
                fileSize: file.size,
            },
            { status: 200 },
            req
        );
    } catch (err: any) {
        return portalJson(
            { error: err?.message || "Failed to upload reference document." },
            { status: 500 },
            req
        );
    }
}

