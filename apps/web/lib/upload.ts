import { mkdir, writeFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

/**
 * Universal upload utility for MyEduPortal.
 * Handles local filesystem fallback in development and Supabase Storage in production.
 */
export async function uploadFile({
  file,
  bucket,
  folder = "",
  customFileName,
  maxSizeMB = 50,
}: {
  file: File;
  bucket: string;
  folder?: string;
  customFileName?: string;
  maxSizeMB?: number;
}) {
  const sizeLimit = maxSizeMB * 1024 * 1024;
  if (file.size > sizeLimit) {
    throw new Error(`File size exceeds the ${maxSizeMB}MB limit.`);
  }

  const fileExt = file.name.split(".").pop() || "bin";
  const fileName = customFileName || `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
  const relativePath = folder ? `${folder}/${fileName}`.replace(/\/+/g, '/') : fileName;

  // Local Development Fallback
  if (process.env.NODE_ENV === "development" && !process.env.USE_SUPABASE_IN_DEV) {
    const buffer = Buffer.from(await file.arrayBuffer());
    
    // Determine the base directory
    const baseDir = existsSync(path.join(process.cwd(), "public")) 
        ? process.cwd() 
        : path.join(process.cwd(), "apps", "web");
        
    const uploadDir = path.join(baseDir, "public", "uploads", bucket, folder);
    await mkdir(uploadDir, { recursive: true });
    
    const filePath = path.join(uploadDir, fileName);
    await writeFile(filePath, buffer);
    
    return `/uploads/${bucket}/${relativePath}`;
  }

  // Production / Supabase
  const { supabase } = await import("@/lib/supabase");
  const fileBuffer = await file.arrayBuffer();
  
  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(relativePath, fileBuffer, {
      contentType: file.type,
      cacheControl: "3600",
      upsert: true,
    });

  if (error) throw new Error(`Supabase upload failed: ${error.message}`);

  const { data: { publicUrl } } = supabase.storage
    .from(bucket)
    .getPublicUrl(relativePath);

  return publicUrl;
}

/**
 * Deletes a file from either local storage or Supabase.
 */
export async function deleteFile(fileUrl: string, bucket: string) {
    try {
        if (fileUrl.startsWith("/uploads/")) {
            // Local file deletion
            const { unlink } = await import("fs/promises");
            const baseDir = existsSync(path.join(process.cwd(), "public")) 
                ? process.cwd() 
                : path.join(process.cwd(), "apps", "web");
            
            const relativePath = fileUrl.replace(`/uploads/${bucket}/`, "");
            const filePath = path.join(baseDir, "public", "uploads", bucket, relativePath);
            
            if (existsSync(filePath)) {
                await unlink(filePath);
            }
            return true;
        } else {
            // Supabase deletion
            const { supabase } = await import("@/lib/supabase");
            // Extract path from URL: https://.../storage/v1/object/public/bucket/folder/file.ext
            // We just need the part after the bucket name
            const urlParts = fileUrl.split(`/${bucket}/`);
            if (urlParts.length < 2) return false;
            
            const filePath = urlParts[1];
            const { error } = await supabase.storage
                .from(bucket)
                .remove([filePath]);
            
            if (error) throw error;
            return true;
        }
    } catch (error) {
        console.error("File deletion failed:", error);
        return false;
    }
}
