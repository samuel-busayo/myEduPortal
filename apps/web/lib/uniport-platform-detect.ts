export type UniPortVisitorPlatform = "x64" | "x86" | "android" | "other";

export interface VisitorPlatformHint {
    platform?: string;
    architecture?: string;
    bitness?: string;
    mobile?: boolean;
}

export const RECOMMENDED_PLATFORM_LABEL: Record<UniPortVisitorPlatform, string> = {
    x64: "Windows 10 / 11 (64-bit Recommended)",
    x86: "Windows Legacy PCs (32-bit x86)",
    android: "Android Phones & Tablets (.apk)",
    other: "Windows 10/11 (64-bit Default) or Android",
};

/**
 * Pure visitor OS/architecture detector for UniPort installer recommendations.
 * Never throws; defaults unknown desktop browsers safely without failing SSR.
 */
export function detectVisitorPlatform(
    userAgent: string,
    platformHint?: VisitorPlatformHint
): UniPortVisitorPlatform {
    const ua = (userAgent || "").trim();
    const hintPlatform = (platformHint?.platform || "").trim().toLowerCase();
    const hintArch = (platformHint?.architecture || "").trim().toLowerCase();
    const hintBitness = (platformHint?.bitness || "").trim();

    if (/android/i.test(ua) || hintPlatform === "android") {
        return "android";
    }

    const isWindows =
        /windows|win32|win64|wow64/i.test(ua) ||
        hintPlatform === "windows" ||
        hintPlatform.startsWith("win");

    if (isWindows) {
        if (
            hintBitness === "64" ||
            /win64|wow64|x64|x86_64|amd64/i.test(ua)
        ) {
            return "x64";
        }

        if (
            hintBitness === "32" ||
            (/i386|i686|win32/i.test(ua) && !/win64|wow64|x64|x86_64/i.test(ua))
        ) {
            return "x86";
        }

        return "x64";
    }

    if (hintArch === "x86" && hintBitness === "32") {
        return "x86";
    }

    return "other";
}

