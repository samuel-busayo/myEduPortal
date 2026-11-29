import { NextResponse } from "next/server";

export async function GET() {
    const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
        .replace(/^https?:\/\//i, "")
        .replace(/schmgtportal\.app/gi, "schmgtportal.com")
        .replace(/\/+$/, "");
    const portalBase = `https://${rootDomain}`;

    return NextResponse.json(
        {
            version: "2.0.6",
            releaseNotes:
                "Release v2.0.6: Adds seamless in-app auto-updater with live progress (no CMD popup), Save Password / Remember Me for faster student sign-in, and fixes school logo rendering across portal and CBT.",
            pubDate: new Date().toISOString(),
            downloads: {
                x64: `${portalBase}/downloads/schmgtportal-cbt-setup-x64-2.0.6.exe`,
                x86: `${portalBase}/downloads/schmgtportal-cbt-setup-x86-2.0.6.exe`,
                android: `${portalBase}/downloads/schmgtportal-cbt-android-2.0.6.apk`,
            },
        },
        {
            headers: {
                "Access-Control-Allow-Origin": "*",
            },
        }
    );
}
