import { CloudOff, RefreshCw } from "lucide-react";
import { useRegisterLoadingIndicator } from "../../lib/loadingTracker";

export type SectionSkeletonVariant =
    | "overview"
    | "directory"
    | "cards"
    | "matrix"
    | "analytics"
    | "detail";

interface SectionSkeletonProps {
    variant?: SectionSkeletonVariant;
    label?: string;
}

export function CircularLoadingSpinner({
    label = "Loading...",
    compact = false,
}: {
    label?: string;
    compact?: boolean;
}) {
    useRegisterLoadingIndicator(!compact, label);

    if (compact) {
        return (
            <div
                role="status"
                aria-live="polite"
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0b1224] px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-sm"
            >
                <span
                    className="h-3.5 w-3.5 rounded-full border-2 border-primary/25 dark:border-sky-400/25 border-t-primary dark:border-t-sky-400 animate-spin shrink-0"
                    aria-hidden="true"
                />
                <span>{label}</span>
            </div>
        );
    }

    return (
        <div
            role="status"
            aria-live="polite"
            className="flex flex-col items-center justify-center py-10 px-4 gap-3 text-center"
        >
            <div className="relative h-12 w-12 flex items-center justify-center">
                <span
                    className="absolute inset-0 rounded-full border-4 border-primary/20 dark:border-sky-400/20 border-t-primary dark:border-t-sky-400 animate-spin"
                    aria-hidden="true"
                />
                <span className="h-2.5 w-2.5 rounded-full bg-primary/40 dark:bg-sky-400/50 animate-pulse" />
            </div>
            <p className="text-xs font-bold tracking-wide text-slate-600 dark:text-slate-300">
                {label}
            </p>
        </div>
    );
}

function ShimmerBar({ className }: { className: string }) {
    return (
        <div
            className={`animate-pulse rounded-lg bg-slate-200/85 dark:bg-slate-800/85 ${className}`}
        />
    );
}

/**
 * Branded cold-load circular loader + skeleton placeholder matching Web Portal (`(portal)/loading.tsx`).
 * Registers with UniPortTopProgressBar automatically; cached revisits skip this completely and render in 0ms.
 */
export function SectionSkeleton({ variant = "directory", label }: SectionSkeletonProps) {
    const resolvedLabel = label ? `${label}...` : "Loading workspace...";
    useRegisterLoadingIndicator(true, resolvedLabel);

    return (
        <div className="space-y-4 sm:space-y-5" aria-busy="true" aria-label={label || "Loading section"}>
            {/* Branded Circular Spinner Pill matching Web Portal `(portal)/loading.tsx` */}
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0b1224] px-4 py-3 shadow-sm">
                <div className="flex items-center gap-3 min-w-0">
                    <span
                        className="h-5 w-5 rounded-full border-[2.5px] border-primary/20 dark:border-sky-400/20 border-t-primary dark:border-t-sky-400 animate-spin shrink-0"
                        aria-hidden="true"
                    />
                    <span className="text-xs font-bold tracking-wide text-slate-700 dark:text-slate-200 truncate">
                        {resolvedLabel}
                    </span>
                </div>
                <span className="h-2.5 w-16 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse shrink-0" />
            </div>

            {/* Hero Header Skeleton */}
            <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 sm:p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-2.5 flex-1">
                        <ShimmerBar className="h-5 w-28 rounded-full" />
                        <ShimmerBar className="h-7 w-64 max-w-full" />
                        <ShimmerBar className="h-4 w-80 max-w-full" />
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        <ShimmerBar className="h-10 w-28 rounded-xl" />
                        <ShimmerBar className="h-10 w-24 rounded-xl" />
                    </div>
                </div>
            </div>

            {variant === "overview" && (
                <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                        {[0, 1, 2, 3].map((idx) => (
                            <div
                                key={idx}
                                className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 space-y-3"
                            >
                                <div className="flex items-center justify-between">
                                    <ShimmerBar className="h-3.5 w-20" />
                                    <ShimmerBar className="h-8 w-8 rounded-xl" />
                                </div>
                                <ShimmerBar className="h-7 w-16" />
                                <ShimmerBar className="h-3 w-28" />
                            </div>
                        ))}
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="lg:col-span-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3">
                            <ShimmerBar className="h-5 w-44" />
                            {[0, 1, 2, 3].map((row) => (
                                <div key={row} className="flex items-center gap-3 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                                    <ShimmerBar className="h-10 w-10 rounded-xl shrink-0" />
                                    <div className="space-y-1.5 flex-1">
                                        <ShimmerBar className="h-4 w-48 max-w-full" />
                                        <ShimmerBar className="h-3 w-32 max-w-full" />
                                    </div>
                                    <ShimmerBar className="h-7 w-16 rounded-lg shrink-0" />
                                </div>
                            ))}
                        </div>
                        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3">
                            <ShimmerBar className="h-5 w-36" />
                            {[0, 1, 2].map((card) => (
                                <ShimmerBar key={card} className="h-16 w-full rounded-xl" />
                            ))}
                        </div>
                    </div>
                </>
            )}

            {variant === "directory" && (
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 sm:p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <ShimmerBar className="h-10 w-72 max-w-full rounded-xl" />
                        <div className="flex items-center gap-2">
                            <ShimmerBar className="h-10 w-28 rounded-xl" />
                            <ShimmerBar className="h-10 w-28 rounded-xl" />
                        </div>
                    </div>
                    <div className="space-y-2.5 pt-1">
                        {[0, 1, 2, 3, 4, 5].map((row) => (
                            <div
                                key={row}
                                className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 dark:border-slate-800 p-3"
                            >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <ShimmerBar className="h-10 w-10 rounded-full shrink-0" />
                                    <div className="space-y-1.5 flex-1 min-w-0">
                                        <ShimmerBar className="h-4 w-44 max-w-full" />
                                        <ShimmerBar className="h-3 w-28 max-w-full" />
                                    </div>
                                </div>
                                <ShimmerBar className="h-6 w-20 rounded-full hidden sm:block" />
                                <ShimmerBar className="h-8 w-20 rounded-lg shrink-0" />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {variant === "cards" && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[0, 1, 2, 3, 4, 5].map((card) => (
                        <div
                            key={card}
                            className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3"
                        >
                            <div className="flex items-center justify-between">
                                <ShimmerBar className="h-5 w-20 rounded-full" />
                                <ShimmerBar className="h-5 w-16 rounded-full" />
                            </div>
                            <ShimmerBar className="h-5 w-4/5" />
                            <ShimmerBar className="h-3.5 w-3/5" />
                            <div className="pt-2 flex items-center justify-between gap-2">
                                <ShimmerBar className="h-9 flex-1 rounded-xl" />
                                <ShimmerBar className="h-9 w-24 rounded-xl" />
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {variant === "matrix" && (
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 sm:p-5 space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[0, 1, 2, 3].map((f) => (
                            <ShimmerBar key={f} className="h-10 w-full rounded-xl" />
                        ))}
                    </div>
                    <div className="space-y-2">
                        {[0, 1, 2, 3, 4, 5].map((r) => (
                            <div key={r} className="grid grid-cols-6 gap-2">
                                <ShimmerBar className="col-span-2 h-9" />
                                <ShimmerBar className="h-9" />
                                <ShimmerBar className="h-9" />
                                <ShimmerBar className="h-9" />
                                <ShimmerBar className="h-9" />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {variant === "analytics" && (
                <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {[0, 1, 2, 3].map((k) => (
                            <ShimmerBar key={k} className="h-24 w-full rounded-2xl" />
                        ))}
                    </div>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        <ShimmerBar className="h-64 w-full rounded-2xl" />
                        <ShimmerBar className="h-64 w-full rounded-2xl" />
                    </div>
                </>
            )}

            {variant === "detail" && (
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-4">
                    <div className="flex items-center gap-4">
                        <ShimmerBar className="h-16 w-16 rounded-2xl shrink-0" />
                        <div className="space-y-2 flex-1">
                            <ShimmerBar className="h-5 w-52 max-w-full" />
                            <ShimmerBar className="h-4 w-36 max-w-full" />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                        {[0, 1, 2, 3, 4, 5].map((f) => (
                            <ShimmerBar key={f} className="h-12 w-full rounded-xl" />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}

interface OfflineColdNoticeProps {
    title?: string;
    message?: string;
    onRetry?: () => void;
    isOnline?: boolean;
}

export function OfflineColdNotice({
    title = "Not Downloaded for Offline Use Yet",
    message = "Connect briefly once to sync this section to your device database. After the first sync, it will open instantaneously even without internet.",
    onRetry,
    isOnline = false,
}: OfflineColdNoticeProps) {
    return (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 p-6 sm:p-8 text-center max-w-xl mx-auto my-6 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto">
                <CloudOff className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{message}</p>
            {onRetry && (
                <button
                    type="button"
                    onClick={onRetry}
                    disabled={!isOnline}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:opacity-95 disabled:opacity-50 transition"
                >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {isOnline ? "Download Section Now" : "Waiting for Internet..."}
                </button>
            )}
        </div>
    );
}

