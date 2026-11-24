import { NextResponse } from "next/server";

export async function GET() {
    const portalBase = process.env.NEXTAUTH_URL || "https://schmgtportal.app";
    return NextResponse.json({
        version: "2.0.3",
        releaseNotes: "Release v2.0.3: High-speed CBP & CBE practical submissions with direct cloud storage uploads (no duplicate Base64 payloads), automatic slide image optimization, and faster lab sync reliability.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgtportal-cbt-setup-x64-2.0.3.exe`,
            x86: `${portalBase}/downloads/schmgtportal-cbt-setup-x86-2.0.3.exe`,
            android: `${portalBase}/downloads/schmgtportal-cbt-android-2.0.3.apk`,
        }
    });
}
