import { NextResponse } from "next/server";
import { encode } from "next-auth/jwt";
import { prisma } from "@/lib/db";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";
import { ACTIVE_CLASS_COOKIE } from "@/lib/active-class";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import {
    authenticatePortalApiRequest,
    portalAuthErrorResponse,
    signPortalHandoffToken,
    verifyPortalHandoffToken,
} from "@/lib/portal-token";

export async function OPTIONS() {
    return portalOptionsResponse();
}

const ROLE_DEFAULT_PATH: Record<string, string> = {
    DIRECTOR: "/director",
    ADMIN: "/admin",
    TEACHER: "/teacher",
    STUDENT: "/student",
    PARENT: "/parent/dashboard",
};

function sanitizeNextPath(rawPath: unknown, role: string): string {
    const fallback = ROLE_DEFAULT_PATH[role] || "/";
    const raw = String(rawPath || "").trim();
    if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
        return fallback;
    }
    // Proxy restricts /admin strictly to ADMIN/SUPERADMIN, so Directors land inside /director
    if (role === "DIRECTOR" && raw.startsWith("/admin")) {
        return "/director";
    }
    return raw;
}

function getNextAuthSecret(): string {
    return getRequiredNextAuthSecret();
}

function getRootDomain(): string {
    return (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
        .replace(/^https?:\/\//i, "")
        .replace(/schmgtportal\.app/gi, "schmgtportal.com")
        .replace(/\/+$/, "");
}

function isLocalOrIpHost(host: string): boolean {
    const hostname = host.split(":")[0]?.toLowerCase() || "";
    return (
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname === "127.0.0.1" ||
        hostname === "10.0.2.2" ||
        /^192\.168\.\d+\.\d+$/.test(hostname) ||
        /^10\.\d+\.\d+\.\d+$/.test(hostname) ||
        /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(hostname)
    );
}

/**
 * POST /api/portal/handoff
 * Accepts a UniPort Bearer token and mints a single-use 90s handoff URL
 * that injects an authenticated NextAuth session cookie into the opened WebView.
 */
export async function POST(req: Request) {
    try {
        let body: { path?: string; campusId?: string; activeClassId?: string } = {};
        try {
            body = await req.json();
        } catch {
            // Optional JSON body
        }

        const auth = await authenticatePortalApiRequest(
            req,
            ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT", "PARENT"],
            body?.campusId
        );
        if (!auth.ok) {
            return portalAuthErrorResponse(auth, req);
        }

        const { user, activeSchoolId, requestedActiveClassId } = auth.context;
        const safePath = sanitizeNextPath(body?.path, user.role);

        // Determine target tenant subdomain
        let targetSubdomain = user.subdomain || "";
        if (user.role === "DIRECTOR" && !safePath.startsWith("/director") && activeSchoolId) {
            const campus = await prisma.school.findUnique({
                where: { id: activeSchoolId },
                select: { subdomain: true },
            });
            if (campus?.subdomain) targetSubdomain = campus.subdomain;
        } else if (user.role === "DIRECTOR" && user.groupId) {
            const group = await prisma.schoolGroup.findUnique({
                where: { id: user.groupId },
                select: { subdomain: true },
            });
            if (group?.subdomain) targetSubdomain = group.subdomain;
        }

        const handoffToken = signPortalHandoffToken({
            sub: user.id,
            schoolId: activeSchoolId ?? user.schoolId ?? null,
            groupId: user.groupId ?? null,
            role: user.role,
            tv: user.tokenVersion ?? 1,
        });

        const reqUrl = new URL(req.url);
        const forwardedHost =
            req.headers.get("x-forwarded-host") ||
            req.headers.get("host") ||
            reqUrl.host;
        const forwardedProto =
            req.headers.get("x-forwarded-proto") ||
            reqUrl.protocol.replace(":", "") ||
            "https";

        let targetOrigin: string;
        if (isLocalOrIpHost(forwardedHost)) {
            const portPart = forwardedHost.includes(":")
                ? `:${forwardedHost.split(":")[1]}`
                : "";
            if (
                targetSubdomain &&
                (forwardedHost.startsWith("localhost") || forwardedHost.includes(".localhost"))
            ) {
                targetOrigin = `http://${targetSubdomain}.localhost${portPart || ":3000"}`;
            } else {
                targetOrigin = `${forwardedProto === "https" ? "https" : "http"}://${forwardedHost}`;
            }
        } else {
            const rootDomain = getRootDomain();
            targetOrigin = targetSubdomain
                ? `https://${targetSubdomain}.${rootDomain}`
                : `https://${forwardedHost}`;
        }

        const activeClassParam =
            body?.activeClassId || requestedActiveClassId || "";
        const handoffUrl = new URL("/api/portal/handoff", targetOrigin);
        handoffUrl.searchParams.set("token", handoffToken);
        handoffUrl.searchParams.set("next", safePath);
        if (activeClassParam) {
            handoffUrl.searchParams.set("activeClassId", activeClassParam);
        }

        return portalJson({
            handoffUrl: handoffUrl.toString(),
            expiresInSeconds: 90,
            targetPath: safePath,
        });
    } catch (error) {
        console.error("[portal/handoff POST] Error:", error);
        return portalJson(
            { error: "Failed to initiate portal handoff session." },
            { status: 500 }
        );
    }
}

/**
 * GET /api/portal/handoff?token=...&next=...
 * Validates the short-lived HMAC handoff token, mints a standard NextAuth JWT cookie,
 * and redirects cleanly into the requested Next.js portal route.
 */
export async function GET(req: Request) {
    try {
        const url = new URL(req.url);
        const token = url.searchParams.get("token") || "";
        const nextRaw = url.searchParams.get("next") || "";
        const activeClassId = url.searchParams.get("activeClassId") || "";

        const claims = verifyPortalHandoffToken(token);
        if (!claims) {
            return NextResponse.redirect(new URL("/login?error=handoff_expired", url.origin));
        }

        const user = await prisma.user.findUnique({
            where: { id: claims.sub },
            select: {
                id: true,
                name: true,
                email: true,
                role: true,
                schoolId: true,
                accessStatus: true,
                tokenVersion: true,
                suspendedUntil: true,
                directorProfile: {
                    select: {
                        groupId: true,
                        group: { select: { status: true } },
                    },
                },
                school: {
                    select: {
                        id: true,
                        status: true,
                        deletedAt: true,
                        groupId: true,
                        group: { select: { status: true } },
                    },
                },
                adminProfile: { select: { isApproved: true } },
                studentProfile: { select: { status: true } },
            },
        });

        if (!user || user.accessStatus === "TERMINATED") {
            return NextResponse.redirect(new URL("/login?error=account_revoked", url.origin));
        }
        if (
            user.accessStatus === "SUSPENDED" &&
            (!user.suspendedUntil || user.suspendedUntil > new Date())
        ) {
            return NextResponse.redirect(new URL("/login?error=account_suspended", url.origin));
        }
        if ((claims.tv ?? 1) !== user.tokenVersion) {
            return NextResponse.redirect(new URL("/login?error=handoff_revoked", url.origin));
        }

        if (user.school) {
            if (user.school.deletedAt || user.school.status === "SUSPENDED") {
                return NextResponse.redirect(new URL("/login?error=school_suspended", url.origin));
            }
            if (user.school.group?.status === "SUSPENDED") {
                return NextResponse.redirect(new URL("/login?error=group_suspended", url.origin));
            }
        }
        if (user.directorProfile?.group?.status === "SUSPENDED") {
            return NextResponse.redirect(new URL("/login?error=group_suspended", url.origin));
        }
        if (user.role === "ADMIN" && user.adminProfile?.isApproved === false) {
            return NextResponse.redirect(new URL("/login?error=pending_approval", url.origin));
        }
        if (user.role === "STUDENT" && user.studentProfile?.status === "EXPELLED") {
            return NextResponse.redirect(new URL("/login?error=account_inactive", url.origin));
        }

        const groupId = user.directorProfile?.groupId ?? user.school?.groupId ?? null;
        const maxAge = 30 * 24 * 60 * 60;
        const sessionJwt = await encode({
            token: {
                id: user.id,
                sub: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                schoolId: user.schoolId ?? null,
                groupId,
                tv: user.tokenVersion ?? 1,
            },
            secret: getNextAuthSecret(),
            maxAge,
        });

        const safeNext = sanitizeNextPath(nextRaw, user.role);
        const redirectTarget = new URL(safeNext, url.origin);
        const response = NextResponse.redirect(redirectTarget);

        const forwardedProto =
            req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "");
        const isHttps = forwardedProto === "https" && !isLocalOrIpHost(url.host);
        const cookieName = isHttps
            ? "__Secure-next-auth.session-token"
            : "next-auth.session-token";

        response.cookies.set(cookieName, sessionJwt, {
            httpOnly: true,
            secure: isHttps,
            sameSite: "lax",
            path: "/",
            maxAge,
        });

        if (activeClassId) {
            response.cookies.set(ACTIVE_CLASS_COOKIE, activeClassId, {
                httpOnly: true,
                secure: isHttps,
                sameSite: "lax",
                path: "/",
                maxAge,
            });
        }

        return response;
    } catch (error) {
        console.error("[portal/handoff GET] Error:", error);
        const origin = new URL(req.url).origin;
        return NextResponse.redirect(new URL("/login?error=handoff_failed", origin));
    }
}
