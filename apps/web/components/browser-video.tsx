"use client";

import React, { useEffect, useRef } from "react";

interface BrowserVideoProps {
    src: string;
    alt?: string;
}

export function BrowserVideo({ src, alt }: BrowserVideoProps) {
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
        <div className="rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden transform hover:-translate-y-1 transition-all duration-500 group hover:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.15),0_0_30px_-5px_rgba(var(--primary-rgb,59,130,246),0.2)]">
            {/* Browser Header */}
            <div className="h-10 bg-slate-100 border-b border-slate-200 flex items-center px-4 justify-between">
                <div className="flex gap-2">
                    <div className="h-3 w-3 rounded-full bg-rose-400 shadow-sm transition-transform group-hover:scale-110"></div>
                    <div className="h-3 w-3 rounded-full bg-amber-400 shadow-sm transition-transform group-hover:scale-110 delay-75"></div>
                    <div className="h-3 w-3 rounded-full bg-emerald-400 shadow-sm transition-transform group-hover:scale-110 delay-150"></div>
                </div>
                <div className="h-4 w-48 bg-slate-200/50 rounded-full hidden sm:block"></div>
                <div className="w-10"></div>
            </div>

            {/* Video Content */}
            <div className="relative aspect-[16/10] bg-white border-t border-slate-200/30 overflow-hidden">
                <video
                    ref={videoRef}
                    src={src}
                    aria-label={alt}
                    preload="none"
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-contain p-1"
                />
                
                {/* Overlay Gradient for depth */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/10 to-transparent pointer-events-none z-20" />
            </div>
        </div>
    );
}
