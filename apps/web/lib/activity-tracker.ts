import { prisma } from "@/lib/db";

/**
 * Updates `User.lastLoginAt`, client telemetry (`lastClientPlatform`, `lastClientVersion`),
 * and `School.lastActivityAt` / `SchoolGroup.lastActivityAt` cleanly on auth & sync activity.
 * Swallows errors silently so login/sync latency is never disrupted by telemetry writes.
 */
export async function recordPortalActivity(input: {
    userId?: string | null;
    schoolId?: string | null;
    groupId?: string | null;
    platform?: string | null;
    clientVersion?: string | null;
}): Promise<void> {
    const now = new Date();
    const ops: Array<Promise<unknown>> = [];

    const cleanPlatform = input.platform ? String(input.platform).trim().slice(0, 40) : undefined;
    const cleanVersion = input.clientVersion ? String(input.clientVersion).trim().slice(0, 30) : undefined;

    if (input.userId) {
        ops.push(
            prisma.user.update({
                where: { id: input.userId },
                data: {
                    lastLoginAt: now,
                    ...(cleanPlatform ? { lastClientPlatform: cleanPlatform } : {}),
                    ...(cleanVersion ? { lastClientVersion: cleanVersion } : {}),
                },
            })
        );
    }

    if (input.schoolId) {
        ops.push(
            prisma.school.update({
                where: { id: input.schoolId },
                data: { lastActivityAt: now },
            })
        );
    }

    if (input.groupId) {
        ops.push(
            prisma.schoolGroup.update({
                where: { id: input.groupId },
                data: { lastActivityAt: now },
            })
        );
    }

    if (ops.length > 0) {
        await Promise.allSettled(ops);
    }
}

export function resolveUniPortClientTelemetry(req: Request): {
    platform: string;
    clientVersion: string | null;
} {
    const rawPlatform = (req.headers.get("x-uniport-platform") || "").trim().toUpperCase();
    const rawVersion = (req.headers.get("x-uniport-version") || "").trim() || null;

    if (rawPlatform === "ANDROID" || rawPlatform === "UNIPORT_ANDROID") {
        return { platform: "UNIPORT_ANDROID", clientVersion: rawVersion };
    }
    if (rawPlatform === "WINDOWS" || rawPlatform === "DESKTOP" || rawPlatform === "UNIPORT_WIN") {
        return { platform: "UNIPORT_WIN", clientVersion: rawVersion };
    }
    const ua = req.headers.get("user-agent") || "";
    if (/android/i.test(ua)) {
        return { platform: "UNIPORT_ANDROID", clientVersion: rawVersion };
    }
    return { platform: "UNIPORT_DESKTOP", clientVersion: rawVersion };
}

