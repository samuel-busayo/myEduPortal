"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Download, Laptop, Smartphone, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export type UniPortPortalRole =
    | "DIRECTOR"
    | "ADMIN"
    | "TEACHER"
    | "CLASS_TEACHER"
    | "PARENT";

interface UniPortTryoutSectionProps {
    role: UniPortPortalRole;
    subdomain?: string | null;
}

const ROLE_COPY: Record<
    UniPortPortalRole,
    { heading: string; description: string; highlight: string }
> = {
    DIRECTOR: {
        heading: "SchMgt UniPort App — Multi-Campus Executive Workspace",
        description:
            "Manage all campuses, drill down into any campus admin workspace, approve administrators, and dispatch group circulars natively on Windows or Android.",
        highlight: "Cross-Campus Oversight",
    },
    ADMIN: {
        heading: "SchMgt UniPort App — Offline-Capable Admin Workspace",
        description:
            "Manage students, approve teacher score sheets, publish report cards, batch-export PDFs, and update school bills — even offline, with automatic sync when connected.",
        highlight: "Offline + Auto-Sync",
    },
    TEACHER: {
        heading: "SchMgt UniPort App — Offline Subject Scoreboard",
        description:
            "Enter CA, Exam, and Mock scores offline on Windows or Android without losing work during unstable connectivity; changes auto-sync to your school portal.",
        highlight: "Offline Score Entry",
    },
    CLASS_TEACHER: {
        heading: "SchMgt UniPort App — Offline 6-Stage Report Sheet & Class Hub",
        description:
            "Complete 6-stage student report sheets, attendance, subject exclusions, biodata edits, and class broadsheets completely offline — auto-syncing once back online.",
        highlight: "Offline Report Builder",
    },
    PARENT: {
        heading: "SchMgt UniPort App — Family Portal on Android & Desktop",
        description:
            "View and save your children's published PDF report cards, inspect itemized school bills, and receive real-time school announcements cleanly from one native app.",
        highlight: "Ward Reports & Notices",
    },
};

export function UniPortTryoutSection({ role, subdomain }: UniPortTryoutSectionProps) {
    const copy = ROLE_COPY[role];
    const [detectedSub, setDetectedSub] = useState(() => (subdomain || "").trim().toLowerCase());

    useEffect(() => {
        if (subdomain) {
            setDetectedSub(subdomain.trim().toLowerCase());
            return;
        }
        const host = window.location.hostname.toLowerCase();
        if (host.endsWith(".schmgtportal.com") || host.endsWith(".localhost")) {
            const first = host.split(".")[0];
            if (first && first !== "www") setDetectedSub(first);
        }
    }, [subdomain]);

    const cleanSub = detectedSub;

    return (
        <section className="rounded-2xl border border-slate-200 border-t-4 border-t-primary bg-white text-slate-900 shadow-sm overflow-hidden">
            {/* Dashboard-Matched Card Header */}
            <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <img
                        src="/schmgt-uniport-logo.png"
                        alt="SchMgt UniPort"
                        className="w-10 h-10 rounded-xl object-contain border border-slate-200 bg-white p-0.5 shadow-2xs shrink-0"
                    />
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black tracking-tight text-slate-900">
                                SchMgt UniPort
                            </span>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-wider">
                                v0.0.2
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold uppercase tracking-wider">
                                <WifiOff className="w-3 h-3" />
                                {copy.highlight}
                            </span>
                        </div>
                    </div>
                </div>

                <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-3 text-primary font-bold text-xs hover:bg-primary/10 rounded-xl"
                    asChild
                >
                    <Link href="/uniport">
                        App Guide
                        <ArrowUpRight className="w-3.5 h-3.5 ml-1" />
                    </Link>
                </Button>
            </div>

            {/* Card Content */}
            <div className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-2.5 max-w-2xl">
                    <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900">
                        {copy.heading}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                        {copy.description}
                    </p>
                    {cleanSub && (
                        <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs text-slate-600 font-medium">
                            <span>Portal code after install:</span>
                            <span className="font-mono font-bold px-2 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                                {cleanSub}
                            </span>
                            <span className="text-slate-500">• Sign in with your existing credentials</span>
                        </div>
                    )}
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                    <Button
                        asChild
                        size="sm"
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-10 px-4 rounded-xl shadow-xs"
                    >
                        <a href="/downloads/schmgt-uniport-setup-x64-0.0.2.exe" download>
                            <Laptop className="w-3.5 h-3.5 mr-1.5" />
                            Windows x64
                            <Download className="w-3 h-3 ml-1.5 opacity-80" />
                        </a>
                    </Button>

                    <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs h-10 px-3.5 rounded-xl"
                    >
                        <a href="/downloads/schmgt-uniport-setup-x86-0.0.2.exe" download>
                            <Download className="w-3.5 h-3.5 mr-1.5 text-slate-500" />
                            Windows x86
                        </a>
                    </Button>

                    <Button
                        asChild
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-10 px-4 rounded-xl shadow-xs"
                    >
                        <a href="/downloads/schmgt-uniport-android-0.0.2.apk" download>
                            <Smartphone className="w-3.5 h-3.5 mr-1.5" />
                            Android APK
                        </a>
                    </Button>
                </div>
            </div>
        </section>
    );
}
