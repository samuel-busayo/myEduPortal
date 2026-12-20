export const COOKIE_CONSENT_STORAGE_KEY = "schmgt_cookie_consent_v1";
export const COOKIE_PREFERENCES_EVENT = "schmgt-open-cookie-settings";

export interface CookieConsentState {
    marketingAds: boolean;
    updatedAt: string;
    version: string;
}

export const CURRENT_COOKIE_POLICY_VERSION = "2026-12-20-v1";

export function parseCookieConsent(raw?: string | null): CookieConsentState | null {
    if (!raw || typeof raw !== "string") return null;
    try {
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") return null;
        if (typeof parsed.marketingAds !== "boolean") return null;
        return {
            marketingAds: parsed.marketingAds,
            updatedAt:
                typeof parsed.updatedAt === "string" && parsed.updatedAt
                    ? parsed.updatedAt
                    : new Date(0).toISOString(),
            version:
                typeof parsed.version === "string" && parsed.version
                    ? parsed.version
                    : CURRENT_COOKIE_POLICY_VERSION,
        };
    } catch {
        return null;
    }
}

export function buildCookieConsentState(marketingAds: boolean): CookieConsentState {
    return {
        marketingAds: Boolean(marketingAds),
        updatedAt: new Date().toISOString(),
        version: CURRENT_COOKIE_POLICY_VERSION,
    };
}

export function shouldEnablePersonalizedAds(state: CookieConsentState | null): boolean {
    return Boolean(state?.marketingAds);
}

