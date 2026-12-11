import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download, Laptop, ShieldCheck, Smartphone, Sparkles, Users, WifiOff } from "lucide-react";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";

export const metadata: Metadata = {
    title: "Download SchMgt UniPort v0.0.5 | Unified School & Exam App",
    description:
        "Download SchMgt UniPort v0.0.5 for Windows (64-bit & 32-bit) and Android — the all-in-one offline-capable school portal and Exam Room app for Directors, Administrators, Class Teachers, Parents, and Students.",
};

export default function UniPortDownloadPage() {
    return (
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
            <header className="px-6 lg:px-12 h-16 flex items-center justify-between border-b bg-white sticky top-0 z-40">
                <Link
                    href="/"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-primary transition-colors"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Back to SchMgtPortal
                </Link>
                <span className="px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold">
                    Release v0.0.5
                </span>
            </header>

            <section className="w-full py-12 sm:py-16 bg-primary text-white border-b border-white/10">
                <div className="max-w-5xl mx-auto px-4 md:px-6 flex flex-col sm:flex-row sm:items-center gap-6">
                    <img
                        src="/schmgt-uniport-logo.png"
                        alt="SchMgt UniPort"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-contain border border-white/20 shadow-lg bg-white p-1 shrink-0"
                    />
                    <div className="space-y-2.5">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-secondary text-xs font-semibold">
                            <Sparkles className="w-3.5 h-3.5" />
                            Windows &amp; Android Native Suite
                        </div>
                        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                            SchMgt UniPort
                        </h1>
                        <p className="text-sm sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                            One unified native app for your entire institution — School Directors, Administrators, Teachers, Class Teachers, Parents, and Students — featuring complete in-app portal workflows, retractable desktop sidebar &amp; Android menu drawer, in-app E-Note preview &amp; downloads, offline mode + auto-sync, Light &amp; Neon Dark themes, and an integrated Student Portal ↔ CBT Exam Room bridge.
                        </p>
                    </div>
                </div>
            </section>

            <main className="flex-1 max-w-5xl w-full mx-auto px-4 md:px-6 py-12 space-y-10">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <a
                        href={UNIPORT_RELEASE.downloads.x64}
                        download
                        className="rounded-xl border border-primary/25 bg-white hover:border-primary shadow-sm hover:shadow-md p-6 space-y-3 transition-all flex flex-col justify-between"
                    >
                        <div className="space-y-2">
                            <div className="w-10 h-10 rounded-lg bg-primary text-white flex items-center justify-center">
                                <Laptop className="w-5 h-5" />
                            </div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                Windows Desktop (Recommended)
                            </p>
                            <h2 className="text-lg font-bold text-slate-900">Windows 64-bit (.exe)</h2>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                For modern Windows 10 / 11 PCs &amp; laptops. Installs silently per user without Administrator rights.
                            </p>
                        </div>
                        <span className="pt-2 inline-flex items-center justify-between text-xs font-bold text-primary">
                            Download x64 v0.0.5
                            <Download className="w-4 h-4" />
                        </span>
                    </a>

                    <a
                        href={UNIPORT_RELEASE.downloads.x86}
                        download
                        className="rounded-xl border border-slate-200 bg-white hover:border-primary shadow-sm hover:shadow-md p-6 space-y-3 transition-all flex flex-col justify-between"
                    >
                        <div className="space-y-2">
                            <div className="w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                <Laptop className="w-5 h-5" />
                            </div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Legacy Windows Desktop
                            </p>
                            <h2 className="text-lg font-bold text-slate-900">Windows 32-bit (.exe)</h2>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                For older 32-bit x86 school computer lab workstations.
                            </p>
                        </div>
                        <span className="pt-2 inline-flex items-center justify-between text-xs font-bold text-primary">
                            Download x86 v0.0.5
                            <Download className="w-4 h-4" />
                        </span>
                    </a>

                    <a
                        href={UNIPORT_RELEASE.downloads.android}
                        download
                        className="rounded-xl border border-amber-300 bg-white hover:border-amber-500 shadow-sm hover:shadow-md p-6 space-y-3 transition-all flex flex-col justify-between"
                    >
                        <div className="space-y-2">
                            <div className="w-10 h-10 rounded-lg bg-secondary text-secondary-foreground flex items-center justify-center">
                                <Smartphone className="w-5 h-5" />
                            </div>
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                                Android Phones &amp; Tablets
                            </p>
                            <h2 className="text-lg font-bold text-slate-900">Android App (.apk)</h2>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                Fullscreen portrait portal workflow for all roles with automatic Landscape switching inside the Student Exam Room.
                            </p>
                        </div>
                        <span className="pt-2 inline-flex items-center justify-between text-xs font-bold text-amber-700">
                            Download APK v0.0.5
                            <Download className="w-4 h-4" />
                        </span>
                    </a>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                        <WifiOff className="w-5 h-5 text-primary" />
                        <h3 className="text-sm font-bold text-slate-900">Offline Vault + Auto-Sync</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            Work seamlessly in low-connectivity school areas; score edits, report comments, and announcements sync automatically online.
                        </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                        <Users className="w-5 h-5 text-primary" />
                        <h3 className="text-sm font-bold text-slate-900">In-App Registration &amp; Reset</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            Register new single/multi-campus schools, link multiple wards as a parent, or reset forgotten passwords directly inside UniPort.
                        </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
                        <ShieldCheck className="w-5 h-5 text-primary" />
                        <h3 className="text-sm font-bold text-slate-900">Legacy CBT-Only App Support</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">
                            Students using the standalone SchMgtPortal CBT v2.0.6 app can continue taking offline CBT exams alongside UniPort v0.0.5.
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}
