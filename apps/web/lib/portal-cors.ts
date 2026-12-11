import { NextResponse } from "next/server";

export const PORTAL_CORS_HEADERS: Record<string, string> = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    "Access-Control-Allow-Headers":
        "Content-Type, Authorization, Cache-Control, Pragma, X-Portal-Token, X-Portal-Campus-Id, X-Campus-Id, X-Active-Class-Id",
    "Access-Control-Max-Age": "86400",
};

export function portalOptionsResponse(): NextResponse {
    return new NextResponse(null, { status: 204, headers: PORTAL_CORS_HEADERS });
}

export function withPortalCors<T extends NextResponse>(res: T): T {
    Object.entries(PORTAL_CORS_HEADERS).forEach(([key, value]) => {
        res.headers.set(key, value);
    });
    return res;
}

export function portalJson(data: unknown, init?: { status?: number }): NextResponse {
    return NextResponse.json(data, {
        status: init?.status ?? 200,
        headers: {
            ...PORTAL_CORS_HEADERS,
            "Cache-Control": "no-store, no-cache, must-revalidate",
            Pragma: "no-cache",
        },
    });
}

