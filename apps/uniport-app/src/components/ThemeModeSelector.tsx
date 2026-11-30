import { Sun, Zap } from "lucide-react";
import { usePortalTheme, type AppThemeMode } from "../lib/theme";

interface ThemeModeSelectorProps {
    compact?: boolean;
}

const OPTIONS: Array<{
    mode: AppThemeMode;
    label: string;
    icon: typeof Sun;
}> = [
    { mode: "light", label: "Light", icon: Sun },
    { mode: "neon-dark", label: "Neon Dark", icon: Zap },
];

export function ThemeModeSelector({ compact = false }: ThemeModeSelectorProps) {
    const { theme, setTheme } = usePortalTheme();

    return (
        <div
            role="group"
            aria-label="Theme mode selector"
            className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-cyan-500/35"
        >
            {OPTIONS.map(({ mode, label, icon: Icon }) => {
                const active = theme === mode;
                const activeClass =
                    mode === "neon-dark"
                        ? "bg-cyan-500 text-slate-950 shadow-[0_0_12px_rgba(34,211,238,0.45)]"
                        : "bg-white text-slate-900 shadow-sm";

                return (
                    <button
                        key={mode}
                        type="button"
                        onClick={() => setTheme(mode)}
                        title={`${label} Mode`}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                                ? activeClass
                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-cyan-300"
                        }`}
                    >
                        <Icon className="w-3.5 h-3.5" />
                        {(!compact || active) && (
                            <span className={compact ? "hidden sm:inline" : ""}>
                                {label}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
