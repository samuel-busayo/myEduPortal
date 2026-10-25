import { useEffect, useState } from "react";
import { DownloadCloud, CheckCircle2, AlertTriangle, RefreshCw, ShieldCheck } from "lucide-react";
import { SyncProgressUpdate } from "../lib/sync";

interface SyncProgressBarProps {
  progress: SyncProgressUpdate | null;
  isSyncing: boolean;
  isOnline: boolean;
  onSync: () => void;
  availableExamsCount?: number;
  lastVerifiedCount?: number;
}

export function SyncProgressBar({
  progress,
  isSyncing,
  isOnline,
  onSync,
  availableExamsCount = 0,
  lastVerifiedCount = 0,
}: SyncProgressBarProps) {
  // Show full success banner for 6 seconds after 100% completion
  const [showCompletionBadge, setShowCompletionBadge] = useState(false);

  useEffect(() => {
    if (progress?.stage === "completed" && progress.percent === 100) {
      setShowCompletionBadge(true);
      const timer = setTimeout(() => {
        setShowCompletionBadge(false);
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [progress?.stage, progress?.percent]);

  // ── 1. ACTIVE SYNCING STATE: PROGRESS BAR DISPLAY ───────────────────────────
  if (isSyncing || (progress && progress.stage !== "idle" && progress.stage !== "completed" && progress.stage !== "error")) {
    const percent = Math.max(8, Math.min(100, progress?.percent ?? 15));
    const message = progress?.message || "Syncing assessment packages...";

    return (
      <div className="bg-white border-2 border-indigo-200/90 rounded-2xl p-3.5 shadow-xl shadow-indigo-500/10 min-w-[320px] md:min-w-[420px] animate-in fade-in slide-in-from-top-1 duration-200 flex flex-col gap-2.5">
        {/* Top Info Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-600"></span>
            </span>
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-800 truncate" title={message}>
              {message}
            </p>
          </div>
          <span className="text-xs font-black font-mono text-indigo-600 shrink-0 bg-indigo-50 px-2 py-0.5 rounded-lg border border-indigo-100">
            {percent}%
          </span>
        </div>

        {/* Dynamic Animated Progress Track */}
        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/80 shadow-inner">
          <div
            className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-emerald-500 transition-all duration-300 ease-out relative overflow-hidden"
            style={{ width: `${percent}%` }}
          >
            {/* Shimmer light sweep animation */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer" />
          </div>
        </div>

        {/* Footer Guarantee Subtext */}
        <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest text-slate-400">
          <span className="flex items-center gap-1 text-indigo-600 font-bold">
            <ShieldCheck className="h-3 w-3" /> Atomic Assessment Verification
          </span>
          <span>
            {progress?.totalExams ? `${progress.totalExams} Available Assessment${progress.totalExams === 1 ? "" : "s"}` : "Bundling..."}
          </span>
        </div>
      </div>
    );
  }

  // ── 2. RECENT 100% COMPLETION ASSURANCE BANNER ──────────────────────────────
  if (showCompletionBadge && progress?.stage === "completed") {
    return (
      <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-3.5 shadow-lg shadow-emerald-500/10 min-w-[320px] md:min-w-[420px] animate-in zoom-in-95 duration-200 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[11px] font-black uppercase tracking-wider text-emerald-950">
                100% Synced & Verified
              </p>
              <p className="text-[10px] font-bold text-emerald-700">
                {progress.totalExams} Available Assessment{progress.totalExams === 1 ? "" : "s"} Ready Offline
              </p>
            </div>
          </div>
          <span className="text-xs font-black font-mono text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-lg border border-emerald-200">
            100%
          </span>
        </div>

        {/* 100% Solid Green Bar */}
        <div className="w-full h-2 bg-emerald-100 rounded-full overflow-hidden">
          <div className="h-full bg-emerald-500 rounded-full w-full" />
        </div>
      </div>
    );
  }

  // ── 3. ERROR RECOVERY STATE ─────────────────────────────────────────────────
  if (progress?.stage === "error") {
    return (
      <div className="bg-red-50 border-2 border-red-200 rounded-2xl p-3 shadow-md min-w-[320px] md:min-w-[420px] flex items-center justify-between gap-3 animate-in fade-in duration-200">
        <div className="flex items-center gap-2 overflow-hidden">
          <AlertTriangle className="h-5 w-5 text-red-500 shrink-0" />
          <div className="overflow-hidden">
            <p className="text-[11px] font-black uppercase tracking-wider text-red-900 truncate">
              Sync Interrupted
            </p>
            <p className="text-[10px] font-bold text-red-600 truncate">
              {progress.message || "Network issue. Existing offline vault safe."}
            </p>
          </div>
        </div>
        <button
          onClick={onSync}
          disabled={!isOnline}
          className="h-8 px-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 shrink-0 transition-all shadow-xs"
        >
          <RefreshCw className="h-3 w-3" /> Retry
        </button>
      </div>
    );
  }

  // ── 4. DEFAULT IDLE TRIGGER BUTTON ──────────────────────────────────────────
  return (
    <button
      onClick={onSync}
      disabled={isSyncing || !isOnline}
      className={`h-12 px-5 bg-white border-2 rounded-2xl flex items-center gap-3 transition-all active:scale-95 group shadow-sm ${
        !isOnline
          ? "border-slate-200 opacity-60 cursor-not-allowed"
          : "border-slate-100 hover:border-indigo-300 hover:shadow-md hover:shadow-indigo-500/5"
      }`}
    >
      <div className="h-8 w-8 rounded-xl bg-indigo-50 group-hover:bg-indigo-600 transition-colors flex items-center justify-center text-indigo-600 group-hover:text-white shrink-0">
        <DownloadCloud className="h-4.5 w-4.5" />
      </div>

      <div className="text-left">
        <p className="text-[11px] font-black text-slate-700 group-hover:text-indigo-600 uppercase tracking-wider leading-none transition-colors">
          {!isOnline ? "Offline Mode" : "Sync Assessments"}
        </p>
        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mt-1 flex items-center gap-1">
          {isOnline ? (
            <>
              <ShieldCheck className="h-2.5 w-2.5 text-emerald-500" />
              <span>
                {availableExamsCount > 0
                  ? `${availableExamsCount} Available Assessment${availableExamsCount === 1 ? "" : "s"}`
                  : lastVerifiedCount > 0
                  ? `${lastVerifiedCount} Assessments Synced`
                  : "All Assessments Synced"}
              </span>
            </>
          ) : (
            <span>Vault Encrypted</span>
          )}
        </p>
      </div>
    </button>
  );
}
