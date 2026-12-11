import { useEffect, useState } from "react";
import { reapplyThemeColorsForCurrentMode } from "./themeColors";

export type AppThemeMode = "light" | "neon-dark";

const THEME_STORAGE_KEY = "uniport_theme_mode_v1";
const THEME_EVENT = "uniport:theme-changed";

export function normalizeThemeMode(raw?: string | null): AppThemeMode | null {
    if (raw === "light") return "light";
    if (raw === "neon-dark" || raw === "dark" || raw === "neon") return "neon-dark";
    return null;
}

export function readSavedThemeMode(): AppThemeMode {
    if (typeof window === "undefined") return "light";
    try {
        const stored = normalizeThemeMode(localStorage.getItem(THEME_STORAGE_KEY));
        if (stored) return stored;
        return window.matchMedia?.("(prefers-color-scheme: dark)")?.matches
            ? "neon-dark"
            : "light";
    } catch {
        return "light";
    }
}

export function applyThemeMode(mode: AppThemeMode): void {
    if (typeof document === "undefined") return;
    const resolved = normalizeThemeMode(mode) || "light";
    const isNeonDark = resolved === "neon-dark";
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.classList.toggle("dark", isNeonDark);
    root.classList.toggle("neon", isNeonDark);
    reapplyThemeColorsForCurrentMode();
    try {
        localStorage.setItem(THEME_STORAGE_KEY, resolved);
    } catch {
        // Ignore storage error
    }
}

export function setGlobalThemeMode(mode: AppThemeMode): void {
    const resolved = normalizeThemeMode(mode) || "light";
    applyThemeMode(resolved);
    if (typeof window !== "undefined") {
        window.dispatchEvent(
            new CustomEvent<AppThemeMode>(THEME_EVENT, { detail: resolved })
        );
    }
}

export function usePortalTheme() {
    const [theme, setThemeState] = useState<AppThemeMode>(() => readSavedThemeMode());

    useEffect(() => {
        applyThemeMode(theme);
    }, [theme]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const handler = (e: Event) => {
            const custom = e as CustomEvent<AppThemeMode>;
            const next = normalizeThemeMode(custom.detail);
            if (next) {
                setThemeState(next);
            }
        };
        window.addEventListener(THEME_EVENT, handler);
        return () => window.removeEventListener(THEME_EVENT, handler);
    }, []);

    const setTheme = (next: AppThemeMode) => {
        const resolved = normalizeThemeMode(next) || "light";
        setThemeState(resolved);
        setGlobalThemeMode(resolved);
    };

    const toggleTheme = () => {
        setTheme(theme === "light" ? "neon-dark" : "light");
    };

    return { theme, setTheme, toggleTheme };
}
