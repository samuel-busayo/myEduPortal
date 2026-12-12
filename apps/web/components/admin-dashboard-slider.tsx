"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

const slides = [
    { src: "/adminView_Images/adminView1.webp", caption: "Executive Overview & Institutional Metrics" },
    { src: "/adminView_Images/adminView2.webp", caption: "Student Directory & Bulk Onboarding" },
    { src: "/adminView_Images/adminView3.webp", caption: "Class & Subject Teacher Assignments" },
    { src: "/adminView_Images/adminView4.webp", caption: "Automated 6-Stage Report Card Engine" },
    { src: "/adminView_Images/adminView5.webp", caption: "Term Fee Billing & Financial Controls" },
    { src: "/adminView_Images/adminView6.webp", caption: "CBT, CBP & CBE Assessment Hub" },
    { src: "/adminView_Images/adminView7.webp", caption: "Custom School Branding & Settings" },
];

export function AdminDashboardSlider() {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isHovered, setIsHovered] = useState(false);

    const nextSlide = () => {
        setCurrentIndex((prev) => (prev + 1) % slides.length);
    };

    const prevSlide = () => {
        setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
    };

    useEffect(() => {
        if (isHovered) return;

        const timer = setInterval(() => {
            setCurrentIndex((prev) => (prev + 1) % slides.length);
        }, 7000);
        return () => clearInterval(timer);
    }, [isHovered]);

    const currentSlide = slides[currentIndex]!;

    return (
        <div
            className="rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 overflow-hidden group"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Clean Workspace Header */}
            <div className="h-11 bg-slate-50 border-b border-slate-200/80 flex items-center px-4 justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                    <span className="text-xs font-semibold text-slate-700 truncate">
                        {currentSlide.caption}
                    </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-mono font-medium text-slate-400 mr-1 tabular-nums">
                        {currentIndex + 1}/{slides.length}
                    </span>
                    <button
                        type="button"
                        onClick={prevSlide}
                        aria-label="Previous preview screen"
                        className="h-7 w-7 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                        type="button"
                        onClick={nextSlide}
                        aria-label="Next preview screen"
                        className="h-7 w-7 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                </div>
            </div>

            {/* Slider Content */}
            <div
                className="relative aspect-[16/10] bg-white overflow-hidden cursor-pointer"
                onClick={nextSlide}
            >
                {slides.map((slide, index) => {
                    const nextIndex = (currentIndex + 1) % slides.length;
                    if (index !== currentIndex && index !== nextIndex) return null;
                    return (
                        <div
                            key={slide.src}
                            className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                                index === currentIndex ? "opacity-100 z-10" : "opacity-0 z-0"
                            }`}
                        >
                            <Image
                                src={slide.src}
                                alt={slide.caption}
                                fill
                                sizes="(max-width: 1024px) 100vw, 620px"
                                className="object-contain p-1.5 sm:p-2"
                            />
                        </div>
                    );
                })}

                {/* Progress Indicators */}
                <div
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-30 bg-white/90 backdrop-blur-sm border border-slate-200/80 px-2.5 py-1.5 rounded-full shadow-sm"
                    onClick={(e) => e.stopPropagation()}
                >
                    {slides.map((slide, index) => (
                        <button
                            key={slide.src}
                            type="button"
                            onClick={() => setCurrentIndex(index)}
                            className={`h-1.5 transition-all duration-300 rounded-full cursor-pointer ${
                                index === currentIndex ? "w-5 bg-primary" : "w-1.5 bg-slate-300 hover:bg-slate-400"
                            }`}
                            aria-label={`View ${slide.caption}`}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}
