import crypto from "crypto";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
    let bits = 0;
    let value = 0;
    let out = "";
    for (const byte of buf) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) {
        out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return out;
}

export function base32Decode(raw: string): Buffer {
    const clean = String(raw || "")
        .toUpperCase()
        .replace(/=+$/g, "")
        .replace(/[\s-]/g, "");
    let bits = 0;
    let value = 0;
    const out: number[] = [];
    for (const ch of clean) {
        const idx = BASE32_ALPHABET.indexOf(ch);
        if (idx === -1) continue;
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
            out.push((value >>> (bits - 8)) & 0xff);
            bits -= 8;
        }
    }
    return Buffer.from(out);
}

function resolveTotpEncryptionKey(): Buffer {
    const dedicated = process.env.TOTP_ENCRYPTION_KEY?.trim();
    const fallback = getRequiredNextAuthSecret();
    return crypto
        .createHash("sha256")
        .update(`schmgt-totp-key:${dedicated || fallback}`)
        .digest();
}

export function encryptTotpSecret(base32Secret: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", resolveTotpEncryptionKey(), iv);
    const enc = Buffer.concat([cipher.update(base32Secret, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `totp-v1:${iv.toString("base64url")}:${tag.toString("base64url")}:${enc.toString("base64url")}`;
}

export function decryptTotpSecret(payload?: string | null): string | null {
    if (!payload || !payload.startsWith("totp-v1:")) return null;
    const parts = payload.split(":");
    if (parts.length !== 4) return null;
    try {
        const iv = Buffer.from(parts[1]!, "base64url");
        const tag = Buffer.from(parts[2]!, "base64url");
        const data = Buffer.from(parts[3]!, "base64url");
        const decipher = crypto.createDecipheriv("aes-256-gcm", resolveTotpEncryptionKey(), iv);
        decipher.setAuthTag(tag);
        const dec = Buffer.concat([decipher.update(data), decipher.final()]);
        return dec.toString("utf8");
    } catch {
        return null;
    }
}

export function generateTotpSecret(byteLength = 20): string {
    return base32Encode(crypto.randomBytes(byteLength));
}

export function generateTotpCode(
    base32Secret: string,
    timestampMs = Date.now(),
    stepSeconds = 30,
    digits = 6
): string {
    const counter = Math.floor(timestampMs / 1000 / stepSeconds);
    const counterBuf = Buffer.alloc(8);
    counterBuf.writeBigUInt64BE(BigInt(counter), 0);

    const key = base32Decode(base32Secret);
    const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
    const offset = (hmac[hmac.length - 1] ?? 0) & 0x0f;
    const binary =
        (((hmac[offset] ?? 0) & 0x7f) << 24) |
        (((hmac[offset + 1] ?? 0) & 0xff) << 16) |
        (((hmac[offset + 2] ?? 0) & 0xff) << 8) |
        ((hmac[offset + 3] ?? 0) & 0xff);

    return String(binary % 10 ** digits).padStart(digits, "0");
}

export function verifyTotpCode(
    base32Secret: string,
    rawCode: string,
    timestampMs = Date.now(),
    windowSteps = 1
): boolean {
    const clean = String(rawCode || "").replace(/[\s-]/g, "").trim();
    if (!/^\d{6}$/.test(clean)) return false;

    for (let offset = -windowSteps; offset <= windowSteps; offset += 1) {
        const expected = generateTotpCode(base32Secret, timestampMs + offset * 30_000);
        if (
            expected.length === clean.length &&
            crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(clean))
        ) {
            return true;
        }
    }
    return false;
}

export function buildOtpAuthUri(params: {
    email: string;
    secret: string;
    issuer?: string;
}): string {
    const issuer = params.issuer || "SchMgtPortal";
    const label = encodeURIComponent(`${issuer}:${params.email}`);
    const qp = new URLSearchParams({
        secret: params.secret,
        issuer,
        algorithm: "SHA1",
        digits: "6",
        period: "30",
    });
    return `otpauth://totp/${label}?${qp.toString()}`;
}

export async function generateOtpAuthQrDataUrl(otpAuthUri: string): Promise<string> {
    const QRCode = await import("qrcode");
    return QRCode.toDataURL(otpAuthUri, {
        width: 220,
        margin: 1,
        errorCorrectionLevel: "M",
    });
}

export function generateBackupCodes(count = 8): {
    plaintextCodes: string[];
    hashedCodes: string[];
} {
    const plaintextCodes: string[] = [];
    const hashedCodes: string[] = [];
    for (let i = 0; i < count; i += 1) {
        const raw = crypto.randomBytes(5).toString("hex").toUpperCase();
        const formatted = `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
        plaintextCodes.push(formatted);
        hashedCodes.push(hashBackupCode(formatted));
    }
    return { plaintextCodes, hashedCodes };
}

export function hashBackupCode(rawCode: string): string {
    const normalized = String(rawCode || "")
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, "");
    return crypto
        .createHash("sha256")
        .update(`schmgt-backup:${normalized}:${getRequiredNextAuthSecret()}`)
        .digest("hex");
}

export function matchAndConsumeBackupCode(
    rawCode: string,
    storedHashes: string[]
): { matched: boolean; remainingHashes: string[] } {
    if (!Array.isArray(storedHashes) || storedHashes.length === 0) {
        return { matched: false, remainingHashes: storedHashes || [] };
    }
    const candidateHash = hashBackupCode(rawCode);
    let matchedIdx = -1;
    for (let i = 0; i < storedHashes.length; i += 1) {
        const h = storedHashes[i] || "";
        if (
            h.length === candidateHash.length &&
            crypto.timingSafeEqual(Buffer.from(h), Buffer.from(candidateHash))
        ) {
            matchedIdx = i;
            break;
        }
    }
    if (matchedIdx === -1) {
        return { matched: false, remainingHashes: storedHashes };
    }
    return {
        matched: true,
        remainingHashes: storedHashes.filter((_, idx) => idx !== matchedIdx),
    };
}

export function signTotpSetupToken(params: {
    userId: string;
    secret: string;
    ttlSeconds?: number;
}): string {
    const exp = Math.floor(Date.now() / 1000) + (params.ttlSeconds ?? 600);
    const payload = Buffer.from(
        JSON.stringify({
            sub: params.userId,
            enc: encryptTotpSecret(params.secret),
            exp,
        })
    ).toString("base64url");
    const sig = crypto
        .createHmac("sha256", getRequiredNextAuthSecret())
        .update(payload)
        .digest("base64url");
    return `${payload}.${sig}`;
}

export function verifyTotpSetupToken(
    rawToken: string,
    expectedUserId: string
): { valid: true; secret: string } | { valid: false } {
    const [payload, sig] = String(rawToken || "").split(".");
    if (!payload || !sig) return { valid: false };
    try {
        const expectedSig = crypto
            .createHmac("sha256", getRequiredNextAuthSecret())
            .update(payload)
            .digest();
        const actualSig = Buffer.from(sig, "base64url");
        if (
            actualSig.length !== expectedSig.length ||
            !crypto.timingSafeEqual(actualSig, expectedSig)
        ) {
            return { valid: false };
        }
        const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
        if (
            !parsed?.sub ||
            parsed.sub !== expectedUserId ||
            !parsed.exp ||
            parsed.exp < Math.floor(Date.now() / 1000)
        ) {
            return { valid: false };
        }
        const secret = decryptTotpSecret(parsed.enc);
        if (!secret) return { valid: false };
        return { valid: true, secret };
    } catch {
        return { valid: false };
    }
}

