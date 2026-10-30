import { NextResponse } from "next/server";

export async function GET() {
    const portalBase = process.env.NEXTAUTH_URL || "https://schmgtportal.app";
    return NextResponse.json({
        version: "1.3.3",
        releaseNotes: "Release v1.3.3: Resolves practical task file submission enforcement per task, cross-platform Android and Desktop auto-update engine, anti-cheat kiosk optimizations, and unpublished assessment filtering.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgtportal-cbt-setup-x64-1.3.3.exe`,
            x86: `${portalBase}/downloads/schmgtportal-cbt-setup-x86-1.3.3.exe`,
            android: `${portalBase}/downloads/schmgtportal-cbt-android-1.3.3.apk`,
        }
    });
}
