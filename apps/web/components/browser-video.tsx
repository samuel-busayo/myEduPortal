"use client";

import React, { useEffect, useRef } from "react";

interface BrowserVideoProps {
    src: string;
    alt?: string;
    title?: string;
    poster?: string;
}

export function BrowserVideo({
    src,
    alt,
    title = "Portal Interactive Walkthrough",
    poster,
}: BrowserVideoProps) {
    const videoRef = useRef<HTMLVideoElement>(null);

    useEffect(() => {
        const el = videoRef.current;
        if (!el || typeof IntersectionObserver === "undefined") return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry) return;
                if (entry.isIntersecting) {
                    el.play().catch(() => {});
                } else {
                    el.pause();
                }
            },
            { rootMargin: "200px 0px" }
        );

        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    return (
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
            {/* Workspace Header */}
            <div className="h-11 bg-slate-50 border-b border-slate-200/80 flex items-center px-4 justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                    <span className="text-xs font-semibold text-slate-700 truncate">{title}</span>
                </div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 shrink-0">
                    Live Clip
                </span>
            </div>

            {/* Video Content */}
            <div className="relative aspect-[16/10] bg-slate-950/5 overflow-hidden">
                <video
                    ref={videoRef}
                    src={src}
                    poster={poster}
                    aria-label={alt || title}
                    preload="metadata"
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-contain p-1 sm:p-2"
                />
            </div>
        </div>
    );
}
