import { NextResponse } from "next/server";

export async function GET() {
    const portalBase = process.env.NEXTAUTH_URL || "https://schmgtportal.app";
    return NextResponse.json({
        version: "2.0.0",
        releaseNotes: "Release v2.0.0: Multi-campus support. Students of multi-campus institutions now select their campus at sign-in, so identical admission numbers across campuses no longer collide. Includes all v1.3.x anti-cheat, practical submission and auto-update improvements.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgtportal-cbt-setup-x64-2.0.0.exe`,
            x86: `${portalBase}/downloads/schmgtportal-cbt-setup-x86-2.0.0.exe`,
            android: `${portalBase}/downloads/schmgtportal-cbt-android-2.0.0.apk`,
        }
    });
}
