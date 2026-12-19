import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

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
    /** Optional explicit school hex color for custom border + ring outline styling */
    themeColor?: string;
    className?: string;
}

/**
 * Unified Left-to-Right Dashboard & Section Hero Header for Web Portal.
 * Eliminates half-width squeezed headlines and floating button columns in favor of:
 * 1) Context Badge & Status Strip (Left -> Right)
 * 2) Unconstrained Full-Width Headline & Subtitle (optional avatar on left)
 * 3) Bottom Command Rail: Context/Metadata Pills (Left) + CTA Actions (Right or Left-to-Right)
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
    themeColor,
    className,
}: PortalHeroHeaderProps) {
    const hasTopStrip = Boolean(badge || extraBadges || topRight);
    const hasCommandRail = Boolean(metaPills || actions);

    const customStyle: CSSProperties | undefined = themeColor
        ? {
              border: `2px solid ${themeColor}`,
              outline: `2px solid ${themeColor}33`,
              outlineOffset: "2px",
          }
        : undefined;

    return (
        <div
            className={cn(
                "relative overflow-hidden rounded-3xl bg-white shadow-sm p-5 sm:p-7 space-y-5",
                !themeColor && "border-2 border-primary ring-2 ring-primary/15 ring-offset-2",
                className
            )}
            style={customStyle}
        >
            {/* Tier 1: Left-to-Right Role Badge & Status Strip */}
            {hasTopStrip && (
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {badge && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 text-[11px] font-bold uppercase tracking-wider">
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

            {/* Tier 2: Full-Width Identity & Subtitle (Left-to-Right, unconstrained width) */}
            <div className={avatarSlot ? "flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5" : "space-y-1.5"}>
                {avatarSlot && <div className="shrink-0">{avatarSlot}</div>}
                <div className="space-y-1.5 min-w-0 flex-1">
                    <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 leading-tight">
                        {title}
                    </h1>
                    {subtitle && (
                        <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-4xl">
                            {subtitle}
                        </p>
                    )}
                </div>
            </div>

            {/* Tier 3: Unified Left-to-Right Command Rail */}
            {hasCommandRail && (
                <div
                    className={cn(
                        "pt-4 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center gap-3",
                        metaPills && actions ? "lg:justify-between" : "justify-start"
                    )}
                >
                    {metaPills && (
                        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-700">
                            {metaPills}
                        </div>
                    )}
                    {actions && (
                        <div
                            className={cn(
                                "flex flex-wrap items-center gap-2.5 shrink-0",
                                metaPills && "lg:justify-end"
                            )}
                        >
                            {actions}
                        </div>
                    )}
                </div>
            )}

            {children && (
                <div className="pt-4 border-t border-slate-100">
                    {children}
                </div>
            )}
        </div>
    );
}

