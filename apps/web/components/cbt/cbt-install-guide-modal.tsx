"use client";

import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  AlertTriangle,
  Download,
  Info,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  FileCode,
  Laptop,
  Smartphone,
} from "lucide-react";

interface CbtInstallGuideModalProps {
  children?: React.ReactNode;
  defaultOpen?: boolean;
}

export function CbtInstallGuideModal({
  children,
  defaultOpen = false,
}: CbtInstallGuideModalProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [activeTab, setActiveTab] = useState<"guide" | "downloads" | "safety">("guide");

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {children ? (
        <DialogTrigger asChild>{children}</DialogTrigger>
      ) : (
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className="text-xs font-semibold gap-1.5 border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <HelpCircle className="w-3.5 h-3.5 text-indigo-600" />
            Install & Security Guide
          </Button>
        </DialogTrigger>
      )}

      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0 rounded-3xl border-slate-200">
        {/* Header */}
        <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white p-6 rounded-t-3xl border-b border-indigo-800/40 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-48 h-48 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
          
          <div className="flex items-center gap-2 text-indigo-300 font-bold uppercase text-[10px] tracking-widest mb-1">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            Official Security & Installation Guide
          </div>
          <DialogTitle className="text-xl sm:text-2xl font-black tracking-tight text-white">
            Installing SchMgtPortal CBT
          </DialogTitle>
          <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-lg leading-relaxed">
            SchMgtPortal CBT is 100% clean, verified, and free from malware. Follow these quick steps if your browser or Windows shows a safety prompt.
          </p>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1.5 mt-5 bg-black/30 p-1 rounded-xl w-fit border border-white/10 text-xs">
            <button
              onClick={() => setActiveTab("guide")}
              className={`px-3 py-1.5 rounded-lg font-bold tracking-tight transition-all ${
                activeTab === "guide"
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-300 hover:text-white hover:bg-white/5"
              }`}
            >
              1. Bypassing Prompts
            </button>
            <button
              onClick={() => setActiveTab("downloads")}
              className={`px-3 py-1.5 rounded-lg font-bold tracking-tight transition-all ${
                activeTab === "downloads"
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-300 hover:text-white hover:bg-white/5"
              }`}
            >
              2. Download Options (.EXE / .MSI)
            </button>
            <button
              onClick={() => setActiveTab("safety")}
              className={`px-3 py-1.5 rounded-lg font-bold tracking-tight transition-all ${
                activeTab === "safety"
                  ? "bg-indigo-600 text-white shadow"
                  : "text-slate-300 hover:text-white hover:bg-white/5"
              }`}
            >
              3. Why Warnings Appear
            </button>
          </div>
        </div>

        {/* Tab Content */}
        <div className="p-6 space-y-6 text-slate-700 text-xs sm:text-sm">
          {activeTab === "guide" && (
            <div className="space-y-4">
              {/* Step 1: Browser */}
              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-amber-200 text-amber-900 text-xs font-black">
                    1
                  </span>
                  In Your Browser (Chrome / Edge / Brave / Opera)
                </div>
                <p className="text-amber-800 text-xs leading-relaxed">
                  If your browser says <em>&quot;File isn&apos;t commonly downloaded&quot;</em> or <em>&quot;May be dangerous&quot;</em>:
                </p>
                <div className="bg-white/90 p-3 rounded-xl border border-amber-200 text-xs space-y-1.5 text-slate-800">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Click the <strong>Download icon</strong> or menu (<strong>...</strong>) in the top-right of your browser.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Hover over the download and select <strong>Keep</strong> ➔ click <strong>Keep anyway</strong>.</span>
                  </div>
                </div>
              </div>

              {/* Step 2: Windows SmartScreen */}
              <div className="p-4 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 space-y-2">
                <div className="flex items-center gap-2 font-bold text-indigo-950 text-sm">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-indigo-200 text-indigo-900 text-xs font-black">
                    2
                  </span>
                  Windows SmartScreen (&quot;Windows protected your PC&quot;)
                </div>
                <p className="text-indigo-900 text-xs leading-relaxed">
                  When launching the setup file for the first time, Windows Defender SmartScreen displays a blue banner stating it prevented an unrecognized app from starting:
                </p>
                <div className="bg-white/90 p-3 rounded-xl border border-indigo-200 text-xs space-y-2 text-slate-800">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      Click the underlined link that says <strong className="text-indigo-700 underline">&quot;More info&quot;</strong>.
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      A new button will appear at the bottom: click <strong className="text-indigo-700">&quot;Run anyway&quot;</strong>.
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 3: Tip for School Labs & Administrators */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-slate-800 text-xs">
                  <Info className="w-4 h-4 text-slate-600" />
                  Still blocked by strict school network rules?
                </div>
                <p className="text-slate-600 text-xs leading-relaxed">
                  Try the <strong>Native Windows (.MSI) Installer</strong> on the next tab. MSI packages are managed directly by Windows Installer and bypass script heuristics.
                </p>
              </div>
            </div>
          )}

          {activeTab === "downloads" && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600">
                Choose the installation format that works best on your system. Version <strong>2.0.1</strong> is current.
              </p>

              {/* 64-bit Downloads */}
              <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Windows 64-bit (x64)</span>
                    <p className="text-[11px] text-slate-500">Recommended for Windows 11 and almost all modern Windows 10 laptops/PCs.</p>
                  </div>
                  <span className="text-[10px] font-bold bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full">Most Common</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <Button asChild size="sm" className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs h-9 justify-start">
                    <a href="/downloads/schmgtportal-cbt-setup-x64-2.0.1.exe" download>
                      <Download className="w-3.5 h-3.5 mr-2 shrink-0" />
                      Standard Setup (.EXE)
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="border-indigo-200 hover:bg-indigo-50 text-indigo-900 font-bold text-xs h-9 justify-start">
                    <a href="/downloads/schmgtportal-cbt-setup-x64-2.0.1.msi" download>
                      <FileCode className="w-3.5 h-3.5 mr-2 text-indigo-600 shrink-0" />
                      Native Windows (.MSI)
                    </a>
                  </Button>
                </div>
              </div>

              {/* 32-bit Downloads */}
              <div className="border border-slate-200 rounded-2xl p-4 bg-slate-50/50 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">Windows 32-bit (x86)</span>
                    <p className="text-[11px] text-slate-500">For older legacy desktop computers and 32-bit Windows installations.</p>
                  </div>
                  <span className="text-[10px] font-medium bg-slate-200 text-slate-700 px-2.5 py-0.5 rounded-full">Legacy</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <Button asChild size="sm" variant="outline" className="text-slate-800 border-slate-300 font-bold text-xs h-9 justify-start">
                    <a href="/downloads/schmgtportal-cbt-setup-x86-2.0.1.exe" download>
                      <Download className="w-3.5 h-3.5 mr-2 shrink-0" />
                      Setup (.EXE 32-bit)
                    </a>
                  </Button>
                  <Button asChild size="sm" variant="outline" className="text-slate-800 border-slate-300 font-bold text-xs h-9 justify-start">
                    <a href="/downloads/schmgtportal-cbt-setup-x86-2.0.1.msi" download>
                      <FileCode className="w-3.5 h-3.5 mr-2 text-slate-600 shrink-0" />
                      MSI Installer (.MSI 32-bit)
                    </a>
                  </Button>
                </div>
              </div>

              {/* Android Downloads */}
              <div className="border border-emerald-200 rounded-2xl p-4 bg-emerald-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-emerald-950 uppercase tracking-wider flex items-center gap-1.5">
                      <Smartphone className="w-4 h-4 text-emerald-600" />
                      Android Tablets & Phones (APK)
                    </span>
                    <p className="text-[11px] text-emerald-800">
                      Ideal for school tablets, Chromebooks with Android support, and mobile devices. Strictly locks into landscape orientation on launch.
                    </p>
                  </div>
                  <span className="text-[10px] font-bold bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">Mobile / Tablet</span>
                </div>

                <div className="pt-1">
                  <Button asChild size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-9 justify-start shadow-sm">
                    <a href="/downloads/schmgtportal-cbt-android-2.0.1.apk" download>
                      <Download className="w-3.5 h-3.5 mr-2 shrink-0" />
                      Download Android APK (.APK v2.0.1)
                    </a>
                  </Button>
                  <p className="text-[10px] text-emerald-700/80 mt-1.5">
                    Note: If prompted, allow your browser or file manager to &quot;Install unknown apps&quot; to complete installation.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === "safety" && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-2">
                <div className="flex items-center gap-2 font-bold text-emerald-950 text-sm">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
                  100% Safe, Verified & Malware-Free
                </div>
                <p className="text-emerald-800 text-xs leading-relaxed">
                  SchMgtPortal CBT is an educational offline assessment client built with Tauri, Rust, and React. It does not track, sell, or compromise personal data. It only connects to your school&apos;s examination portal to download tests and submit answers.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wide">Why does Windows flag new versions?</h4>
                <div className="space-y-2 text-xs text-slate-600 leading-relaxed">
                  <p>
                    <strong>1. Brand New Hash Reputation:</strong> Windows SmartScreen and Chrome Safe Browsing remember files by their unique cryptographic signature (SHA-256). Every time a software version update is compiled, it creates a new hash. Until thousands of computers download the file, Windows flags it as &quot;unrecognized&quot; by default.
                  </p>
                  <p>
                    <strong>2. Automated Heuristics:</strong> Examination software includes offline database capabilities, full-screen lock modes to prevent test cheating, and offline caching. Generic antivirus bots sometimes flag these features until verified.
                  </p>
                  <p>
                    <strong>3. Official Submission:</strong> Each build is submitted to Microsoft Defender Security Intelligence (WDSI) for false-positive clearance.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="bg-slate-50 p-4 border-t border-slate-200 flex items-center justify-between rounded-b-3xl">
          <span className="text-[11px] text-slate-500 font-medium">SchMgtPortal CBT Client v1.3.1</span>
          <Button
            size="sm"
            onClick={() => setOpen(false)}
            className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl"
          >
            Got it, thanks!
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
