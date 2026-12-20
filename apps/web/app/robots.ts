import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { buildRobotsConfig } from "@/lib/robots-rules";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
    const hdrs = await headers();
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
    return buildRobotsConfig(host);
}

