import type { MetadataRoute } from "next";
import {
    extractHostSubdomain,
    isControlRoomHost,
    isRootHost,
    normalizeHostHeader,
} from "./control-room-host";

export function buildRobotsConfig(rawHost?: string | null): MetadataRoute.Robots {
    const hostname = normalizeHostHeader(rawHost);
    const baseDomain = (
        process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com"
    )
        .split(":")[0]
        ?.trim() || "schmgtportal.com";
    const rootOrigin = `https://${baseDomain}`;

    if (isControlRoomHost(hostname)) {
        return {
            rules: [{ userAgent: "*", disallow: "/" }],
        };
    }

    if (isRootHost(hostname) || !hostname) {
        return {
            rules: [
                {
                    userAgent: "Google-adstxt",
                    allow: ["/ads.txt"],
                },
                {
                    userAgent: "Mediapartners-Google",
                    allow: ["/", "/uniport", "/ads.txt"],
                },
                {
                    userAgent: "*",
                    allow: [
                        "/",
                        "/uniport",
                        "/register",
                        "/privacy",
                        "/terms",
                        "/dpa",
                        "/cookies",
                        "/security",
                        "/ads.txt",
                        "/opengraph-image",
                        "/twitter-image",
                    ],
                    disallow: [
                        "/api/",
                        "/admin/",
                        "/director/",
                        "/teacher/",
                        "/class/",
                        "/student/",
                        "/parent/",
                        "/control-room/",
                        "/super/",
                    ],
                },
            ],
            sitemap: [
                `${rootOrigin}/sitemap.xml`,
                `${rootOrigin}/sitemap-main.xml`,
                `https://demo.${baseDomain}/sitemap-demo.xml`,
            ],
        };
    }

    const subdomain = extractHostSubdomain(hostname);
    if (subdomain === "demo") {
        return {
            rules: [
                {
                    userAgent: "*",
                    allow: ["/", "/login", "/cbt-app"],
                    disallow: ["/api/", "/admin/", "/director/", "/teacher/", "/class/", "/student/", "/parent/"],
                },
            ],
            sitemap: `https://demo.${baseDomain}/sitemap-demo.xml`,
        };
    }

    return {
        rules: [{ userAgent: "*", disallow: "/" }],
    };
}

