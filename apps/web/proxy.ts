import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

// All known root domains. The env var takes highest priority.
function getRootDomains(): string[] {
  return [
    process.env.NEXT_PUBLIC_ROOT_DOMAIN,
    "myeduportal.vercel.app",
    "myeduportal.app",
    "myeduportal.org",
    "localhost:3000", 
  ].filter(Boolean) as string[];
}

function extractSubdomain(hostname: string): string {
  const roots = getRootDomains();
  for (const domain of roots) {
    // e.g. hostname = "patriotic.myeduportal.vercel.app", domain = "myeduportal.vercel.app"
    if (
      hostname !== domain &&
      hostname !== `www.${domain}` &&
      hostname.endsWith(`.${domain}`)
    ) {
      return hostname.slice(0, hostname.length - domain.length - 1); // strip ".domain"
    }
  }
  return "";
}

function isRootHostname(hostname: string): boolean {
  const roots = getRootDomains();
  return roots.some(d => hostname === d || hostname === `www.${d}`);
}

export async function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();
  const path = url.pathname;
  const hostname = req.headers.get("host") || "";

  const subdomain = extractSubdomain(hostname);
  const onRootDomain = isRootHostname(hostname);

  // Inject subdomain into headers for server components to read
  const requestHeaders = new Headers(req.headers);
  if (subdomain) {
    requestHeaders.set("x-subdomain", subdomain);

    // Auto-redirect subdomain root "/" → "/login"
    if (path === "/" || path === "") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  // ── Root domain routing ──────────────────────────────────────────────────
  // /control-room and /register only live on the root domain.
  // Pass them through so Next.js can render them and apply auth checks below.
  if (onRootDomain) {
    // Public root-domain pages — always allow
    if (
      path === "/" ||
      path.startsWith("/register") ||
      path.startsWith("/control-login") ||
      path.startsWith("/demo") ||
      path.startsWith("/demo-login")
    ) {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    // Protected root-domain pages — auth gate, then allow Next.js to render
    if (path.startsWith("/control-room")) {
      const token = await getToken({
        req,
        secret: process.env.NEXTAUTH_SECRET || "fallback_secret_for_local_dev_12345",
      });
      if (!token) {
        return NextResponse.redirect(new URL("/control-login", req.url));
      }
      if (token.role !== "SUPERADMIN") {
        return NextResponse.redirect(new URL("/control-login", req.url));
      }
      // Authenticated superadmin — let it through
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    // All other root-domain paths (marketing pages, login, etc.) — pass through
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // ── Portal (subdomain) routing ───────────────────────────────────────────
  const isProtectedPath =
    path.startsWith("/admin") ||
    path.startsWith("/teacher") ||
    path.startsWith("/student");

  if (isProtectedPath) {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "fallback_secret_for_local_dev_12345",
    });

    if (!token) {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/admin") && token.role !== "ADMIN" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/teacher") && token.role !== "TEACHER" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
    if (path.startsWith("/student") && token.role !== "STUDENT" && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)" ],
};
