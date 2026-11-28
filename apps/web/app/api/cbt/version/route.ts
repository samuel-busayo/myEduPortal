import { NextResponse } from "next/server";

export async function GET() {
    const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
        .replace(/^https?:\/\//i, "")
        .replace(/schmgtportal\.app/gi, "schmgtportal.com")
        .replace(/\/+$/, "");
    const portalBase = `https://${rootDomain}`;

    return NextResponse.json(
        {
            version: "2.0.5",
            releaseNotes:
                "Release v2.0.5: Adds exam PIN/password reveal toggle, upgrades question number navigator to wrap responsively without horizontal scrolling, and polishes Desktop & Android builds.",
            pubDate: new Date().toISOString(),
            downloads: {
                x64: `${portalBase}/downloads/schmgtportal-cbt-setup-x64-2.0.5.exe`,
                x86: `${portalBase}/downloads/schmgtportal-cbt-setup-x86-2.0.5.exe`,
                android: `${portalBase}/downloads/schmgtportal-cbt-android-2.0.5.apk`,
            },
        },
        {
            headers: {
                "Access-Control-Allow-Origin": "*",
            },
        }
    );
}
