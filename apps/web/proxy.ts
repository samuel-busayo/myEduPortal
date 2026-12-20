import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import {
  extractHostSubdomain,
  isControlRoomHost,
  isRootHost,
  normalizeHostHeader,
} from "@/lib/control-room-host";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";
import { getCorsHeadersForOrigin, isAllowedPortalOrigin } from "@/lib/portal-cors";
import { buildRobotsConfig, serializeRobotsTxt } from "@/lib/robots-rules";

export async function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const path = url.pathname;
  const rawHost = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
  const hostname = normalizeHostHeader(rawHost);

  // Serve host-aware robots.txt directly in middleware so AdSense crawlers
  // and search engines never encounter edge route fallthrough on custom/wildcard domains.
  if (path === "/robots.txt") {
    const body = serializeRobotsTxt(buildRobotsConfig(hostname));
    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  }

  const onControlRoomHost = isControlRoomHost(hostname);

  // Enforce strict CORS origin allowlisting uniformly across /api/* routes
  if (path.startsWith("/api/")) {
    if (
      (path === "/api/control-room" || path.startsWith("/api/control-room/")) &&
      !onControlRoomHost
    ) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const origin = req.headers.get("origin");
    if (req.method === "OPTIONS") {
      if (origin && !isAllowedPortalOrigin(origin)) {
        return new NextResponse(null, { status: 403, headers: { Vary: "Origin" } });
      }
      return new NextResponse(null, {
        status: 204,
        headers: getCorsHeadersForOrigin(origin),
      });
    }

    const res = NextResponse.next();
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
    return res;
  }

  const requestHeaders = new Headers(req.headers);

  // ── Dedicated Control Room Host Routing (control-room.schmgtportal.com) ─────
  if (onControlRoomHost) {
    requestHeaders.set("x-control-room", "1");

    const token = await getToken({
      req,
      secret: getRequiredNextAuthSecret(),
    });
    const isSuperAdmin = token?.role === "SUPERADMIN";

    // Canonicalize any legacy /control-room or /super paths visited on the dedicated host
    if (
      path === "/control-room" ||
      path === "/super/login" ||
      path.startsWith("/super/login/")
    ) {
      return NextResponse.redirect(new URL(isSuperAdmin ? "/dashboard" : "/", req.url));
    }
    if (path.startsWith("/control-room/")) {
      const stripped = path.slice("/control-room".length) || "/";
      return NextResponse.redirect(new URL(`${stripped}${url.search}`, req.url));
    }
    if (path === "/super" || path.startsWith("/super/")) {
      return NextResponse.redirect(new URL(isSuperAdmin ? "/dashboard" : "/", req.url));
    }

    if (path === "/" || path === "") {
      if (isSuperAdmin) {
        return NextResponse.redirect(new URL("/dashboard", req.url));
      }
      const loginUrl = req.nextUrl.clone();
      loginUrl.pathname = "/control-room";
      return NextResponse.rewrite(loginUrl, { request: { headers: requestHeaders } });
    }

    const isProtectedControlPath =
      path === "/dashboard" ||
      path.startsWith("/dashboard/") ||
      path === "/analytics" ||
      path.startsWith("/analytics/") ||
      path === "/health" ||
      path.startsWith("/health/") ||
      path === "/storage" ||
      path.startsWith("/storage/") ||
      path === "/billing" ||
      path.startsWith("/billing/") ||
      path === "/security" ||
      path.startsWith("/security/") ||
      path === "/profile" ||
      path.startsWith("/profile/");

    if (isProtectedControlPath) {
      if (!isSuperAdmin) {
        return NextResponse.redirect(new URL("/", req.url));
      }
      const rewriteUrl = req.nextUrl.clone();
      rewriteUrl.pathname = `/control-room${path}`;
      return NextResponse.rewrite(rewriteUrl, { request: { headers: requestHeaders } });
    }

    if (path === "/forgot-password" || path === "/reset-password") {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    if (path === "/login/callback") {
      return NextResponse.redirect(new URL(isSuperAdmin ? "/dashboard" : "/", req.url));
    }

    return NextResponse.redirect(new URL(isSuperAdmin ? "/dashboard" : "/", req.url));
  }

  // Block legacy Control Room & /super paths on marketing apex and all school subdomains
  if (
    path === "/control-room" ||
    path.startsWith("/control-room/") ||
    path === "/super" ||
    path.startsWith("/super/")
  ) {
    const notFoundUrl = req.nextUrl.clone();
    notFoundUrl.pathname = "/__control_room_moved__";
    return NextResponse.rewrite(notFoundUrl);
  }

  const subdomain = extractHostSubdomain(hostname);
  const onRootDomain = isRootHost(hostname);

  // Inject subdomain into headers for server components to read
  if (subdomain) {
    requestHeaders.set("x-subdomain", subdomain);

    // Auto-redirect subdomain root "/" -> "/login"
    if (path === "/" || path === "") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  // ── Root domain routing ──────────────────────────────────────────────────
  if (onRootDomain) {
    // Block /login on root domain — login only exists on school subdomains
    if ((path === "/login" || path.startsWith("/login/")) && path !== "/login/callback") {
      return NextResponse.redirect(new URL("/", req.url));
    }

    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // ── Portal (subdomain) routing ───────────────────────────────────────────
  const isProtectedPath =
    path.startsWith("/director") ||
    path.startsWith("/admin") ||
    path.startsWith("/teacher") ||
    path.startsWith("/class") ||
    path.startsWith("/student") ||
    path.startsWith("/parent/dashboard");

  if (isProtectedPath) {
    const token = await getToken({
      req,
      secret: getRequiredNextAuthSecret(),
    });

    if (!token) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/super") && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/director") && token.role !== "DIRECTOR" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/admin") && token.role !== "ADMIN" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/teacher") && token.role !== "TEACHER" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/class") && token.role !== "TEACHER" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/student") && token.role !== "STUDENT" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/parent/dashboard") && token.role !== "PARENT" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/robots.txt", "/api/:path*", "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
