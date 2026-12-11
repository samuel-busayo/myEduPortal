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
                "Release v0.0.6: Full School Director Portal parity across Report Card Deep Analysis, Exam & CBT Hub (bulk upload, KaTeX/rich editor, practical script grading), all 5 Campus Analytics views, Campus Administrators, Teachers & Class Teachers, Co-Admin Approvals, Master Broadsheets, and E-Notes Oversight.",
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

