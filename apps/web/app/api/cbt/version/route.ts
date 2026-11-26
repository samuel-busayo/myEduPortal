import { NextResponse } from "next/server";

export async function GET() {
    const portalBase = process.env.NEXTAUTH_URL || "https://schmgtportal.app";
    return NextResponse.json({
        version: "2.0.4",
        releaseNotes: "Release v2.0.4: Fixes missing MCQ options during offline exam sync & web parsing, adds atomic option-integrity verification and serialized lab sync locking, and updates Desktop & Android builds.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgtportal-cbt-setup-x64-2.0.4.exe`,
            x86: `${portalBase}/downloads/schmgtportal-cbt-setup-x86-2.0.4.exe`,
            android: `${portalBase}/downloads/schmgtportal-cbt-android-2.0.4.apk`,
        }
    });
}
