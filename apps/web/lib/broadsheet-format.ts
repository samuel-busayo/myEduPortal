import type { SchoolBroadsheetBranding } from "@/lib/portal-broadsheet";

export function normalizeHexColor(raw: string | null | undefined, fallback = "#141f52"): string {
    if (!raw || typeof raw !== "string") return fallback;
    const cleaned = raw.trim();
    const match = cleaned.match(/^#?([0-9a-fA-F]{6})$/);
    if (match?.[1]) return `#${match[1].toLowerCase()}`;
    const shortMatch = cleaned.match(/^#?([0-9a-fA-F]{3})$/);
    if (shortMatch?.[1]) {
        const [r, g, b] = shortMatch[1].split("");
        return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
    }
    return fallback;
}

export function hexToRgbTuple(
    raw: string | null | undefined,
    fallback: [number, number, number] = [20, 31, 82]
): [number, number, number] {
    const normalized = normalizeHexColor(raw, "");
    if (!normalized) return fallback;
    const intVal = parseInt(normalized.slice(1), 16);
    if (Number.isNaN(intVal)) return fallback;
    return [(intVal >> 16) & 255, (intVal >> 8) & 255, intVal & 255];
}

export function mixHexWithWhite(
    raw: string | null | undefined,
    whiteRatio = 0.9,
    fallback = "#141f52"
): string {
    const [r, g, b] = hexToRgbTuple(raw, hexToRgbTuple(fallback));
    const clamped = Math.max(0, Math.min(1, whiteRatio));
    const mix = (c: number) => Math.round(c + (255 - c) * clamped);
    return (
        "#" +
        [mix(r), mix(g), mix(b)]
            .map((v) => v.toString(16).padStart(2, "0"))
            .join("")
    );
}

export function mixRgbWithWhite(
    rgb: [number, number, number],
    whiteRatio = 0.9
): [number, number, number] {
    const clamped = Math.max(0, Math.min(1, whiteRatio));
    return [
        Math.round(rgb[0] + (255 - rgb[0]) * clamped),
        Math.round(rgb[1] + (255 - rgb[1]) * clamped),
        Math.round(rgb[2] + (255 - rgb[2]) * clamped),
    ];
}

export function getSchoolMonogram(name: string): string {
    const words = (name || "School")
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 1 || /^[a-zA-Z]$/.test(w));
    if (words.length === 0) return "SC";
    if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase();
    return `${words[0]![0] || ""}${words[1]![0] || ""}`.toUpperCase();
}

export function formatOrdinalRank(n: number): string {
    const mod100 = n % 100;
    const suffixes = ["th", "st", "nd", "rd"];
    return `${n}${suffixes[(mod100 - 20) % 10] || suffixes[mod100] || suffixes[0]}`;
}

/**
 * Generates compact, collision-resistant uppercase subject column codes for dense PDF broadsheets
 * while preserving readable labels for the legend strip.
 */
export function buildCompactSubjectCodes(
    subjects: Array<{ id: string; name: string }>,
    maxLen = 7
): Array<{ id: string; name: string; code: string; isAbbreviated: boolean }> {
    const usedCodes = new Set<string>();

    return subjects.map((sub) => {
        const clean = (sub.name || "").trim();
        const upper = clean.toUpperCase();
        const words = upper.replace(/[^A-Z0-9\s]/g, " ").split(/\s+/).filter(Boolean);

        let candidate = upper.replace(/\s+/g, " ").slice(0, maxLen);
        if (clean.length > maxLen && words.length >= 2) {
            if (words.length >= 3) {
                candidate = words.map((w) => w[0]).join("").slice(0, maxLen);
            } else {
                const firstPart = words[0]!.slice(0, Math.min(3, Math.max(2, maxLen - 3)));
                const secondPart = words[1]!.slice(0, Math.max(2, maxLen - firstPart.length - 1));
                candidate = `${firstPart} ${secondPart}`.slice(0, maxLen);
            }
        }

        if (!candidate) candidate = "SUBJ";

        let uniqueCode = candidate;
        let suffix = 2;
        while (usedCodes.has(uniqueCode)) {
            const num = String(suffix++);
            uniqueCode = `${candidate.slice(0, Math.max(1, maxLen - num.length))}${num}`;
        }
        usedCodes.add(uniqueCode);

        return {
            id: sub.id,
            name: clean,
            code: uniqueCode,
            isAbbreviated: uniqueCode !== upper,
        };
    });
}

export function buildBrandingContactParts(branding?: Partial<SchoolBroadsheetBranding> | null): string[] {
    if (!branding) return [];
    const parts: string[] = [];
    if (branding.address?.trim()) parts.push(branding.address.trim());
    if (branding.telephone?.trim()) parts.push(`Tel: ${branding.telephone.trim()}`);
    if (branding.email?.trim()) parts.push(branding.email.trim());
    return parts;
}

export function isReactPdfRasterImage(src: string | null | undefined): boolean {
    if (!src || typeof src !== "string") return false;
    return /^data:image\/(png|jpe?g);base64,/i.test(src.trim());
}

