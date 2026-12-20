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
            className="rounded-2xl border border-[#E2E8F0] bg-white shadow-xl shadow-[#092957]/5 overflow-hidden group"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Workspace Header */}
            <div className="min-h-[44px] bg-[#F5F7FA] border-b border-[#E2E8F0] flex items-center px-4 py-1.5 justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2 w-2 rounded-full bg-[#21865B] shrink-0" />
                    <span className="text-xs font-semibold text-[#172B4D] truncate">
                        {currentSlide.caption}
                    </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-mono font-semibold text-[#607086] mr-1 tabular-nums">
                        {currentIndex + 1}/{slides.length}
                    </span>
                    <button
                        type="button"
                        onClick={prevSlide}
                        aria-label="Previous preview screen"
                        className="h-8 w-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#092957] hover:text-white text-[#092957] flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                        type="button"
                        onClick={nextSlide}
                        aria-label="Next preview screen"
                        className="h-8 w-8 rounded-lg border border-[#E2E8F0] bg-white hover:bg-[#092957] hover:text-white text-[#092957] flex items-center justify-center transition-colors cursor-pointer"
                    >
                        <ChevronRight className="h-4 w-4" />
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
                                alt={`SchMgtPortal admin portal preview: ${slide.caption}`}
                                fill
                                sizes="(max-width: 1024px) 100vw, 620px"
                                className="object-contain p-1.5 sm:p-2"
                            />
                        </div>
                    );
                })}

                {/* Progress Indicators */}
                <div
                    className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-30 bg-white/95 backdrop-blur-sm border border-[#E2E8F0] px-2.5 py-1.5 rounded-full shadow-sm"
                    onClick={(e) => e.stopPropagation()}
                >
                    {slides.map((slide, index) => (
                        <button
                            key={slide.src}
                            type="button"
                            onClick={() => setCurrentIndex(index)}
                            className={`h-2 transition-all duration-300 rounded-full cursor-pointer ${
                                index === currentIndex
                                    ? "w-6 bg-[#092957]"
                                    : "w-2 bg-slate-300 hover:bg-slate-400"
                            }`}
                            aria-label={`View ${slide.caption}`}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}
