import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
    title: "Download SchMgt UniPort v0.0.1 | Unified School & Exam App",
    description:
        "Download SchMgt UniPort v0.0.1 for Windows (64-bit & 32-bit) and Android — the all-in-one offline-capable school portal and Exam Room app for Directors, Administrators, Class Teachers, Parents, and Students.",
};

export default function UniPortDownloadPage() {
    return (
        <main className="min-h-screen bg-slate-950 text-white px-4 py-12 sm:py-16">
            <div className="max-w-4xl mx-auto space-y-10">
                <div className="flex items-center justify-between gap-4">
                    <Link
                        href="/"
                        className="text-xs font-semibold text-slate-300 hover:text-white"
                    >
                        ← Back to SchMgtPortal
                    </Link>
                    <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-semibold">
                        Release v0.0.1
                    </span>
                </div>

                <div className="flex items-center gap-4">
                    <img
                        src="/schmgt-uniport-logo.png"
                        alt="SchMgt UniPort"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-white/15 shadow-xl bg-black shrink-0"
                    />
                    <div className="space-y-2">
                        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                            SchMgt UniPort
                        </h1>
                        <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                            One unified native app for your entire institution — School Directors, Administrators, Teachers, Class Teachers, Parents, and Students — featuring in-app school onboarding, offline mode + auto-sync for staff, multi-ward parent verification, Light &amp; Neon Dark themes, and an integrated Student Portal ↔ CBT Exam Room bridge.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <a
                        href="/downloads/schmgt-uniport-setup-x64-0.0.1.exe"
                        download
                        className="rounded-2xl border border-white/15 bg-white/5 hover:bg-indigo-600/20 hover:border-indigo-400 p-6 space-y-2 transition block"
                    >
                        <p className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                            Windows Desktop (Recommended)
                        </p>
                        <h2 className="text-lg font-bold">Windows 64-bit (.exe)</h2>
                        <p className="text-xs text-slate-400">
                            For modern Windows 10 / 11 PCs &amp; laptops. Installs silently per user without Administrator rights.
                        </p>
                        <p className="pt-2 text-xs font-semibold text-white">
                            Download x64 v0.0.1 →
                        </p>
                    </a>

                    <a
                        href="/downloads/schmgt-uniport-setup-x86-0.0.1.exe"
                        download
                        className="rounded-2xl border border-white/15 bg-white/5 hover:bg-indigo-600/20 hover:border-indigo-400 p-6 space-y-2 transition block"
                    >
                        <p className="text-xs font-bold uppercase tracking-wider text-sky-300">
                            Legacy Windows Desktop
                        </p>
                        <h2 className="text-lg font-bold">Windows 32-bit (.exe)</h2>
                        <p className="text-xs text-slate-400">
                            For older 32-bit x86 school computer lab workstations.
                        </p>
                        <p className="pt-2 text-xs font-semibold text-white">
                            Download x86 v0.0.1 →
                        </p>
                    </a>

                    <a
                        href="/downloads/schmgt-uniport-android-0.0.1.apk"
                        download
                        className="rounded-2xl border border-white/15 bg-white/5 hover:bg-emerald-600/20 hover:border-emerald-400 p-6 space-y-2 transition block"
                    >
                        <p className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                            Android Phones &amp; Tablets
                        </p>
                        <h2 className="text-lg font-bold">Android App (.apk)</h2>
                        <p className="text-xs text-slate-400">
                            Portrait portal workflow for all roles with automatic Landscape orientation switch inside the Student Exam Room.
                        </p>
                        <p className="pt-2 text-xs font-semibold text-white">
                            Download APK v0.0.1 →
                        </p>
                    </a>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-xs text-slate-300 space-y-2">
                    <p className="font-bold text-white">
                        Legacy CBT-Only App Notice
                    </p>
                    <p>
                        Students using the existing standalone SchMgtPortal CBT v2.0.6 app can continue taking offline CBT exams normally while schools adopt SchMgt UniPort v0.0.1 across staff, parents, and students.
                    </p>
                </div>
            </div>
        </main>
    );
}

