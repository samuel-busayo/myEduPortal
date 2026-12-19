import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Download,
  ExternalLink,
  Laptop,
  MonitorCheck,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  WifiOff,
} from "lucide-react";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";
import { CBT_RELEASE } from "@/lib/cbt-releases";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { SchoolSignInButton } from "@/components/marketing/SchoolSignInButton";

export const metadata: Metadata = {
  title: `Download SchMgt UniPort v${UNIPORT_RELEASE.version} | Unified School & Exam App`,
  description: `Download SchMgt UniPort v${UNIPORT_RELEASE.version} for Windows (64-bit & 32-bit) and Android — offline-capable school portal and Exam Room app for Directors, Admins, Teachers, Parents, and Students.`,
  alternates: {
    canonical: "/uniport",
  },
};

const PLATFORMS = [
  {
    platform: "Windows Desktop (Recommended)",
    title: "Windows 64-bit Installer (.exe)",
    description:
      "Built for modern Windows 10 & 11 laptops and administrative desktops. Installs cleanly per user without requiring local administrator privileges.",
    href: UNIPORT_RELEASE.downloads.x64,
    action: `Download x64 v${UNIPORT_RELEASE.version}`,
    icon: Laptop,
    accent: "primary",
  },
  {
    platform: "Legacy Computer Labs",
    title: "Windows 32-bit x86 (.exe)",
    description:
      "Supports older 32-bit Windows school ICT workstations so every computer lab terminal can run both portal tools and CBT assessments.",
    href: UNIPORT_RELEASE.downloads.x86,
    action: `Download x86 v${UNIPORT_RELEASE.version}`,
    icon: Laptop,
    accent: "neutral",
  },
  {
    platform: "Android Phones & Tablets",
    title: "Android Universal App (.apk)",
    description:
      "Portrait dashboard access for Directors, Teachers, and Parents with automatic landscape orientation adaptation inside the CBT Exam Room.",
    href: UNIPORT_RELEASE.downloads.android,
    action: `Download APK v${UNIPORT_RELEASE.version}`,
    icon: Smartphone,
    accent: "secondary",
  },
] as const;

const MATRIX_ROWS = [
  {
    feature: "All 6 School Roles (Director, Admin, Class Teacher, Teacher, Parent, Student)",
    uniport: true,
    webPortal: true,
    webCbt: "Students only",
  },
  {
    feature: "Offline Vault + Automatic Sync on Reconnect",
    uniport: true,
    webPortal: "Live connection",
    webCbt: true,
  },
  {
    feature: "Isolated Proctored CBT, CBP & CBE Exam Room",
    uniport: true,
    webPortal: "Launches Web CBT",
    webCbt: true,
  },
  {
    feature: "Installable PWA (No App Store / APK Sideloading)",
    uniport: "Native Installer",
    webPortal: "Browser",
    webCbt: true,
  },
  {
    feature: "Light & Neon Dark Workspace Themes",
    uniport: true,
    webPortal: "Light / Dark",
    webCbt: "Light Exam Mode",
  },
];

export default function UniPortDownloadPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-slate-900">
      <MarketingNavbar />

      <main className="flex-1">
        {/* Hero */}
        <section className="w-full py-12 sm:py-16 bg-[#141F52] text-white border-b border-white/10">
          <div className="container max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to SchMgtPortal Overview
            </Link>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start sm:items-center gap-4 sm:gap-5">
                <Image
                  src="/schmgt-uniport-logo.png"
                  alt="SchMgt UniPort"
                  width={76}
                  height={76}
                  className="w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-2xl object-contain border border-white/20 shadow-lg bg-white p-1.5 shrink-0"
                />
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-secondary text-xs font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    Release v{UNIPORT_RELEASE.version} · Windows &amp; Android Suite
                  </div>
                  <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                    SchMgt UniPort &amp; Exam Apps
                  </h1>
                  <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
                    Run your full institution natively across Windows workstations and Android devices—uniting portal workflows, offline syncing, multi-ward parent linking, and an isolated Exam Room.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Download Matrix */}
        <section className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {PLATFORMS.map((item) => {
              const Icon = item.icon;
              return (
                <a
                  key={item.title}
                  href={item.href}
                  download
                  className="rounded-2xl border border-slate-200 bg-white hover:border-primary shadow-sm hover:shadow-md p-6 flex flex-col justify-between gap-6 transition-all"
                >
                  <div className="space-y-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center ${item.accent === "primary"
                          ? "bg-primary text-white"
                          : item.accent === "secondary"
                            ? "bg-secondary text-slate-900"
                            : "bg-slate-100 text-primary"
                        }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      {item.platform}
                    </p>
                    <h2 className="text-lg font-bold text-slate-900">{item.title}</h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <span className="pt-4 border-t border-slate-100 inline-flex items-center justify-between text-xs sm:text-sm font-bold text-primary">
                    {item.action}
                    <Download className="w-4 h-4" />
                  </span>
                </a>
              );
            })}
          </div>

          {/* Web CBT Companion Banner */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                <MonitorCheck className="h-4 w-4" />
                Zero-Install Browser Alternative
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Web CBT Exam Room &amp; Installable PWA (<span className="font-mono">/cbt-app</span>)
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Don&apos;t have time to install desktop binaries on every laptop? Every SchMgtPortal school subdomain already hosts an offline-capable Web CBT Progressive Web App at{" "}
                <span className="font-mono text-slate-800">/cbt-app</span> supporting MCQ auto-grading, practical suites, remember-login, and fullscreen exam proctoring.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="https://demo.schmgtportal.com/cbt-app/index.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
              >
                Try Web CBT Demo
                <ExternalLink className="h-4 w-4" />
              </a>
              <SchoolSignInButton variant="pill" label="Open School CBT" />
            </div>
          </div>

          {/* Core App Highlights */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5">
              <WifiOff className="w-5 h-5 text-primary" />
              <h3 className="text-base font-bold text-slate-900">Offline Vault + Auto-Sync</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Work cleanly during campus network interruptions; CA score edits, report comments, and queued CBT scripts sync automatically once online.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5">
              <Users className="w-5 h-5 text-primary" />
              <h3 className="text-base font-bold text-slate-900">In-App Onboarding &amp; Parent Hub</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Register new institutions, verify and link multiple wards across different school campuses as a parent, or reset passwords right inside UniPort.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5">
              <ShieldCheck className="w-5 h-5 text-primary" />
              <h3 className="text-base font-bold text-slate-900">Standalone CBT → UniPort Transition</h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Standalone SchMgtPortal CBT v{CBT_RELEASE.version} is the final standalone CBT build: it safely syncs pending offline scripts and transitions workstations to UniPort v{UNIPORT_RELEASE.version}, while the browser-based Web CBT Player continues seamlessly.
              </p>
            </div>
          </div>

          {/* Release Notes, Code Signing & SHA-256 Verification */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Release Notes, Code Signing &amp; SHA-256 Verification
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                  Every UniPort v{UNIPORT_RELEASE.version} and CBT v{CBT_RELEASE.version} installer is digitally signed and integrity-verified during in-app updates.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <a
                  href={UNIPORT_RELEASE.downloads.checksums}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  SHA256SUMS.txt
                </a>
                <a
                  href={UNIPORT_RELEASE.downloads.certificate}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
                >
                  Publisher Cert (.CER)
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-primary">
                  What&apos;s New in SchMgt UniPort v{UNIPORT_RELEASE.version}
                </h4>
                <ul className="space-y-1.5 text-xs sm:text-sm text-slate-600 list-disc pl-5">
                  {UNIPORT_RELEASE.changelog.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Verified Binary Checksums (SHA-256)
                </h4>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 font-mono text-[11px] text-slate-700 overflow-x-auto">
                  <div>
                    <span className="font-bold text-slate-900">UniPort x64 EXE:</span>{" "}
                    <span>{UNIPORT_RELEASE.checksums.x64 || "Generated at build"}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-900">UniPort x86 EXE:</span>{" "}
                    <span>{UNIPORT_RELEASE.checksums.x86 || "Generated at build"}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-900">UniPort Android APK:</span>{" "}
                    <span>{UNIPORT_RELEASE.checksums.android || "Generated at build"}</span>
                  </div>
                  <div className="pt-1 border-t border-slate-200">
                    <span className="font-bold text-slate-900">CBT v{CBT_RELEASE.version} x64 EXE:</span>{" "}
                    <span>{CBT_RELEASE.checksums.x64Exe || "Generated at build"}</span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-900">CBT v{CBT_RELEASE.version} Android APK:</span>{" "}
                    <span>{CBT_RELEASE.checksums.android || "Generated at build"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Platform Comparison Table */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900">
                Choose the Right Delivery Mode for Your Campus
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-3.5 px-6 font-semibold">Capability</th>
                    <th className="py-3.5 px-4 font-bold text-primary">SchMgt UniPort v{UNIPORT_RELEASE.version}</th>
                    <th className="py-3.5 px-4 font-semibold">Web School Portal</th>
                    <th className="py-3.5 px-4 font-semibold">Web CBT PWA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MATRIX_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-6 font-medium text-slate-800">{row.feature}</td>
                      {[row.uniport, row.webPortal, row.webCbt].map((val, idx) => (
                        <td key={idx} className="py-3.5 px-4 text-slate-600">
                          {val === true ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <Check className="h-4 w-4" />
                              Included
                            </span>
                          ) : (
                            <span>{val}</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-center pt-2">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
            >
              Provision a School Portal for UniPort
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

