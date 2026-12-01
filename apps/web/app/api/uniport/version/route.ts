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
        version: "0.0.3",
        appName: "SchMgt UniPort",
        releaseNotes:
            "Release v0.0.3: Complete Web Portal feature parity across all 6 roles (Director, Admin, Class Teacher, Subject Teacher, Parent & Student), retractable desktop sidebar & mobile drawer menu (with Profile, Theme Toggle & Check Updates), and universal in-app E-Note preview + direct device downloads.",
        pubDate: new Date().toISOString(),
        downloads: {
            x64: `${portalBase}/downloads/schmgt-uniport-setup-x64-0.0.3.exe`,
            x86: `${portalBase}/downloads/schmgt-uniport-setup-x86-0.0.3.exe`,
            android: `${portalBase}/downloads/schmgt-uniport-android-0.0.3.apk`,
        },
    });
}

