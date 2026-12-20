import { updateTag } from "next/cache";
import { recordAuditLog } from "@/lib/audit-log";
import { prisma } from "@/lib/db";
import { sendSchoolDeletionEmail } from "@/lib/email";
import {
    PRIVATE_STORAGE_BUCKETS,
    parseSupabaseStorageRef,
} from "@/lib/private-asset-urls";
import { supabase } from "@/lib/supabase";

export interface TenantStoragePurgeStats {
    deletedSupabaseFiles: number;
    deletedBlobFiles: number;
    deletedStoredAssets: number;
}

async function listSupabaseFolderFilesRecursive(
    bucket: string,
    prefix: string,
    depth = 0
): Promise<string[]> {
    if (depth > 5) return [];
    const results: string[] = [];
    let offset = 0;
    const limit = 100;

    while (true) {
        const { data, error } = await supabase.storage.from(bucket).list(prefix, {
            limit,
            offset,
        });
        if (error || !data || data.length === 0) break;

        for (const item of data) {
            if (!item.name || item.name === ".emptyFolderPlaceholder") continue;
            const fullPath = prefix ? `${prefix}/${item.name}` : item.name;
            // Folders in Supabase Storage list have `id === null`
            if (!item.id) {
                const nested = await listSupabaseFolderFilesRecursive(
                    bucket,
                    fullPath,
                    depth + 1
                );
                results.push(...nested);
            } else {
                results.push(fullPath);
            }
        }

        if (data.length < limit) break;
        offset += limit;
    }

    return results;
}

export async function purgeSchoolStorageAssets(
    schoolId: string
): Promise<TenantStoragePurgeStats> {
    const [school, students, notes, questions, options, answers, categories] =
        await Promise.all([
            prisma.school.findUnique({
                where: { id: schoolId },
                select: { logoUrl: true },
            }),
            prisma.studentProfile.findMany({
                where: { schoolId, passportPhoto: { not: null } },
                select: { passportPhoto: true },
            }),
            prisma.eNote.findMany({
                where: { schoolId },
                select: { fileUrl: true },
            }),
            prisma.question.findMany({
                where: { schoolId, imageUrl: { not: null } },
                select: { imageUrl: true },
            }),
            prisma.option.findMany({
                where: { schoolId, imageUrl: { not: null } },
                select: { imageUrl: true },
            }),
            prisma.examAnswer.findMany({
                where: { schoolId, fileUploadUrl: { not: null } },
                select: { fileUploadUrl: true },
            }),
            prisma.commentCategory.findMany({
                where: { schoolId, signatureUrl: { not: null } },
                select: { signatureUrl: true },
            }),
        ]);

    const candidateUrls = [
        school?.logoUrl,
        ...students.map((s) => s.passportPhoto),
        ...notes.map((n) => n.fileUrl),
        ...questions.map((q) => q.imageUrl),
        ...options.map((o) => o.imageUrl),
        ...answers.map((a) => a.fileUploadUrl),
        ...categories.map((c) => c.signatureUrl),
    ].filter((u): u is string => typeof u === "string" && u.trim().length > 0);

    const supabaseTargets = new Map<string, Set<string>>();
    for (const bucket of PRIVATE_STORAGE_BUCKETS) {
        supabaseTargets.set(bucket, new Set<string>());
    }

    const blobUrls = new Set<string>();

    for (const url of candidateUrls) {
        if (url.includes("blob.vercel-storage.com")) {
            blobUrls.add(url);
            continue;
        }
        const parsed = parseSupabaseStorageRef(url);
        if (parsed) {
            if (!supabaseTargets.has(parsed.bucket)) {
                supabaseTargets.set(parsed.bucket, new Set<string>());
            }
            supabaseTargets.get(parsed.bucket)!.add(parsed.storagePath);
        }
    }

    // Enumerate tenant prefixes `{schoolId}/...` across every private bucket
    for (const bucket of PRIVATE_STORAGE_BUCKETS) {
        const listed = await listSupabaseFolderFilesRecursive(bucket, schoolId).catch(
            () => [] as string[]
        );
        const set = supabaseTargets.get(bucket)!;
        for (const p of listed) set.add(p);
    }

    let deletedSupabaseFiles = 0;
    for (const [bucket, pathSet] of supabaseTargets.entries()) {
        const paths = Array.from(pathSet);
        for (let i = 0; i < paths.length; i += 100) {
            const batch = paths.slice(i, i + 100);
            const { error } = await supabase.storage.from(bucket).remove(batch);
            if (!error) {
                deletedSupabaseFiles += batch.length;
            }
        }
    }

    let deletedBlobFiles = 0;
    if (blobUrls.size > 0 && process.env.BLOB_READ_WRITE_TOKEN) {
        try {
            const { del } = await import("@vercel/blob");
            const urls = Array.from(blobUrls);
            for (let i = 0; i < urls.length; i += 50) {
                await del(urls.slice(i, i + 50));
                deletedBlobFiles += Math.min(50, urls.length - i);
            }
        } catch (err) {
            console.warn("[tenant-purge] Vercel Blob deletion warning:", err);
        }
    }

    const deletedAssetsRes = await prisma.storedAsset.deleteMany({
        where: { schoolId },
    });

    return {
        deletedSupabaseFiles,
        deletedBlobFiles,
        deletedStoredAssets: deletedAssetsRes.count,
    };
}

export async function purgeTenantWithStorage(params: {
    schoolId: string;
    actor: { userId?: string | null; name?: string | null; email?: string | null };
}): Promise<
    | { ok: true; schoolName: string; subdomain: string; storageStats: TenantStoragePurgeStats }
    | { ok: false; error: string }
> {
    const school = await prisma.school.findUnique({
        where: { id: params.schoolId },
        select: { id: true, name: true, subdomain: true, groupId: true },
    });
    if (!school) {
        return { ok: false, error: "School not found." };
    }

    const adminUsers = await prisma.user.findMany({
        where: { schoolId: school.id, role: "ADMIN" },
        select: { name: true, email: true },
    });

    const storageStats = await purgeSchoolStorageAssets(school.id);

    await prisma.school.delete({ where: { id: school.id } });
    updateTag("tenant-branding");

    await recordAuditLog({
        schoolId: null,
        groupId: school.groupId ?? null,
        actorUserId: params.actor.userId || null,
        actorName: params.actor.name || "SuperAdmin",
        actorEmail: params.actor.email || null,
        actorRole: "SUPERADMIN",
        action: "SCHOOL_PURGE_HARD_DELETE",
        resourceType: "SCHOOL",
        resourceId: school.id,
        metadata: {
            purgedSchoolId: school.id,
            purgedSchoolName: school.name,
            subdomain: school.subdomain,
            purgedAt: new Date().toISOString(),
            ...storageStats,
        },
    });

    for (const admin of adminUsers) {
        await sendSchoolDeletionEmail({
            adminName: admin.name || "Administrator",
            adminEmail: admin.email,
            schoolName: school.name,
        }).catch(() => {});
    }

    return {
        ok: true,
        schoolName: school.name,
        subdomain: school.subdomain,
        storageStats,
    };
}

export async function wasSchoolIdPurged(schoolId: string): Promise<boolean> {
    if (!schoolId) return false;
    const receipt = await prisma.auditLog.findFirst({
        where: {
            action: "SCHOOL_PURGE_HARD_DELETE",
            resourceType: "SCHOOL",
            resourceId: schoolId,
        },
        select: { id: true },
    });
    return Boolean(receipt);
}

export async function wasSubdomainPurged(subdomain: string): Promise<boolean> {
    const clean = String(subdomain || "").trim().toLowerCase();
    if (!clean) return false;
    const receipt = await prisma.auditLog.findFirst({
        where: {
            action: "SCHOOL_PURGE_HARD_DELETE",
            resourceType: "SCHOOL",
            metadata: { path: ["subdomain"], equals: clean },
        },
        select: { id: true },
    });
    return Boolean(receipt);
}

