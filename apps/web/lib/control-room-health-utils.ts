import { extractStoredAssetIdFromUrl } from "@/lib/private-asset-urls";

export type ProbeStatus = "HEALTHY" | "WARNING" | "CRITICAL" | "UNCONFIGURED";

export function worstProbeStatus(statuses: ProbeStatus[]): ProbeStatus {
    if (statuses.includes("CRITICAL")) return "CRITICAL";
    if (statuses.includes("WARNING")) return "WARNING";
    if (statuses.every((s) => s === "HEALTHY")) return "HEALTHY";
    return "WARNING";
}

export function extractAssetIdsFromTextOrUrl(raw: string | null | undefined, out: Set<string>) {
    if (!raw || typeof raw !== "string") return;
    const direct = extractStoredAssetIdFromUrl(raw);
    if (direct?.id) out.add(direct.id);
    const regex = /\/api\/assets\/(?:files|logos)\/([a-zA-Z0-9_-]+)/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(raw)) !== null) {
        if (m[1]) out.add(m[1]);
    }
}

