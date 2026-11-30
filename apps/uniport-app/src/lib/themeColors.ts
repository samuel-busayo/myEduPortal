export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
    const clean = (hex || "").trim().replace(/^#/, "");
    if (/^[0-9a-f]{3}$/i.test(clean)) {
        const r = parseInt(clean[0] + clean[0], 16);
        const g = parseInt(clean[1] + clean[1], 16);
        const b = parseInt(clean[2] + clean[2], 16);
        return { r, g, b };
    }
    if (/^[0-9a-f]{6}$/i.test(clean)) {
        return {
            r: parseInt(clean.slice(0, 2), 16),
            g: parseInt(clean.slice(2, 4), 16),
            b: parseInt(clean.slice(4, 6), 16),
        };
    }
    return null;
}

export function getContrastTextColor(hexColor: string): string {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return "#ffffff";
    const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    return luminance > 0.62 ? "#0f172a" : "#ffffff";
}

export function getDarkSafeAccent(hexColor: string, fallback = "#60a5fa"): string {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return fallback;
    const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    if (luminance < 0.28) {
        const boost = (v: number) => Math.min(255, Math.round(v + (255 - v) * 0.55));
        return `rgb(${boost(rgb.r)}, ${boost(rgb.g)}, ${boost(rgb.b)})`;
    }
    return hexColor;
}

export function applySchoolThemeCssVars(
    primary?: string | null,
    secondary?: string | null
): void {
    if (typeof document === "undefined") return;
    const p = primary && /^#[0-9a-f]{3,6}$/i.test(primary) ? primary : "#1e3a5f";
    const s = secondary && /^#[0-9a-f]{3,6}$/i.test(secondary) ? secondary : "#c8a84b";
    document.documentElement.style.setProperty("--primary-color", p);
    document.documentElement.style.setProperty("--primary-foreground", getContrastTextColor(p));
    document.documentElement.style.setProperty("--secondary-color", s);
    document.documentElement.style.setProperty("--secondary-foreground", getContrastTextColor(s));
}

