"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function PortalProgressBar() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const [loading, setLoading] = useState(false);
    const [progress, setProgress] = useState(0);

    // Complete progress when route changes
    useEffect(() => {
        if (loading) {
            setProgress(100);
            const timer = setTimeout(() => {
                setLoading(false);
                setProgress(0);
            }, 250);
            return () => clearTimeout(timer);
        }
    }, [pathname, searchParams]);

    // Listen to global click events on internal navigation links
    useEffect(() => {
        const handleClick = (e: MouseEvent) => {
            const target = (e.target as HTMLElement).closest("a");
            if (!target) return;

            const href = target.getAttribute("href");
            const targetAttr = target.getAttribute("target");
            const download = target.getAttribute("download");

            // Ignore external links, downloads, hash links, or new tab clicks
            if (
                !href ||
                href.startsWith("#") ||
                href.startsWith("mailto:") ||
                href.startsWith("tel:") ||
                targetAttr === "_blank" ||
                download !== null ||
                e.ctrlKey ||
                e.metaKey
            ) {
                return;
            }

            // Only trigger for internal links that differ from current URL
            const url = new URL(href, window.location.href);
            if (url.origin === window.location.origin) {
                const currentFull = window.location.pathname + window.location.search;
                const targetFull = url.pathname + url.search;
                if (currentFull !== targetFull) {
                    setLoading(true);
                    setProgress(35);
                    const t1 = setTimeout(() => setProgress(65), 150);
                    const t2 = setTimeout(() => setProgress(85), 400);
                    return () => {
                        clearTimeout(t1);
                        clearTimeout(t2);
                    };
                }
            }
        };

        document.addEventListener("click", handleClick, { capture: true });
        return () => document.removeEventListener("click", handleClick, { capture: true });
    }, []);

    if (!loading && progress === 0) return null;

    return (
        <div 
            className="fixed top-0 left-0 right-0 h-[3px] z-[9999] pointer-events-none transition-all duration-300 ease-out"
            style={{
                width: `${progress}%`,
                backgroundColor: "hsl(var(--primary))",
                boxShadow: "0 0 10px hsl(var(--primary))"
            }}
        />
    );
}
