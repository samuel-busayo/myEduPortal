/* eslint-disable @next/next/no-img-element -- Intentional <img> with onError and post-hydration naturalWidth===0 fallback across arbitrary school asset domains */
"use client";

import React, { useEffect, useRef, useState } from "react";
import { Building2, GraduationCap } from "lucide-react";

export type SchoolLogoVariant =
    | "login"
    | "sidebar"
    | "settings"
    | "report-preview"
    | "report-header"
    | "report-watermark"
    | "parent";

interface SchoolLogoProps {
    src?: string | null;
    schoolName?: string | null;
    alt?: string;
    variant?: SchoolLogoVariant;
    className?: string;
    primaryColor?: string;
}

function normalizeLogoSrc(raw?: string | null): string | null {
    if (!raw || typeof raw !== "string") return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (
        trimmed.startsWith("http://") ||
        trimmed.startsWith("https://") ||
        trimmed.startsWith("data:") ||
        trimmed.startsWith("/")
    ) {
        return trimmed;
    }
    return `/${trimmed}`;
}

export function SchoolLogo({
    src,
    schoolName,
    alt,
    variant = "login",
    className,
    primaryColor = "#141f52",
}: SchoolLogoProps) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);
    const normalizedSrc = normalizeLogoSrc(src);
    const canShowImage = Boolean(normalizedSrc && failedSrc !== normalizedSrc);

    const markFailed = () => {
        if (normalizedSrc) {
            setFailedSrc((prev) => (prev === normalizedSrc ? prev : normalizedSrc));
        }
    };

    // Catch images that already failed (e.g. HTTP 402/404) before React hydrated the onError listener
    useEffect(() => {
        const img = imgRef.current;
        if (!normalizedSrc || !img) return;

        if (img.complete && img.naturalWidth === 0) {
            setFailedSrc(normalizedSrc);
            return;
        }

        const handleNativeError = () => {
            setFailedSrc(normalizedSrc);
        };
        img.addEventListener("error", handleNativeError);
        return () => {
            img.removeEventListener("error", handleNativeError);
        };
    }, [normalizedSrc]);

    const initial = (schoolName || "").trim().charAt(0).toUpperCase() || "S";
    const resolvedAlt =
        variant === "report-watermark"
            ? "watermark"
            : alt || (schoolName ? `${schoolName} Logo` : "School Logo");

    if (canShowImage && normalizedSrc) {
        const imgStyle: React.CSSProperties | undefined =
            variant === "report-watermark"
                ? { width: "100%", height: "100%", objectFit: "contain" }
                : variant === "report-header"
                    ? { width: 78, height: 78, objectFit: "contain" }
                    : undefined;

        const defaultClassName =
            variant === "sidebar" || variant === "settings" || variant === "report-preview"
                ? "h-full w-full object-contain"
                : variant === "parent"
                    ? "h-10 w-auto object-contain"
                    : variant === "login"
                        ? "h-10 sm:h-12 w-auto object-contain drop-shadow-sm transition-transform duration-300"
                        : undefined;

        const imgEl = (
            <img
                ref={imgRef}
                src={normalizedSrc}
                alt={resolvedAlt}
                width={variant === "login" ? 64 : undefined}
                height={variant === "login" ? 64 : undefined}
                onError={markFailed}
                className={className || defaultClassName}
                style={imgStyle}
                decoding="async"
            />
        );

        if (variant === "sidebar") {
            return (
                <div className="min-w-[28px] h-7 w-7 relative bg-white/10 rounded-lg overflow-hidden flex items-center justify-center p-0.5 shrink-0">
                    {imgEl}
                </div>
            );
        }

        if (variant === "report-watermark") {
            return (
                <div
                    style={{
                        position: "absolute",
                        inset: 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        pointerEvents: "none",
                        zIndex: 0,
                        overflow: "hidden",
                    }}
                >
                    <div
                        style={{
                            position: "relative",
                            width: "55%",
                            height: "55%",
                            opacity: 0.15,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                        }}
                    >
                        {imgEl}
                    </div>
                </div>
            );
        }

        if (variant === "report-header") {
            return (
                <div
                    style={{
                        width: 78,
                        height: 78,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    {imgEl}
                </div>
            );
        }

        return imgEl;
    }

    if (variant === "sidebar") {
        return (
            <div className="min-w-[28px] h-7 w-7 flex items-center justify-center bg-white/10 rounded-lg shrink-0">
                <GraduationCap className="h-4 w-4 text-secondary" />
            </div>
        );
    }

    if (variant === "report-watermark") {
        return null;
    }

    if (variant === "report-header") {
        return (
            <div
                style={{
                    width: 78,
                    height: 78,
                    background: `${primaryColor}12`,
                    border: `1px solid ${primaryColor}33`,
                    borderRadius: 4,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 7,
                    color: primaryColor,
                }}
            >
                LOGO
            </div>
        );
    }

    if (variant === "settings") {
        return <Building2 className={className || "h-8 w-8 text-slate-300"} />;
    }

    if (variant === "report-preview") {
        return <span className="text-xs font-bold text-slate-400">LOGO</span>;
    }

    if (variant === "parent") {
        if (schoolName) {
            return (
                <div className="h-10 w-10 rounded-xl bg-primary text-white flex items-center justify-center font-black text-lg shadow-sm">
                    {initial}
                </div>
            );
        }
        return (
            <div className="flex items-center gap-2">
                <img
                    src="/schmgt_logo.png"
                    alt="SchMgtPortal Logo"
                    className="h-8 w-auto object-contain"
                />
                <span className="text-lg font-bold tracking-tight text-primary">
                    SchMgtPortal
                </span>
            </div>
        );
    }

    if (schoolName) {
        return (
            <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-primary text-white flex items-center justify-center font-black text-lg sm:text-xl shadow-sm shrink-0">
                    {initial}
                </div>
                <span className="text-base sm:text-lg font-bold tracking-tight text-primary text-left leading-tight">
                    {schoolName}
                </span>
            </div>
        );
    }

    return (
        <div className="flex items-center gap-2">
            <img
                src="/schmgt_logo.png"
                alt="SchMgtPortal Logo"
                width={40}
                height={40}
                className="h-8 sm:h-9 w-auto object-contain"
            />
            <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">
                SchMgtPortal
            </span>
        </div>
    );
}
