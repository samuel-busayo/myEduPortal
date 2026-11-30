"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Download, Laptop, Smartphone, Sparkles, WifiOff, ArrowUpRight } from "lucide-react";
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
        heading: "Try SchMgt UniPort App — Multi-Campus Executive Edition",
        description:
            "Manage all campuses, drill down into any campus admin workspace, approve administrators, and dispatch group circulars natively on Windows or Android.",
        highlight: "Cross-Campus Oversight & Drill-Down",
    },
    ADMIN: {
        heading: "Try SchMgt UniPort App — Offline-Capable Admin Workspace",
        description:
            "Manage students, approve teacher score sheets, publish report cards, batch-export PDFs, and update school bills — even offline, with automatic sync when connected.",
        highlight: "Offline Operations + Auto-Sync",
    },
    TEACHER: {
        heading: "Try SchMgt UniPort App — Offline Subject Scoreboard",
        description:
            "Enter CA, Exam, and Mock scores offline on Windows or Android without losing work during unstable connectivity; changes auto-sync to your school portal.",
        highlight: "Offline Score Entry + Auto-Sync",
    },
    CLASS_TEACHER: {
        heading: "Try SchMgt UniPort App — Offline 6-Stage Report Sheet & Class Hub",
        description:
            "Complete 6-stage student report sheets, attendance, subject exclusions, biodata edits, and class broadsheets completely offline — auto-syncing once back online.",
        highlight: "Offline Report Builder + Broadsheet",
    },
    PARENT: {
        heading: "Try SchMgt UniPort App — Family Portal on Android & Desktop",
        description:
            "View and save your children's published PDF report cards, inspect itemized school bills, and receive real-time school announcements cleanly from one native app.",
        highlight: "Instant Ward Reports & School Notices",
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
        <section className="rounded-2xl border border-slate-700 bg-slate-900 text-white p-5 sm:p-6 shadow-md">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="flex items-start gap-4 max-w-2xl">
                    <img
                        src="/schmgt-uniport-logo.png"
                        alt="SchMgt UniPort"
                        className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border border-white/20 shadow-lg shrink-0 bg-black"
                    />
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-400/30 text-indigo-200 text-[10px] font-bold uppercase tracking-wider">
                                <Sparkles className="w-3 h-3 text-amber-300" />
                                SchMgt UniPort v0.0.1 • Early Access
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[10px] font-semibold">
                                <WifiOff className="w-3 h-3" />
                                {copy.highlight}
                            </span>
                        </div>

                        <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                            {copy.heading}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                            {copy.description}
                        </p>
                        {cleanSub && (
                            <p className="text-[11px] text-indigo-200/90 pt-0.5">
                                Connect after install using portal code:{" "}
                                <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-white/10 text-white">
                                    {cleanSub}
                                </span>{" "}
                                with your existing email and password.
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <Button
                        asChild
                        size="sm"
                        className="bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs h-10 px-4 rounded-xl shadow"
                    >
                        <a href="/downloads/schmgt-uniport-setup-x64-0.0.1.exe" download>
                            <Laptop className="w-3.5 h-3.5 mr-1.5" />
                            Windows x64
                            <Download className="w-3 h-3 ml-1.5 opacity-70" />
                        </a>
                    </Button>

                    <Button
                        asChild
                        size="sm"
                        className="bg-white/10 hover:bg-white/20 text-white border border-white/15 font-bold text-xs h-10 px-3.5 rounded-xl"
                    >
                        <a href="/downloads/schmgt-uniport-setup-x86-0.0.1.exe" download>
                            <Download className="w-3.5 h-3.5 mr-1.5" />
                            Windows x86
                        </a>
                    </Button>

                    <Button
                        asChild
                        size="sm"
                        className="bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-400/30 font-bold text-xs h-10 px-4 rounded-xl shadow"
                    >
                        <a href="/downloads/schmgt-uniport-android-0.0.1.apk" download>
                            <Smartphone className="w-3.5 h-3.5 mr-1.5" />
                            Android APK
                        </a>
                    </Button>

                    <Link
                        href="/uniport"
                        className="inline-flex items-center justify-center gap-1 px-3 h-10 rounded-xl text-xs font-semibold text-indigo-200 hover:text-white hover:bg-white/10 transition"
                    >
                        Info <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                </div>
            </div>
        </section>
    );
}
