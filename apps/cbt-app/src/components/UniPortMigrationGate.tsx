import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from "lucide-react";
import type { SchoolConfig } from "../lib/auth";
import { PORTAL_BASE_URL } from "../lib/config";
import { cbtDb } from "../lib/db";
import { exitApplicationOrReturn } from "../lib/runtime";
import { SyncQueue } from "../lib/syncQueue";

interface UniPortVersionPayload {
  version: string;
  releaseNotes?: string;
  changelog?: string[];
  downloads: {
    x64: string;
    x86: string;
    android?: string;
  };
  checksums?: {
    x64?: string;
    x86?: string;
    android?: string;
  };
}

interface UpdateProgressPayload {
  stage: "downloading" | "verifying" | "installing";
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  message: string;
}

const FALLBACK_UNIPORT: UniPortVersionPayload = {
  version: "0.1.0",
  downloads: {
    x64: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x64-0.1.0.exe",
    x86: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-setup-x86-0.1.0.exe",
    android: "https://zq8vpt2omanjhknh.public.blob.vercel-storage.com/releases/uniport/schmgt-uniport-android-0.1.0.apk",
  },
  changelog: [
    "All-in-one Student, Teacher, Parent & Admin workspace + Offline CBT Exam Room",
    "WhatsApp-style offline SQLite caching with background sync & system notifications",
    "Signed desktop and Android packages with verified SHA-256 integrity",
  ],
};

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UniPortMigrationGate({
  schoolConfig,
}: {
  schoolConfig: SchoolConfig | null;
}) {
  const isAndroid =
    typeof navigator !== "undefined" &&
    (/Android/i.test(navigator.userAgent) || Boolean((window as any).__TAURI_ANDROID__));

  const [arch, setArch] = useState<"x64" | "x86">(() => {
    if (typeof navigator !== "undefined") {
      const ua = `${navigator.userAgent} ${(navigator as any).platform || ""}`.toLowerCase();
      if (ua.includes("win32") && !ua.includes("win64") && !ua.includes("wow64") && !ua.includes("x64")) {
        return "x86";
      }
    }
    return "x64";
  });

  const [uniportInfo, setUniportInfo] = useState<UniPortVersionPayload>(FALLBACK_UNIPORT);
  const [loadingManifest, setLoadingManifest] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncingPending, setSyncingPending] = useState(false);
  const [syncStatusNote, setSyncStatusNote] = useState<string | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [progress, setProgress] = useState<UpdateProgressPayload | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);

  const checkPendingScripts = useCallback(async (flushIfOnline = true) => {
    try {
      const before = ((await cbtDb.getPendingSubmissions()) as any[]) || [];
      setPendingCount(before.length);
      if (before.length > 0 && flushIfOnline && navigator.onLine) {
        setSyncingPending(true);
        setSyncStatusNote("Syncing pending offline exam submissions before migration...");
        await SyncQueue.processQueue();
        const after = ((await cbtDb.getPendingSubmissions()) as any[]) || [];
        setPendingCount(after.length);
        setSyncStatusNote(
          after.length === 0
            ? "All queued offline exam scripts have been safely synced to the portal."
            : `${after.length} exam script(s) still queued — connect to the internet and tap Sync Now before removing this app.`
        );
      } else if (before.length === 0) {
        setSyncStatusNote(null);
      }
    } catch {
      // Non-fatal SQLite read issue
    } finally {
      setSyncingPending(false);
    }
  }, []);

  const fetchUniPortRelease = useCallback(async () => {
    setLoadingManifest(true);
    const endpoints = Array.from(
      new Set([
        `${PORTAL_BASE_URL}/api/uniport/version`,
        "https://schmgtportal.com/api/uniport/version",
      ])
    );

    try {
      const res = await Promise.any(
        endpoints.map(async (u) => {
          const controller = new AbortController();
          const t = window.setTimeout(() => controller.abort(), 5000);
          try {
            const r = await fetch(`${u}?t=${Date.now()}`, {
              signal: controller.signal,
              cache: "no-store",
            });
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            const json = (await r.json()) as UniPortVersionPayload;
            if (!json?.version || !json?.downloads?.x64) throw new Error("Invalid manifest");
            return json;
          } finally {
            window.clearTimeout(t);
          }
        })
      );
      setUniportInfo(res);
    } catch {
      // Keep fallback metadata
    } finally {
      setLoadingManifest(false);
    }
  }, []);

  useEffect(() => {
    void checkPendingScripts(true);
    void fetchUniPortRelease();

    const onOnline = () => {
      void checkPendingScripts(true);
      void fetchUniPortRelease();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [checkPendingScripts, fetchUniPortRelease]);

  const openExternal = async (targetUrl: string) => {
    try {
      const { openUrl } = await import("@tauri-apps/plugin-opener");
      await openUrl(targetUrl);
    } catch {
      window.open(targetUrl, "_blank");
    }
  };

  const handleInstallUniPort = async () => {
    setInstallError(null);
    if (isAndroid) {
      const apkUrl = uniportInfo.downloads.android || "https://schmgtportal.com/uniport";
      await openExternal(apkUrl);
      return;
    }

    const downloadUrl = arch === "x64" ? uniportInfo.downloads.x64 : uniportInfo.downloads.x86;
    const expectedSha256 =
      arch === "x64" ? uniportInfo.checksums?.x64 || null : uniportInfo.checksums?.x86 || null;

    setIsInstalling(true);
    setProgress({
      stage: "downloading",
      downloadedBytes: 0,
      totalBytes: 0,
      percent: 0,
      message: `Connecting to download SchMgt UniPort v${uniportInfo.version}...`,
    });

    let unlisten: (() => void) | null = null;
    try {
      try {
        const { listen } = await import("@tauri-apps/api/event");
        unlisten = await listen<UpdateProgressPayload>("cbt-update-progress", (ev) => {
          setProgress(ev.payload);
        });
      } catch {
        // Progress subscription optional
      }

      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("download_and_install_update", {
        url: downloadUrl,
        expectedSha256,
        launchUniport: true,
      });
    } catch (err: any) {
      setIsInstalling(false);
      setProgress(null);
      setInstallError(
        typeof err === "string"
          ? err
          : err?.message || "Unable to install automatically. Use the direct download link below."
      );
    } finally {
      unlisten?.();
    }
  };

  const webCbtUrl = schoolConfig?.subdomain
    ? `https://${schoolConfig.subdomain}.schmgtportal.com/cbt-app/index.html`
    : `${PORTAL_BASE_URL}/cbt-app/index.html`;

  const activeDownloadUrl = isAndroid
    ? uniportInfo.downloads.android || "https://schmgtportal.com/uniport"
    : arch === "x64"
      ? uniportInfo.downloads.x64
      : uniportInfo.downloads.x86;

  return (
    <div className="min-h-screen w-full bg-slate-950 text-white flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-3xl bg-white text-slate-900 shadow-2xl border border-slate-200 overflow-hidden my-2 sm:my-auto">
        {/* Header */}
        <div className="bg-gradient-to-br from-[#141F52] via-indigo-950 to-slate-900 text-white p-5 sm:p-6 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 border border-amber-300/30 px-3 py-1 text-[11px] font-black uppercase tracking-wider text-amber-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              Final Standalone CBT Release (v2.0.7)
            </span>
            <span className="text-[11px] font-semibold text-indigo-200">
              Mandatory Upgrade to SchMgt UniPort
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Transition to SchMgt UniPort App
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            <strong>SchMgtPortal CBT v2.0.7</strong> is the final release of the standalone CBT app.
            All exams, assignments, practical suites, offline sync, and student portal features now live inside{" "}
            <strong className="text-white">SchMgt UniPort (v{uniportInfo.version})</strong>.
          </p>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-4">
          {/* Unsynced Submissions Safety Banner */}
          {pendingCount > 0 ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-black uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                  <WifiOff className="w-4 h-4 text-amber-700" />
                  {pendingCount} Pending Offline Exam Script{pendingCount === 1 ? "" : "s"} Detected
                </p>
                <p className="text-xs text-amber-800 leading-relaxed">
                  {syncStatusNote || "Sync queued answers to your school portal before uninstalling this CBT app."}
                </p>
              </div>
              <button
                type="button"
                disabled={syncingPending}
                onClick={() => void checkPendingScripts(true)}
                className="shrink-0 h-9 px-4 rounded-xl bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncingPending ? "animate-spin" : ""}`} />
                {syncingPending ? "Syncing..." : "Sync Now"}
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center gap-2.5 text-xs font-semibold text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {syncStatusNote || "No unsynced local exam scripts pending. Ready to transition to SchMgt UniPort."}
              </span>
            </div>
          )}

          {/* Windows Arch Picker */}
          {!isAndroid && (
            <div className="flex items-center justify-between gap-3 flex-wrap rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <Laptop className="w-4 h-4 text-primary" />
                Windows Architecture:
              </div>
              <div className="flex items-center gap-2">
                {(["x64", "x86"] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={isInstalling}
                    onClick={() => setArch(opt)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors ${arch === opt
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                      }`}
                  >
                    {opt === "x64" ? "64-bit (x64)" : "32-bit (x86)"}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Download & Install Progress */}
          {progress && (
            <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-indigo-950">
                <span>{progress.message}</span>
                <span>
                  {progress.percent}%{progress.downloadedBytes > 0 ? ` (${formatMb(progress.downloadedBytes)})` : ""}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-indigo-100 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-200"
                  style={{ width: `${Math.max(4, progress.percent)}%` }}
                />
              </div>
            </div>
          )}

          {installError && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 space-y-2.5">
              <p className="text-xs font-medium text-rose-800">{installError}</p>
              <button
                type="button"
                onClick={() => void openExternal(activeDownloadUrl)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold px-3.5 py-2 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Download {arch.toUpperCase()} Installer Directly in Browser</span>
              </button>
            </div>
          )}

          {/* Highlights */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-2">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-600">
              Why SchMgt UniPort (v{uniportInfo.version})?
            </p>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {(uniportInfo.changelog && uniportInfo.changelog.length > 0
                ? uniportInfo.changelog.slice(0, 3)
                : FALLBACK_UNIPORT.changelog!
              ).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {isAndroid && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mt-2">
                On Android, download and install the new signed <strong>SchMgt UniPort APK</strong> cleanly, then you may uninstall this standalone CBT app once any pending scripts are synced.
              </p>
            )}
          </div>

          {/* Primary Actions */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isInstalling || loadingManifest}
              onClick={() => void handleInstallUniPort()}
              className="w-full h-12 rounded-2xl bg-[#141F52] hover:bg-indigo-900 disabled:opacity-60 text-white font-black text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all"
            >
              {isAndroid ? <Smartphone className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              <span>
                {isInstalling
                  ? "Installing SchMgt UniPort..."
                  : isAndroid
                    ? `Download SchMgt UniPort APK (v${uniportInfo.version})`
                    : `Install & Launch SchMgt UniPort v${uniportInfo.version} (${arch})`}
              </span>
              {!isInstalling && <ArrowRight className="w-4 h-4" />}
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void openExternal(webCbtUrl)}
                className="h-10 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-primary" />
                Open Web CBT Player (Browser)
              </button>
              <button
                type="button"
                onClick={() => void openExternal("https://schmgtportal.com/uniport")}
                className="h-10 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs flex items-center justify-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5 text-primary" />
                UniPort Download Page &amp; Checksums
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>SchMgtPortal CBT v2.0.7 (End-of-Life Transition Build)</span>
            <button
              type="button"
              onClick={() => void exitApplicationOrReturn("/student/cbt")}
              className="inline-flex items-center gap-1 font-bold text-rose-600 hover:text-rose-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              Exit App
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

