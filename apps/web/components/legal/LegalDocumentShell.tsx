import React from "react";
import Link from "next/link";
import { ShieldCheck, FileText, ArrowLeft } from "lucide-react";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import {
    LEGAL_CONTACT_EMAIL,
    LEGAL_EFFECTIVE_DATE,
    LEGAL_ENTITY_NAME,
    LEGAL_NAV_LINKS,
} from "@/lib/legal-docs";

interface LegalDocumentShellProps {
    currentPath: string;
    badge: string;
    title: string;
    subtitle: string;
    versionLabel?: string;
    children: React.ReactNode;
}

export function LegalDocumentShell({
    currentPath,
    badge,
    title,
    subtitle,
    versionLabel = `Effective ${LEGAL_EFFECTIVE_DATE}`,
    children,
}: LegalDocumentShellProps) {
    return (
        <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-slate-900">
            <MarketingNavbar />

            <main className="flex-1">
                <section className="border-b border-slate-200/80 bg-white">
                    <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary transition-colors mb-6"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Back to SchMgtPortal Home
                        </Link>

                        <div className="inline-flex items-center gap-2 rounded-full bg-primary/5 border border-primary/15 px-3.5 py-1 text-xs font-bold text-primary uppercase tracking-wider mb-4">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {badge}
                        </div>

                        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
                            {title}
                        </h1>
                        <p className="mt-3 text-base sm:text-lg text-slate-600 max-w-3xl leading-relaxed">
                            {subtitle}
                        </p>

                        <div className="mt-6 flex flex-wrap items-center gap-3 text-xs text-slate-500 font-medium">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold">
                                <FileText className="h-3.5 w-3.5 text-primary" />
                                {versionLabel}
                            </span>
                            <span>Operated by {LEGAL_ENTITY_NAME}</span>
                            <span>·</span>
                            <a
                                href={`mailto:${LEGAL_CONTACT_EMAIL}`}
                                className="text-primary font-semibold hover:underline"
                            >
                                {LEGAL_CONTACT_EMAIL}
                            </a>
                        </div>
                    </div>
                </section>

                <div className="container mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                    {/* Sidebar Quick Navigation */}
                    <aside className="lg:col-span-3">
                        <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-2">
                            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400 px-2 pb-1">
                                Legal &amp; NDPA Docs
                            </p>
                            <nav className="space-y-1" aria-label="Legal documentation navigation">
                                {LEGAL_NAV_LINKS.map((item) => {
                                    const active = item.href === currentPath;
                                    return (
                                        <Link
                                            key={item.href}
                                            href={item.href}
                                            className={`block rounded-xl px-3 py-2 text-xs sm:text-[13px] font-semibold transition-colors ${
                                                active
                                                    ? "bg-primary text-white shadow-xs"
                                                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                            }`}
                                        >
                                            {item.label}
                                        </Link>
                                    );
                                })}
                            </nav>
                        </div>
                    </aside>

                    {/* Document Body */}
                    <article className="lg:col-span-9 rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-8 text-sm sm:text-[15px] leading-relaxed text-slate-700">
                        {children}
                    </article>
                </div>
            </main>

            <MarketingFooter />
        </div>
    );
}

