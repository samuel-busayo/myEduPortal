import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";

function getVaultKey(): Buffer {
    const secret =
        process.env.PASSWORD_VAULT_SECRET ||
        process.env.NEXTAUTH_SECRET ||
        "schmgt-director-password-vault-key-v2";
    return crypto.createHash("sha256").update(secret).digest();
}

/**
 * Encrypts a raw password string using AES-256-GCM so authorized institutional
 * executives (School Director) can inspect campus staff credentials without
 * storing plaintext passwords in the database.
 */
export function encryptPassword(plainText: string): string {
    if (!plainText) return "";
    const iv = crypto.randomBytes(12);
    const key = getVaultKey();
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts an AES-256-GCM encrypted password payload.
 * Returns null if missing or invalid.
 */
export function decryptPassword(payload?: string | null): string | null {
    if (!payload) return null;
    try {
        const parts = payload.split(":");
        if (parts.length !== 3) return null;
        const [ivHex, authTagHex, cipherHex] = parts;
        if (!ivHex || !authTagHex || !cipherHex) return null;
        const iv = Buffer.from(ivHex, "hex");
        const authTag = Buffer.from(authTagHex, "hex");
        const encrypted = Buffer.from(cipherHex, "hex");
        const key = getVaultKey();
        const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
        decipher.setAuthTag(authTag);
        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        return decrypted.toString("utf8");
    } catch {
        return null;
    }
}

