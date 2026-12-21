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
            releaseNotes: `Release v${UNIPORT_RELEASE.version}: ${UNIPORT_RELEASE.changelog.join("; ")}.`,
            changelog: UNIPORT_RELEASE.changelog,
            pubDate: new Date().toISOString(),
            downloads: {
                x64: UNIPORT_RELEASE.updaterUrls.x64,
                x86: UNIPORT_RELEASE.updaterUrls.x86,
                android: UNIPORT_RELEASE.updaterUrls.android,
                checksums: UNIPORT_RELEASE.downloads.checksums,
                certificate: UNIPORT_RELEASE.downloads.certificate,
            },
            checksums: UNIPORT_RELEASE.checksums,
            sizes: UNIPORT_RELEASE.sizes,
        },
        {
            headers: {
                ...PORTAL_CORS_HEADERS,
                "Cache-Control": "no-store, no-cache, must-revalidate",
            },
        }
    );
}
