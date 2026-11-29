/* eslint-disable @next/next/no-img-element -- Intentional <img> with onError fallback across arbitrary school asset domains */
"use client";

import React, { useState } from "react";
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
    const normalizedSrc = normalizeLogoSrc(src);
    const canShowImage = Boolean(normalizedSrc && failedSrc !== normalizedSrc);

    const initial = (schoolName || "").trim().charAt(0).toUpperCase() || "S";
    const resolvedAlt = alt || (schoolName ? `${schoolName} Logo` : "School Logo");

    if (canShowImage && normalizedSrc) {
        if (variant === "sidebar") {
            return (
                <div className="min-w-[28px] h-7 w-7 relative bg-white/10 rounded-lg overflow-hidden flex items-center justify-center p-0.5 shrink-0">
                    <img
                        src={normalizedSrc}
                        alt={resolvedAlt}
                        onError={() => setFailedSrc(normalizedSrc)}
                        className={className || "h-full w-full object-contain"}
                        decoding="async"
                    />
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
                        <img
                            src={normalizedSrc}
                            alt="watermark"
                            onError={() => setFailedSrc(normalizedSrc)}
                            style={{ width: "100%", height: "100%", objectFit: "contain" }}
                        />
                    </div>
                </div>
            );
        }

        if (variant === "report-header") {
            return (
                <div style={{ width: 78, height: 78, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <img
                        src={normalizedSrc}
                        alt={resolvedAlt}
                        onError={() => setFailedSrc(normalizedSrc)}
                        style={{ width: 78, height: 78, objectFit: "contain" }}
                    />
                </div>
            );
        }

        if (variant === "settings" || variant === "report-preview") {
            return (
                <img
                    src={normalizedSrc}
                    alt={resolvedAlt}
                    onError={() => setFailedSrc(normalizedSrc)}
                    className={className || "h-full w-full object-contain"}
                    decoding="async"
                />
            );
        }

        if (variant === "parent") {
            return (
                <img
                    src={normalizedSrc}
                    alt={resolvedAlt}
                    onError={() => setFailedSrc(normalizedSrc)}
                    className={className || "h-10 w-auto object-contain"}
                    decoding="async"
                />
            );
        }

        return (
            <img
                src={normalizedSrc}
                alt={resolvedAlt}
                width={64}
                height={64}
                onError={() => setFailedSrc(normalizedSrc)}
                className={
                    className ||
                    "h-12 sm:h-16 w-auto object-contain drop-shadow-sm transition-transform duration-300"
                }
                decoding="async"
            />
        );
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
            <div className="flex items-center gap-3">
                <div className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl bg-primary text-white flex items-center justify-center font-black text-xl sm:text-2xl shadow-sm shrink-0">
                    {initial}
                </div>
                <span className="text-lg sm:text-xl font-bold tracking-tight text-primary text-left leading-tight">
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
                className="h-8 sm:h-10 w-auto object-contain"
            />
            <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">
                SchMgtPortal
            </span>
        </div>
    );
}
