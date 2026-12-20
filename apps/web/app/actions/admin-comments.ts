"use server";

import { prisma as db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import {
    normalizePercentageRange,
    validateCommentContent,
} from "@/lib/management-comments";
import { deleteStoredFileAsset, storeFileAsset } from "@/lib/file-asset-storage";
import {
    hydrateCommentCategoriesSignatures,
    resolveProtectedMediaUrl,
} from "@/lib/private-asset-urls";

import { requireServerAdminScope } from "@/lib/admin-server-auth";

async function authenticateAdmin() {
    const ctx = await requireServerAdminScope(["ACADEMICS_EXAMS"]);
    return { schoolId: ctx.schoolId };
}

function revalidateCommentsPages() {
    revalidatePath("/admin/management-comments");
    revalidatePath("/admin/reports");
}

export async function getCommentCategories() {
    try {
        const { schoolId } = await authenticateAdmin();
        const categories = await db.commentCategory.findMany({
            where: { schoolId },
            include: {
                templates: {
                    orderBy: [
                        { minPercentage: "desc" },
                        { maxPercentage: "desc" },
                        { createdAt: "asc" },
                    ],
                },
            },
            orderBy: { createdAt: "asc" },
        });
        return {
            success: true,
            categories: await hydrateCommentCategoriesSignatures(categories, schoolId),
        };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function createCommentCategory(name: string, commenterName: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        const cleanName = String(name || "").trim();
        const cleanCommenter = String(commenterName || "").trim();
        if (!cleanName) {
            return { error: "Category title is required." };
        }
        const category = await db.commentCategory.create({
            data: {
                name: cleanName,
                commenterName: cleanCommenter || null,
                schoolId,
            },
        });
        revalidateCommentsPages();
        return { success: true, category };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function toggleCommentCategory(id: string, isActive: boolean) {
    try {
        const { schoolId } = await authenticateAdmin();
        const existing = await db.commentCategory.findFirst({
            where: { id, schoolId },
            select: { id: true },
        });
        if (!existing) return { error: "Signatory block not found." };

        await db.commentCategory.update({
            where: { id: existing.id },
            data: { isActive: Boolean(isActive) },
        });
        revalidateCommentsPages();
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function deleteCommentCategory(id: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        const existing = await db.commentCategory.findFirst({
            where: { id, schoolId },
            select: { id: true, signatureUrl: true },
        });
        if (!existing) return { error: "Signatory block not found." };

        if (existing.signatureUrl) {
            await deleteStoredFileAsset(existing.signatureUrl);
        }
        await db.commentCategory.delete({ where: { id: existing.id } });
        revalidateCommentsPages();
        return { success: true };
    } catch (e: any) {
        return { error: "Failed to delete signatory block." };
    }
}

export async function createCommentTemplate(
    categoryId: string,
    content: string,
    options?: {
        minPercentage?: number | null;
        maxPercentage?: number | null;
        isActive?: boolean;
    }
) {
    try {
        const { schoolId } = await authenticateAdmin();
        const category = await db.commentCategory.findFirst({
            where: { id: categoryId, schoolId },
            select: { id: true },
        });
        if (!category) return { error: "Signatory block not found." };

        const validatedContent = validateCommentContent(content);
        if (!validatedContent.ok) {
            return { error: validatedContent.error };
        }

        const range = normalizePercentageRange(
            options?.minPercentage ?? null,
            options?.maxPercentage ?? null
        );
        if (!range.ok) {
            return { error: range.error };
        }

        const template = await db.commentTemplate.create({
            data: {
                categoryId: category.id,
                schoolId,
                content: validatedContent.content,
                minPercentage: range.minPercentage,
                maxPercentage: range.maxPercentage,
                isActive: options?.isActive ?? true,
            },
        });
        revalidateCommentsPages();
        return { success: true, template };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function createCommentTemplatesBatch(
    categoryId: string,
    params: {
        minPercentage?: number | null;
        maxPercentage?: number | null;
        contents: string[];
    }
) {
    try {
        const { schoolId } = await authenticateAdmin();
        const category = await db.commentCategory.findFirst({
            where: { id: categoryId, schoolId },
            select: { id: true },
        });
        if (!category) return { error: "Signatory block not found." };

        const range = normalizePercentageRange(
            params.minPercentage ?? null,
            params.maxPercentage ?? null
        );
        if (!range.ok) {
            return { error: range.error };
        }

        const nonEmpty = (params.contents || [])
            .map((raw) => String(raw || "").trim())
            .filter(Boolean);

        if (nonEmpty.length === 0) {
            return { error: "Enter at least one remark template." };
        }

        const validatedContents: string[] = [];
        for (let i = 0; i < nonEmpty.length; i++) {
            const check = validateCommentContent(nonEmpty[i]!);
            if (!check.ok) {
                return { error: `Remark #${i + 1}: ${check.error}` };
            }
            validatedContents.push(check.content);
        }

        const templates = await db.$transaction(
            validatedContents.map((content) =>
                db.commentTemplate.create({
                    data: {
                        categoryId: category.id,
                        schoolId,
                        content,
                        minPercentage: range.minPercentage,
                        maxPercentage: range.maxPercentage,
                        isActive: true,
                    },
                })
            )
        );

        revalidateCommentsPages();
        return { success: true, templates };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function toggleCommentTemplate(
    id: string,
    _categoryId: string,
    isActive: boolean
) {
    try {
        const { schoolId } = await authenticateAdmin();
        const existing = await db.commentTemplate.findFirst({
            where: { id, category: { schoolId } },
            select: { id: true },
        });
        if (!existing) return { error: "Comment template not found." };

        // Toggle independently so multiple remarks remain active in the range random pool
        await db.commentTemplate.update({
            where: { id: existing.id },
            data: { isActive: Boolean(isActive) },
        });

        revalidateCommentsPages();
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function updateCommentTemplate(
    id: string,
    params: {
        content?: string;
        minPercentage?: number | null;
        maxPercentage?: number | null;
    }
) {
    try {
        const { schoolId } = await authenticateAdmin();
        const existing = await db.commentTemplate.findFirst({
            where: { id, category: { schoolId } },
            select: { id: true, content: true, minPercentage: true, maxPercentage: true },
        });
        if (!existing) return { error: "Comment template not found." };

        let nextContent = existing.content;
        if (params.content !== undefined) {
            const check = validateCommentContent(params.content);
            if (!check.ok) return { error: check.error };
            nextContent = check.content;
        }

        const hasRangeUpdate =
            params.minPercentage !== undefined || params.maxPercentage !== undefined;
        let minPercentage = existing.minPercentage;
        let maxPercentage = existing.maxPercentage;
        if (hasRangeUpdate) {
            const range = normalizePercentageRange(
                params.minPercentage ?? null,
                params.maxPercentage ?? null
            );
            if (!range.ok) return { error: range.error };
            minPercentage = range.minPercentage;
            maxPercentage = range.maxPercentage;
        }

        const template = await db.commentTemplate.update({
            where: { id: existing.id },
            data: {
                content: nextContent,
                minPercentage,
                maxPercentage,
            },
        });
        revalidateCommentsPages();
        return { success: true, template };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function updateCommentRangeGroup(
    categoryId: string,
    params: {
        oldMinPercentage: number | null;
        oldMaxPercentage: number | null;
        newMinPercentage: number | null;
        newMaxPercentage: number | null;
    }
) {
    try {
        const { schoolId } = await authenticateAdmin();
        const category = await db.commentCategory.findFirst({
            where: { id: categoryId, schoolId },
            select: { id: true },
        });
        if (!category) return { error: "Signatory block not found." };

        const range = normalizePercentageRange(
            params.newMinPercentage,
            params.newMaxPercentage
        );
        if (!range.ok) return { error: range.error };

        const oldRange = normalizePercentageRange(
            params.oldMinPercentage,
            params.oldMaxPercentage
        );
        if (!oldRange.ok) return { error: oldRange.error };

        await db.commentTemplate.updateMany({
            where: {
                categoryId: category.id,
                minPercentage: oldRange.minPercentage,
                maxPercentage: oldRange.maxPercentage,
            },
            data: {
                minPercentage: range.minPercentage,
                maxPercentage: range.maxPercentage,
            },
        });

        revalidateCommentsPages();
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function deleteCommentTemplate(id: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        const deleted = await db.commentTemplate.deleteMany({
            where: { id, category: { schoolId } },
        });
        if (deleted.count === 0) {
            return { error: "Comment template not found." };
        }
        revalidateCommentsPages();
        return { success: true };
    } catch (e: any) {
        return { error: "Failed to delete template." };
    }
}

export async function reshuffleCommentCategory(categoryId: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        const existing = await db.commentCategory.findFirst({
            where: { id: categoryId, schoolId },
            select: { id: true },
        });
        if (!existing) return { error: "Signatory block not found." };

        const updated = await db.commentCategory.update({
            where: { id: existing.id },
            data: { randomSeed: { increment: 1 } },
            select: { randomSeed: true },
        });
        revalidateCommentsPages();
        return { success: true, randomSeed: updated.randomSeed };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function uploadSignature(categoryId: string, file: File) {
    try {
        const { schoolId } = await authenticateAdmin();
        const existing = await db.commentCategory.findFirst({
            where: { id: categoryId, schoolId },
            select: { id: true, signatureUrl: true },
        });
        if (!existing) return { error: "Signatory block not found." };

        const { MAX_RAW_SERVER_IMAGE_BYTES, optimizeServerImage } = await import(
            "@/lib/server-image-optimizer"
        );
        if (file.size > MAX_RAW_SERVER_IMAGE_BYTES) {
            return { error: "Signature image cannot exceed 20MB." };
        }

        const rawBuffer = Buffer.from(await file.arrayBuffer());
        const optimized = await optimizeServerImage(rawBuffer, file.type || "image/png", "signature");
        if (!optimized.ok) {
            return { error: optimized.error };
        }

        const cleanBaseName = (file.name || "signature").replace(/\.[^.]+$/, "");
        const stored = await storeFileAsset({
            buffer: optimized.asset.buffer,
            fileName: `${existing.id}-${cleanBaseName}.png`,
            mimeType: optimized.asset.mimeType,
            schoolFolder: schoolId,
            subFolder: "signatures",
        });

        await db.commentCategory.update({
            where: { id: existing.id },
            data: { signatureUrl: stored.fileUrl },
        });

        if (existing.signatureUrl && existing.signatureUrl !== stored.fileUrl) {
            await deleteStoredFileAsset(existing.signatureUrl);
        }

        revalidateCommentsPages();
        const signedUrl =
            (await resolveProtectedMediaUrl(stored.fileUrl, { schoolId })) || stored.fileUrl;
        return { success: true, url: signedUrl };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function removeSignature(categoryId: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        const existing = await db.commentCategory.findFirst({
            where: { id: categoryId, schoolId },
            select: { id: true, signatureUrl: true },
        });
        if (!existing) return { error: "Signatory block not found." };

        if (existing.signatureUrl) {
            await deleteStoredFileAsset(existing.signatureUrl);
        }

        await db.commentCategory.update({
            where: { id: existing.id },
            data: { signatureUrl: null },
        });
        revalidateCommentsPages();
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}
