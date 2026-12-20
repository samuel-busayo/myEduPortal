import { storeFileAsset } from "@/lib/file-asset-storage";
import { canUserManageLessonNotesAsAdmin } from "@/lib/lesson-notes/access";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";
import {
    decodeBase64ImageDataUrl,
    optimizeServerImage,
} from "@/lib/server-image-optimizer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function OPTIONS(req: Request) {
    return portalOptionsResponse(req);
}

export async function POST(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const auth = await authenticatePortalApiRequest(
            req,
            ["TEACHER", "ADMIN", "DIRECTOR", "SUPERADMIN"],
            searchParams.get("campusId") || undefined
        );
        if (!auth.ok) {
            return portalJson({ error: auth.error }, { status: auth.status }, req);
        }

        const { user, activeSchoolId } = auth.context;
        const schoolId = activeSchoolId || user.schoolId;
        if (!schoolId) {
            return portalJson({ error: "No active campus selected" }, { status: 400 }, req);
        }

        if (user.role === "ADMIN" && !canUserManageLessonNotesAsAdmin(user)) {
            return portalJson({ error: "Forbidden" }, { status: 403 }, req);
        }

        const contentType = (req.headers.get("content-type") || "").toLowerCase();
        let rawBuffer: Buffer | null = null;
        let mimeType = "image/png";
        let fileName = "diagram.png";

        if (contentType.includes("multipart/form-data")) {
            const form = await req.formData();
            const file = form.get("file");
            if (!(file instanceof File)) {
                return portalJson({ error: "Image file is required" }, { status: 400 }, req);
            }
            fileName = file.name || fileName;
            mimeType = file.type || mimeType;
            rawBuffer = Buffer.from(await file.arrayBuffer());
        } else {
            const body = await req.json();
            const decoded = decodeBase64ImageDataUrl(String(body?.dataUrl || ""));
            if (!decoded) {
                return portalJson(
                    { error: "Provide an image file or base64 image dataUrl" },
                    { status: 400 },
                    req
                );
            }
            rawBuffer = decoded.buffer;
            mimeType = decoded.mimeType;
            if (body?.fileName) fileName = String(body.fileName);
        }

        const optimized = await optimizeServerImage(rawBuffer, mimeType, "diagram");
        if (!optimized.ok) {
            return portalJson({ error: optimized.error }, { status: 400 }, req);
        }

        const cleanBaseName =
            fileName.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "_") || "diagram";
        const saved = await storeFileAsset({
            buffer: optimized.asset.buffer,
            fileName: `${cleanBaseName}.${optimized.asset.extension}`,
            mimeType: optimized.asset.mimeType,
            schoolFolder: schoolId,
            subFolder: "lesson-note-diagrams",
            schoolId,
        });

        return portalJson(
            {
                ok: true,
                fileUrl: saved.fileUrl,
                mimeType: optimized.asset.mimeType,
                originalBytes: optimized.asset.originalBytes,
                optimizedBytes: optimized.asset.optimizedBytes,
            },
            { status: 200 },
            req
        );
    } catch (err: any) {
        console.error("[lesson-notes/upload-diagram] Error:", err);
        return portalJson(
            { error: err?.message || "Failed to upload instructional diagram" },
            { status: 500 },
            req
        );
    }
}

