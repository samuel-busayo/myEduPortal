import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canUserManageCurriculumAsAdmin } from "@/lib/curriculum/access";
import { resolveStoredFilePayload } from "@/lib/file-asset-storage";
import { PORTAL_CORS_HEADERS, portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { authenticatePortalApiRequest } from "@/lib/portal-token";

export const runtime = "nodejs";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ frameworkId: string }> }
) {
    const auth = await authenticatePortalApiRequest(req, [
        "ADMIN",
        "SUPERADMIN",
        "DIRECTOR",
        "TEACHER",
    ]);
    if (!auth.ok) {
        return portalJson({ error: auth.error }, { status: auth.status });
    }

    const { user, activeSchoolId } = auth.context;
    const { frameworkId } = await params;

    const framework = await prisma.curriculumFramework.findUnique({
        where: { id: frameworkId },
        include: { school: { select: { id: true, groupId: true } } },
    });

    if (!framework || !framework.referenceDocStoragePath) {
        return portalJson({ error: "Curriculum reference document not found." }, { status: 404 });
    }

    if (user.role === "DIRECTOR") {
        const dp = await prisma.directorProfile.findUnique({
            where: { userId: user.id },
            select: { groupId: true },
        });
        if (!dp || framework.school.groupId !== dp.groupId) {
            return portalJson({ error: "Forbidden." }, { status: 403 });
        }
    } else if (user.role !== "SUPERADMIN") {
        if (framework.schoolId !== (activeSchoolId || user.schoolId)) {
            return portalJson({ error: "Forbidden." }, { status: 403 });
        }
        if (user.role === "ADMIN" && !canUserManageCurriculumAsAdmin(user)) {
            return portalJson({ error: "Forbidden." }, { status: 403 });
        }
    }

    const origin = new URL(req.url).origin;
    const payload = await resolveStoredFilePayload(
        framework.referenceDocStoragePath,
        framework.referenceDocMimeType,
        origin
    );
    if (!payload.ok) {
        return portalJson({ error: payload.error }, { status: payload.status });
    }

    const fileName = framework.referenceDocFileName || "curriculum-reference.pdf";
    const isInline = new URL(req.url).searchParams.get("inline") === "1";

    return new NextResponse(Buffer.from(payload.data), {
        status: 200,
        headers: {
            ...PORTAL_CORS_HEADERS,
            "Content-Type": payload.contentType || "application/octet-stream",
            "Content-Disposition": `${isInline ? "inline" : "attachment"}; filename="${encodeURIComponent(fileName)}"`,
            "Cache-Control": "private, no-store",
        },
    });
}

