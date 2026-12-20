export const CONTROL_ROOM_SUBDOMAIN = "control-room";

export const BASE_DOMAINS = [
    process.env.NEXT_PUBLIC_ROOT_DOMAIN,
    "schmgtportal.com",
    "schmgtportal.vercel.app",
    "schmgtportal.app",
    "schmgtportal.org",
    "localhost:3000",
    "localhost",
].filter(Boolean) as string[];

export function normalizeHostHeader(rawHost?: string | null): string {
    if (!rawHost) return "";
    let clean = String(rawHost).split(",")[0]?.trim().toLowerCase() || "";
    clean = clean.replace(/^https?:\/\//i, "").split(/[/?#]/)[0] || "";
    clean = clean.replace(/:(?:80|443)$/, "");
    return clean;
}

export function extractHostSubdomain(rawHost?: string | null): string {
    const hostname = normalizeHostHeader(rawHost);
    if (!hostname) return "";

    for (const domain of BASE_DOMAINS) {
        const cleanDomain = domain.toLowerCase();
        if (
            hostname !== cleanDomain &&
            hostname !== `www.${cleanDomain}` &&
            hostname.endsWith(`.${cleanDomain}`)
        ) {
            return hostname.slice(0, hostname.length - cleanDomain.length - 1);
        }
    }
    return "";
}

export function isRootHost(rawHost?: string | null): boolean {
    const hostname = normalizeHostHeader(rawHost);
    if (!hostname) return false;
    return BASE_DOMAINS.some((d) => {
        const cleanDomain = d.toLowerCase();
        return hostname === cleanDomain || hostname === `www.${cleanDomain}`;
    });
}

export function isControlRoomHost(rawHost?: string | null): boolean {
    return extractHostSubdomain(rawHost) === CONTROL_ROOM_SUBDOMAIN;
}

export function buildControlRoomOrigin(rawHost?: string | null): string {
    const hostname = normalizeHostHeader(rawHost);
    if (!hostname) {
        const configured = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
            .replace(/^https?:\/\//i, "")
            .replace(/\/+$/, "");
        const proto = configured.startsWith("localhost") ? "http" : "https";
        return `${proto}://${CONTROL_ROOM_SUBDOMAIN}.${configured}`;
    }

    for (const domain of BASE_DOMAINS) {
        const cleanDomain = domain.toLowerCase();
        if (
            hostname === cleanDomain ||
            hostname === `www.${cleanDomain}` ||
            hostname.endsWith(`.${cleanDomain}`)
        ) {
            const proto = cleanDomain.startsWith("localhost") ? "http" : "https";
            return `${proto}://${CONTROL_ROOM_SUBDOMAIN}.${cleanDomain}`;
        }
    }

    return "https://control-room.schmgtportal.com";
}

