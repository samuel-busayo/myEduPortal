"use client";

import React, { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";

interface BrowserVideoProps {
    src: string;
    alt?: string;
    title?: string;
    poster?: string;
    transcript?: string;
}

export function BrowserVideo({
    src,
    alt,
    title = "Portal Interactive Walkthrough",
    poster = "/adminView_Images/adminView1.webp",
    transcript = "Teacher uploads Continuous Assessment (CA) and Exam spreadsheets with instant grade validation and automated sync to class broadsheets.",
}: BrowserVideoProps) {
    const [started, setStarted] = useState(false);

    return (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xl shadow-[#092957]/5 overflow-hidden">
            {/* Workspace Header */}
            <div className="h-11 bg-[#F5F7FA] border-b border-[#E2E8F0] flex items-center px-4 justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-[#092957] shrink-0" />
                    <span className="text-xs font-bold text-[#172B4D] truncate">{title}</span>
                </div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-[#607086] shrink-0">
                    {started ? "Playing Clip" : "On-Demand Clip"}
                </span>
            </div>

            {/* Lazy Click-to-Load Video Stage (Protects Mobile 4G Data) */}
            <div className="relative aspect-[16/10] bg-slate-950 overflow-hidden">
                {started ? (
                    <video
                        src={src}
                        poster={poster}
                        aria-label={alt || title}
                        preload="none"
                        controls
                        autoPlay
                        muted
                        playsInline
                        className="w-full h-full object-contain"
                    />
                ) : (
                    <button
                        type="button"
                        onClick={() => setStarted(true)}
                        aria-label={`Play ${title}`}
                        className="group relative w-full h-full block text-left cursor-pointer"
                    >
                        <Image
                            src={poster}
                            alt={alt || title}
                            fill
                            sizes="(max-width: 1024px) 100vw, 620px"
                            className="object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                        />
                        <div className="absolute inset-0 bg-[#092957]/35 group-hover:bg-[#092957]/25 transition-colors flex flex-col items-center justify-center gap-2.5">
                            <span className="h-14 w-14 rounded-full bg-[#F8C21A] text-[#092957] shadow-lg flex items-center justify-center group-hover:scale-105 transition-transform">
                                <Play className="h-6 w-6 fill-current ml-0.5" />
                            </span>
                            <span className="rounded-full bg-[#092957]/90 px-3.5 py-1 text-xs font-bold text-white">
                                Load &amp; Play Video Walkthrough
                            </span>
                        </div>
                    </button>
                )}
            </div>

            {/* Accessible Summary Transcript */}
            <div className="px-4 py-2.5 bg-[#F5F7FA] border-t border-[#E2E8F0] text-[11px] text-[#607086]">
                <strong className="text-[#172B4D]">Clip summary:</strong> {transcript}
            </div>
        </div>
    );
}
