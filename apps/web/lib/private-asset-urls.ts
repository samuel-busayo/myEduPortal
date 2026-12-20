import crypto from "crypto";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";

export const PRIVATE_STORAGE_BUCKETS = new Set([
    "student-passports",
    "e-notes",
    "cbt-attachments",
]);

export const ALL_SUPABASE_BUCKETS = new Set([
    "student-passports",
    "e-notes",
    "cbt-attachments",
    "institutional-assets",
]);

const DEFAULT_PRIVATE_URL_TTL_SECONDS = 3600;
const ASSET_READ_PURPOSE = "ASSET_READ";

function getSigningSecret(): string {
    return getRequiredNextAuthSecret();
}

function toBase64Url(input: Buffer | string): string {
    return Buffer.from(input)
        .toString("base64")
        .replace(/=/g, "")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");
}

function fromBase64Url(input: string): Buffer {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (padded.length % 4)) % 4;
    return Buffer.from(`${padded}${"=".repeat(padLen)}`, "base64");
}

function safeDecodeStoragePath(rawPath: string): string {
    try {
        return rawPath
            .split("/")
            .map((seg) => decodeURIComponent(seg))
            .join("/");
    } catch {
        return rawPath;
    }
}

export function extractStoredAssetIdFromUrl(
    rawUrl: string | null | undefined
): { kind: "files" | "logos"; id: string } | null {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const match = rawUrl
        .trim()
        .match(/\/api\/assets\/(files|logos)\/([a-zA-Z0-9_-]{6,64})(?:[?#]|$)/);
    if (!match?.[1] || !match?.[2]) return null;
    return { kind: match[1] as "files" | "logos", id: match[2] };
}

export function parseSupabaseStorageRef(
    rawUrl: string | null | undefined,
    allowedBuckets: Set<string> = ALL_SUPABASE_BUCKETS
): { bucket: string; storagePath: string } | null {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed || trimmed.startsWith("data:")) return null;

    if (trimmed.startsWith("storage://")) {
        const withoutScheme = trimmed.slice("storage://".length);
        const slashIdx = withoutScheme.indexOf("/");
        if (slashIdx <= 0) return null;
        const bucket = withoutScheme.slice(0, slashIdx);
        const storagePath = safeDecodeStoragePath(withoutScheme.slice(slashIdx + 1));
        if (!allowedBuckets.has(bucket) || !storagePath) return null;
        return { bucket, storagePath };
    }

    const objectMatch = trimmed.match(
        /\/storage\/v1\/object\/(?:public|authenticated|sign)\/([^/?#]+)\/([^?#]+)/i
    );
    if (objectMatch) {
        const [, bucket, rawPath] = objectMatch;
        const storagePath = rawPath ? safeDecodeStoragePath(rawPath) : "";
        if (bucket && allowedBuckets.has(bucket) && storagePath) {
            return { bucket, storagePath };
        }
    }

    // Legacy relative CBT upload path (`{schoolId}/cbt-{examId}/...`)
    if (
        allowedBuckets.has("cbt-attachments") &&
        /^[a-zA-Z0-9_-]+\/cbt-[a-zA-Z0-9_-]+\/.+$/.test(trimmed)
    ) {
        return { bucket: "cbt-attachments", storagePath: trimmed };
    }

    return null;
}

export function toPrivateStorageReference(bucket: string, storagePath: string): string {
    const cleanPath = storagePath.replace(/^\/+/, "");
    return `storage://${bucket}/${cleanPath}`;
}

function isPrivateOrLocalHostname(rawHost: string): boolean {
    const host = rawHost.trim().toLowerCase().replace(/^\[|\]$/g, "");
    if (!host) return true;
    if (
        host === "localhost" ||
        host.endsWith(".localhost") ||
        host.endsWith(".local") ||
        host.endsWith(".internal")
    ) {
        return true;
    }
    if (host === "::1" || host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd")) {
        return true;
    }
    const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
        const a = Number(ipv4[1]);
        const b = Number(ipv4[2]);
        if (a === 10 || a === 127 || a === 0) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 100 && b >= 64 && b <= 127) return true;
    }
    return false;
}

/**
 * Validates that an external URL fetched by server helpers (PDF export, download proxies)
 * belongs strictly to an expected tenant or storage origin, blocking SSRF vectors.
 */
export function isSafeAssetExternalUrl(
    rawUrl: string,
    originFallback?: string | null
): boolean {
    let parsed: URL;
    try {
        parsed = new URL(rawUrl);
    } catch {
        return false;
    }

    if (originFallback) {
        try {
            const originUrl = new URL(originFallback);
            if (parsed.origin === originUrl.origin) {
                return true;
            }
        } catch {
            // Ignore malformed originFallback
        }
    }

    if (parsed.protocol !== "https:") return false;
    if (isPrivateOrLocalHostname(parsed.hostname)) return false;

    const host = parsed.hostname.toLowerCase();

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl) {
        try {
            if (host === new URL(supabaseUrl).hostname.toLowerCase()) {
                return true;
            }
        } catch {
            // Ignore
        }
    }

    if (host.endsWith(".public.blob.vercel-storage.com") || host.endsWith(".blob.vercel-storage.com")) {
        return true;
    }

    const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
        .split(":")[0]
        ?.trim()
        .toLowerCase();
    if (rootDomain && (host === rootDomain || host.endsWith(`.${rootDomain}`))) {
        return true;
    }

    if (host === "schmgtportal.com" || host.endsWith(".schmgtportal.com")) {
        return true;
    }

    return false;
}

export function signAssetAccessToken(
    assetId: string,
    schoolId: string | null = null,
    ttlSeconds = DEFAULT_PRIVATE_URL_TTL_SECONDS
): string {
    const exp = Math.floor(Date.now() / 1000) + Math.max(60, ttlSeconds);
    const payload = toBase64Url(
        JSON.stringify({
            typ: ASSET_READ_PURPOSE,
            aid: assetId,
            sid: schoolId || null,
            exp,
        })
    );
    const sig = toBase64Url(
        crypto.createHmac("sha256", getSigningSecret()).update(payload).digest()
    );
    return `${payload}.${sig}`;
}

export function verifyAssetAccessToken(
    rawToken: string | null | undefined,
    expectedAssetId: string
): { schoolId: string | null } | null {
    const clean = String(rawToken || "").trim();
    const parts = clean.split(".");
    if (parts.length !== 2) return null;
    const [encodedPayload, encodedSig] = parts;
    if (!encodedPayload || !encodedSig) return null;

    try {
        const expectedSig = crypto
            .createHmac("sha256", getSigningSecret())
            .update(encodedPayload)
            .digest();
        const actualSig = fromBase64Url(encodedSig);
        if (
            actualSig.length !== expectedSig.length ||
            !crypto.timingSafeEqual(actualSig, expectedSig)
        ) {
            return null;
        }
        const parsed = JSON.parse(fromBase64Url(encodedPayload).toString("utf8")) as {
            typ?: string;
            aid?: string;
            sid?: string | null;
            exp?: number;
        };
        const now = Math.floor(Date.now() / 1000);
        if (
            parsed?.typ !== ASSET_READ_PURPOSE ||
            parsed?.aid !== expectedAssetId ||
            !parsed?.exp ||
            parsed.exp < now
        ) {
            return null;
        }
        return { schoolId: parsed.sid || null };
    } catch {
        return null;
    }
}

export async function resolveProtectedMediaUrl(
    rawUrl: string | null | undefined,
    options?: { schoolId?: string | null; ttlSeconds?: number }
): Promise<string | null> {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("data:")) return trimmed;

    const ttlSeconds = options?.ttlSeconds ?? DEFAULT_PRIVATE_URL_TTL_SECONDS;

    const assetRef = extractStoredAssetIdFromUrl(trimmed);
    if (assetRef) {
        if (assetRef.kind === "logos") return `/api/assets/logos/${assetRef.id}`;
        const token = signAssetAccessToken(
            assetRef.id,
            options?.schoolId || null,
            ttlSeconds
        );
        return `/api/assets/files/${assetRef.id}?st=${encodeURIComponent(token)}`;
    }

    const storageLoc = parseSupabaseStorageRef(trimmed, PRIVATE_STORAGE_BUCKETS);
    if (storageLoc) {
        if (
            process.env.NEXT_PUBLIC_SUPABASE_URL &&
            process.env.SUPABASE_SERVICE_ROLE_KEY
        ) {
            try {
                const { supabase } = await import("@/lib/supabase");
                const { data, error } = await supabase.storage
                    .from(storageLoc.bucket)
                    .createSignedUrl(storageLoc.storagePath, ttlSeconds);
                if (!error && data?.signedUrl) {
                    return data.signedUrl;
                }
            } catch {
                // Never fall back to exposing an unsigned/legacy private bucket URL
            }
        }
        return null;
    }

    return trimmed;
}

/**
 * Batch-resolves and deduplicates an array of private asset URLs in parallel
 * so large student rosters sign unique photos/signatures in a single pass.
 */
export async function resolveProtectedMediaUrlMap(
    urls: Array<string | null | undefined>,
    options?: { schoolId?: string | null; ttlSeconds?: number }
): Promise<Map<string, string | null>> {
    const unique = Array.from(
        new Set(
            urls
                .map((u) => (typeof u === "string" ? u.trim() : ""))
                .filter((u) => Boolean(u))
        )
    );
    const result = new Map<string, string | null>();
    if (unique.length === 0) return result;

    await Promise.all(
        unique.map(async (raw) => {
            const resolved = await resolveProtectedMediaUrl(raw, options);
            result.set(raw, resolved);
        })
    );
    return result;
}

export async function hydrateStudentsPassportPhotos<
    T extends { passportPhoto?: string | null; schoolId?: string | null }
>(students: T[], schoolId?: string | null): Promise<T[]> {
    if (!students.length) return students;
    const rawUrls = students
        .map((s) => s.passportPhoto)
        .filter((u): u is string => Boolean(u && !u.startsWith("data:")));
    if (!rawUrls.length) return students;
    const urlMap = await resolveProtectedMediaUrlMap(rawUrls, { schoolId });
    return students.map((s) => {
        if (!s.passportPhoto || s.passportPhoto.startsWith("data:")) return s;
        const resolved = urlMap.get(s.passportPhoto.trim());
        return resolved !== undefined && resolved !== s.passportPhoto
            ? { ...s, passportPhoto: resolved }
            : s;
    });
}

export async function hydrateCommentCategoriesSignatures<
    T extends { signatureUrl?: string | null }
>(categories: T[], schoolId?: string | null): Promise<T[]> {
    if (!categories.length) return categories;
    const rawUrls = categories
        .map((c) => c.signatureUrl)
        .filter((u): u is string => Boolean(u && !u.startsWith("data:")));
    if (!rawUrls.length) return categories;
    const urlMap = await resolveProtectedMediaUrlMap(rawUrls, { schoolId });
    return categories.map((c) => {
        if (!c.signatureUrl || c.signatureUrl.startsWith("data:")) return c;
        const resolved = urlMap.get(c.signatureUrl.trim());
        return resolved !== undefined && resolved !== c.signatureUrl
            ? { ...c, signatureUrl: resolved }
            : c;
    });
}

export async function hydrateCompiledReportsMedia<
    T extends {
        student: { passportPhoto?: string | null };
        managementComments?: Array<{ signatureUrl: string | null }>;
    }
>(reports: T[], schoolId?: string | null): Promise<T[]> {
    if (!reports.length) return reports;
    const rawUrls: Array<string | null | undefined> = [];
    for (const r of reports) {
        rawUrls.push(r.student?.passportPhoto);
        if (r.managementComments) {
            for (const c of r.managementComments) {
                rawUrls.push(c.signatureUrl);
            }
        }
    }
    const filtered = rawUrls.filter((u): u is string => Boolean(u && !u.startsWith("data:")));
    if (!filtered.length) return reports;
    const urlMap = await resolveProtectedMediaUrlMap(filtered, { schoolId });
    return reports.map((r) => ({
        ...r,
        student: {
            ...r.student,
            passportPhoto:
                r.student?.passportPhoto && !r.student.passportPhoto.startsWith("data:")
                    ? (urlMap.get(r.student.passportPhoto.trim()) ?? r.student.passportPhoto)
                    : r.student?.passportPhoto ?? null,
        },
        ...(r.managementComments
            ? {
                  managementComments: r.managementComments.map((c) => ({
                      ...c,
                      signatureUrl:
                          c.signatureUrl && !c.signatureUrl.startsWith("data:")
                              ? (urlMap.get(c.signatureUrl.trim()) ?? c.signatureUrl)
                              : c.signatureUrl,
                  })),
              }
            : {}),
    }));
}
