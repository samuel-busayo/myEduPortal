const DEV_ONLY_AUTH_SECRET = "schmgt-dev-only-insecure-nextauth-secret-do-not-use-in-prod";
const DEV_ONLY_VAULT_SECRET = "schmgt-dev-only-insecure-vault-secret-do-not-use-in-prod";

function requireInProduction(name: string, val?: string): string {
    const trimmed = val?.trim();
    if (trimmed) return trimmed;
    if (process.env.NODE_ENV === "production") {
        throw new Error(
            `Security configuration error: ${name} (or NEXTAUTH_SECRET) must be configured in production.`
        );
    }
    return "";
}

/**
 * Resolves NextAuth / portal HMAC signing secret lazily at request time so Next.js build
 * static page collection does not throw, while production requests fail closed if unset.
 */
export function getRequiredNextAuthSecret(): string {
    return (
        requireInProduction("NEXTAUTH_SECRET", process.env.NEXTAUTH_SECRET) ||
        DEV_ONLY_AUTH_SECRET
    );
}

/**
 * Resolves the AES-256-GCM Password Vault key material lazily at encrypt/decrypt time.
 */
export function getPasswordVaultSecret(): string {
    const configured =
        process.env.PASSWORD_VAULT_SECRET?.trim() ||
        process.env.NEXTAUTH_SECRET?.trim();
    return (
        requireInProduction("PASSWORD_VAULT_SECRET", configured) ||
        DEV_ONLY_VAULT_SECRET
    );
}

/**
 * Resolves the CBT JWT signing secret lazily at sign/verify time.
 */
export function getCbtJwtSecret(): string {
    const configured =
        process.env.CBT_JWT_SECRET?.trim() ||
        process.env.NEXTAUTH_SECRET?.trim();
    return (
        requireInProduction("CBT_JWT_SECRET", configured) ||
        DEV_ONLY_AUTH_SECRET
    );
}

/**
 * Resolves server key material for AES-256-GCM field-level encryption of NDPA special-category
 * welfare/health records (strictly distinct from password-vault or auth secrets via domain derivation).
 */
export function getWelfareEncryptionSecret(): string {
    const configured =
        process.env.NDPA_DATA_ENCRYPTION_KEY?.trim() ||
        process.env.NEXTAUTH_SECRET?.trim();
    return (
        requireInProduction("NDPA_DATA_ENCRYPTION_KEY", configured) ||
        DEV_ONLY_AUTH_SECRET
    );
}

