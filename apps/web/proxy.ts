import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { getRequiredNextAuthSecret } from "@/lib/env-secrets";
import { getCorsHeadersForOrigin, isAllowedPortalOrigin } from "@/lib/portal-cors";

// All known root domains. The env var takes highest priority.
const BASE_DOMAINS = [
  process.env.NEXT_PUBLIC_ROOT_DOMAIN,
  "schmgtportal.com",
  "schmgtportal.vercel.app",
  "schmgtportal.app",
  "schmgtportal.org",
  "localhost:3000",
  "localhost",
].filter(Boolean) as string[];

function extractSubdomain(hostname: string): string {
  for (const domain of BASE_DOMAINS) {
    if (
      hostname !== domain &&
      hostname !== `www.${domain}` &&
      hostname.endsWith(`.${domain}`)
    ) {
      return hostname.slice(0, hostname.length - domain.length - 1);
    }
  }
  return "";
}

function isRootHostname(hostname: string): boolean {
  return BASE_DOMAINS.some((d) => hostname === d || hostname === `www.${d}`);
}

export async function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const path = url.pathname;
  const hostname = req.headers.get("host") || "";

  // Enforce strict CORS origin allowlisting uniformly across /api/* routes
  if (path.startsWith("/api/")) {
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

  const subdomain = extractSubdomain(hostname);
  const onRootDomain = isRootHostname(hostname);

  // Inject subdomain into headers for server components to read
  const requestHeaders = new Headers(req.headers);
  if (subdomain) {
    requestHeaders.set("x-subdomain", subdomain);

    // Auto-redirect subdomain root "/" -> "/login"
    if (path === "/" || path === "") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  // Retired mock /super/login UI redirects cleanly to real Control Room NextAuth gate
  if (path === "/super/login" || path.startsWith("/super/login/")) {
    return NextResponse.redirect(new URL("/control-room", req.url));
  }

  // ── Root domain routing ──────────────────────────────────────────────────
  if (onRootDomain) {
    // Block /login on root domain — login only exists on school subdomains
    if ((path === "/login" || path.startsWith("/login/")) && path !== "/login/callback") {
      return NextResponse.redirect(new URL("/", req.url));
    }

    if (path === "/") {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    // Protected root-domain admin/super routes
    if (path.startsWith("/control-room") || path.startsWith("/super")) {
      const token = await getToken({
        req,
        secret: getRequiredNextAuthSecret(),
      });

      if (path === "/control-room") {
        if (token?.role === "SUPERADMIN") {
          return NextResponse.redirect(new URL("/control-room/dashboard", req.url));
        }
        return NextResponse.next();
      }

      if (!token || token.role !== "SUPERADMIN") {
        return NextResponse.redirect(new URL("/control-room", req.url));
      }
      return NextResponse.next({ request: { headers: requestHeaders } });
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
    path.startsWith("/parent/dashboard") ||
    path.startsWith("/super");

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
  matcher: ["/api/:path*", "/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
