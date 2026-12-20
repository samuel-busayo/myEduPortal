import { prisma } from "@/lib/db";
import { checkApiAdminScope } from "@/lib/admin-server-auth";
import { uploadBrandingLogoAsset } from "@/lib/logo-storage";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import { requireCampusPortalAuth } from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function PATCH(req: Request) {
    try {
        const contentType = req.headers.get("content-type") || "";
        let campusId: string | undefined;
        let name: string | undefined;
        let campusName: string | undefined;
        let themePrimary: string | undefined;
        let themeSecondary: string | undefined;
        let logoFile: File | null = null;

        if (contentType.includes("multipart/form-data")) {
            const fd = await req.formData();
            campusId = String(fd.get("campusId") || "").trim() || undefined;
            name = fd.get("name") ? String(fd.get("name")).trim() : undefined;
            campusName = fd.get("campusName")
                ? String(fd.get("campusName")).trim()
                : undefined;
            themePrimary = fd.get("themePrimary")
                ? String(fd.get("themePrimary")).trim()
                : undefined;
            themeSecondary = fd.get("themeSecondary")
                ? String(fd.get("themeSecondary")).trim()
                : undefined;
            const rawLogo = fd.get("logo");
            if (rawLogo && typeof rawLogo !== "string") {
                logoFile = rawLogo as File;
            }
        } else {
            const body = await req.json();
            campusId = body?.campusId;
            name = typeof body?.name === "string" ? body.name.trim() : undefined;
            campusName =
                typeof body?.campusName === "string" ? body.campusName.trim() : undefined;
            themePrimary =
                typeof body?.themePrimary === "string"
                    ? body.themePrimary.trim()
                    : undefined;
            themeSecondary =
                typeof body?.themeSecondary === "string"
                    ? body.themeSecondary.trim()
                    : undefined;

            if (typeof body?.logoBase64 === "string" && body.logoBase64.trim()) {
                const rawB64 = body.logoBase64.includes(",")
                    ? body.logoBase64.split(",")[1] || ""
                    : body.logoBase64;
                const mimeType = body.logoMimeType || "image/png";
                const ext = mimeType.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "png";
                const fileName = body.logoFileName || `school-logo.${ext}`;
                const buf = Buffer.from(rawB64, "base64");
                logoFile = new File([buf], fileName, { type: mimeType });
            }
        }

        const auth = await requireCampusPortalAuth(req, ["ADMIN", "DIRECTOR"], campusId);
        if (!auth.ok) return auth.response;

        const denied = checkApiAdminScope(auth.context.user, ["FULL_ADMIN"]);
        if (denied) return denied;

        const schoolId = auth.schoolId;

        const existingSchool = await prisma.school.findUnique({
            where: { id: schoolId },
            select: { id: true, groupId: true },
        });
        if (!existingSchool) {
            return portalJson({ error: "School not found" }, { status: 404 });
        }
        if (existingSchool.groupId && auth.context.user.role === "ADMIN") {
            return portalJson(
                {
                    error: "Institutional branding and domain identity are centrally managed by the School Director.",
                },
                { status: 403 }
            );
        }

        const updateData: Record<string, any> = {};

        if (name) updateData.name = name;
        if (campusName !== undefined) updateData.campusName = campusName || null;
        if (themePrimary && /^#[0-9a-f]{3,8}$/i.test(themePrimary)) {
            updateData.themePrimary = themePrimary;
        }
        if (themeSecondary && /^#[0-9a-f]{3,8}$/i.test(themeSecondary)) {
            updateData.themeSecondary = themeSecondary;
        }

        if (logoFile) {
            const uploadRes = await uploadBrandingLogoAsset(logoFile, `school-${schoolId}`);
            if (uploadRes.error || !uploadRes.url) {
                return portalJson(
                    { error: uploadRes.error || "Logo upload failed" },
                    { status: 400 }
                );
            }
            updateData.logoUrl = uploadRes.url;
        }

        if (Object.keys(updateData).length === 0) {
            return portalJson({ error: "No valid branding updates provided" }, { status: 400 });
        }

        const updated = await prisma.school.update({
            where: { id: schoolId },
            data: updateData,
            select: {
                id: true,
                name: true,
                campusName: true,
                subdomain: true,
                logoUrl: true,
                themePrimary: true,
                themeSecondary: true,
            },
        });

        try {
            const { updateTag } = await import("next/cache");
            updateTag("tenant-branding");
        } catch {
            // Non-blocking cache invalidation
        }

        return portalJson({ success: true, school: updated });
    } catch (error) {
        console.error("[portal/admin/school PATCH] Error:", error);
        return portalJson(
            { error: "Failed to update school branding settings" },
            { status: 500 }
        );
    }
}

