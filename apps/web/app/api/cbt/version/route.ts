import { NextResponse } from "next/server";

export async function GET() {
    const portalBase = process.env.NEXTAUTH_URL || "https://schmgtportal.app";
    return NextResponse.json({
        version: "2.0.2",
        releaseNotes: "Release v2.0.2: Added manual Check for Updates button & interactive installer prompt, plus native Windows & Android system notifications when the CBT app is minimized.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgtportal-cbt-setup-x64-2.0.2.exe`,
            x86: `${portalBase}/downloads/schmgtportal-cbt-setup-x86-2.0.2.exe`,
            android: `${portalBase}/downloads/schmgtportal-cbt-android-2.0.2.apk`,
        }
    });
}
