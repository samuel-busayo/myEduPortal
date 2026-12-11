import { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import {
  Zap,
  ArrowRight,
  UserPlus,
  FileText,
  Download,
  Lock,
  Monitor,
  Laptop,
  Smartphone,
  WifiOff,
  Users,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrowserVideo } from "@/components/browser-video";
import { AdminDashboardSlider } from "@/components/admin-dashboard-slider";
import { MobileNavSheet } from "./page-client";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default function MarketingPage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Header */}
      <header className="px-6 lg:px-12 h-16 flex items-center border-b bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="flex items-center gap-2 font-bold text-xl tracking-tight text-primary">
          <Image src="/schmgt_logo.png" alt="SchMgtPortal Logo" width={40} height={40} priority className="object-contain" style={{ height: "40px", width: "auto" }} />
          <span>SchMgtPortal</span>
        </div>
        <nav className="ml-auto hidden md:flex gap-6 items-center">
          <Link href="#features" className="text-sm font-medium hover:text-primary transition-colors">Features</Link>
          <Link href="#uniport" className="text-sm font-medium hover:text-primary transition-colors">SchMgt UniPort</Link>
          <Link href="#how-it-works" className="text-sm font-medium hover:text-primary transition-colors">How it works</Link>

          <Button size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 shadow rounded-md px-4" asChild>
            <Link href="/register">Get Started</Link>
          </Button>
        </nav>
        <div className="ml-auto md:hidden">
          <MobileNavSheet />
        </div>
      </header>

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
                  "name": "SchMgtPortal & SchMgt UniPort",
                  "applicationCategory": "EducationalApplication",
                  "operatingSystem": "Web, Windows, Android",
                  "offers": {
                    "@type": "Offer",
                    "price": "0",
                    "priceCurrency": "USD",
                    "description": "Free institutional trial with instant portal provisioning and SchMgt UniPort native apps."
                  },
                  "creator": {
                    "@id": "#organization"
                  },
                  "featureList": [
                    "Instant Single & Multi-Campus School Domain Provisioning",
                    "Automated 6-Stage Digital Report Sheets & Fee Billing",
                    "SchMgt UniPort Native App for Windows & Android with Offline Auto-Sync",
                    "Dedicated Parent Ward Linking & Student CBT Exam Room Bridge"
                  ]
                },
                {
                  "@type": "Organization",
                  "@id": "#organization",
                  "name": "GenAlpha EdTech Solution LTD",
                  "url": "https://schmgtportal.com",
                  "logo": "https://schmgtportal.com/schmgt_logo.png"
                }
              ]
            })
          }}
        />
        {/* Hero Section */}
        <section className="w-full pt-10 pb-20 lg:pt-16 lg:pb-32 bg-primary relative overflow-hidden text-white">
          <div className="absolute top-0 inset-x-0 h-px bg-white/10"></div>

          <div className="container px-4 md:px-6 mx-auto grid lg:grid-cols-2 gap-12 lg:gap-8 items-center relative z-10 w-full max-w-6xl">
            <div className="space-y-6 text-center lg:text-left pt-6 lg:pt-0 lg:-mt-8">
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl md:text-5xl lg:text-6xl leading-tight">
                Create Your School Portal in Minutes <br className="hidden sm:block" />
                <span className="text-secondary">No Setup Needed</span>
              </h1>
              <p className="max-w-[600px] text-slate-300 md:text-xl leading-relaxed mx-auto lg:mx-0">
                Manage single or multi-campus schools across Web and our native Windows &amp; Android app,{" "}
                <strong className="text-white">SchMgt UniPort</strong> — uniting Directors, Administrators, Teachers, Parents, and Students with offline sync and a built-in CBT Exam Room.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start pt-4">
                <Button size="lg" className="h-12 px-6 py-3 rounded-lg text-base shadow-xl hover:shadow-2xl hover:-translate-y-0.5 transition-all bg-secondary text-secondary-foreground hover:bg-secondary/90 border border-secondary" asChild>
                  <Link href="/register">Create Your Free School Portal <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </Button>
                <Button variant="outline" size="lg" className="h-12 px-6 py-3 rounded-lg text-base bg-white/5 border-white/20 text-white hover:bg-white/10 hover:text-white transition-all hover:-translate-y-0.5" asChild>
                  <a href="https://demo.schmgtportal.com" target="_blank" rel="noopener noreferrer">View Demo</a>
                </Button>
              </div>
              <div className="pt-1 flex justify-center lg:justify-start">
                <Link
                  href="#uniport"
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-200 hover:text-white transition"
                >
                  <Sparkles className="w-4 h-4 text-secondary" />
                  New: Explore SchMgt UniPort v0.0.6 for Windows &amp; Android →
                </Link>
              </div>
            </div>

            {/* Dashboard UI Preview Mockup */}
            <div className="relative mx-auto w-full max-w-lg lg:max-w-none mt-8 lg:mt-0 xl:scale-105 lg:translate-x-4">
              <div className="group rounded-xl border border-white/10 bg-slate-900/80 backdrop-blur-md shadow-2xl overflow-hidden transform perspective-1000 rotate-y-[-5deg] rotate-x-[2deg] transition-all duration-700 ease-out hover:rotate-y-0 hover:rotate-x-0 hover:scale-[1.02]">
                {/* Mockup Header */}
                <div className="h-10 border-b border-white/10 flex items-center px-4 gap-2 bg-slate-800/50">
                  <div className="w-3 h-3 rounded-full bg-rose-500 shadow-sm transition-transform group-hover:scale-110"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-500 shadow-sm transition-transform group-hover:scale-110 delay-75"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-sm transition-transform group-hover:scale-110 delay-150"></div>
                  <div className="ml-4 h-4 w-32 bg-white/10 rounded-full hidden sm:block"></div>
                </div>
                {/* Mockup Content */}
                <div className="relative aspect-[16/10] bg-slate-900 border-t border-white/10 overflow-hidden">
                  <video
                    src="/videos/heroSection_video.mp4"
                    poster="/adminView_Images/adminView1.webp"
                    preload="metadata"
                    autoPlay
                    loop
                    muted
                    playsInline
                    className="w-full h-full object-contain p-1 lg:p-2"
                    style={{ display: "block" }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Social Proof */}
        <section className="w-full py-12 bg-slate-50 border-b">
          <div className="container px-4 md:px-6 mx-auto text-center space-y-6">
            <h3 className="text-sm font-semibold tracking-wider text-slate-500 uppercase flex items-center justify-center gap-4">
              <span className="hidden sm:block w-12 h-px bg-slate-300"></span>
              Trusted by schools getting started with digital management
              <span className="hidden sm:block w-12 h-px bg-slate-300"></span>
            </h3>
            <div className="flex flex-wrap justify-center items-center gap-6 md:gap-12 text-slate-600 font-medium text-[13px] sm:text-sm">
              <span className="flex items-center gap-2">⚡ Portals created in seconds</span>
              <span className="flex items-center gap-2">⚡ Teachers uploading scores in minutes</span>
              <span className="flex items-center gap-2">⚡ Official reports generated instantly</span>
              <span className="flex items-center gap-2">⚡ Secure access for parents and students</span>
            </div>
          </div>
        </section>

        {/* Features Section */}
        <section id="features" className="w-full py-20 bg-white">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-slate-900">Everything you need to run your school</h2>
              <p className="mt-4 text-lg text-slate-500">Simple, fast, and built for real school workflows.</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
              <div className="flex flex-col items-start space-y-4 p-6 rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-1 transition-all relative">
                <div className="p-3 bg-primary/10 rounded-lg text-primary">
                  <Zap className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Get Your School Portal Instantly</h3>
                <p className="text-slate-600 leading-relaxed text-left">Register your school and your portal is ready immediately; no technical setup required.</p>
              </div>
              <div className="flex flex-col items-start space-y-4 p-6 rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-1 transition-all relative">
                <div className="p-3 bg-primary/10 rounded-lg text-primary">
                  <UserPlus className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Manage Students & Teachers Easily</h3>
                <p className="text-slate-600 leading-relaxed text-left">Add teachers, students, and classes in minutes from a simple admin dashboard.</p>
              </div>
              <div className="flex flex-col items-start space-y-4 p-6 rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-1 transition-all relative">
                <div className="p-3 bg-primary/10 rounded-lg text-primary">
                  <FileText className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Upload Scores & Generate Reports</h3>
                <p className="text-slate-600 leading-relaxed text-left">Teachers upload CA and exam scores, and report sheets are generated instantly.</p>
              </div>
              <article className="flex flex-col items-start space-y-4 p-6 rounded-xl border border-primary/20 bg-primary/5 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all relative overflow-hidden group">
                <div className="absolute top-0 right-0 overflow-hidden whitespace-nowrap bg-primary text-primary-foreground text-[10px] font-bold uppercase py-1 px-8 translate-x-[25px] translate-y-[15px] rotate-45 border-y border-primary/20 z-10 shadow-sm">Available Now</div>
                <div className="p-3 bg-primary text-white rounded-lg shadow-sm">
                  <Monitor className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">SchMgt UniPort &amp; CBT Engine</h3>
                <p className="text-slate-600 leading-relaxed text-left">Run your entire school offline with auto-sync on Windows &amp; Android via SchMgt UniPort, featuring the isolated CBT &amp; practical Exam Room.</p>
              </article>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="w-full py-20 bg-slate-50 border-t border-slate-200">
          <div className="container px-4 md:px-6 mx-auto max-w-5xl">
            <div className="text-center mb-16">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-slate-900">How It Works</h2>
            </div>
            <div className="grid md:grid-cols-3 gap-12 md:gap-8 relative">
              <div className="hidden md:block absolute top-[24px] left-[15%] w-[70%] h-px bg-slate-300 z-0"></div>
              {[
                { step: "1", title: "Register Your School in 1 Minute", desc: "Sign up and instantly get your personalized school domain (e.g. school.schmgtportal.com) automatically provisioned with zero technical setup." },
                { step: "2", title: "Add Teachers & Students", desc: "Easily set up your academic structure, assign subjects, and onboard your staff securely." },
                { step: "3", title: "Upload Scores & Conduct CBT Exams", desc: "Teachers upload scores or use the native CBT app for exams. Branded report sheets are generated immediately." }
              ].map((item, i) => (
                <article key={i} className="flex flex-col items-center text-center space-y-4 relative z-10 w-full bg-slate-50 pt-2 lg:pt-0">
                  <div className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold shadow-md ring-8 ring-slate-50">
                    {item.step}
                  </div>
                  <h3 className="text-xl font-bold text-slate-900 mt-2">{item.title}</h3>
                  <p className="text-slate-600 leading-relaxed max-w-[280px]">{item.desc}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Product Previews Section */}
        <section className="w-full py-24 bg-white overflow-hidden border-t border-slate-100">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="text-center mb-20">
              <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-slate-900">See Your School Portal in Action</h2>
            </div>

            <div className="space-y-24 max-w-6xl mx-auto">
              {/* Preview 1: Admin */}
              <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
                <div className="order-2 lg:order-1 space-y-6">
                  <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold bg-primary/5 text-primary border-primary/20">Admin View</div>
                  <h3 className="text-2xl sm:text-3xl font-bold text-slate-900">Unified Management Dashboard</h3>
                  <p className="text-slate-600 text-lg leading-relaxed">Oversee total students, teachers, and active classes at a glance. Add new staff securely without technical hurdles.</p>
                </div>
                <div className="order-1 lg:order-2">
                  <AdminDashboardSlider />
                </div>
              </div>

              {/* Preview 2: Teacher Upload */}
              <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
                <div className="order-1 lg:order-1 relative">
                  <BrowserVideo src="/videos/scoreUpload.mp4" />
                  <div className="absolute top-8 -left-4 lg:-left-8 w-full h-full border-2 border-dashed border-primary/20 rounded-xl -z-10"></div>
                </div>
                <div className="order-2 lg:order-2 space-y-6">
                  <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 border-emerald-200">Teacher View</div>
                  <h3 className="text-2xl sm:text-3xl font-bold text-slate-900">Frictionless Score Uploads</h3>
                  <p className="text-slate-600 text-lg leading-relaxed">Subject teachers can securely upload Continuous Assessment (CA) and Exam scores directly from spreadsheets in seconds.</p>
                </div>
              </div>

              {/* Preview 3: Student Report */}
              <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
                <div className="order-2 lg:order-1 space-y-6">
                  <div className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold bg-blue-50 text-blue-700 border-blue-200">Student Digital Report Sheet View</div>
                  <h3 className="text-2xl sm:text-3xl font-bold text-slate-900">Automated Digital Report Generation</h3>
                  <p className="text-slate-600 text-lg leading-relaxed">Experience the speed of automated academic processing. Securely generate and export professional, branded digital report sheets to PDF for students and parents instantly.</p>
                </div>
                <div className="order-1 lg:order-2 relative group">
                  <div className="rounded-xl border border-slate-200 bg-white shadow-2xl overflow-hidden transform hover:-translate-y-1 transition-all duration-500 hover:shadow-[0_20px_50px_-12px_rgba(0,0,0,0.15),0_0_30px_-5px_rgba(var(--primary-rgb,59,130,246),0.2)]">
                    <div className="h-10 bg-slate-100 border-b border-slate-200 flex items-center px-4 justify-between">
                      <div className="flex gap-2">
                        <div className="h-3 w-3 rounded-full bg-rose-400 shadow-sm transition-transform group-hover:scale-110"></div>
                        <div className="h-3 w-3 rounded-full bg-amber-400 shadow-sm transition-transform group-hover:scale-110 delay-75"></div>
                        <div className="h-3 w-3 rounded-full bg-emerald-400 shadow-sm transition-transform group-hover:scale-110 delay-150"></div>
                      </div>
                      <div className="h-4 w-32 bg-slate-200/50 rounded-full hidden sm:block"></div>
                      <div className="w-10"></div>
                    </div>
                    <div className="relative aspect-[16/10] bg-white border-b border-slate-100 overflow-hidden">
                      <Image
                        src="/report_sheetView/demo_reportSheet.webp"
                        alt="Student Report Sheet Preview"
                        fill
                        sizes="(max-width: 1024px) 100vw, 560px"
                        className="object-contain p-2"
                      />
                    </div>
                    <div className="p-4 bg-slate-50 flex justify-center">
                      <a
                        href="/report_sheetView/demo_reportSheet.pdf"
                        download
                        className="w-full h-12 bg-primary rounded-xl flex items-center justify-center gap-2 hover:bg-primary/90 transition-all font-bold text-white shadow-lg shadow-primary/20 active:scale-[0.98]"
                      >
                        <Download className="h-5 w-5" />
                        <span>Download Sample PDF</span>
                      </a>
                    </div>
                  </div>
                  <div className="absolute top-8 -right-4 lg:-right-8 w-full h-full border-2 border-dashed border-primary/20 rounded-xl -z-10"></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SchMgt UniPort Unified Native Suite Section */}
        <section id="uniport" className="w-full py-20 lg:py-24 bg-primary text-white border-t border-white/10">
          <div className="container px-4 md:px-6 mx-auto max-w-6xl">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-secondary">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>SchMgt UniPort v0.0.6 • Native Desktop &amp; Mobile Suite</span>
                </div>

                <div className="flex items-center gap-4">
                  <Image
                    src="/schmgt-uniport-logo.png"
                    alt="SchMgt UniPort Logo Icon"
                    width={72}
                    height={72}
                    className="w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-xl object-contain border border-white/20 bg-white p-1 shadow-md shrink-0"
                  />
                  <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-white">
                    One Unified App for Every School Role
                  </h2>
                </div>

                <p className="text-slate-300 text-base sm:text-lg leading-relaxed">
                  <strong className="text-white">SchMgt UniPort</strong> brings{" "}
                  <strong className="text-white">Directors, Administrators, Teachers, Class Teachers, Parents, and Students</strong>{" "}
                  together in a single Windows and Android app — featuring a guided setup flow, direct school &amp; multi-ward parent registration, in-app password reset, offline-first sync, and Light or Neon Dark modes.
                </p>

                <div className="grid sm:grid-cols-3 gap-4 pt-1">
                  <div className="flex flex-col items-start space-y-2.5 p-4 rounded-xl border border-white/15 bg-white/5">
                    <div className="p-2 bg-secondary/15 rounded-lg text-secondary">
                      <WifiOff className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-white">Offline + Auto-Sync</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Grade scores, edit 6-stage report sheets, and manage bills offline; edits sync automatically when online.
                    </p>
                  </div>

                  <div className="flex flex-col items-start space-y-2.5 p-4 rounded-xl border border-white/15 bg-white/5">
                    <div className="p-2 bg-secondary/15 rounded-lg text-secondary">
                      <Users className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-white">Multi-Ward Parent Hub</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Connect to your school code, verify unlinked Student IDs by name, inspect fee bills, and save PDF reports.
                    </p>
                  </div>

                  <div className="flex flex-col items-start space-y-2.5 p-4 rounded-xl border border-white/15 bg-white/5">
                    <div className="p-2 bg-secondary/15 rounded-lg text-secondary">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-white">Exam Room Bridge</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Students switch smoothly between the Student Portal and isolated offline CBT Exam Room with mobile orientation adaptation.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 relative">
                <div className="rounded-xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden">
                  <div className="h-10 bg-slate-100 border-b border-slate-200 flex items-center px-4 justify-between">
                    <div className="flex gap-2">
                      <div className="h-3 w-3 rounded-full bg-rose-400"></div>
                      <div className="h-3 w-3 rounded-full bg-amber-400"></div>
                      <div className="h-3 w-3 rounded-full bg-emerald-400"></div>
                    </div>
                    <span className="text-[11px] font-semibold text-slate-500">
                      SchMgt UniPort v0.0.6
                    </span>
                    <div className="w-8"></div>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="space-y-1">
                      <h3 className="text-lg font-bold text-slate-900">
                        Download SchMgt UniPort
                      </h3>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Available for Windows PCs and Android phones &amp; tablets. Existing CBT v2.0.6 exam installers remain supported.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <a
                        href={UNIPORT_RELEASE.downloads.x64}
                        download
                        className="w-full h-11 px-4 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs sm:text-sm flex items-center justify-between shadow-sm transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Laptop className="w-4 h-4" />
                          Windows 64-bit Installer (.exe)
                        </span>
                        <Download className="w-4 h-4" />
                      </a>

                      <a
                        href={UNIPORT_RELEASE.downloads.x86}
                        download
                        className="w-full h-11 px-4 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-900 font-semibold text-xs sm:text-sm flex items-center justify-between transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Laptop className="w-4 h-4 text-primary" />
                          Windows 32-bit x86 (.exe)
                        </span>
                        <Download className="w-4 h-4 text-slate-500" />
                      </a>

                      <a
                        href={UNIPORT_RELEASE.downloads.android}
                        download
                        className="w-full h-11 px-4 rounded-lg bg-secondary hover:bg-secondary/90 text-secondary-foreground font-bold text-xs sm:text-sm flex items-center justify-between shadow-sm transition-colors"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Smartphone className="w-4 h-4" />
                          Android Universal APK (.apk)
                        </span>
                        <Download className="w-4 h-4" />
                      </a>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Light &amp; Neon Dark Modes</span>
                      <Link
                        href="/uniport"
                        className="font-bold text-primary hover:underline inline-flex items-center gap-1"
                      >
                        Full UniPort Guide <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Continuous Evolution */}
        <section className="w-full py-24 bg-slate-50 border-t border-slate-200">
          <div className="container px-4 md:px-6 mx-auto text-center max-w-3xl">
            <div className="inline-flex items-center rounded-full border border-slate-200 px-4 py-1 text-xs font-semibold bg-white text-slate-600 mb-8 shadow-sm">
              What&apos;s Live + Next Horizon
            </div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl text-slate-900">Continuous Evolution</h2>
            <p className="mt-6 text-lg text-slate-600">
              Dedicated Parent Ward Portals, Multi-Campus Executive oversight, and offline-first Windows &amp; Android apps via SchMgt UniPort are live today — while GenAlpha EdTech continues advancing predictive AI academic analytics.
            </p>
          </div>
        </section>

        {/* CTA */}
        <section className="w-full py-24 bg-white relative overflow-hidden border-t border-slate-200">
          <div className="container px-4 md:px-6 mx-auto text-center space-y-8 max-w-3xl relative z-10">
            <div className="space-y-6">
              <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl text-slate-900">Create Your School Portal Today. It&apos;s Free and Fast</h2>
              <p className="text-slate-600 text-lg sm:text-xl font-medium">Get started in minutes. No setup required.</p>
            </div>
            <div className="pt-4">
              <Button size="lg" className="h-14 px-10 text-lg shadow-xl hover:shadow-2xl transition-all bg-primary text-primary-foreground hover:bg-primary/90 hover:-translate-y-1 border border-primary" asChild>
                <Link href="/register">Create Your Free Portal <ArrowRight className="ml-2 h-5 w-5" /></Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full py-12 px-6 bg-primary text-[#D1D5DB]">
        <div className="container mx-auto max-w-6xl grid md:grid-cols-3 gap-8 md:gap-12">
          {/* Brand Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-3 font-bold text-white text-xl">
              <Image src="/schmgt_logo.png" alt="SchMgtPortal Logo" width={32} height={32} className="object-contain" style={{ height: "32px", width: "auto" }} />
              <span>SchMgtPortal</span>
            </div>
            <p className="text-sm leading-relaxed max-w-xs">
              Cloud school portals and the native Windows &amp; Android SchMgt UniPort suite for Directors, Administrators, Teachers, Parents, and Students.
            </p>
            <div className="flex items-center gap-2 mt-4 text-xs font-medium text-emerald-300 bg-emerald-400/10 w-fit px-3 py-1.5 rounded-full border border-emerald-400/20">
              <Lock className="h-3 w-3" />
              Secure school data management
            </div>
          </div>

          {/* Navigation Column */}
          <div className="space-y-4 md:pl-12 lg:pl-20">
            <h4 className="text-white font-semibold">Product</h4>
            <ul className="space-y-3 text-sm">
              <li><Link href="#features" className="hover:text-white transition-colors">Features</Link></li>
              <li><Link href="#uniport" className="hover:text-white transition-colors">SchMgt UniPort</Link></li>
              <li><Link href="/uniport" className="hover:text-white transition-colors">Download App (v0.0.6)</Link></li>
              <li><Link href="#how-it-works" className="hover:text-white transition-colors">How it Works</Link></li>
              <li><Link href="/register" className="hover:text-white transition-colors text-secondary font-medium">Get Started</Link></li>
            </ul>
          </div>

          {/* Contact Column */}
          <div className="space-y-4">
            <h4 className="text-white font-semibold">Contact</h4>
            <ul className="space-y-3 text-sm">
              <li><a href="mailto:support@schmgtportal.org" className="hover:text-white transition-colors">support@schmgtportal.org</a></li>
              <li className="flex items-center gap-2">Lagos, Nigeria</li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="container mx-auto max-w-6xl mt-12 pt-8 border-t border-white/10 text-sm flex flex-col md:flex-row items-center justify-between gap-6">
          <p>© {new Date().getFullYear()} SchMgtPortal. A product of <strong className="text-secondary font-black">GenAlpha EdTech Solution</strong>.</p>
          <div className="flex items-center gap-2 text-xs font-medium text-secondary bg-secondary/10 px-3 py-1.5 rounded-full">
            <Zap className="h-3 w-3" />
            Fast and reliable access
          </div>
        </div>
      </footer>
    </div>
  );
}
