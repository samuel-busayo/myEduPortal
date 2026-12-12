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
                "Release v0.0.7: Strict assessment start-date scheduling enforcement (Scheduled vs Active Now live gating across UniPort, Web Portal & CBT Exam Room), CBP & CBE assessment creation/authoring fixes with teacher subject scoping and visible error alerts, sequential A/B/C/D option lettering, and Bulk Reset support.",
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

