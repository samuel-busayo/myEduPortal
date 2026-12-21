"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Global top navigation progress bar.
 * - Fires immediately on internal navigation clicks
 * - Smoothly progresses toward 80%
 * - Completes when route or searchParams changes
 * - Has a 3.5s safety timeout to auto-dismiss if route does not change or navigation is delayed
 */
export function TopProgressBar() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [width, setWidth] = useState(0);
    const [visible, setVisible] = useState(false);
    const [showSpinnerPill, setShowSpinnerPill] = useState(false);
    
    const timers = useRef<NodeJS.Timeout[]>([]);
    const prevUrlRef = useRef<string>("");

    const clearAllTimers = () => {
        timers.current.forEach((t) => clearTimeout(t));
        timers.current = [];
    };

    const startProgress = () => {
        clearAllTimers();
        setVisible(true);
        setShowSpinnerPill(false);
        setWidth(25);

        // Gradually progress & surface subtle circular spinner if SSR takes >160ms
        timers.current.push(setTimeout(() => {
            setShowSpinnerPill(true);
            setWidth(55);
        }, 160));
        timers.current.push(setTimeout(() => setWidth(80), 450));

        // Safety fallback: auto-complete and dismiss after 4 seconds if transition stalls
        timers.current.push(setTimeout(() => {
            setWidth(100);
            setShowSpinnerPill(false);
            timers.current.push(setTimeout(() => {
                setVisible(false);
                setWidth(0);
            }, 300));
        }, 4000));
    };

    const completeProgress = () => {
        clearAllTimers();
        setShowSpinnerPill(false);
        setWidth(100);
        timers.current.push(setTimeout(() => {
            setVisible(false);
            setWidth(0);
        }, 300));
    };

    // Detect navigation completion whenever pathname or searchParams change
    useEffect(() => {
        const currentUrl = pathname + (searchParams?.toString() ? `?${searchParams.toString()}` : "");
        if (prevUrlRef.current && prevUrlRef.current !== currentUrl) {
            completeProgress();
        }
        prevUrlRef.current = currentUrl;
    }, [pathname, searchParams]);

    // Listen for link clicks to start the bar immediately
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
                return;
            }

            const target = e.target as HTMLElement;
            const anchor = target.closest("a");
            if (
                !anchor ||
                !anchor.href ||
                anchor.href.startsWith("#") ||
                anchor.href.startsWith("javascript:") ||
                anchor.href.startsWith("mailto:") ||
                anchor.href.startsWith("tel:") ||
                anchor.target === "_blank" ||
                anchor.hasAttribute("download")
            ) {
                return;
            }

            try {
                const targetUrl = new URL(anchor.href, window.location.href);
                if (targetUrl.origin !== window.location.origin) return;

                const currentFull = window.location.pathname + window.location.search;
                const targetFull = targetUrl.pathname + targetUrl.search;

                // Only start progress if navigating to a different URL
                if (currentFull !== targetFull) {
                    startProgress();
                }
            } catch {
                // Ignore URL parsing errors
            }
        };

        document.addEventListener("click", handleClick, { capture: true });
        return () => {
            document.removeEventListener("click", handleClick, { capture: true });
            clearAllTimers();
        };
    }, []);

    if (!visible) return null;

    return (
        <>
            <div
                className="fixed top-0 left-0 z-[9999] h-[3px] bg-primary shadow-[0_0_8px_rgba(var(--primary),0.6)] pointer-events-none transition-all duration-300 ease-out"
                style={{ width: `${width}%` }}
            />
            {showSpinnerPill && (
                <div
                    role="status"
                    aria-live="polite"
                    className="fixed top-3 left-1/2 -translate-x-1/2 z-[9998] pointer-events-none inline-flex items-center gap-2 rounded-full border border-slate-200/90 bg-white/95 backdrop-blur-md px-3.5 py-1.5 shadow-lg shadow-slate-900/10 text-xs font-bold text-slate-700 animate-in fade-in zoom-in-95 duration-150"
                >
                    <span
                        className="h-3.5 w-3.5 rounded-full border-2 border-primary/25 border-t-primary animate-spin"
                        aria-hidden="true"
                    />
                    <span>Loading page...</span>
                </div>
            )}
        </>
    );
}
