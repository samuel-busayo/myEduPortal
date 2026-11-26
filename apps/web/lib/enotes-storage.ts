import { supabase } from "./supabase";
import path from "path";
import { promises as fs } from "fs";
import { randomUUID } from "crypto";

const BUCKET = "e-notes";
export const isProd = process.env.NODE_ENV === "production";

export interface UploadResult {
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

/**
 * Upload a single file to Supabase (prod) or local /public/uploads/e-notes/ (dev).
 * Returns metadata needed to persist in the ENote DB record.
 * NOTE: In production, prefer createSignedENotePath + client-side PUT to avoid
 * hitting Vercel's 4.5MB serverless function body limit.
 */
export async function uploadENote(
  file: File,
  schoolId: string,
  subjectId: string
): Promise<UploadResult> {
  const uuid = randomUUID();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${schoolId}/${subjectId}/${uuid}-${safeName}`;

  if (isProd) {
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type || "application/octet-stream",
        cacheControl: "31536000",
        upsert: false,
      });

    if (error) throw new Error(`Supabase upload failed: ${error.message}`);

    const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
    return {
      fileUrl: data.publicUrl,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || "application/octet-stream",
    };
  } else {
    // Local disk (dev)
    const uploadDir = path.join(
      process.cwd(),
      "public",
      "uploads",
      "e-notes",
      schoolId,
      subjectId
    );
    await fs.mkdir(uploadDir, { recursive: true });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const localFileName = `${uuid}-${safeName}`;
    await fs.writeFile(path.join(uploadDir, localFileName), buffer);

    return {
      fileUrl: `/uploads/e-notes/${schoolId}/${subjectId}/${localFileName}`,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || "application/octet-stream",
    };
  }
}

/**
 * Generate a Supabase signed upload URL so the browser can PUT the file
 * directly to Supabase Storage — completely bypasses Next.js / Vercel body limits.
 */
export async function createSignedENotePath(
  schoolId: string,
  subjectId: string,
  fileName: string
): Promise<{ storagePath: string; signedUrl: string }> {
  const uuid = randomUUID();
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `${schoolId}/${subjectId}/${uuid}-${safeName}`;

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    throw new Error(`Failed to create signed upload URL: ${error?.message}`);
  }

  return { storagePath, signedUrl: data.signedUrl };
}

/**
 * Get the public URL for a file at a known Supabase storage path.
 */
export function getPublicUrlFromPath(storagePath: string): string {
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

/**
 * Delete a file from Supabase (prod) or local disk (dev) given its stored URL.
 */
export async function deleteENote(fileUrl: string): Promise<void> {
  if (isProd) {
    const marker = `/object/public/${BUCKET}/`;
    const idx = fileUrl.indexOf(marker);
    if (idx === -1) return;
    const storagePath = fileUrl.slice(idx + marker.length);
    await supabase.storage.from(BUCKET).remove([storagePath]);
  } else {
    if (!fileUrl.startsWith("/uploads/")) return;
    const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
    const absolutePath = path.resolve(uploadsRoot, fileUrl.slice("/uploads/".length));
    if (!absolutePath.startsWith(uploadsRoot + path.sep)) return;
    try {
      await fs.unlink(absolutePath);
    } catch {
      // File already gone — ignore
    }
  }
}
