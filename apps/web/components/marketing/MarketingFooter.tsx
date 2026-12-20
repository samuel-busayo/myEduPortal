import Link from "next/link";
import Image from "next/image";
import { Lock, ArrowUpRight, MapPin, Mail, ShieldCheck, MessageCircle } from "lucide-react";
import { MARKETING_CONTACT } from "@/lib/marketing-contact";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";
import { CBT_RELEASE } from "@/lib/cbt-releases";

export function MarketingFooter() {
  return (
    <footer className="w-full bg-[#092957] text-slate-200 border-t border-[#16477F]">
      <div className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-5 space-y-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-white font-[family-name:var(--font-marketing-display)] font-extrabold text-lg tracking-tight"
            >
              <Image
                src="/schmgt_logo.png"
                alt="SchMgtPortal Logo"
                width={32}
                height={32}
                className="object-contain"
                style={{ height: "32px", width: "auto" }}
              />
              <span>SchMgtPortal</span>
            </Link>
            <p className="text-sm text-slate-300 leading-relaxed max-w-sm">
              Institutional cloud school portal paired with the offline-capable{" "}
              <strong className="text-white font-semibold">SchMgt UniPort</strong> app for
              single &amp; multi-campus Nigerian and international K-12 schools.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-400/25 px-3 py-1 rounded-full">
                <Lock className="h-3 w-3" />
                Tenant-Isolated Portals
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 bg-[#16477F]/50 border border-[#16477F] px-3 py-1 rounded-full">
                <ShieldCheck className="h-3 w-3 text-[#F8C21A]" />
                Encrypted NDPA Backups
              </span>
            </div>
          </div>

          {/* Product Column */}
          <div className="lg:col-span-2 space-y-3.5">
            <h4 className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#F8C21A]">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/#platform" className="hover:text-white transition-colors">
                  Academic Engine
                </Link>
              </li>
              <li>
                <Link href="/#roles" className="hover:text-white transition-colors">
                  Role Workspaces
                </Link>
              </li>
              <li>
                <Link href="/#evidence" className="hover:text-white transition-colors">
                  Broadsheets &amp; CBT
                </Link>
              </li>
              <li>
                <Link href="/#onboarding" className="hover:text-white transition-colors">
                  1-Month Free Trial
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-white transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          {/* Apps & Access Column */}
          <div className="lg:col-span-2 space-y-3.5">
            <h4 className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#F8C21A]">
              Apps &amp; Access
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/uniport" className="hover:text-white transition-colors inline-flex items-center gap-1">
                  Download UniPort v{UNIPORT_RELEASE.version}
                </Link>
              </li>
              <li>
                <a
                  href={MARKETING_CONTACT.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors inline-flex items-center gap-1"
                >
                  Interactive Live Demo
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                </a>
              </li>
              <li>
                <a
                  href={MARKETING_CONTACT.demoCbtUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors inline-flex items-center gap-1"
                >
                  Web CBT Room (Demo)
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                </a>
              </li>
              <li>
                <Link href="/register" className="text-[#F8C21A] hover:underline font-bold transition-colors">
                  Create Free Portal →
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Column */}
          <div className="lg:col-span-3 space-y-3.5">
            <h4 className="text-xs font-extrabold uppercase tracking-[0.14em] text-[#F8C21A]">
              Onboarding &amp; Support
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-300">
              <li>
                <a
                  href={MARKETING_CONTACT.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors inline-flex items-center gap-2 font-semibold text-emerald-300"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>WhatsApp: {MARKETING_CONTACT.whatsappDisplay}</span>
                </a>
              </li>
              <li>
                <a
                  href={MARKETING_CONTACT.emailHref}
                  className="hover:text-white transition-colors inline-flex items-center gap-2 break-all"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                  <span>{MARKETING_CONTACT.email}</span>
                </a>
              </li>
              <li className="inline-flex items-center gap-2 text-slate-300">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-300" />
                <span>Lagos, Nigeria · Serving Schools Worldwide</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-7 border-t border-[#16477F] flex flex-col gap-4 text-xs text-slate-300">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-xs text-slate-200">
            <Link href="/privacy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-white transition-colors">
              Terms of Service
            </Link>
            <Link href="/dpa" className="hover:text-white transition-colors">
              Data Processing Agreement (DPA)
            </Link>
            <Link href="/cookies" className="hover:text-white transition-colors">
              Cookie Policy &amp; Preferences
            </Link>
            <Link href="/security" className="hover:text-white transition-colors">
              Security &amp; NDPA Posture
            </Link>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p>
              © {new Date().getFullYear()} SchMgtPortal · A product of{" "}
              <strong className="text-white font-semibold">{MARKETING_CONTACT.companyName}</strong>.
            </p>
            <p className="text-slate-300 font-[family-name:var(--font-marketing-mono)] text-[11px]">
              SchMgtPortal Web · UniPort v{UNIPORT_RELEASE.version} · CBT Engine v{CBT_RELEASE.version}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
