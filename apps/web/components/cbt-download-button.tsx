"use client";

import { useState, useEffect } from "react";
import { Download, X, MonitorPlay, HelpCircle, Smartphone } from "lucide-react";
import { Button } from "./ui/button";
import { CbtInstallGuideModal } from "./cbt/cbt-install-guide-modal";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";

export function CbtDownloadButton() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Only show if the user hasn't dismissed it
    const dismissed = localStorage.getItem("cbt_download_dismissed");
    if (!dismissed) {
      setIsVisible(true);
    }
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
    localStorage.setItem("cbt_download_dismissed", "true");
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end animate-in slide-in-from-bottom-8 fade-in duration-500">
      {/* Main Notification Bar */}
      <div className="bg-primary text-primary-foreground shadow-2xl rounded-2xl p-4 pr-12 flex items-center gap-4 relative border border-primary/20">
        {/* Dismiss Button */}
        <button
          onClick={handleDismiss}
          className="absolute top-2 right-2 text-primary-foreground/60 hover:text-white transition-colors bg-black/10 hover:bg-black/20 rounded-full p-1"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Icon */}
        <div className="h-10 w-10 bg-white/20 rounded-xl flex items-center justify-center shrink-0">
          <MonitorPlay className="w-5 h-5 text-white" />
        </div>

        {/* Text */}
        <div className="flex flex-col">
          <span className="text-sm font-bold tracking-tight">SchMgt UniPort App</span>
          <span className="text-[10px] text-primary-foreground/70 uppercase tracking-widest font-semibold mt-0.5">Unified Portal &amp; Offline CBT Engine</span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 ml-2">
          {/* Main 64-bit Download Button */}
          <Button
            asChild
            size="sm"
            className="bg-white text-primary hover:bg-slate-100 font-bold uppercase tracking-widest text-[10px] h-8 px-3 rounded-lg shadow-lg"
          >
            <a href={UNIPORT_RELEASE.downloads.x64} download>
              <Download className="w-3.5 h-3.5 mr-1.5" />
              x64 (v{UNIPORT_RELEASE.version})
            </a>
          </Button>

          {/* 32-bit Download Button */}
          <Button
            asChild
            size="sm"
            className="bg-white/10 text-white hover:bg-white/20 font-bold uppercase tracking-widest text-[10px] h-8 px-3 rounded-lg border border-white/10 shadow-lg"
          >
            <a href={UNIPORT_RELEASE.downloads.x86} download>
              <Download className="w-3.5 h-3.5 mr-1.5" />
              x86 (v{UNIPORT_RELEASE.version})
            </a>
          </Button>

          {/* Android APK Download Button */}
          <Button
            asChild
            size="sm"
            className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold uppercase tracking-widest text-[10px] h-8 px-3 rounded-lg shadow-lg border border-emerald-400/40"
          >
            <a href={UNIPORT_RELEASE.downloads.android} download>
              <Smartphone className="w-3.5 h-3.5 mr-1.5" />
              Android APK
            </a>
          </Button>

          {/* Security & Install Help Guide Modal */}
          <CbtInstallGuideModal>
            <button
              className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors border border-white/10 shadow-sm"
              title="Installation Guide & Antivirus Prompts"
            >
              <HelpCircle className="w-3.5 h-3.5 text-indigo-300" />
              <span className="hidden sm:inline">Help</span>
            </button>
          </CbtInstallGuideModal>
        </div>
      </div>
    </div>
  );
}
