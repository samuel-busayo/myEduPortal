import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";

// Defining the master domains your application supports
const ROOT_DOMAINS = ["localhost:3000", "myeduportal.app", "myeduportal.org"];

export async function proxy(req: NextRequest) {
  const url = req.nextUrl.clone();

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

    // Auto-redirect subdomain root "/" → "/login" so schools don't see the marketing page
    const path = url.pathname;
    if (path === "/" || path === "") {
      const loginUrl = new URL("/login", req.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  // We create a base response object with our injected headers
  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });

  // 2. NextAuth Route Protection Logic
  const path = url.pathname;

  // Protected paths that mandate authentication
  const isProtectedPath =
    path.startsWith("/admin") ||
    path.startsWith("/teacher") ||
    path.startsWith("/student");

  if (isProtectedPath) {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "fallback_secret_for_local_dev_12345",
    });

    // Redirect to login if absolutely no session
    if (!token) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    // Role-based routing enforcements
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

  return response;
}

export const config = {
  // Match all request paths except api routes, _next chunks, and specific files
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)" ],
};
