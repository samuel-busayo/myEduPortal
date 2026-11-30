import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";

export async function OPTIONS() {
    return portalOptionsResponse();
}

export async function GET() {
    const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com")
        .replace(/^https?:\/\//i, "")
        .replace(/schmgtportal\.app/gi, "schmgtportal.com")
        .replace(/\/+$/, "");
    const portalBase = `https://${rootDomain}`;

    return portalJson({
        version: "0.0.2",
        appName: "SchMgt UniPort",
        releaseNotes:
            "Release v0.0.2: Native HTTP transport (fixes data loading across Admin, Director, Teacher, Parent & Student portals), fixed Render CBT Exam Room sync & multi-campus headers, and integrated In-App Forgot Password & Password Reset.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgt-uniport-setup-x64-0.0.2.exe`,
            x86: `${portalBase}/downloads/schmgt-uniport-setup-x86-0.0.2.exe`,
            android: `${portalBase}/downloads/schmgt-uniport-android-0.0.2.apk`,
        },
    });
}

