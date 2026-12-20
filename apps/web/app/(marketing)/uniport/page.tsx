import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    BookOpenCheck,
    CheckCircle2,
    Laptop,
    Mail,
    MessageCircle,
    ShieldCheck,
    Sparkles,
    WifiOff,
} from "lucide-react";
import { UniPortSmartDownload } from "@/components/marketing/UniPortSmartDownload";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";
import { CBT_RELEASE } from "@/lib/cbt-releases";
import { MARKETING_CONTACT } from "@/lib/marketing-contact";

export const metadata: Metadata = {
    title: "Download SchMgt UniPort | Windows & Android Offline School App",
    description:
        "Download SchMgt UniPort for Windows (x64 & 32-bit x86) and Android (.apk). Run offline-first exams, author structured Lesson Notes, publish scores, and sync all 6 school roles reliably.",
    alternates: {
        canonical: "/uniport",
    },
};

const CAPABILITY_MATRIX = [
    {
        capability: "Director Multi-Campus Analytics & Broadsheets",
        webPortal: "Included",
        uniportApp: "Offline Cached + Background Sync",
    },
    {
        capability: "6-Stage Report Cards, Attendance & Fee Billing",
        webPortal: "Included",
        uniportApp: "Offline Queue + Instant Print/PDF",
    },
    {
        capability: "Lesson Note Studio (Teacher Authoring)",
        webPortal: "Supervision & Exports for HODs/Admins",
        uniportApp: "Full Offline + Online Authoring",
    },
    {
        capability: "CBT, CBP & CBE Assessments + Anti-Cheat",
        webPortal: "Included via /cbt-app Web PWA",
        uniportApp: "Full Native Lock & Offline Backup",
    },
    {
        capability: "Parent Multi-Ward Linking & Assessment Analytics",
        webPortal: "Included",
        uniportApp: "Included + Native Push Notifications",
    },
];

export default function UniPortDownloadPage() {
    return (
        <div className="bg-white">
            {/* Hero & OS-Aware Smart Download Center */}
            <section className="bg-[#061C3D] text-white border-b border-white/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 space-y-8">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <Link
                            href="/"
                            className="inline-flex min-h-[44px] items-center gap-2 text-xs sm:text-sm font-semibold text-slate-300 hover:text-white transition-colors"
                        >
                            <ArrowLeft className="h-4 w-4 text-[#F8C21A]" />
                            <span>Back to SchMgtPortal Overview</span>
                        </Link>

                        <span className="inline-flex items-center gap-2 rounded-full bg-[#F8C21A]/15 border border-[#F8C21A]/35 px-3.5 py-1.5 text-xs font-mono font-bold text-[#F8C21A]">
                            Release v{UNIPORT_RELEASE.version} · {UNIPORT_RELEASE.releasedAt}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                        <div className="lg:col-span-8 space-y-4">
                            <div className="flex items-center gap-3.5">
                                <div className="h-14 w-14 rounded-2xl bg-white p-1.5 shadow-md shrink-0">
                                    <Image
                                        src="/schmgt-uniport-logo.png"
                                        alt="SchMgt UniPort Official Emblem"
                                        width={56}
                                        height={56}
                                        className="w-full h-full object-contain rounded-xl"
                                    />
                                </div>
                                <div>
                                    <p className="font-mono text-xs font-bold uppercase tracking-widest text-[#F8C21A]">
                                        GENALPHA EDTECH DESKTOP &amp; ANDROID APP
                                    </p>
                                    <h1 className="font-[family-name:var(--font-marketing-display)] text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white">
                                        Download SchMgt UniPort
                                    </h1>
                                </div>
                            </div>

                            <p className="text-base text-slate-300 leading-relaxed max-w-2xl">
                                One unified desktop and mobile app for Directors, Admins, Teachers, Parents, and Students &mdash; powered by local SQLite storage so score uploads, Lesson Note drafting, and CBT exams keep moving even when campus Wi-Fi drops.
                            </p>
                        </div>

                        <div className="lg:col-span-4 rounded-2xl border border-white/15 bg-white/5 p-5 space-y-3">
                            <p className="text-xs font-mono font-bold uppercase tracking-wider text-[#F8C21A]">
                                Using Mac, Chromebook, or Browser?
                            </p>
                            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                                Access your school&apos;s full portal online anytime, or launch the install-free Web CBT PWA directly at{" "}
                                <code className="font-mono text-white">/cbt-app</code>.
                            </p>
                            <div className="flex flex-wrap gap-2.5 pt-1">
                                <a
                                    href={MARKETING_CONTACT.demoUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-white px-4 py-2 text-xs font-bold text-[#092957] hover:bg-slate-100 transition-colors"
                                >
                                    <span>Open Web Demo</span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </a>
                                <a
                                    href={MARKETING_CONTACT.demoCbtUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-white/25 px-4 py-2 text-xs font-bold text-white hover:bg-white/10 transition-colors"
                                >
                                    <span>Launch Web CBT Room</span>
                                </a>
                            </div>
                        </div>
                    </div>

                    {/* Smart OS Detection Downloader */}
                    <UniPortSmartDownload variant="dark" />
                </div>
            </section>

            {/* Offline Architecture + Lesson Note Highlights */}
            <section className="py-14 sm:py-16 bg-[#F5F7FA] border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2.5">
                        <div className="h-10 w-10 rounded-xl bg-[#FFF4CC] flex items-center justify-center">
                            <WifiOff className="h-5 w-5 text-[#092957]" />
                        </div>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-lg font-bold text-[#092957]">
                            Offline-First Sync Engine
                        </h2>
                        <p className="text-sm text-[#607086] leading-relaxed">
                            Navigate loaded sections immediately without spinner delays. Draft assessments, mark scores, and edit remarks offline; changes sync silently upon reconnect.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2.5">
                        <div className="h-10 w-10 rounded-xl bg-[#FFF4CC] flex items-center justify-center">
                            <BookOpenCheck className="h-5 w-5 text-[#092957]" />
                        </div>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-lg font-bold text-[#092957]">
                            Lesson Note Studio
                        </h2>
                        <p className="text-sm text-[#607086] leading-relaxed">
                            Teachers draft structured Nigerian 5-column Lesson Notes with Bloom&apos;s verbs, equations, and compressed diagrams inside UniPort for HOD and Principal sign-off.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 space-y-2.5">
                        <div className="h-10 w-10 rounded-xl bg-[#FFF4CC] flex items-center justify-center">
                            <ShieldCheck className="h-5 w-5 text-[#092957]" />
                        </div>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-lg font-bold text-[#092957]">
                            Verified Code Integrity
                        </h2>
                        <p className="text-sm text-[#607086] leading-relaxed">
                            Verify every installer with{" "}
                            <a
                                href={UNIPORT_RELEASE.downloads.checksums}
                                className="font-semibold text-[#092957] underline"
                            >
                                SHA256SUMS.txt
                            </a>{" "}
                            and import{" "}
                            <a
                                href={UNIPORT_RELEASE.downloads.certificate}
                                className="font-semibold text-[#092957] underline"
                            >
                                genalpha-codesign.cer
                            </a>{" "}
                            across managed CBT computer labs.
                        </p>
                    </div>
                </div>
            </section>

            {/* What's New + Capability Comparison */}
            <section className="py-14 sm:py-16 bg-white border-b border-[#E2E8F0]">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
                    <div className="lg:col-span-5 space-y-4">
                        <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#16477F]">
                            <Sparkles className="h-4 w-4 text-[#F8C21A]" />
                            <span>WHAT&apos;S NEW IN V{UNIPORT_RELEASE.version}</span>
                        </div>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl font-extrabold text-[#092957]">
                            Latest UniPort Improvements
                        </h2>
                        <ul className="space-y-3 pt-1">
                            {UNIPORT_RELEASE.changelog.map((entry) => (
                                <li
                                    key={entry}
                                    className="flex items-start gap-2.5 text-sm text-[#172B4D] leading-relaxed"
                                >
                                    <CheckCircle2 className="h-4 w-4 text-[#21865B] shrink-0 mt-1" />
                                    <span>{entry}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="lg:col-span-7 space-y-4">
                        <div className="inline-flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-[#16477F]">
                            <Laptop className="h-4 w-4" />
                            <span>WEB PORTAL VS UNIPORT WORKSPACE</span>
                        </div>
                        <h2 className="font-[family-name:var(--font-marketing-display)] text-2xl font-extrabold text-[#092957]">
                            How Web Portal and UniPort work together
                        </h2>
                        <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0]">
                            <table className="w-full text-left text-xs sm:text-sm">
                                <thead className="bg-[#F5F7FA] text-[#092957] font-bold">
                                    <tr>
                                        <th className="py-3.5 px-4">Module / Workflow</th>
                                        <th className="py-3.5 px-4">Web Portal</th>
                                        <th className="py-3.5 px-4">SchMgt UniPort</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-[#E2E8F0] text-[#172B4D]">
                                    {CAPABILITY_MATRIX.map((row) => (
                                        <tr key={row.capability}>
                                            <td className="py-3.5 px-4 font-semibold">
                                                {row.capability}
                                            </td>
                                            <td className="py-3.5 px-4 text-[#607086]">
                                                {row.webPortal}
                                            </td>
                                            <td className="py-3.5 px-4 font-semibold text-[#21865B]">
                                                {row.uniportApp}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </section>

            {/* Standalone CBT App Transition Notice + IT Support */}
            <section className="py-14 bg-[#F5F7FA]">
                <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                    <div className="rounded-2xl border border-[#F8C21A]/50 bg-[#FFF4CC]/55 p-6 space-y-3">
                        <div className="flex items-center gap-2 text-sm font-extrabold text-[#092957]">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            <span>
                                Notice for Existing Schools Using Standalone CBT App (v{CBT_RELEASE.version})
                            </span>
                        </div>
                        <p className="text-sm text-[#172B4D] leading-relaxed">
                            Standalone CBT App v{CBT_RELEASE.version} ({CBT_RELEASE.releasedAt}) is the final standalone release and transitions schools into unified <strong>SchMgt UniPort</strong> or the zero-install <strong>Web CBT PWA (/cbt-app)</strong>. Pending offline student scripts automatically synchronize before transition.
                        </p>
                    </div>

                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div>
                            <h3 className="font-[family-name:var(--font-marketing-display)] text-lg font-bold text-[#092957]">
                                Need IT setup assistance for your computer lab?
                            </h3>
                            <p className="text-sm text-[#607086]">
                                Reach our technical onboarding team via WhatsApp or email for multi-PC installation guidance.
                            </p>
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <a
                                href={MARKETING_CONTACT.whatsappHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#F8C21A] hover:bg-[#e5b012] px-4 py-2 text-xs sm:text-sm font-bold text-[#092957] transition-colors"
                            >
                                <MessageCircle className="h-4 w-4" />
                                <span>WhatsApp: {MARKETING_CONTACT.whatsappDisplay}</span>
                            </a>
                            <a
                                href={MARKETING_CONTACT.emailHref}
                                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F5F7FA] px-4 py-2 text-xs sm:text-sm font-bold text-[#092957] transition-colors"
                            >
                                <Mail className="h-4 w-4" />
                                <span>{MARKETING_CONTACT.email}</span>
                            </a>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
