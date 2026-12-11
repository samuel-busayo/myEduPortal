export const DEFAULT_SCHOOL_PRIMARY = "#141f52";
export const DEFAULT_SCHOOL_SECONDARY = "#FFD633";

export const DARK_MODE_PRIMARY = "#4f46e5";
export const DARK_MODE_SECONDARY = "#38bdf8";
export const DARK_MODE_PRIMARY_RGB = { r: 79, g: 70, b: 229 };
export const DARK_MODE_PRIMARY_ACCENT_RGB = { r: 56, g: 189, b: 248 };
export const DARK_MODE_SECONDARY_RGB = { r: 56, g: 189, b: 248 };

let lastBrandPrimary: string = DEFAULT_SCHOOL_PRIMARY;
let lastBrandSecondary: string = DEFAULT_SCHOOL_SECONDARY;

export function isDarkModeActive(): boolean {
    if (typeof document === "undefined") return false;
    try {
        const root = document.documentElement as any;
        return Boolean(
            root?.classList?.contains?.("dark") ||
                root?.dataset?.theme === "neon-dark"
        );
    } catch {
        return false;
    }
}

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

export function normalizeHexColor(
    raw: string | null | undefined,
    fallback: string
): string {
    const clean = (raw || "").trim();
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(clean)) {
        return clean;
    }
    if (/^#([0-9a-f]{8})$/i.test(clean)) {
        return clean.slice(0, 7);
    }
    return fallback;
}

export function getContrastTextColor(hexColor: string): string {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return "#ffffff";
    const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    return luminance > 0.62 ? "#0f172a" : "#ffffff";
}

export function getDarkSafeAccentRgb(
    hexColor: string,
    fallbackRgb = { r: 108, g: 124, b: 198 }
): { r: number; g: number; b: number } {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return fallbackRgb;
    const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
    if (luminance < 0.45) {
        const lift = luminance < 0.2 ? 0.52 : 0.35;
        return {
            r: Math.min(255, Math.round(rgb.r + (255 - rgb.r) * lift)),
            g: Math.min(255, Math.round(rgb.g + (255 - rgb.g) * lift)),
            b: Math.min(255, Math.round(rgb.b + (255 - rgb.b) * lift)),
        };
    }
    return rgb;
}

export function getDarkSafeAccent(hexColor: string, fallback = "#6c7cc6"): string {
    const rgb = hexToRgb(hexColor);
    if (!rgb) return fallback;
    const safe = getDarkSafeAccentRgb(hexColor);
    return `rgb(${safe.r}, ${safe.g}, ${safe.b})`;
}

export function applySchoolThemeCssVars(
    primary?: string | null,
    secondary?: string | null
): void {
    const p = normalizeHexColor(primary, DEFAULT_SCHOOL_PRIMARY);
    const s = normalizeHexColor(secondary, DEFAULT_SCHOOL_SECONDARY);
    lastBrandPrimary = p;
    lastBrandSecondary = s;

    if (typeof document === "undefined") return;
    const rootStyle = document?.documentElement?.style;
    if (!rootStyle?.setProperty) return;

    // Preserve light-mode branding channels for reference, and disregard school
    // branding colors in Dark Mode for an optimal obsidian + indigo/sky contrast palette.
    if (isDarkModeActive()) {
        rootStyle.setProperty("--primary-color", DARK_MODE_PRIMARY);
        rootStyle.setProperty(
            "--primary-rgb",
            `${DARK_MODE_PRIMARY_RGB.r} ${DARK_MODE_PRIMARY_RGB.g} ${DARK_MODE_PRIMARY_RGB.b}`
        );
        rootStyle.setProperty("--primary-foreground", "#ffffff");
        rootStyle.setProperty(
            "--primary-accent-rgb",
            `${DARK_MODE_PRIMARY_ACCENT_RGB.r} ${DARK_MODE_PRIMARY_ACCENT_RGB.g} ${DARK_MODE_PRIMARY_ACCENT_RGB.b}`
        );
        rootStyle.setProperty("--secondary-color", DARK_MODE_SECONDARY);
        rootStyle.setProperty(
            "--secondary-rgb",
            `${DARK_MODE_SECONDARY_RGB.r} ${DARK_MODE_SECONDARY_RGB.g} ${DARK_MODE_SECONDARY_RGB.b}`
        );
        rootStyle.setProperty("--secondary-foreground", "#090f24");
        return;
    }

    const pRgb = hexToRgb(p) || { r: 20, g: 31, b: 82 };
    const sRgb = hexToRgb(s) || { r: 255, g: 214, b: 51 };
    const darkAccentRgb = getDarkSafeAccentRgb(p);

    rootStyle.setProperty("--primary-color", p);
    rootStyle.setProperty("--primary-rgb", `${pRgb.r} ${pRgb.g} ${pRgb.b}`);
    rootStyle.setProperty("--primary-foreground", getContrastTextColor(p));
    rootStyle.setProperty(
        "--primary-accent-rgb",
        `${darkAccentRgb.r} ${darkAccentRgb.g} ${darkAccentRgb.b}`
    );
    rootStyle.setProperty("--secondary-color", s);
    rootStyle.setProperty("--secondary-rgb", `${sRgb.r} ${sRgb.g} ${sRgb.b}`);
    rootStyle.setProperty("--secondary-foreground", getContrastTextColor(s));
}

export function reapplyThemeColorsForCurrentMode(): void {
    applySchoolThemeCssVars(lastBrandPrimary, lastBrandSecondary);
}

export function resetDefaultSchoolThemeCssVars(): void {
    applySchoolThemeCssVars(DEFAULT_SCHOOL_PRIMARY, DEFAULT_SCHOOL_SECONDARY);
}

