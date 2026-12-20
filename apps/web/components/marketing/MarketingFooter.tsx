import Link from "next/link";
import Image from "next/image";
import { Lock, ArrowUpRight, MapPin, Mail, ShieldCheck } from "lucide-react";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";
import { CBT_RELEASE } from "@/lib/cbt-releases";

export function MarketingFooter() {
  return (
    <footer className="w-full bg-[#0E173A] text-slate-300 border-t border-white/10">
      <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="lg:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5 text-white font-bold text-lg tracking-tight">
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
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Cloud school management architecture and the offline-capable{" "}
              <strong className="text-slate-200 font-semibold">SchMgt UniPort</strong> native suite built for Nigerian and international K-12 institutions.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 bg-emerald-500/10 border border-emerald-400/20 px-3 py-1 rounded-full">
                <Lock className="h-3 w-3" />
                Tenant-Isolated Portals
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 bg-white/5 border border-white/10 px-3 py-1 rounded-full">
                <ShieldCheck className="h-3 w-3 text-secondary" />
                Daily Cloud Backups
              </span>
            </div>
          </div>

          {/* Product Column */}
          <div className="lg:col-span-2 space-y-3.5">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-white">Platform</h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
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
                <Link href="/#uniport" className="hover:text-white transition-colors">
                  CBT &amp; UniPort
                </Link>
              </li>
              <li>
                <Link href="/#onboarding" className="hover:text-white transition-colors">
                  Onboarding &amp; Trial
                </Link>
              </li>
              <li>
                <Link href="/#faq" className="hover:text-white transition-colors">
                  FAQ
                </Link>
              </li>
            </ul>
          </div>

          {/* Portals & Downloads Column */}
          <div className="lg:col-span-3 space-y-3.5">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-white">Apps &amp; Access</h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link href="/uniport" className="hover:text-white transition-colors inline-flex items-center gap-1">
                  Download UniPort v{UNIPORT_RELEASE.version}
                </Link>
              </li>
              <li>
                <a
                  href="https://demo.schmgtportal.com"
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
                  href="https://demo.schmgtportal.com/cbt-app/index.html"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors inline-flex items-center gap-1"
                >
                  Web CBT Room (Demo)
                  <ArrowUpRight className="h-3.5 w-3.5 opacity-70" />
                </a>
              </li>
              <li>
                <Link href="/register" className="text-secondary hover:text-amber-300 font-semibold transition-colors">
                  Create Free School Portal →
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Column */}
          <div className="lg:col-span-2 space-y-3.5">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-white">Contact</h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <a
                  href="mailto:genalphaedtechltd@gmail.com"
                  className="hover:text-white transition-colors inline-flex items-center gap-2 break-all"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>genalphaedtechltd@gmail.com</span>
                </a>
              </li>
              <li className="inline-flex items-center gap-2 text-slate-400">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>Lagos, Nigeria</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-7 border-t border-white/10 flex flex-col gap-4 text-xs text-slate-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-xs text-slate-300">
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
              <strong className="text-white font-semibold">GenAlpha EdTech Solution LTD</strong>.
            </p>
            <p className="text-slate-400">
              Web Portal · SchMgt UniPort v{UNIPORT_RELEASE.version} · CBT Engine v{CBT_RELEASE.version}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

