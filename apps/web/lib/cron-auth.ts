import crypto from "crypto";

/**
 * Constant-time comparison of an Authorization header against CRON_SECRET.
 * Fails closed when CRON_SECRET is missing or malformed.
 */
export function isAuthorizedCronBearer(
    authHeader: string | null | undefined,
    expectedSecret: string | null | undefined
): boolean {
    const trimmedExpected = expectedSecret?.trim();
    if (!trimmedExpected || !authHeader) return false;

    const prefix = "Bearer ";
    if (!authHeader.startsWith(prefix)) return false;
    const provided = authHeader.slice(prefix.length).trim();
    if (!provided) return false;

    const expectedDigest = crypto.createHash("sha256").update(trimmedExpected, "utf8").digest();
    const providedDigest = crypto.createHash("sha256").update(provided, "utf8").digest();
    return crypto.timingSafeEqual(expectedDigest, providedDigest);
}

