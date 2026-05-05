"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

/**
 * Global top navigation progress bar.
 * - Fires immediately on any anchor/link click (navigation start)
 * - Completes when the pathname actually changes (navigation end)
 */
export function TopProgressBar() {
    const pathname = usePathname();
    const [width, setWidth] = useState(0);
    const [visible, setVisible] = useState(false);
    const prevPathname = useRef(pathname);
    const completeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const growTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const startProgress = () => {
        if (completeTimer.current) clearTimeout(completeTimer.current);
        if (growTimer.current) clearTimeout(growTimer.current);
        setVisible(true);
        setWidth(20);
        // Slowly inch toward 80% to simulate loading
        growTimer.current = setTimeout(() => setWidth(60), 200);
        growTimer.current = setTimeout(() => setWidth(80), 800);
    };

    const completeProgress = () => {
        if (growTimer.current) clearTimeout(growTimer.current);
        setWidth(100);
        completeTimer.current = setTimeout(() => {
            setVisible(false);
            setWidth(0);
        }, 400);
    };

    // Listen for link clicks to start the bar immediately
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            const anchor = target.closest("a");
            if (
                anchor &&
                anchor.href &&
                !anchor.href.startsWith("#") &&
                !anchor.href.startsWith("javascript") &&
                !anchor.target &&
                anchor.origin === window.location.origin
            ) {
                startProgress();
            }
        };
        document.addEventListener("click", handleClick);
        return () => document.removeEventListener("click", handleClick);
    }, []);

    // Detect navigation completion
    useEffect(() => {
        if (pathname !== prevPathname.current) {
            prevPathname.current = pathname;
            completeProgress();
        }
    }, [pathname]);

    if (!visible) return null;

    return (
        <div
            className="fixed top-0 left-0 z-[9999] h-[3px] bg-primary shadow-[0_0_8px_rgba(var(--primary),0.6)] transition-all duration-300 ease-out"
            style={{ width: `${width}%` }}
        />
    );
}
