import type { ReactNode } from "react";

export interface PortalHeroHeaderProps {
    badge?: ReactNode;
    badgeIcon?: ReactNode;
    extraBadges?: ReactNode;
    topRight?: ReactNode;
    avatarSlot?: ReactNode;
    title: ReactNode;
    subtitle?: ReactNode;
    metaPills?: ReactNode;
    actions?: ReactNode;
    children?: ReactNode;
    className?: string;
}

/**
 * Unified Left-to-Right Dashboard & Section Hero Header for UniPort.
 * Replaces squeezed side-by-side title+button splits with three crisp horizontal tiers:
 * 1) Context Badge & Status Strip (Left -> Right)
 * 2) Unconstrained Full-Width Title & Subtitle (optional avatar on left)
 * 3) Command Rail: Metadata Cadence Chips (Left) + CTA Actions (Right or Left-to-Right)
 */
export function PortalHeroHeader({
    badge,
    badgeIcon,
    extraBadges,
    topRight,
    avatarSlot,
    title,
    subtitle,
    metaPills,
    actions,
    children,
    className = "",
}: PortalHeroHeaderProps) {
    const hasTopStrip = Boolean(badge || extraBadges || topRight);
    const hasCommandRail = Boolean(metaPills || actions);

    return (
        <div
            className={`relative overflow-hidden rounded-3xl bg-white dark:bg-[#0b1224] shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 ring-offset-white dark:border-slate-700 dark:ring-0 dark:ring-offset-0 space-y-5 ${className}`}
        >
            {/* Tier 1: Left-to-Right Role Badge & Status Strip */}
            {hasTopStrip && (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {badge && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 dark:bg-sky-500/15 text-primary dark:text-sky-300 border border-primary/20 dark:border-sky-400/30 text-[11px] font-bold uppercase tracking-wider">
                                {badgeIcon}
                                <span>{badge}</span>
                            </span>
                        )}
                        {extraBadges}
                    </div>
                    {topRight && (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {topRight}
                        </div>
                    )}
                </div>
            )}

            {/* Tier 2: Full-Width Identity & Subtitle (Left-to-Right, unconstrained horizontal flow) */}
            <div className={avatarSlot ? "flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5" : "space-y-1.5"}>
                {avatarSlot && <div className="shrink-0">{avatarSlot}</div>}
                <div className="space-y-1.5 min-w-0 flex-1">
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900 dark:text-white leading-tight">
                        {title}
                    </h1>
                    {subtitle && (
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium leading-relaxed max-w-4xl">
                            {subtitle}
                        </p>
                    )}
                </div>
            </div>

            {/* Tier 3: Unified Left-to-Right Command Rail (Metadata Chips + Primary Actions) */}
            {hasCommandRail && (
                <div
                    className={`pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-col lg:flex-row lg:items-center gap-3 ${
                        metaPills && actions ? "lg:justify-between" : "justify-start"
                    }`}
                >
                    {metaPills && (
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200">
                            {metaPills}
                        </div>
                    )}
                    {actions && (
                        <div
                            className={`flex flex-wrap items-center gap-2.5 shrink-0 ${
                                metaPills ? "lg:justify-end" : ""
                            }`}
                        >
                            {actions}
                        </div>
                    )}
                </div>
            )}

            {children && (
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800/80">
                    {children}
                </div>
            )}
        </div>
    );
}

