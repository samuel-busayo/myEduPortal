import crypto from "crypto";
import { getWelfareEncryptionSecret } from "@/lib/env-secrets";

const PREFIX = "welfare-v1:";

function deriveKey(): Buffer {
    return crypto
        .createHmac("sha256", getWelfareEncryptionSecret())
        .update("ndpa-welfare-field-v1")
        .digest();
}

/**
 * Encrypts sensitive NDPA health/disciplinary strings using AES-256-GCM.
 */
export function encryptWelfareText(value?: string | null): string | null {
    const clean = typeof value === "string" ? value.trim() : "";
    if (!clean) return null;

    const key = deriveKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(clean, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

/**
 * Decrypts sensitive NDPA health/disciplinary strings encrypted by `encryptWelfareText`.
 * Returns raw string for legacy unprefixed plaintext values if ever encountered.
 */
export function decryptWelfareText(cipherText?: string | null): string | null {
    if (!cipherText || typeof cipherText !== "string") return null;
    if (!cipherText.startsWith(PREFIX)) {
        return cipherText;
    }

    try {
        const parts = cipherText.slice(PREFIX.length).split(":");
        if (parts.length !== 3) return null;
        const [ivB64, tagB64, payloadB64] = parts;
        if (!ivB64 || !tagB64 || !payloadB64) return null;

        const key = deriveKey();
        const iv = Buffer.from(ivB64, "base64");
        const tag = Buffer.from(tagB64, "base64");
        const encrypted = Buffer.from(payloadB64, "base64");

        const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(tag);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        return decrypted.toString("utf8");
    } catch {
        return null;
    }
}

