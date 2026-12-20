import crypto from "crypto";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";

export function deriveBackupEncryptionKey(): Buffer {
    const raw =
        process.env.BACKUP_ENCRYPTION_KEY?.trim() ||
        process.env.WELFARE_ENCRYPTION_KEY?.trim() ||
        getRequiredNextAuthSecret();
    return crypto
        .createHash("sha256")
        .update(`schmgt-cron-backup-v1:${raw}`)
        .digest();
}

export function encryptBackupPayload(plaintextBuffer: Buffer): Buffer {
    const key = deriveBackupEncryptionKey();
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintextBuffer), cipher.final()]);
    const authTag = cipher.getAuthTag();
    // Header magic "SMBK1" + 12-byte IV + 16-byte GCM tag + ciphertext
    return Buffer.concat([Buffer.from("SMBK1", "ascii"), iv, authTag, encrypted]);
}

export function decryptBackupPayload(envelope: Buffer): Buffer | null {
    if (envelope.byteLength < 34) return null;
    if (envelope.subarray(0, 5).toString("ascii") !== "SMBK1") return null;
    try {
        const key = deriveBackupEncryptionKey();
        const iv = envelope.subarray(5, 17);
        const tag = envelope.subarray(17, 33);
        const ciphertext = envelope.subarray(33);
        const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    } catch {
        return null;
    }
}

