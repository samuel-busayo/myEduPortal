import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ENDPOINTS, PORTAL_BASE_URL } from "../lib/config";

interface VersionInfo {
    version: string;
    releaseNotes?: string;
    pubDate?: string;
    downloads: {
        x64: string;
        x86: string;
        android?: string;
    };
}

interface UpdateCheckerProps {
    isOnline: boolean;
}

export function UpdateChecker({ isOnline }: UpdateCheckerProps) {
    const [updateAvailable, setUpdateAvailable] = useState(false);
    const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
    const [currentVersion, setCurrentVersion] = useState<string>("2.0.1");
    const [dismissed, setDismissed] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [arch, setArch] = useState<"x64" | "x86">("x64");

    const isAndroid = typeof navigator !== "undefined" && (
        /Android/i.test(navigator.userAgent) ||
        Boolean((window as any).__TAURI_ANDROID__)
    );

    useEffect(() => {
        if (!isOnline) return;

        let isMounted = true;

        const checkUpdate = async () => {
            try {
                let current = "2.0.1";
                try {
                    current = await getVersion();
                } catch {
                    // Fallback to default version if getVersion is not supported
                }
                if (isMounted) setCurrentVersion(current);

                // Fetch latest published version metadata (tries primary endpoint with fallback to portal)
                const endpointsToTry = [
                    ENDPOINTS.version,
                    `${PORTAL_BASE_URL}/api/cbt/version`,
                    `https://schmgtportal.app/api/cbt/version`
                ];

                const fetchWithTimeout = async (url: string): Promise<VersionInfo> => {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), 2500);
                    try {
                        const res = await fetch(url, { signal: controller.signal });
                        if (!res.ok) throw new Error(`HTTP ${res.status}`);
                        const data = await res.json();
                        if (!data?.version) throw new Error("Invalid version data");
                        return data;
                    } finally {
                        clearTimeout(timeoutId);
                    }
                };

                // Query endpoints concurrently and resolve with the fastest valid response
                const info = await Promise.any(
                    endpointsToTry.map(url => fetchWithTimeout(url))
                ).catch(() => null);

                if (!info || !info.version || !isMounted) return;

                if (isNewerVersion(info.version, current)) {
                    setVersionInfo(info);
                    setUpdateAvailable(true);
                    console.log(`[CBT] Update available: ${current} → ${info.version}`);
                }
            } catch (e) {
                console.warn("[CBT] Update check failed:", e);
            }
        };

        const timer = setTimeout(checkUpdate, 2500);
        return () => {
            isMounted = false;
            clearTimeout(timer);
        };
    }, [isOnline]);

    if (!updateAvailable || dismissed || !versionInfo) return null;

    const downloadUrl = isAndroid
        ? (versionInfo.downloads?.android || `${PORTAL_BASE_URL}/downloads/schmgtportal-cbt-android-${versionInfo.version}.apk`)
        : (arch === "x64" ? versionInfo.downloads.x64 : versionInfo.downloads.x86);

    const handleDownload = async () => {
        setIsDownloading(true);

        if (isAndroid) {
            // Android: Open APK download URL in system downloader / browser to trigger install
            try {
                await openUrl(downloadUrl);
            } catch (openErr) {
                console.warn("[CBT] plugin-opener openUrl failed on Android:", openErr);
                window.open(downloadUrl, "_blank");
            }
            setTimeout(() => setIsDownloading(false), 2000);
            return;
        }

        // Desktop: Try native silent installer executable
        try {
            await invoke("download_and_install_update", { url: downloadUrl });
        } catch (e) {
            console.warn("[CBT] Native auto-updater failed, falling back to direct download:", e);
            try {
                await openUrl(downloadUrl);
            } catch (openErr) {
                window.open(downloadUrl, "_blank");
            }
            setIsDownloading(false);
        }
    };

    return (
        <div className="fixed bottom-4 sm:bottom-6 right-4 sm:right-6 left-4 sm:left-auto z-[9999] max-w-sm sm:w-96 animate-in slide-in-from-bottom-5 duration-500">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 overflow-hidden ring-1 ring-black/5">
                {/* Header Banner */}
                <div className="bg-gradient-to-r from-indigo-900 via-primary to-indigo-950 px-5 py-4 flex items-center justify-between text-white">
                    <div className="flex items-center gap-3">
                        <div className="h-9 w-9 bg-white/15 rounded-2xl flex items-center justify-center backdrop-blur-sm border border-white/20 shrink-0">
                            <svg className="h-5 w-5 text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                        </div>
                        <div>
                            <p className="font-black text-xs uppercase tracking-wider text-indigo-100 flex items-center gap-1.5">
                                <span>Update Available</span>
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                            </p>
                            <p className="text-white font-black text-sm tracking-tight">
                                v{currentVersion} → <strong className="text-emerald-300">v{versionInfo.version}</strong>
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setDismissed(true)}
                        className="h-7 w-7 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors"
                        title="Dismiss update"
                    >
                        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body Content */}
                <div className="p-5 space-y-4">
                    {/* Platform Target Pill */}
                    {isAndroid ? (
                        <div className="flex items-center gap-2 p-2.5 bg-purple-50 rounded-2xl border border-purple-200/80 text-purple-900 text-xs">
                            <span className="font-black uppercase tracking-wider text-[10px] bg-purple-200 text-purple-800 px-2 py-0.5 rounded-lg">Android</span>
                            <span className="font-medium text-[11px] truncate">SchMgtPortal CBT Android APK (v{versionInfo.version})</span>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Architecture</span>
                            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl">
                                {(["x64", "x86"] as const).map((a) => (
                                    <button
                                        key={a}
                                        type="button"
                                        onClick={() => setArch(a)}
                                        className={`flex-1 h-8 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                                            arch === a
                                                ? "bg-white text-slate-900 shadow-sm"
                                                : "text-slate-500 hover:text-slate-800"
                                        }`}
                                    >
                                        {a === "x64" ? "Windows 64-bit" : "Windows 32-bit"}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Release Notes Excerpt */}
                    {versionInfo.releaseNotes && (
                        <p className="text-[11px] text-slate-600 font-medium leading-relaxed bg-slate-50 p-3 rounded-2xl border border-slate-100 max-h-20 overflow-y-auto">
                            {versionInfo.releaseNotes}
                        </p>
                    )}

                    {/* Action Buttons */}
                    <div className="flex items-center gap-2 pt-1">
                        <button
                            type="button"
                            onClick={() => setDismissed(true)}
                            className="h-11 px-4 rounded-2xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold text-xs uppercase tracking-wider transition-colors"
                        >
                            Later
                        </button>
                        <button
                            type="button"
                            onClick={handleDownload}
                            disabled={isDownloading}
                            className="flex-1 h-11 bg-primary hover:bg-primary/90 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-primary/25 active:scale-98 transition-all disabled:opacity-60 cursor-pointer"
                        >
                            {isDownloading ? (
                                <>
                                    <svg className="h-4 w-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                    </svg>
                                    <span>Downloading...</span>
                                </>
                            ) : (
                                <>
                                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                    </svg>
                                    <span>{isAndroid ? "Download APK Update" : "Download & Install"}</span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * Returns true if `latest` is a strictly newer semantic version than `current`.
 * Strips leading 'v' and compares major.minor.patch numeric components.
 */
function isNewerVersion(latest: string, current: string): boolean {
    if (!latest || !current) return false;
    const parse = (v: string) =>
        v.replace(/^v/i, "").split(".").map((n) => parseInt(n, 10) || 0);

    const [la = 0, lb = 0, lc = 0] = parse(latest);
    const [ca = 0, cb = 0, cc = 0] = parse(current);

    if (la !== ca) return la > ca;
    if (lb !== cb) return lb > cb;
    return lc > cc;
}
