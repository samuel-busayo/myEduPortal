"use server";

import { prisma as db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { mkdir, writeFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

async function authenticateAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") throw new Error("Forbidden");
    if (!user.schoolId) throw new Error("No school bound");
    return { schoolId: user.schoolId };
}

export async function getCommentCategories() {
    try {
        const { schoolId } = await authenticateAdmin();
        const categories = await (db as any).commentCategory.findMany({
            where: { schoolId },
            include: { templates: { orderBy: { createdAt: 'desc' } } },
            orderBy: { name: 'asc' }
        });
        return { success: true, categories };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function createCommentCategory(name: string, commenterName: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        const category = await (db as any).commentCategory.create({
            data: { name, commenterName, schoolId }
        });
        revalidatePath("/admin/reports");
        return { success: true, category };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function toggleCommentCategory(id: string, isActive: boolean) {
    try {
        await authenticateAdmin();
        await (db as any).commentCategory.update({
            where: { id },
            data: { isActive }
        });
        revalidatePath("/admin/reports");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function deleteCommentCategory(id: string) {
    try {
        await authenticateAdmin();
        await (db as any).commentCategory.delete({ where: { id } });
        revalidatePath("/admin/reports");
        return { success: true };
    } catch (e: any) {
        return { error: "Failed to delete category. Ensure it is empty." };
    }
}

export async function createCommentTemplate(categoryId: string, content: string) {
    try {
        await authenticateAdmin();
        const wordCount = content.trim().split(/\s+/).length;
        if (wordCount > 20) {
            return { error: `Comment cannot exceed 20 words (currently ${wordCount}).` };
        }
        const template = await (db as any).commentTemplate.create({
            data: { categoryId, content }
        });
        revalidatePath("/admin/reports");
        return { success: true, template };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function toggleCommentTemplate(id: string, categoryId: string, isActive: boolean) {
    try {
        await authenticateAdmin();
        
        // If activating, deactivate all others in the category first
        if (isActive) {
            await (db as any).commentTemplate.updateMany({
                where: { categoryId },
                data: { isActive: false }
            });
        }
        
        await (db as any).commentTemplate.update({
            where: { id },
            data: { isActive }
        });
        
        revalidatePath("/admin/reports");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function deleteCommentTemplate(id: string) {
    try {
        await authenticateAdmin();
        await (db as any).commentTemplate.delete({ where: { id } });
        revalidatePath("/admin/reports");
        return { success: true };
    } catch (e: any) {
        return { error: "Failed to delete template." };
    }
}

export async function uploadSignature(categoryId: string, file: File) {
    try {
        await authenticateAdmin();
        
        if (file.type !== "image/png") {
            return { error: "Signature must be a PNG file" };
        }
        
        if (file.size > 2 * 1024 * 1024) {
            return { error: "Signature size cannot exceed 2MB" };
        }
        
        let signatureUrl = "";

        if (process.env.NODE_ENV === "development" && !process.env.USE_SUPABASE_IN_DEV) {
            const buffer = Buffer.from(await file.arrayBuffer());
            const fileName = `${categoryId}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, '')}`;
            
            // Safely locate public directory depending on turborepo run context
            const baseDir = existsSync(path.join(process.cwd(), "public")) 
                ? process.cwd() 
                : path.join(process.cwd(), "apps", "web");
                
            const publicDir = path.join(baseDir, "public", "uploads", "signatures");
            await mkdir(publicDir, { recursive: true });
            
            const filePath = path.join(publicDir, fileName);
            await writeFile(filePath, buffer);
            
            signatureUrl = `/uploads/signatures/${fileName}`;
        } else {
            const { supabase } = await import("@/lib/supabase");
            const fileExt = file.name.split('.').pop();
            const fileName = `signatures/${categoryId}-${Date.now()}.${fileExt}`;
            
            const { data, error } = await supabase.storage
                .from('institutional-assets')
                .upload(fileName, file, {
                    cacheControl: '3600',
                    upsert: true
                });

            if (error) throw new Error(`Supabase upload failed: ${error.message}`);
            
            // Get public URL
            const { data: { publicUrl } } = supabase.storage
                .from('institutional-assets')
                .getPublicUrl(fileName);
                
            signatureUrl = publicUrl;
        }
        
        await (db as any).commentCategory.update({
            where: { id: categoryId },
            data: { signatureUrl }
        });
        
        revalidatePath("/admin/reports");
        return { success: true, url: signatureUrl };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function removeSignature(categoryId: string) {
    try {
        await authenticateAdmin();
        await (db as any).commentCategory.update({
            where: { id: categoryId },
            data: { signatureUrl: null }
        });
        revalidatePath("/admin/reports");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}
