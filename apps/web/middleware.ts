import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

// Dynamic master domains supported by the application
const ROOT_DOMAINS = [
  "localhost:3000", 
  "myeduportal.app", 
  "myeduportal.org", 
  "myeduportal.vercel.app",
  process.env.NEXT_PUBLIC_ROOT_DOMAIN
].filter(Boolean) as string[];

export async function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();
  const path = url.pathname;

  // 1. Hostname parsing for Multi-Tenant Vanity routing
  let hostname = req.headers.get("host") || "";
  let subdomain = "";

  // Extract subdomain if it exists and isn't www
  for (const domain of ROOT_DOMAINS) {
    if (hostname.endsWith(domain) && hostname !== domain && hostname !== `www.${domain}`) {
      subdomain = hostname.replace(`.${domain}`, "");
      break;
    }
  }

  // Inject subdomain securely via Headers so downstream Server Components can read it
  const requestHeaders = new Headers(req.headers);
  if (subdomain) {
    requestHeaders.set("x-subdomain", subdomain);

    // Auto-redirect subdomain root "/" → "/login"
    if (path === "/" || path === "") {
      return NextResponse.redirect(new URL("/login", req.url));
    }
  }

  // 2. Routing Logic for Root Domains (Control Room, etc.)
  const isRootDomain = ROOT_DOMAINS.some(d => hostname === d || hostname === `www.${d}`);
  
  // If we are on the root domain and hitting /control-room or /register, allow it
  if (isRootDomain) {
    if (path.startsWith("/control-room") || path.startsWith("/register") || path === "/") {
      return NextResponse.next({
        request: { headers: requestHeaders }
      });
    }
  }

  // 3. NextAuth Route Protection Logic
  // Protected paths that mandate authentication
  const isProtectedPath =
    path.startsWith("/admin") ||
    path.startsWith("/teacher") ||
    path.startsWith("/student") ||
    path.startsWith("/control-room");

  if (isProtectedPath) {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "fallback_secret_for_local_dev_12345",
    });

    // Redirect to login if absolutely no session
    if (!token) {
      // If it's control-room, use control-login
      if (path.startsWith("/control-room")) {
         return NextResponse.redirect(new URL("/control-login", req.url));
      }
      return NextResponse.redirect(new URL("/login", req.url));
    }

    // Role-based routing enforcements
    if (path.startsWith("/control-room") && token.role !== "SUPERADMIN") {
      return NextResponse.redirect(new URL("/", req.url));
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

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  // Match all request paths except api routes, _next chunks, and specific files
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)" ],
};
