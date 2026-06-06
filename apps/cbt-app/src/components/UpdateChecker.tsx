import { useState, useEffect } from "react";
import { fetch } from "@tauri-apps/plugin-http";
import { openUrl } from "@tauri-apps/plugin-opener";
import { getVersion } from "@tauri-apps/api/app";
import { ENDPOINTS } from "../lib/config";

interface VersionInfo {
    version: string;
    releaseNotes: string;
    pubDate: string;
    downloads: { x64: string; x86: string };
}

interface UpdateCheckerProps {
    isOnline: boolean;
}

export function UpdateChecker({ isOnline }: UpdateCheckerProps) {
    const [updateAvailable, setUpdateAvailable] = useState(false);
    const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
    const [currentVersion, setCurrentVersion] = useState<string>("");
    const [dismissed, setDismissed] = useState(false);
    const [isDownloading, setIsDownloading] = useState(false);
    const [arch, setArch] = useState<"x64" | "x86">("x64");

    useEffect(() => {
        if (!isOnline) return;

        const checkUpdate = async () => {
            try {
                const current = await getVersion();
                setCurrentVersion(current);

                const response = await fetch(ENDPOINTS.version, { connectTimeout: 8000 } as any);
                if (!response.ok) return;

                const info: VersionInfo = await response.json();

                // Simple semantic version comparison (major.minor.patch)
                if (isNewerVersion(info.version, current)) {
                    setVersionInfo(info);
                    setUpdateAvailable(true);
                    console.log(`[CBT] Update available: ${current} → ${info.version}`);
                }
            } catch (e) {
                // Fail silently — update check should never break the app
                console.warn("[CBT] Update check failed:", e);
            }
        };

        // Check on mount, with a slight delay to avoid blocking login
        const timer = setTimeout(checkUpdate, 3000);
        return () => clearTimeout(timer);
    }, [isOnline]);

    if (!updateAvailable || dismissed || !versionInfo) return null;

    const downloadUrl = arch === "x64" ? versionInfo.downloads.x64 : versionInfo.downloads.x86;

    const handleDownload = async () => {
        setIsDownloading(true);
        try {
            // Open the installer download in the system browser
            // User downloads and runs it — NSIS installer handles the upgrade
            await openUrl(downloadUrl);
        } catch (e) {
            console.error("[CBT] Failed to open download URL:", e);
        } finally {
            setIsDownloading(false);
        }
    };

    return (
        <div className="fixed bottom-6 right-6 z-50 max-w-sm animate-in slide-in-from-bottom-4 duration-500">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden">
                {/* Header */}
                <div className="bg-gradient-to-r from-primary to-primary/80 px-5 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 bg-white/20 rounded-xl flex items-center justify-center">
                            <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                            </svg>
                        </div>
                        <div>
                            <p className="text-white font-black text-[11px] uppercase tracking-widest">Update Available</p>
                            <p className="text-white/70 text-[10px] font-bold">v{currentVersion} → v{versionInfo.version}</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setDismissed(true)}
                        className="h-7 w-7 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
                    >
                        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className="p-5 space-y-4">
                    <p className="text-xs text-slate-600 font-medium leading-relaxed">
                        {versionInfo.releaseNotes}
                    </p>

                    {/* Arch selector */}
                    <div className="flex items-center gap-2 bg-slate-50 rounded-xl p-1">
                        {(["x64", "x86"] as const).map((a) => (
                            <button
                                key={a}
                                onClick={() => setArch(a)}
                                className={`flex-1 h-8 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                                    arch === a
                                        ? "bg-white text-slate-900 shadow-sm"
                                        : "text-slate-400 hover:text-slate-600"
                                }`}
                            >
                                {a === "x64" ? "64-bit" : "32-bit"}
                            </button>
                        ))}
                    </div>

                    {/* Download button */}
                    <button
                        onClick={handleDownload}
                        disabled={isDownloading}
                        className="w-full h-10 bg-primary text-white rounded-xl text-[11px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-60"
                    >
                        {isDownloading ? (
                            <>
                                <svg className="h-3.5 w-3.5 animate-spin" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                                Opening Download...
                            </>
                        ) : (
                            <>
                                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                </svg>
                                Download v{versionInfo.version} ({arch})
                            </>
                        )}
                    </button>

                    <p className="text-[10px] text-slate-400 text-center font-medium">
                        The installer will launch automatically after download. Close this app first.
                    </p>
                </div>
            </div>
        </div>
    );
}

/**
 * Returns true if `latest` is a newer semantic version than `current`.
 * Example: isNewerVersion("1.0.1", "1.0.0") → true
 */
function isNewerVersion(latest: string, current: string): boolean {
    const parse = (v: string) => v.split(".").map(Number);
    const [la, lb, lc] = parse(latest);
    const [ca, cb, cc] = parse(current);
    if (la !== ca) return la > ca;
    if (lb !== cb) return lb > cb;
    return lc > cc;
}
