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

/**
 * Serializes a Next.js MetadataRoute.Robots structure into standard RFC 9309 robots.txt text.
 */
export function serializeRobotsTxt(config: MetadataRoute.Robots): string {
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    const lines: string[] = [];

    for (const rule of rules) {
        const agents = Array.isArray(rule.userAgent)
            ? rule.userAgent
            : [rule.userAgent || "*"];
        for (const ua of agents) {
            lines.push(`User-Agent: ${ua}`);
        }
        if (rule.allow) {
            const allows = Array.isArray(rule.allow) ? rule.allow : [rule.allow];
            for (const entry of allows) {
                lines.push(`Allow: ${entry}`);
            }
        }
        if (rule.disallow) {
            const disallows = Array.isArray(rule.disallow)
                ? rule.disallow
                : [rule.disallow];
            for (const entry of disallows) {
                lines.push(`Disallow: ${entry}`);
            }
        }
        if (typeof rule.crawlDelay === "number") {
            lines.push(`Crawl-delay: ${rule.crawlDelay}`);
        }
        lines.push("");
    }

    if (config.host) {
        lines.push(`Host: ${config.host}`);
    }

    if (config.sitemap) {
        const sitemaps = Array.isArray(config.sitemap)
            ? config.sitemap
            : [config.sitemap];
        for (const sm of sitemaps) {
            lines.push(`Sitemap: ${sm}`);
        }
    }

    return `${lines.join("\n").trim()}\n`;
}

