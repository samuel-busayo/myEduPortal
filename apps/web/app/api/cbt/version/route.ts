import { NextResponse } from "next/server";

export async function GET() {
    const portalBase = process.env.NEXTAUTH_URL || "https://schmgtportal.app";
    return NextResponse.json({
        version: "2.0.1",
        releaseNotes: "Release v2.0.1: Strict assessment window enforcement. Expired assessments are now automatically hidden and locked both online and offline as soon as their closing time elapses, plus multi-campus sign-in and offline sync improvements.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgtportal-cbt-setup-x64-2.0.1.exe`,
            x86: `${portalBase}/downloads/schmgtportal-cbt-setup-x86-2.0.1.exe`,
            android: `${portalBase}/downloads/schmgtportal-cbt-android-2.0.1.apk`,
        }
    });
}
