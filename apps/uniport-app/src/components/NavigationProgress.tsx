import { useEffect, useRef, useState } from "react";
import {
    getLoadingTrackerSnapshot,
    subscribeLoadingTracker,
    type LoadingTrackerSnapshot,
} from "../lib/loadingTracker";

/**
 * Mirrors Web Portal's `TopProgressBar` (`apps/web/components/navigation-progress.tsx`):
 * - Fixed 3px primary horizontal progress bar across the top edge
 * - Centered floating circular ring spinner pill when loading sections or page transitions
 */
export function UniPortTopProgressBar() {
    const [width, setWidth] = useState(0);
    const [visible, setVisible] = useState(false);
    const [showSpinnerPill, setShowSpinnerPill] = useState(false);
    const [pillLabel, setPillLabel] = useState("Loading page...");

    const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
    const lastNavTickRef = useRef<number>(getLoadingTrackerSnapshot().navTick);
    const wasActiveRef = useRef<boolean>(false);

    const clearAllTimers = () => {
        timers.current.forEach((t) => clearTimeout(t));
        timers.current = [];
    };

    const completeProgress = () => {
        clearAllTimers();
        setShowSpinnerPill(false);
        setWidth(100);
        timers.current.push(
            setTimeout(() => {
                setVisible(false);
                setWidth(0);
            }, 280)
        );
    };

    const startProgress = (label: string, holdForAsync: boolean) => {
        clearAllTimers();
        setPillLabel(label || "Loading page...");
        setVisible(true);
        setShowSpinnerPill(false);
        setWidth(25);

        // Reveal centered floating circular spinner pill cleanly if transition/fetch takes >120ms
        timers.current.push(
            setTimeout(() => {
                setShowSpinnerPill(true);
                setWidth(55);
            }, 120)
        );

        timers.current.push(
            setTimeout(() => {
                setWidth(80);
            }, 420)
        );

        if (!holdForAsync) {
            timers.current.push(
                setTimeout(() => {
                    if (!wasActiveRef.current) {
                        completeProgress();
                    }
                }, 260)
            );
        }

        // Safety fallback: auto-complete after 6 seconds if a network load stalls
        timers.current.push(
            setTimeout(() => {
                completeProgress();
            }, 6000)
        );
    };

    useEffect(() => {
        const handleSnapshot = (snap: LoadingTrackerSnapshot) => {
            const isAsyncActive = snap.activeCount > 0;
            const navChanged = snap.navTick !== lastNavTickRef.current;
            const label = snap.activeLabel || snap.navLabel || "Loading page...";

            if (snap.activeLabel || snap.navLabel) {
                setPillLabel(label);
            }

            if (isAsyncActive && !wasActiveRef.current) {
                wasActiveRef.current = true;
                lastNavTickRef.current = snap.navTick;
                startProgress(label, true);
                return;
            }

            if (!isAsyncActive && wasActiveRef.current) {
                wasActiveRef.current = false;
                if (navChanged) {
                    lastNavTickRef.current = snap.navTick;
                }
                completeProgress();
                return;
            }

            if (navChanged) {
                lastNavTickRef.current = snap.navTick;
                startProgress(label, isAsyncActive);
            }
        };

        const unsub = subscribeLoadingTracker(handleSnapshot);
        return () => {
            unsub();
            clearAllTimers();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (!visible) return null;

    return (
        <>
            <div
                className="fixed top-0 left-0 z-[9999] h-[3px] bg-primary shadow-[0_0_8px_rgb(var(--primary-rgb,20_31_82)/0.6)] pointer-events-none transition-all duration-300 ease-out"
                style={{ width: `${width}%` }}
            />
            {showSpinnerPill && (
                <div
                    role="status"
                    aria-live="polite"
                    style={{ top: "max(0.75rem, env(safe-area-inset-top, 0px))" }}
                    className="fixed left-1/2 -translate-x-1/2 z-[9998] pointer-events-none inline-flex items-center gap-2 rounded-full border border-slate-200/90 dark:border-slate-700/90 bg-white/95 dark:bg-[#090f24]/95 backdrop-blur-md px-3.5 py-1.5 shadow-lg shadow-slate-900/10 text-xs font-bold text-slate-700 dark:text-slate-100 max-w-[90vw]"
                >
                    <span
                        className="h-3.5 w-3.5 rounded-full border-2 border-primary/25 dark:border-sky-400/25 border-t-primary dark:border-t-sky-400 animate-spin shrink-0"
                        aria-hidden="true"
                    />
                    <span className="truncate">{pillLabel}</span>
                </div>
            )}
        </>
    );
}

