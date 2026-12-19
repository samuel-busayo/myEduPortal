import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  GraduationCap,
  Laptop,
  MonitorCheck,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  WifiOff,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";
import { MarketingNavbar } from "@/components/marketing/MarketingNavbar";
import { MarketingFooter } from "@/components/marketing/MarketingFooter";
import { RoleWorkflowExplorer } from "@/components/marketing/RoleWorkflowExplorer";
import { MarketingFaq } from "@/components/marketing/MarketingFaq";
import { SchoolSignInButton } from "@/components/marketing/SchoolSignInButton";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

const CAPABILITY_METRICS = [
  {
    value: "< 2 Mins",
    label: "Instant Subdomain",
    detail: "Auto-provisioned portal ready at yourschool.schmgtportal.com",
  },
  {
    value: "3 Terms + Cum.",
    label: "Nigerian Report Sheets",
    detail: "CA, Exams, Third-Term Cumulative averages & batch PDF broadsheets",
  },
  {
    value: "6 Unified Roles",
    label: "Coordinated Access",
    detail: "Director, Admin, Class Teacher, Subject Teacher, Parent & Student",
  },
  {
    value: "CBT · CBP · CBE",
    label: "Assessment Engine",
    detail: "Anti-cheat MCQ + offline Word, Spreadsheet & Slides practical suite",
  },
];

const ONBOARDING_STEPS = [
  {
    step: "01",
    title: "Provision Your Portal",
    description:
      "Register your Single or Multi-Campus institution in under two minutes and get your dedicated school domain immediately.",
  },
  {
    step: "02",
    title: "Import Classes, Staff & Students",
    description:
      "Upload students via CSV/XLSX bulk templates, configure class arms & subjects, and invite teachers and campus admins.",
  },
  {
    step: "03",
    title: "Publish Reports, Fees & Exams",
    description:
      "Teachers upload CA/exam spreadsheets or schedule timed CBT, CBP, and CBE papers while term billing stays organized.",
  },
  {
    step: "04",
    title: "Connect Parents & UniPort Apps",
    description:
      "Parents link siblings across campuses, review performance analytics & bills, and download signed term reports on Web or UniPort.",
  },
];

export default function MarketingPage() {
  return (
    <div className="flex flex-col min-h-screen bg-[#FAF9F5] text-slate-900">
      <MarketingNavbar />

      <main className="flex-1">
        {/* JSON-LD Structured Data for AEO / GEO */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "SoftwareApplication",
                  name: "SchMgtPortal & SchMgt UniPort",
                  applicationCategory: "EducationalApplication",
                  operatingSystem: "Web, Windows, Android",
                  offers: {
                    "@type": "Offer",
                    price: "0",
                    priceCurrency: "USD",
                    description:
                      "1-month full institutional trial with instant portal provisioning and SchMgt UniPort native apps.",
                  },
                  creator: {
                    "@id": "#organization",
                  },
                  featureList: [
                    "Instant Single & Multi-Campus School Domain Provisioning",
                    "Automated 6-Stage Digital Report Sheets & 3-Term Cumulative Broadsheets",
                    "SchMgt UniPort Native App for Windows & Android with Offline Auto-Sync",
                    "Dedicated Multi-Ward Parent Linking & Performance Analytics",
                    "CBT, CBP & CBE Offline-Resilient Assessment Engine on Web PWA, Desktop & Android",
                  ],
                },
                {
                  "@type": "Organization",
                  "@id": "#organization",
                  name: "GenAlpha EdTech Solution LTD",
                  email: "genalphaedtechltd@gmail.com",
                  url: "https://schmgtportal.com",
                  logo: "https://schmgtportal.com/schmgt_logo.png",
                },
              ],
            }),
          }}
        />

        {/* 1. Editorial Split Hero */}
        <section className="w-full pt-10 pb-14 sm:pt-14 sm:pb-20 lg:pt-16 lg:pb-24 bg-[#FAF9F5] border-b border-slate-200/80 overflow-hidden">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 rounded-full border border-slate-300/80 bg-white px-3.5 py-1.5 text-[11px] sm:text-xs font-bold uppercase tracking-[0.12em] text-primary shadow-2xs">
                  <span className="h-2 w-2 rounded-full bg-secondary" />
                  Built for Nigerian &amp; Global K-12 Schools
                </div>

                <h1 className="text-3xl sm:text-5xl lg:text-[52px] font-extrabold text-[#141F52] tracking-[-0.03em] leading-[1.08]">
                  Run Your Entire School—Reports, Fees &amp; Secure CBT—Without Paperwork
                </h1>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mx-auto lg:mx-0">
                  Launch a dedicated portal for your single or multi-campus school in minutes. Unite Directors, Administrators, Teachers, Parents, and Students on Web and{" "}
                  <strong className="text-slate-900 font-semibold">SchMgt UniPort</strong> (Windows &amp; Android) with offline sync and a proctored CBT/CBP/CBE exam room.
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
                  <Button
                    size="lg"
                    className="h-12 px-6 rounded-xl bg-primary text-white hover:bg-primary/90 font-semibold text-sm sm:text-base shadow-md"
                    asChild
                  >
                    <Link href="/register">
                      Create Free School Portal
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Link>
                  </Button>

                  <Button
                    variant="outline"
                    size="lg"
                    className="h-12 px-6 rounded-xl border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm sm:text-base"
                    asChild
                  >
                    <a href="https://demo.schmgtportal.com" target="_blank" rel="noopener noreferrer">
                      Explore Live Demo
                      <ExternalLink className="ml-2 h-4 w-4 opacity-70" />
                    </a>
                  </Button>
                </div>

                <div className="pt-1 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5 justify-center lg:justify-start">
                  <SchoolSignInButton label="Returning school? Find your portal sign-in →" />
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs font-medium text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    1-month full free trial
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Zero setup cost
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    Single &amp; Multi-Campus ready
                  </span>
                </div>
              </div>

              {/* Clean Live Product Stage */}
              <div className="lg:col-span-6 relative">
                <div className="rounded-2xl border border-slate-200/90 bg-white p-2 sm:p-3 shadow-2xl shadow-slate-900/10">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      <span className="text-xs font-semibold text-slate-700">
                        SchMgtPortal Cloud Workspace
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      yourschool.schmgtportal.com
                    </span>
                  </div>

                  <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-slate-950">
                    <video
                      src="/videos/heroSection_video.mp4"
                      poster="/adminView_Images/adminView1.webp"
                      preload="metadata"
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>

                {/* Compact proof strip underneath frame (non-overlapping on mobile, anchored cleanly) */}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center gap-3 shadow-2xs">
                    <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <Laptop className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">UniPort v{UNIPORT_RELEASE.version}</p>
                      <p className="text-[11px] text-slate-500 truncate">Windows &amp; Android offline sync</p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex items-center gap-3 shadow-2xs">
                    <div className="h-9 w-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                      <MonitorCheck className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">Web CBT PWA</p>
                      <p className="text-[11px] text-slate-500 truncate">Installable browser Exam Room</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Institutional Capability Metrics Bar */}
        <section className="w-full bg-white border-b border-slate-200">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              {CAPABILITY_METRICS.map((item) => (
                <div key={item.label} className="py-7 sm:px-6 first:sm:pl-0 last:sm:pr-0 space-y-1.5">
                  <p className="text-2xl font-extrabold text-[#141F52] tracking-tight tabular-nums">
                    {item.value}
                  </p>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    {item.label}
                  </p>
                  <p className="text-xs text-slate-500 leading-relaxed">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Authentic Leadership & Multi-Campus Narrative Band */}
        <section id="platform" className="w-full py-16 sm:py-24 bg-[#F4F6FA] border-b border-slate-200/80">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-6">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-lg">
                  <div className="relative aspect-[4/3]">
                    <Image
                      src="/images/school-leadership.jpg"
                      alt="School principal and academic coordinator reviewing institutional records"
                      fill
                      sizes="(max-width: 1024px) 100vw, 560px"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-4 sm:p-5 bg-white border-t border-slate-100 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-primary">
                        Institutional Governance
                      </p>
                      <p className="text-sm font-semibold text-slate-800 mt-0.5">
                        One platform for standalone schools and multi-campus groups
                      </p>
                    </div>
                    <Building2 className="h-6 w-6 text-slate-400 shrink-0" />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-6">
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Academic Operations Architecture
                  </p>
                  <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                    Structured for how real schools actually operate
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    Instead of stitching together spreadsheets, chat groups, separate CBT installers, and manual result booklets, SchMgtPortal runs your academic calendar, continuous assessments, fee invoices, and examinations inside one unified system.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      Single or Multi-Campus Control
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Operate Primary &amp; Secondary sections—or multiple branches—under one Director gateway with independent class/grading settings.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      Branded 6-Stage Result Workflow
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Customize grading scales, attendance counts, class-teacher remarks, and management signatures before publishing term PDFs.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      Parent Multi-Ward Linking
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Parents sign in from any enrolled child&apos;s campus and track every sibling&apos;s bills, e-notes, and CBT/CBP/CBE analytics together.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-1.5">
                    <h3 className="text-sm font-bold text-slate-900">
                      Custom School Domain &amp; Theme
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Every tenant receives a custom subdomain, crest watermark on reports, and school-branded portal + login pages.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Interactive Role Workflow Explorer */}
        <section id="roles" className="w-full py-16 sm:py-24 bg-white border-b border-slate-200">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl mx-auto text-center space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Purpose-Built Workspaces
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Select a role to inspect its live workflow
              </h2>
              <p className="text-sm sm:text-base text-slate-600">
                Dedicated interfaces ensure Directors, Administrators, Teachers, Parents, and Students only see the tools relevant to their responsibilities.
              </p>
            </div>

            <RoleWorkflowExplorer />
          </div>
        </section>

        {/* 5. Flagship Proof: Nigerian 3-Term Reports & Dual-Engine CBT Bento */}
        <section className="w-full py-16 sm:py-24 bg-[#FAF9F5] border-b border-slate-200">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Academic &amp; Assessment Precision
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Built around high-stakes Nigerian grading &amp; practical assessments
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Bento Card 1: Report Sheets */}
              <article className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between shadow-sm">
                <div className="p-6 sm:p-8 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800">
                    <FileSpreadsheet className="h-4 w-4 text-primary" />
                    3-Term Cumulative Report Engine
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    First, Second &amp; Third-Term Cumulative Sheets Without Manual Errors
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Designed cleanly for 18+ secondary subjects: combines CA columns, exams, First + Second + Current Term cumulative averages, Times Present/Absent/School Opened, class broadsheets, and custom school seals in one print-ready PDF.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <a
                      href="/report_sheetView/demo_reportSheet.pdf"
                      download
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-primary/90 transition-colors"
                    >
                      <Download className="h-4 w-4" />
                      Download Sample Report PDF
                    </a>
                  </div>
                </div>

                <div className="px-6 sm:px-8 pb-6">
                  <div className="relative aspect-[16/9] rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
                    <Image
                      src="/report_sheetView/demo_reportSheet.webp"
                      alt="Sample 3-term Nigerian digital report sheet"
                      fill
                      sizes="(max-width: 1024px) 100vw, 540px"
                      className="object-contain p-2"
                    />
                  </div>
                </div>
              </article>

              {/* Bento Card 2: CBT/CBP/CBE */}
              <article className="rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col justify-between shadow-sm">
                <div className="p-6 sm:p-8 space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-800">
                    <GraduationCap className="h-4 w-4 text-primary" />
                    Proctored CBT, CBP &amp; CBE Room
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                    Objective, Practical Office Suite &amp; Combined Assessments
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Enforce scheduled start/end dates, shuffle options while keeping clean A/B/C/D lettering, lock fullscreen + detect tab switches on MCQ tests, and run built-in Spreadsheet formulas, Document essays, and Slide decks for ICT practicals.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-1">
                    <a
                      href="https://demo.schmgtportal.com/cbt-app/index.html"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                    >
                      Launch Web CBT Demo
                      <ExternalLink className="h-4 w-4 opacity-70" />
                    </a>
                  </div>
                </div>

                <div className="px-6 sm:px-8 pb-6">
                  <div className="relative aspect-[16/9] rounded-xl border border-slate-200 bg-slate-900 overflow-hidden">
                    <Image
                      src="/images/cbt-computer-lab.jpg"
                      alt="Students taking computer-based exams inside a modern school lab"
                      fill
                      sizes="(max-width: 1024px) 100vw, 540px"
                      className="object-cover"
                    />
                  </div>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* 6. SchMgt UniPort Native Suite (Deep Institutional Navy Contrast Band) */}
        <section id="uniport" className="w-full py-16 sm:py-24 bg-[#141F52] text-white">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-secondary">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>SchMgt UniPort v{UNIPORT_RELEASE.version} · Native Desktop &amp; Mobile App</span>
                </div>

                <div className="flex items-start sm:items-center gap-4">
                  <Image
                    src="/schmgt-uniport-logo.png"
                    alt="SchMgt UniPort Icon"
                    width={64}
                    height={64}
                    className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-contain border border-white/20 bg-white p-1 shrink-0"
                  />
                  <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                    One Unified App Across Windows Labs &amp; Android Devices
                  </h2>
                </div>

                <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl">
                  Built for schools that want fast native performance alongside browser portals.{" "}
                  <strong className="text-white">SchMgt UniPort</strong> supports Directors, Admins, Teachers, Parents, and Students in one application—featuring Light &amp; Neon Dark modes, offline-resilient operations, and a built-in Student Portal ↔ Exam Room bridge.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div className="rounded-xl border border-white/15 bg-white/5 p-4 space-y-2">
                    <WifiOff className="h-5 w-5 text-secondary" />
                    <h3 className="text-sm font-bold text-white">Offline + Auto-Sync</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Enter CA scores, edit report comments, and queue exams offline; syncs when reconnected.
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/15 bg-white/5 p-4 space-y-2">
                    <Users className="h-5 w-5 text-secondary" />
                    <h3 className="text-sm font-bold text-white">Multi-Ward Parent App</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Sign in once, link siblings across campuses, and monitor assessment analytics &amp; bills.
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/15 bg-white/5 p-4 space-y-2">
                    <ShieldCheck className="h-5 w-5 text-secondary" />
                    <h3 className="text-sm font-bold text-white">Exam Room Bridge</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Students transition directly from portal dashboards into the isolated CBT/CBP/CBE workspace.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-white/15 bg-white text-slate-900 shadow-2xl overflow-hidden">
                  <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      Download SchMgt UniPort
                    </span>
                    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary font-mono">
                      v{UNIPORT_RELEASE.version}
                    </span>
                  </div>

                  <div className="p-6 space-y-3">
                    <a
                      href={UNIPORT_RELEASE.downloads.x64}
                      download
                      className="w-full h-11 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white font-semibold text-xs sm:text-sm flex items-center justify-between transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Laptop className="w-4 h-4 text-secondary" />
                        Windows 64-bit Installer (.exe)
                      </span>
                      <Download className="w-4 h-4" />
                    </a>

                    <a
                      href={UNIPORT_RELEASE.downloads.x86}
                      download
                      className="w-full h-11 px-4 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-900 font-semibold text-xs sm:text-sm flex items-center justify-between transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Laptop className="w-4 h-4 text-primary" />
                        Windows 32-bit x86 (.exe)
                      </span>
                      <Download className="w-4 h-4 text-slate-500" />
                    </a>

                    <a
                      href={UNIPORT_RELEASE.downloads.android}
                      download
                      className="w-full h-11 px-4 rounded-xl bg-secondary hover:bg-secondary/90 text-slate-900 font-bold text-xs sm:text-sm flex items-center justify-between transition-colors"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Smartphone className="w-4 h-4" />
                        Android Universal APK (.apk)
                      </span>
                      <Download className="w-4 h-4" />
                    </a>

                    <div className="pt-3 mt-1 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">Web CBT PWA also included on every school portal</span>
                      <Link
                        href="/uniport"
                        className="font-bold text-primary hover:underline inline-flex items-center gap-1 shrink-0"
                      >
                        Full Guide
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Onboarding & Transparent Trial Philosophy */}
        <section id="onboarding" className="w-full py-16 sm:py-24 bg-white border-b border-slate-200">
          <div className="container mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-12">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                  Implementation &amp; Trial Terms
                </p>
                <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                  Live in days, priced fairly for growing schools
                </h2>
              </div>

              <div className="rounded-xl border border-slate-200 bg-[#FAF9F5] px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    1-Month Free Institutional Trial
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Per-term billing scales only by active enrolled students afterward—zero per-teacher fees.
                  </p>
                </div>
                <Button asChild size="sm" className="bg-primary text-white hover:bg-primary/90 rounded-lg shrink-0">
                  <Link href="/register">Start Free Trial</Link>
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {ONBOARDING_STEPS.map((item) => (
                <article
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-[#FAF9F5] p-6 space-y-3"
                >
                  <span className="inline-flex h-9 px-3 items-center justify-center rounded-lg bg-white border border-slate-200 font-mono text-xs font-bold text-primary">
                    STEP {item.step}
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">{item.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 8. FAQ Accordion */}
        <section id="faq" className="w-full py-16 sm:py-24 bg-[#FAF9F5] border-b border-slate-200">
          <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="text-center space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                Common Questions
              </p>
              <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Answers for Proprietors, Admins &amp; ICT Leads
              </h2>
            </div>

            <MarketingFaq />
          </div>
        </section>

        {/* 9. Final Quiet CTA */}
        <section className="w-full py-16 sm:py-24 bg-white">
          <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center space-y-6">
            <h2 className="text-3xl sm:text-5xl font-extrabold text-[#141F52] tracking-tight leading-tight">
              Give your school a portal worthy of its reputation.
            </h2>
            <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto">
              Start your free 1-month institutional trial with instant portal provisioning, or inspect the live sandbox before onboarding your staff.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button
                size="lg"
                className="w-full sm:w-auto h-12 px-8 rounded-xl bg-primary text-white hover:bg-primary/90 font-semibold text-base shadow-md"
                asChild
              >
                <Link href="/register">
                  Create Free School Portal
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="w-full sm:w-auto h-12 px-7 rounded-xl border-slate-300 bg-white text-slate-800 hover:bg-slate-50 font-semibold text-base"
                asChild
              >
                <a href="https://demo.schmgtportal.com" target="_blank" rel="noopener noreferrer">
                  Try Live Demo
                </a>
              </Button>
            </div>
            <div className="pt-1 flex justify-center">
              <SchoolSignInButton variant="pill" label="Sign in to an existing school portal" />
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}

