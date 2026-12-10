import { NextResponse } from "next/server";
import { PORTAL_CORS_HEADERS, portalOptionsResponse } from "@/lib/portal-cors";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET() {
    const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
        .replace(/^https?:\/\//i, "")
        .replace(/schmgtportal\.app/gi, "schmgtportal.com")
        .replace(/\/+$/, "");
    const protocol = /^(localhost|127\.0\.0\.1|10\.|192\.168\.)/i.test(rootDomain)
        ? "http"
        : "https";
    const portalBase = `${protocol}://${rootDomain}`;

    return NextResponse.json(
        {
            version: "0.0.4",
            appName: "SchMgt UniPort",
            releaseNotes:
                "Release v0.0.4: Executive A4 Report Cards (3rd Term cumulative analysis & 18+ subject adaptive layout), Assessment Hub KaTeX/equation/symbol rich editor + bulk exam upload & CBE/CBP/CBT grading, Admin Student/Academics/Comments parity, Broadsheet approval filters, E-Notes multi-file stager, Teacher 6-stage ScaleTick & Score Matrix, Student/Parent/Director Exam Analytics parity.",
            pubDate: new Date().toISOString(),
            downloads: {
                x64: `${portalBase}/downloads/schmgt-uniport-setup-x64-0.0.4.exe`,
                x86: `${portalBase}/downloads/schmgt-uniport-setup-x86-0.0.4.exe`,
                android: `${portalBase}/downloads/schmgt-uniport-android-0.0.4.apk`,
            },
        },
        {
            headers: {
                ...PORTAL_CORS_HEADERS,
                "Cache-Control": "no-store, no-cache, must-revalidate",
            },
        }
    );
}

