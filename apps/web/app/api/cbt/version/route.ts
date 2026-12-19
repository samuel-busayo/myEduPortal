import { NextResponse } from "next/server";
import { CBT_RELEASE } from "@/lib/cbt-releases";

export const dynamic = "force-dynamic";

export async function GET() {
    const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
        .replace(/^https?:\/\//i, "")
        .replace(/schmgtportal\.app/gi, "schmgtportal.com")
        .replace(/\/+$/, "");
    const portalBase = `https://${rootDomain}`;

    return NextResponse.json(
        {
            version: CBT_RELEASE.version,
            appName: "SchMgtPortal CBT",
            isFinalStandaloneRelease: CBT_RELEASE.isFinalStandaloneRelease,
            recommendedApp: CBT_RELEASE.recommendedApp,
            releaseNotes: `Final Standalone Release v${CBT_RELEASE.version}: ${CBT_RELEASE.changelog.join("; ")}.`,
            changelog: CBT_RELEASE.changelog,
            pubDate: new Date().toISOString(),
            downloads: {
                x64: `${portalBase}${CBT_RELEASE.downloads.x64Exe}`,
                x64Msi: `${portalBase}${CBT_RELEASE.downloads.x64Msi}`,
                x86: `${portalBase}${CBT_RELEASE.downloads.x86Exe}`,
                x86Msi: `${portalBase}${CBT_RELEASE.downloads.x86Msi}`,
                android: `${portalBase}${CBT_RELEASE.downloads.android}`,
                checksums: `${portalBase}${CBT_RELEASE.downloads.checksums}`,
                certificate: `${portalBase}${CBT_RELEASE.downloads.certificate}`,
            },
            checksums: {
                x64: CBT_RELEASE.checksums.x64Exe,
                x64Msi: CBT_RELEASE.checksums.x64Msi,
                x86: CBT_RELEASE.checksums.x86Exe,
                x86Msi: CBT_RELEASE.checksums.x86Msi,
                android: CBT_RELEASE.checksums.android,
            },
        },
        {
            headers: {
                "Access-Control-Allow-Origin": "*",
                "Cache-Control": "no-store, no-cache, must-revalidate",
            },
        }
    );
}
