"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";

const images = [
    "/adminView_Images/adminView1.webp",
    "/adminView_Images/adminView2.webp",
    "/adminView_Images/adminView3.webp",
    "/adminView_Images/adminView4.webp",
    "/adminView_Images/adminView5.webp",
    "/adminView_Images/adminView6.webp",
    "/adminView_Images/adminView7.webp",
];

export function AdminDashboardSlider() {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isHovered, setIsHovered] = useState(false);

    const nextSlide = () => {
        setCurrentIndex((prev) => (prev + 1) % images.length);
    };

    useEffect(() => {
        if (isHovered) return;
        
        const timer = setInterval(nextSlide, 10000);
        return () => clearInterval(timer);
    }, [isHovered]);

    return (
        <div 
            className="rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden transform hover:-translate-y-1 transition-all duration-500 group hover:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.15),0_0_30px_-5px_rgba(var(--primary-rgb,59,130,246),0.2)] cursor-pointer"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onClick={nextSlide}
        >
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

            {/* Slider Content */}
            <div className="relative aspect-[16/10] bg-white overflow-hidden">
                {images.map((src, index) => {
                    const nextIndex = (currentIndex + 1) % images.length;
                    if (index !== currentIndex && index !== nextIndex) return null;
                    return (
                        <div
                            key={src}
                            className={`absolute inset-0 transition-opacity duration-1000 ease-in-out ${
                                index === currentIndex ? "opacity-100 z-10" : "opacity-0 z-0"
                            }`}
                        >
                            <Image
                                src={src}
                                alt={`Admin View ${index + 1}`}
                                fill
                                sizes="(max-width: 1024px) 100vw, 560px"
                                className="object-contain p-1"
                            />
                        </div>
                    );
                })}
                
                {/* Overlay Gradient for depth */}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-900/5 to-transparent pointer-events-none z-20" />
                
                {/* Progress Indicators */}
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1.5 z-30">
                    {images.map((_, index) => (
                        <button
                            key={index}
                            onClick={() => setCurrentIndex(index)}
                            className={`h-1.5 transition-all duration-500 rounded-full ${
                                index === currentIndex ? "w-6 bg-primary" : "w-1.5 bg-slate-300 hover:bg-slate-400"
                            }`}
                            aria-label={`Go to slide ${index + 1}`}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}
