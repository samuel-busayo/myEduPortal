export type UpdateStage =
    | "idle"
    | "downloading"
    | "paused"
    | "cancelled"
    | "verifying"
    | "ready"
    | "installing"
    | "error";

export interface UpdateProgressPayload {
    stage: UpdateStage | string;
    downloadedBytes: number;
    totalBytes: number;
    percent: number;
    speedBytesPerSec?: number;
    etaSeconds?: number;
    filePath?: string;
    message: string;
}

export function compareSemver(a: string, b: string): number {
    const pa = String(a || "")
        .split(".")
        .map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "")
        .split(".")
        .map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const va = pa[i] || 0;
        const vb = pb[i] || 0;
        if (va > vb) return 1;
        if (va < vb) return -1;
    }
    return 0;
}

export function formatByteSize(bytes: number | null | undefined): string {
    const safe = Math.max(0, Number(bytes || 0));
    if (safe >= 1024 * 1024 * 1024) {
        return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    }
    if (safe >= 1024 * 1024) {
        return `${(safe / (1024 * 1024)).toFixed(1)} MB`;
    }
    if (safe >= 1024) {
        return `${Math.round(safe / 1024)} KB`;
    }
    return `${Math.round(safe)} B`;
}

export function formatTransferSpeed(bytesPerSec: number | null | undefined): string {
    const safe = Math.max(0, Number(bytesPerSec || 0));
    if (safe <= 0) return "";
    if (safe >= 1024 * 1024) {
        return `${(safe / (1024 * 1024)).toFixed(2)} MB/s`;
    }
    if (safe >= 1024) {
        return `${Math.round(safe / 1024)} KB/s`;
    }
    return `${Math.round(safe)} B/s`;
}

export function formatEtaDuration(seconds: number | null | undefined): string {
    const safe = Math.max(0, Math.round(Number(seconds || 0)));
    if (safe <= 0) return "";
    if (safe < 60) return `~${safe}s left`;
    const mins = Math.floor(safe / 60);
    const remSecs = safe % 60;
    if (mins < 60) {
        return remSecs > 0 ? `~${mins}m ${remSecs}s left` : `~${mins}m left`;
    }
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return remMins > 0 ? `~${hrs}h ${remMins}m left` : `~${hrs}h left`;
}

export function smoothTransferSpeed(
    prevBps: number,
    instantBps: number,
    alpha = 0.35
): number {
    if (instantBps <= 0) return prevBps;
    if (prevBps <= 0) return Math.round(instantBps);
    return Math.round(prevBps * (1 - alpha) + instantBps * alpha);
}

export function estimateEtaSeconds(
    downloadedBytes: number,
    totalBytes: number,
    speedBytesPerSec: number
): number {
    if (totalBytes <= downloadedBytes || speedBytesPerSec <= 0) return 0;
    return Math.max(1, Math.round((totalBytes - downloadedBytes) / speedBytesPerSec));
}

