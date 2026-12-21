import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { ENDPOINTS } from "../lib/config";
import { runtimeFetch } from "../lib/portalApi";
import { isAndroidRuntime, isTauriRuntime } from "../lib/runtimePlatform";

export const UNIPORT_CHECK_UPDATES_EVENT = "uniport:check-for-updates";

export function triggerAppUpdateCheck() {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(UNIPORT_CHECK_UPDATES_EVENT));
    }
}

interface VersionInfo {
    version: string;
    releaseNotes?: string;
    pubDate?: string;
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
    stage: string;
    downloadedBytes: number;
    totalBytes: number;
    percent: number;
    message: string;
}

function compareSemver(a: string, b: string): number {
    const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
    const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
        const va = pa[i] || 0;
        const vb = pb[i] || 0;
        if (va > vb) return 1;
        if (va < vb) return -1;
    }
    return 0;
}

function formatMb(bytes: number): string {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UpdateChecker({ isOnline }: { isOnline: boolean }) {
    const [isOpen, setIsOpen] = useState(false);
    const [status, setStatus] = useState<"idle" | "checking" | "available" | "up-to-date" | "error">("idle");
    const [errorMessage, setErrorMessage] = useState("");
    const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
    const [currentVersion, setCurrentVersion] = useState("0.1.1");
    const [isDownloading, setIsDownloading] = useState(false);
    const [progress, setProgress] = useState<UpdateProgressPayload | null>(null);
    const [arch, setArch] = useState<"x64" | "x86">("x64");

    const isAndroid = isAndroidRuntime();

    useEffect(() => {
        if (!isTauriRuntime()) return;
        getVersion()
            .then((v) => {
                if (v) setCurrentVersion(v);
            })
            .catch(() => { });
    }, []);

    const performCheck = useCallback(async () => {
        setIsOpen(true);
        if (!navigator.onLine && !isOnline) {
            setStatus("error");
            setErrorMessage("Connect to the internet to check for SchMgt UniPort updates.");
            return;
        }
        setStatus("checking");
        setErrorMessage("");
        setProgress(null);

        try {
            const sep = ENDPOINTS.UNIPORT_VERSION().includes("?") ? "&" : "?";
            const res = await runtimeFetch(`${ENDPOINTS.UNIPORT_VERSION()}${sep}t=${Date.now()}`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const info: VersionInfo = await res.json();
            setVersionInfo(info);
            const hasUpdate = compareSemver(info.version, currentVersion) > 0;
            setStatus(hasUpdate ? "available" : "up-to-date");
        } catch (err: any) {
            setStatus("error");
            setErrorMessage(err?.message || "Unable to reach SchMgt UniPort update server.");
        }
    }, [currentVersion, isOnline]);

    useEffect(() => {
        const handler = () => {
            void performCheck();
        };
        window.addEventListener(UNIPORT_CHECK_UPDATES_EVENT, handler);
        return () => window.removeEventListener(UNIPORT_CHECK_UPDATES_EVENT, handler);
    }, [performCheck]);

    useEffect(() => {
        if (!isTauriRuntime() || isAndroid) return;
        let unlisten: UnlistenFn | null = null;
        listen<UpdateProgressPayload>("uniport://update-progress", (e) => {
            setProgress(e.payload);
        })
            .then((fn) => {
                unlisten = fn;
            })
            .catch(() => { });
        return () => {
            unlisten?.();
        };
    }, [isAndroid]);

    const handleDownloadInstall = async () => {
        if (!versionInfo) return;
        setIsDownloading(true);
        setErrorMessage("");

        try {
            if (isAndroid) {
                const apkUrl = versionInfo.downloads.android;
                if (!apkUrl) throw new Error("Android APK URL not published yet.");
                try {
                    await openUrl(apkUrl);
                } catch {
                    window.open(apkUrl, "_blank", "noopener,noreferrer");
                }
                setProgress({
                    stage: "ready",
                    downloadedBytes: 0,
                    totalBytes: 0,
                    percent: 100,
                    message: "Opened download link in your device browser.",
                });
                setIsDownloading(false);
                return;
            }

            const exeUrl = versionInfo.downloads[arch] || versionInfo.downloads.x64;
            const expectedSha256 = versionInfo.checksums?.[arch] || versionInfo.checksums?.x64 || null;
            await invoke("download_and_install_update", {
                url: exeUrl,
                expectedSha256,
            });
        } catch (err: any) {
            setIsDownloading(false);
            setErrorMessage(err?.message || "Update installation failed.");
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            SchMgt UniPort Updates
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Installed v{currentVersion}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsOpen(false)}
                        className="px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                    >
                        Close
                    </button>
                </div>

                <div className="p-5 space-y-4 text-sm">
                    {status === "checking" && (
                        <p className="text-slate-600 dark:text-slate-300">
                            Checking SchMgt UniPort release manifest...
                        </p>
                    )}

                    {status === "up-to-date" && (
                        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-4 text-emerald-800 dark:text-emerald-300">
                            You are running the latest version of SchMgt UniPort (v{currentVersion}).
                        </div>
                    )}

                    {status === "error" && (
                        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-4 text-rose-700 dark:text-rose-300 space-y-2.5">
                            <p>{errorMessage}</p>
                            {!isAndroid && versionInfo && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const fallbackUrl =
                                            arch === "x86"
                                                ? versionInfo.downloads.x86
                                                : versionInfo.downloads.x64;
                                        void openUrl(fallbackUrl).catch(() => {
                                            window.open(fallbackUrl, "_blank", "noopener,noreferrer");
                                        });
                                    }}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                                >
                                    Download {arch} Installer in Browser
                                </button>
                            )}
                        </div>
                    )}

                    {status === "available" && versionInfo && (
                        <div className="space-y-4">
                            <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-4">
                                <p className="font-semibold text-blue-900 dark:text-blue-200">
                                    New Release v{versionInfo.version} Available
                                </p>
                                {versionInfo.releaseNotes && (
                                    <p className="text-xs text-blue-800/80 dark:text-blue-300/80 mt-1">
                                        {versionInfo.releaseNotes}
                                    </p>
                                )}
                            </div>

                            {!isAndroid && (
                                <div className="flex items-center gap-2 text-xs">
                                    <span className="text-slate-500">Installer architecture:</span>
                                    {(["x64", "x86"] as const).map((a) => (
                                        <button
                                            key={a}
                                            type="button"
                                            onClick={() => setArch(a)}
                                            className={`px-2.5 py-1 rounded-lg border font-medium ${arch === a
                                                ? "bg-slate-900 text-white border-slate-900 dark:bg-blue-600 dark:border-blue-600"
                                                : "border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                                }`}
                                        >
                                            Windows {a}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {progress && (
                                <div className="space-y-1.5">
                                    <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
                                        <span>{progress.message}</span>
                                        <span>
                                            {progress.percent}% ({formatMb(progress.downloadedBytes)})
                                        </span>
                                    </div>
                                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                        <div
                                            className="h-full bg-blue-600 transition-all"
                                            style={{ width: `${progress.percent}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            {errorMessage && (
                                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300 space-y-2">
                                    <p>{errorMessage}</p>
                                    {!isAndroid && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const fallbackUrl =
                                                    arch === "x86"
                                                        ? versionInfo.downloads.x86
                                                        : versionInfo.downloads.x64;
                                                void openUrl(fallbackUrl).catch(() => {
                                                    window.open(fallbackUrl, "_blank", "noopener,noreferrer");
                                                });
                                            }}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                                        >
                                            Download {arch} Installer in Browser
                                        </button>
                                    )}
                                </div>
                            )}

                            <button
                                type="button"
                                disabled={isDownloading}
                                onClick={handleDownloadInstall}
                                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold"
                            >
                                {isDownloading
                                    ? "Downloading & Installing..."
                                    : isAndroid
                                        ? "Download Update in Browser"
                                        : "Download & Install Update"}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

