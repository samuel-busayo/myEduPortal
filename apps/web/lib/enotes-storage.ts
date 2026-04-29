import { supabase } from "./supabase";
import path from "path";
import fs from "fs/promises";
import { randomUUID } from "crypto";

const BUCKET = "e-notes";
const isProd = process.env.NODE_ENV === "production";

export interface UploadResult {
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
}

/**
 * Upload a single file to Supabase (prod) or local /public/uploads/e-notes/ (dev).
 * Returns metadata needed to persist in the ENote DB record.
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
    // — Supabase Storage —
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(storagePath, buffer, {
        contentType: file.type || "application/octet-stream",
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
    // — Local disk (dev) —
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
 * Delete a file from Supabase (prod) or local disk (dev) given its stored URL.
 */
export async function deleteENote(fileUrl: string): Promise<void> {
  if (isProd) {
    // Extract the storage path from the public URL
    // URL pattern: https://<project>.supabase.co/storage/v1/object/public/e-notes/<path>
    const marker = `/object/public/${BUCKET}/`;
    const idx = fileUrl.indexOf(marker);
    if (idx === -1) return; // Unknown URL format — skip
    const storagePath = fileUrl.slice(idx + marker.length);
    await supabase.storage.from(BUCKET).remove([storagePath]);
  } else {
    // Local: fileUrl is like /uploads/e-notes/<schoolId>/<subjectId>/<file>
    const relativePath = fileUrl.startsWith("/") ? fileUrl.slice(1) : fileUrl;
    const absolutePath = path.join(process.cwd(), "public", relativePath);
    try {
      await fs.unlink(absolutePath);
    } catch {
      // File already gone — ignore
    }
  }
}
