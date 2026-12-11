import { NextResponse } from "next/server";
import { PORTAL_CORS_HEADERS, portalOptionsResponse } from "@/lib/portal-cors";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";

export const dynamic = "force-dynamic";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET() {
    return NextResponse.json(
        {
            version: UNIPORT_RELEASE.version,
            appName: "SchMgt UniPort",
            releaseNotes:
                "Release v0.0.5: Full Portal-matched dashboards across all 6 roles with Dark Mode branding override, desktop split-screen Login & multi-campus Director access, Class Teacher assignment sync fix & Student Directory parity, Cross-Campus Parent linking & multi-campus auth, Parent Assessment Analytics & Benchmarks, and Assessment Results back-navigation fix.",
            pubDate: new Date().toISOString(),
            downloads: {
                x64: UNIPORT_RELEASE.updaterUrls.x64,
                x86: UNIPORT_RELEASE.updaterUrls.x86,
                android: UNIPORT_RELEASE.updaterUrls.android,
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

