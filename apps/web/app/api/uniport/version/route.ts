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
        version: "0.0.1",
        appName: "SchMgt UniPort",
        releaseNotes:
            "Release v0.0.1: Unified School Portal & Offline Exam Room across Windows and Android for Directors, Admins, Teachers, Class Teachers, Parents, and Students — with offline-first sync for staff and seamless Student Portal ↔ Exam Room bridge.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgt-uniport-setup-x64-0.0.1.exe`,
            x86: `${portalBase}/downloads/schmgt-uniport-setup-x86-0.0.1.exe`,
            android: `${portalBase}/downloads/schmgt-uniport-android-0.0.1.apk`,
        },
    });
}

