"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
    CheckCircle2,
    ChevronDown,
    Download,
    HelpCircle,
    Laptop,
    Monitor,
    ShieldCheck,
    Smartphone,
} from "lucide-react";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";
import {
    detectVisitorPlatform,
    RECOMMENDED_PLATFORM_LABEL,
    type UniPortVisitorPlatform,
} from "@/lib/uniport-platform-detect";
import { cn } from "@/lib/utils";

type ConcretePlatform = "x64" | "x86" | "android";

interface PlatformSpec {
    id: ConcretePlatform;
    title: string;
    shortTitle: string;
    osHint: string;
    fileLabel: string;
    href: string;
    checksum: string;
    buttonLabel: string;
    icon: React.ComponentType<{ className?: string }>;
}

interface NavigatorUADataLike {
    platform?: string;
    mobile?: boolean;
    getHighEntropyValues?: (
        hints: string[]
    ) => Promise<{
        platform?: string;
        architecture?: string;
        bitness?: string;
        mobile?: boolean;
    }>;
}

const DEFAULT_PLATFORM: PlatformSpec = {
    id: "x64",
    title: "Windows 10 / 11 (64-bit)",
    shortTitle: "Windows 64-bit",
    osHint: "Best for modern school laptops, admin desktops & CBT labs",
    fileLabel: `schmgt-uniport-setup-x64-${UNIPORT_RELEASE.version}.exe`,
    href: UNIPORT_RELEASE.downloads.x64,
    checksum: UNIPORT_RELEASE.checksums.x64,
    buttonLabel: "Download Windows 64-bit",
    icon: Monitor,
};

const PLATFORMS: PlatformSpec[] = [
    DEFAULT_PLATFORM,
    {
        id: "x86",
        title: "Windows Legacy (32-bit x86)",
        shortTitle: "Windows 32-bit",
        osHint: "Built for older Windows 7 / 8 / 10 (x86) school computers",
        fileLabel: `schmgt-uniport-setup-x86-${UNIPORT_RELEASE.version}.exe`,
        href: UNIPORT_RELEASE.downloads.x86,
        checksum: UNIPORT_RELEASE.checksums.x86,
        buttonLabel: "Download Windows 32-bit",
        icon: Laptop,
    },
    {
        id: "android",
        title: "Android App (.apk)",
        shortTitle: "Android APK",
        osHint: "Direct install for Android phones & tablets across all 6 roles",
        fileLabel: `schmgt-uniport-android-${UNIPORT_RELEASE.version}.apk`,
        href: UNIPORT_RELEASE.downloads.android,
        checksum: UNIPORT_RELEASE.checksums.android,
        buttonLabel: "Download Android APK",
        icon: Smartphone,
    },
];

interface UniPortSmartDownloadProps {
    variant?: "dark" | "light";
    className?: string;
}

export function UniPortSmartDownload({
    variant = "dark",
    className,
}: UniPortSmartDownloadProps) {
    const [detected, setDetected] = useState<UniPortVisitorPlatform>("x64");
    const [hasDetectedClient, setHasDetectedClient] = useState(false);
    const [installHelpOpen, setInstallHelpOpen] = useState(false);

    useEffect(() => {
        if (typeof navigator === "undefined") return;

        const ua = navigator.userAgent || "";
        const uaData = (navigator as Navigator & {
            userAgentData?: NavigatorUADataLike;
        }).userAgentData;

        const initial = detectVisitorPlatform(ua, {
            platform: uaData?.platform,
            mobile: uaData?.mobile,
        });
        setDetected(initial);
        setHasDetectedClient(true);

        if (typeof uaData?.getHighEntropyValues === "function") {
            uaData
                .getHighEntropyValues(["platform", "architecture", "bitness", "mobile"])
                .then((hints) => {
                    setDetected(detectVisitorPlatform(ua, hints));
                })
                .catch(() => {
                    // Keep initial UA-based match if high-entropy hints are restricted.
                });
        }
    }, []);

    const primaryId: ConcretePlatform =
        detected === "android" ? "android" : detected === "x86" ? "x86" : "x64";

    const primarySpec: PlatformSpec = useMemo(
        () => PLATFORMS.find((p) => p.id === primaryId) ?? DEFAULT_PLATFORM,
        [primaryId]
    );
    const PrimaryIcon = primarySpec.icon;
    const isDark = variant === "dark";

    const formattedChecksum =
        primarySpec.checksum && primarySpec.checksum !== "pending"
            ? `${primarySpec.checksum.slice(0, 12)}...`
            : "Verify in SHA256SUMS.txt";

    return (
        <div
            className={cn(
                "rounded-2xl border p-5 sm:p-6 transition-colors",
                isDark
                    ? "bg-[#092957]/80 border-white/15 text-white"
                    : "bg-white border-[#E2E8F0] text-[#172B4D] shadow-sm",
                className
            )}
        >
            {/* Primary Recommended Installer */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 pb-5 border-b border-current/10">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className={cn(
                                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider",
                                isDark
                                    ? "bg-[#F8C21A]/15 text-[#F8C21A] border border-[#F8C21A]/30"
                                    : "bg-[#FFF4CC] text-[#092957] border border-[#F8C21A]/40"
                            )}
                        >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {hasDetectedClient && detected !== "other"
                                ? "Recommended for Your Device"
                                : "Recommended Installer"}
                        </span>
                        <span
                            className={cn(
                                "text-xs font-mono font-semibold",
                                isDark ? "text-slate-300" : "text-[#607086]"
                            )}
                        >
                            Release v{UNIPORT_RELEASE.version} · {UNIPORT_RELEASE.releasedAt}
                        </span>
                    </div>

                    <h3 className="font-[family-name:var(--font-marketing-display)] text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
                        <PrimaryIcon
                            className={cn(
                                "h-5 w-5 shrink-0",
                                isDark ? "text-[#F8C21A]" : "text-[#092957]"
                            )}
                        />
                        <span>{RECOMMENDED_PLATFORM_LABEL[detected]}</span>
                    </h3>

                    <p
                        className={cn(
                            "text-sm max-w-2xl",
                            isDark ? "text-slate-300" : "text-[#607086]"
                        )}
                    >
                        {primarySpec.osHint}. Works offline with background sync for Directors, Admins, Teachers, Parents, and Students.
                    </p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-2.5 shrink-0">
                    <a
                        href={primarySpec.href}
                        download
                        className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-xl bg-[#F8C21A] hover:bg-[#e5b012] px-6 py-3 text-sm font-bold text-[#092957] shadow-md transition-colors"
                    >
                        <Download className="h-4 w-4 shrink-0" />
                        <span>
                            {primarySpec.buttonLabel} (v{UNIPORT_RELEASE.version})
                        </span>
                    </a>
                    <div
                        className={cn(
                            "flex flex-wrap items-center gap-3 text-[11px] font-mono",
                            isDark ? "text-slate-300" : "text-[#607086]"
                        )}
                    >
                        <span className="truncate max-w-[240px]">{primarySpec.fileLabel}</span>
                        <a
                            href={UNIPORT_RELEASE.downloads.checksums}
                            className={cn(
                                "inline-flex items-center gap-1 underline underline-offset-4 hover:opacity-80",
                                isDark ? "text-[#F8C21A]" : "text-[#092957]"
                            )}
                        >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            SHA-256 ({formattedChecksum})
                        </a>
                    </div>
                </div>
            </div>

            {/* Secondary All-Platform Options */}
            <div className="pt-5">
                <p
                    className={cn(
                        "text-[11px] font-bold uppercase tracking-wider mb-3",
                        isDark ? "text-slate-300" : "text-[#607086]"
                    )}
                >
                    All Official UniPort v{UNIPORT_RELEASE.version} Downloads
                </p>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {PLATFORMS.map((item) => {
                        const Icon = item.icon;
                        const isMatch = item.id === primaryId;
                        return (
                            <div
                                key={item.id}
                                className={cn(
                                    "rounded-xl border p-4 flex flex-col justify-between gap-3",
                                    isDark
                                        ? isMatch
                                            ? "bg-white/10 border-[#F8C21A]/50"
                                            : "bg-[#061C3D]/70 border-white/10"
                                        : isMatch
                                            ? "bg-[#F5F7FA] border-[#092957]/40"
                                            : "bg-[#F5F7FA]/60 border-[#E2E8F0]"
                                )}
                            >
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 text-sm font-bold">
                                            <Icon
                                                className={cn(
                                                    "h-4 w-4",
                                                    isDark ? "text-[#F8C21A]" : "text-[#092957]"
                                                )}
                                            />
                                            {item.shortTitle}
                                        </span>
                                        {isMatch && (
                                            <span
                                                className={cn(
                                                    "text-[10px] font-bold uppercase px-2 py-0.5 rounded-full",
                                                    isDark
                                                        ? "bg-[#F8C21A] text-[#092957]"
                                                        : "bg-[#092957] text-white"
                                                )}
                                            >
                                                Match
                                            </span>
                                        )}
                                    </div>
                                    <p
                                        className={cn(
                                            "text-xs leading-relaxed",
                                            isDark ? "text-slate-300" : "text-[#607086]"
                                        )}
                                    >
                                        {item.osHint}
                                    </p>
                                </div>

                                <a
                                    href={item.href}
                                    download
                                    className={cn(
                                        "inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors",
                                        isDark
                                            ? "border-white/20 bg-white/5 hover:bg-white/15 text-white"
                                            : "border-[#CBD5E1] bg-white hover:bg-[#092957] hover:text-white text-[#092957]"
                                    )}
                                >
                                    <Download className="h-3.5 w-3.5" />
                                    {item.buttonLabel}
                                </a>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Plain-English Install & Security Verification Accordion */}
            <div className="mt-4 pt-4 border-t border-current/10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={() => setInstallHelpOpen((prev) => !prev)}
                        aria-expanded={installHelpOpen}
                        className={cn(
                            "inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer",
                            isDark
                                ? "text-slate-200 hover:bg-white/10"
                                : "text-[#092957] hover:bg-[#F5F7FA]"
                        )}
                    >
                        <HelpCircle className="h-4 w-4 text-[#F8C21A]" />
                        <span>First-time install help (Windows SmartScreen &amp; Android APK)</span>
                        <ChevronDown
                            className={cn(
                                "h-4 w-4 transition-transform",
                                installHelpOpen && "rotate-180"
                            )}
                        />
                    </button>

                    <div className="flex flex-wrap items-center gap-4 text-xs">
                        <a
                            href={UNIPORT_RELEASE.downloads.checksums}
                            className={cn(
                                "inline-flex min-h-[44px] items-center gap-1.5 font-medium underline underline-offset-4 hover:opacity-80",
                                isDark ? "text-slate-200" : "text-[#092957]"
                            )}
                        >
                            SHA256SUMS.txt
                        </a>
                        <a
                            href={UNIPORT_RELEASE.downloads.certificate}
                            className={cn(
                                "inline-flex min-h-[44px] items-center gap-1.5 font-medium underline underline-offset-4 hover:opacity-80",
                                isDark ? "text-slate-200" : "text-[#092957]"
                            )}
                        >
                            Code-Signing Cert (.cer)
                        </a>
                    </div>
                </div>

                {installHelpOpen && (
                    <div
                        className={cn(
                            "mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 rounded-xl border p-4 text-xs leading-relaxed",
                            isDark
                                ? "bg-[#061C3D]/80 border-white/10 text-slate-200"
                                : "bg-[#F5F7FA] border-[#E2E8F0] text-[#172B4D]"
                        )}
                    >
                        <div>
                            <p className="font-bold mb-1">Windows Desktop (x64 &amp; x86)</p>
                            <p className={isDark ? "text-slate-300" : "text-[#607086]"}>
                                Run the downloaded `.exe` setup file. If Windows Defender SmartScreen shows &ldquo;Windows protected your PC&rdquo;, click <strong>More info</strong> &rarr; <strong>Run anyway</strong>, or import{" "}
                                <code className="font-mono">genalpha-codesign.cer</code> into Trusted Publishers on managed lab computers.
                            </p>
                        </div>
                        <div>
                            <p className="font-bold mb-1">Android Devices &amp; Non-Windows Laptops</p>
                            <p className={isDark ? "text-slate-300" : "text-[#607086]"}>
                                On Android, open the `.apk` download and allow &ldquo;Install unknown apps&rdquo; once for your browser. Using macOS, iOS, or Chromebook? Sign in directly through your school&apos;s Web Portal or launch the Web CBT PWA with zero install needed.
                            </p>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

