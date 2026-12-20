import { NextResponse } from "next/server";

const STATIC_ALLOWED_ORIGINS = new Set([
    "tauri://localhost",
    "http://tauri.localhost",
    "https://tauri.localhost",
    "capacitor://localhost",
    "ionic://localhost",
]);

function getConfiguredRootDomain(): string {
    return (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
        .replace(/^https?:\/\//i, "")
        .replace(/schmgtportal\.app/gi, "schmgtportal.com")
        .replace(/\/+$/, "")
        .toLowerCase();
}

export function isAllowedPortalOrigin(origin?: string | null): origin is string {
    if (!origin || typeof origin !== "string") return false;
    const clean = origin.trim();
    if (!clean || clean === "null") return false;
    if (STATIC_ALLOWED_ORIGINS.has(clean.toLowerCase())) return true;

    let parsed: URL;
    try {
        parsed = new URL(clean);
    } catch {
        return false;
    }

    const protocol = parsed.protocol.toLowerCase();
    const host = parsed.hostname.toLowerCase();

    if ((protocol === "http:" || protocol === "https:") && (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost"))) {
        return true;
    }

    if (protocol !== "https:") {
        return false;
    }

    const rootDomain = getConfiguredRootDomain().split(":")[0] || "schmgtportal.com";
    const allowedApexes = Array.from(new Set([rootDomain, "schmgtportal.com", "schmgtportal.vercel.app"]));
    for (const apex of allowedApexes) {
        if (host === apex || host.endsWith(`.${apex}`)) {
            return true;
        }
    }

    if (/^schmgtportal(?:-[a-z0-9-]+)?\.vercel\.app$/i.test(host)) {
        return true;
    }

    return false;
}

export const PORTAL_CORS_BASE_HEADERS: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
        "Content-Type, Authorization, Cache-Control, Pragma, X-Portal-Token, X-Portal-Campus-Id, X-Campus-Id, X-Active-Class-Id, X-UniPort-Version, X-UniPort-Platform",
    "Access-Control-Max-Age": "86400",
};

/**
 * Legacy-compatible header map; `proxy.ts` rewrites Access-Control-Allow-Origin per validated request Origin
 * and strips untrusted cross-origin responses before leaving the Edge/Node boundary.
 */
export const PORTAL_CORS_HEADERS: Record<string, string> = {
    ...PORTAL_CORS_BASE_HEADERS,
};

export function getCorsHeadersForOrigin(origin?: string | null): Record<string, string> {
    if (isAllowedPortalOrigin(origin)) {
        return {
            ...PORTAL_CORS_BASE_HEADERS,
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
            Vary: "Origin",
        };
    }
    return {
        ...PORTAL_CORS_BASE_HEADERS,
        Vary: "Origin",
    };
}

export function portalOptionsResponse(req?: Request): NextResponse {
    const origin = req?.headers.get("origin");
    if (origin && !isAllowedPortalOrigin(origin)) {
        return new NextResponse(null, { status: 403, headers: { Vary: "Origin" } });
    }
    return new NextResponse(null, {
        status: 204,
        headers: getCorsHeadersForOrigin(origin),
    });
}

export function withPortalCors<T extends NextResponse>(res: T, req?: Request): T {
    const origin = req?.headers.get("origin");
    if (origin) {
        if (isAllowedPortalOrigin(origin)) {
            res.headers.set("Access-Control-Allow-Origin", origin);
            res.headers.set("Access-Control-Allow-Credentials", "true");
        } else {
            res.headers.delete("Access-Control-Allow-Origin");
            res.headers.delete("Access-Control-Allow-Credentials");
        }
        res.headers.set("Vary", "Origin");
    }
    Object.entries(PORTAL_CORS_BASE_HEADERS).forEach(([key, value]) => {
        res.headers.set(key, value);
    });
    return res;
}

export function portalJson(data: unknown, init?: { status?: number }, req?: Request): NextResponse {
    const headers: Record<string, string> = {
        ...getCorsHeadersForOrigin(req?.headers.get("origin")),
        "Cache-Control": "no-store, no-cache, must-revalidate",
        Pragma: "no-cache",
    };
    return NextResponse.json(data, {
        status: init?.status ?? 200,
        headers,
    });
}
