import { storeFileAsset } from "@/lib/file-asset-storage";
import { toPrivateStorageReference } from "@/lib/private-asset-urls";
import {
    decodeBase64ImageDataUrl,
    optimizeServerImage,
} from "@/lib/server-image-optimizer";
import { supabase } from "@/lib/supabase";

/**
 * Normalizes any uploaded passport photograph (File or base64 data URL) into an optimized
 * <= 480x480 JPEG without EXIF metadata, then uploads to Supabase `student-passports`
 * or falls back cleanly to private `StoredAsset` storage if Supabase quota/storage rejects.
 */
export async function saveOptimizedPassportAsset(params: {
    input: File | string | null | undefined;
    schoolId: string;
    studentFolderKey: string;
    preferSupabase?: boolean;
}): Promise<{ url: string | null; error?: string }> {
    const { input, schoolId, studentFolderKey, preferSupabase = true } = params;
    if (!input) return { url: null };

    let rawBuffer: Buffer;
    let rawMime = "image/jpeg";

    if (typeof input === "string") {
        if (!input.startsWith("data:image/")) {
            return { url: null };
        }
        const decoded = decodeBase64ImageDataUrl(input);
        if (!decoded) {
            return { url: null, error: "Invalid passport image format." };
        }
        rawBuffer = decoded.buffer;
        rawMime = decoded.mimeType;
    } else {
        if (input.size === 0) return { url: null };
        rawBuffer = Buffer.from(await input.arrayBuffer());
        rawMime = input.type || "image/jpeg";
    }

    const optimized = await optimizeServerImage(rawBuffer, rawMime, "passport");
    if (!optimized.ok) {
        return { url: null, error: optimized.error };
    }

    const asset = optimized.asset;
    const safeKey =
        studentFolderKey.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) || "student";
    const stamp = Date.now();
    const storagePath = `${schoolId}/${safeKey}/${safeKey}-${stamp}.${asset.extension}`;

    if (preferSupabase) {
        const { error: uploadError } = await supabase.storage
            .from("student-passports")
            .upload(storagePath, asset.buffer, {
                contentType: asset.mimeType,
                upsert: true,
            });
        if (!uploadError) {
            return { url: toPrivateStorageReference("student-passports", storagePath) };
        }
    }

    const stored = await storeFileAsset({
        buffer: asset.buffer,
        fileName: `${safeKey}-${stamp}.${asset.extension}`,
        mimeType: asset.mimeType,
        schoolFolder: schoolId,
        subFolder: "passports",
        schoolId,
    });
    return { url: stored.fileUrl };
}

