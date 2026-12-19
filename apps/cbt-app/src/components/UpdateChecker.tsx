import { useState, useEffect, useCallback } from "react";
import { ENDPOINTS, PORTAL_BASE_URL } from "../lib/config";
import { isTauriRuntime } from "../lib/runtime";

import { CBT_CHECK_UPDATES_EVENT, triggerAppUpdateCheck } from "../lib/updateEvents";

export { CBT_CHECK_UPDATES_EVENT, triggerAppUpdateCheck };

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

interface UpdateCheckerProps {
    isOnline: boolean;
}

type CheckStatus = "idle" | "checking" | "available" | "up-to-date" | "error";
type UpdateStage = "downloading" | "verifying" | "installing";

interface UpdateProgressPayload {
    stage: UpdateStage;
    downloadedBytes: number;
    totalBytes: number;
    percent: number;
    message: string;
}

function formatMb(bytes: number): string {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UpdateChecker({ isOnline }: UpdateCheckerProps) {
    if (!isTauriRuntime()) {
        return null;
    }
    return <NativeUpdateChecker isOnline={isOnline} />;
}

function NativeUpdateChecker({ isOnline }: UpdateCheckerProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [status, setStatus] = useState<CheckStatus>("idle");
    const [errorMessage, setErrorMessage] = useState<string>("");
    const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
    const [currentVersion, setCurrentVersion] = useState<string>("2.0.7");
    const [isDownloading, setIsDownloading] = useState(false);
    const [updateProgress, setUpdateProgress] = useState<UpdateProgressPayload | null>(null);
    const [installError, setInstallError] = useState<string | null>(null);
    const [arch, setArch] = useState<"x64" | "x86">("x64");

    const isAndroid =
        typeof navigator !== "undefined" &&
        (/Android/i.test(navigator.userAgent) || Boolean((window as any).__TAURI_ANDROID__));

    // Read installed app version once on mount (no silent network polling)
    useEffect(() => {
        let isMounted = true;
        import("@tauri-apps/api/app")
            .then(({ getVersion }) => getVersion())
            .then((v) => {
                if (isMounted && v) setCurrentVersion(v);
            })
            .catch(() => {
                // Keep default 2.0.7 fallback
            });
        return () => {
            isMounted = false;
        };
    }, []);

    const performUpdateCheck = useCallback(async () => {
        setIsOpen(true);

        if (!navigator.onLine && !isOnline) {
            setStatus("error");
            setErrorMessage(
                "You are currently offline. Please connect to the internet to check for CBT app updates."
            );
            return;
        }

        setStatus("checking");
        setErrorMessage("");
        setInstallError(null);
        setUpdateProgress(null);

        try {
            let current = currentVersion || "2.0.7";
            try {
                const { getVersion } = await import("@tauri-apps/api/app");
                current = await getVersion();
                setCurrentVersion(current);
            } catch {
                // Fallback to state version
            }

            const endpointsToTry = Array.from(
                new Set([
                    ENDPOINTS.version,
                    `${PORTAL_BASE_URL}/api/cbt/version`,
                    "https://schmgtportal.com/api/cbt/version",
                ])
            );

            const fetchWithTimeout = async (url: string): Promise<VersionInfo> => {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 4500);
                try {
                    const res = await fetch(url, {
                        signal: controller.signal,
                        cache: "no-store",
                    });
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    const data = await res.json();
                    if (!data?.version) throw new Error("Invalid version data");
                    return data;
                } finally {
                    clearTimeout(timeoutId);
                }
            };

            const info = await Promise.any(
                endpointsToTry.map((url) => fetchWithTimeout(url))
            ).catch(() => null);

            if (!info || !info.version) {
                setStatus("error");
                setErrorMessage(
                    "Unable to reach the update server. Please check your network connection and try again."
                );
                return;
            }

            setVersionInfo(info);

            if (isNewerVersion(info.version, current)) {
                setStatus("available");
                console.log(`[CBT] Update available: ${current} → ${info.version}`);
            } else {
                setStatus("up-to-date");
            }
        } catch (e: any) {
            console.warn("[CBT] Update check failed:", e);
            setStatus("error");
            setErrorMessage(e?.message || "Failed to check for updates.");
        }
    }, [currentVersion, isOnline]);

    // Listen for explicit user-triggered "Check for Updates" button clicks
    useEffect(() => {
        const handleTrigger = () => {
            performUpdateCheck();
        };
        window.addEventListener(CBT_CHECK_UPDATES_EVENT, handleTrigger);
        return () => {
            window.removeEventListener(CBT_CHECK_UPDATES_EVENT, handleTrigger);
        };
    }, [performUpdateCheck]);

    if (!isOpen) return null;

    const downloadUrl =
        versionInfo &&
        (isAndroid
            ? versionInfo.downloads?.android ||
            `${PORTAL_BASE_URL}/downloads/schmgtportal-cbt-android-${versionInfo.version}.apk`
            : arch === "x64"
                ? versionInfo.downloads.x64
                : versionInfo.downloads.x86);

    const openDownloadInBrowser = async () => {
        if (!downloadUrl) return;
        try {
            const { openUrl } = await import("@tauri-apps/plugin-opener");
            await openUrl(downloadUrl);
        } catch (openErr) {
            console.warn("[CBT] plugin-opener openUrl failed:", openErr);
            window.open(downloadUrl, "_blank");
        }
    };

    const handleDownload = async () => {
        if (!downloadUrl) return;
        setIsDownloading(true);
        setInstallError(null);

        if (isAndroid) {
            await openDownloadInBrowser();
            setTimeout(() => setIsDownloading(false), 2000);
            return;
        }

        setUpdateProgress({
            stage: "downloading",
            downloadedBytes: 0,
            totalBytes: 0,
            percent: 0,
            message: "Connecting to SchMgtPortal update server...",
        });

        let unlisten: (() => void) | null = null;
        try {
            try {
                const { listen } = await import("@tauri-apps/api/event");
                unlisten = await listen<UpdateProgressPayload>(
                    "cbt-update-progress",
                    (event) => {
                        setUpdateProgress(event.payload);
                    }
                );
            } catch (listenErr) {
                console.warn("[CBT] Unable to subscribe to progress events:", listenErr);
            }

            const { invoke } = await import("@tauri-apps/api/core");
            const expectedSha256 =
                versionInfo?.checksums?.[arch] || versionInfo?.checksums?.x64 || null;
            await invoke("download_and_install_update", {
                url: downloadUrl,
                expectedSha256,
            });
            setUpdateProgress((prev) =>
                prev?.stage === "installing"
                    ? prev
                    : {
                          stage: "installing",
                          downloadedBytes: prev?.downloadedBytes ?? 0,
                          totalBytes: prev?.totalBytes ?? 0,
                          percent: 100,
                          message: "Installing update & restarting SchMgtPortal CBT...",
                      }
            );
        } catch (e: any) {
            console.warn("[CBT] In-app update failed:", e);
            const msg =
                typeof e === "string"
                    ? e
                    : e?.message || "Unable to complete in-app update. Please retry or download manually.";
            setInstallError(msg);
            setUpdateProgress(null);
            setIsDownloading(false);
        } finally {
            if (unlisten) {
                unlisten();
            }
        }
    };

    return (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden ring-1 ring-black/5">
                {/* Header Banner */}
                <div className="bg-gradient-to-r from-indigo-900 via-primary to-indigo-950 px-6 py-4 flex items-center justify-between text-white">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 bg-white/15 rounded-2xl flex items-center justify-center backdrop-blur-sm border border-white/20 shrink-0">
                            <svg
                                className="h-5 w-5 text-emerald-300"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2.5}
                                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                                />
                            </svg>
                        </div>
                        <div>
                            <p className="font-black text-xs uppercase tracking-wider text-indigo-100">
                                CBT Application Updater
                            </p>
                            <p className="text-white font-black text-sm tracking-tight">
                                Installed Version: v{currentVersion}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => !isDownloading && setIsOpen(false)}
                        disabled={isDownloading}
                        className="h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white/80 hover:text-white transition-colors disabled:opacity-50"
                        title="Close"
                    >
                        <svg
                            className="h-4 w-4"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2.5}
                                d="M6 18L18 6M6 6l12 12"
                            />
                        </svg>
                    </button>
                </div>

                {/* Body Content */}
                <div className="p-6 space-y-5">
                    {status === "checking" && (
                        <div className="py-8 text-center space-y-3">
                            <div className="h-12 w-12 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto">
                                <svg
                                    className="h-6 w-6 animate-spin text-indigo-600"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                >
                                    <circle
                                        className="opacity-25"
                                        cx="12"
                                        cy="12"
                                        r="10"
                                        stroke="currentColor"
                                        strokeWidth="4"
                                    />
                                    <path
                                        className="opacity-75"
                                        fill="currentColor"
                                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                    />
                                </svg>
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-black text-slate-900 uppercase tracking-wider">
                                    Checking for New Updates...
                                </p>
                                <p className="text-xs font-medium text-slate-600">
                                    Querying release server for the latest CBT Engine package.
                                </p>
                            </div>
                        </div>
                    )}

                    {status === "up-to-date" && (
                        <div className="space-y-5">
                            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3.5">
                                <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                    <svg
                                        className="h-5 w-5"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                        stroke="currentColor"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2.5}
                                            d="M5 13l4 4L19 7"
                                        />
                                    </svg>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-sm font-black text-emerald-950">
                                        Final Standalone Release (v{currentVersion})
                                    </p>
                                    <p className="text-xs font-medium text-emerald-800 leading-relaxed">
                                        SchMgtPortal CBT Engine <strong>v{currentVersion}</strong> is the final standalone release. All future desktop &amp; Android exam updates ship inside <strong>SchMgt UniPort</strong>.
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={performUpdateCheck}
                                    className="h-10 px-4 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs uppercase tracking-wider transition-colors"
                                >
                                    Check Again
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="h-10 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-wider transition-colors"
                                >
                                    Done
                                </button>
                            </div>
                        </div>
                    )}

                    {status === "error" && (
                        <div className="space-y-5">
                            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 space-y-1">
                                <p className="text-sm font-black">Update Check Failed</p>
                                <p className="text-xs font-medium text-rose-800 leading-relaxed">
                                    {errorMessage}
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setIsOpen(false)}
                                    className="h-10 px-4 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs uppercase tracking-wider transition-colors"
                                >
                                    Close
                                </button>
                                <button
                                    type="button"
                                    onClick={performUpdateCheck}
                                    className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-white font-black text-xs uppercase tracking-wider transition-colors"
                                >
                                    Retry Check
                                </button>
                            </div>
                        </div>
                    )}

                    {status === "available" && versionInfo && (
                        <div className="space-y-4">
                            <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 flex items-center justify-between">
                                <div>
                                    <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 block">
                                        New Version Ready
                                    </span>
                                    <span className="text-base font-black text-slate-900">
                                        v{currentVersion} →{" "}
                                        <span className="text-indigo-700">v{versionInfo.version}</span>
                                    </span>
                                </div>
                                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-black text-[10px] uppercase tracking-wider">
                                    Recommended
                                </span>
                            </div>

                            {isDownloading && !isAndroid && updateProgress ? (
                                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5">
                                    {/* Stage Indicators */}
                                    <div className="grid grid-cols-3 gap-1.5">
                                        {(
                                            [
                                                { key: "downloading", label: "1. Download" },
                                                { key: "verifying", label: "2. Verify" },
                                                { key: "installing", label: "3. Install" },
                                            ] as const
                                        ).map((step) => {
                                            const order = { downloading: 0, verifying: 1, installing: 2 };
                                            const currentIdx = order[updateProgress.stage];
                                            const stepIdx = order[step.key];
                                            const isDone = stepIdx < currentIdx;
                                            const isActive = stepIdx === currentIdx;

                                            return (
                                                <div
                                                    key={step.key}
                                                    className={`px-2 py-1.5 rounded-xl text-center text-[10px] font-black uppercase tracking-wider border transition-colors ${
                                                        isDone
                                                            ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                                            : isActive
                                                              ? "bg-indigo-50 border-indigo-300 text-indigo-700"
                                                              : "bg-white border-slate-200 text-slate-400"
                                                    }`}
                                                >
                                                    {isDone ? `✓ ${step.label.slice(3)}` : step.label}
                                                </div>
                                            );
                                        })}
                                    </div>

                                    {/* Percentage + Stage Title */}
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-black text-slate-900">
                                                {updateProgress.stage === "downloading"
                                                    ? "Downloading Update..."
                                                    : updateProgress.stage === "verifying"
                                                      ? "Verifying Package..."
                                                      : "Installing & Restarting..."}
                                            </span>
                                            <span className="text-xs font-black tabular-nums text-indigo-700">
                                                {updateProgress.percent}%
                                            </span>
                                        </div>

                                        <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all duration-300 ${
                                                    updateProgress.stage === "installing"
                                                        ? "bg-emerald-500 animate-pulse"
                                                        : updateProgress.totalBytes === 0 &&
                                                            updateProgress.percent === 0
                                                          ? "bg-primary animate-pulse"
                                                          : "bg-gradient-to-r from-indigo-600 via-primary to-emerald-500"
                                                }`}
                                                style={{
                                                    width: `${
                                                        updateProgress.totalBytes === 0 &&
                                                        updateProgress.percent === 0
                                                            ? 25
                                                            : Math.max(4, updateProgress.percent)
                                                    }%`,
                                                }}
                                            />
                                        </div>

                                        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-600">
                                            <span className="truncate">{updateProgress.message}</span>
                                            <span className="shrink-0 tabular-nums text-slate-700">
                                                {updateProgress.downloadedBytes > 0
                                                    ? updateProgress.totalBytes > 0
                                                        ? `${formatMb(updateProgress.downloadedBytes)} / ${formatMb(updateProgress.totalBytes)}`
                                                        : formatMb(updateProgress.downloadedBytes)
                                                    : "Preparing..."}
                                            </span>
                                        </div>
                                    </div>

                                    <p className="text-[11px] font-medium text-slate-600 leading-relaxed bg-white px-3 py-2 rounded-xl border border-slate-200/80">
                                        {updateProgress.stage === "installing"
                                            ? "Applying the update silently in the background. SchMgtPortal CBT will reopen automatically once complete."
                                            : "Downloading and installing inside the app — please keep this window open."}
                                    </p>
                                </div>
                            ) : (
                                <>
                                    {isAndroid ? (
                                        <div className="flex items-center gap-2 p-2.5 bg-purple-50 rounded-2xl border border-purple-200/80 text-purple-900 text-xs">
                                            <span className="font-black uppercase tracking-wider text-[10px] bg-purple-200 text-purple-800 px-2 py-0.5 rounded-lg">
                                                Android
                                            </span>
                                            <span className="font-semibold text-xs truncate">
                                                SchMgtPortal CBT Android APK (v{versionInfo.version})
                                            </span>
                                        </div>
                                    ) : (
                                        <div className="space-y-1.5">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                                Select System Architecture
                                            </span>
                                            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-2xl">
                                                {(["x64", "x86"] as const).map((a) => (
                                                    <button
                                                        key={a}
                                                        type="button"
                                                        onClick={() => setArch(a)}
                                                        className={`flex-1 h-8 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all ${arch === a
                                                                ? "bg-white text-slate-900 shadow-sm"
                                                                : "text-slate-600 hover:text-slate-900"
                                                            }`}
                                                    >
                                                        {a === "x64" ? "Windows 64-bit" : "Windows 32-bit"}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {versionInfo.releaseNotes && (
                                        <div className="space-y-1">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                                                What&apos;s New
                                            </span>
                                            <p className="text-xs text-slate-700 font-medium leading-relaxed bg-slate-50 p-3 rounded-2xl border border-slate-200 max-h-28 overflow-y-auto">
                                                {versionInfo.releaseNotes}
                                            </p>
                                        </div>
                                    )}

                                    {installError && (
                                        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 space-y-2">
                                            <p className="text-xs font-semibold text-red-700">
                                                {installError}
                                            </p>
                                            <button
                                                type="button"
                                                onClick={openDownloadInBrowser}
                                                className="text-[11px] font-black uppercase tracking-wider text-indigo-700 hover:underline cursor-pointer"
                                            >
                                                Download Installer in Browser Instead →
                                            </button>
                                        </div>
                                    )}

                                    <div className="flex items-center gap-2.5 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setIsOpen(false)}
                                            disabled={isDownloading}
                                            className="h-11 px-4 rounded-2xl border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold text-xs uppercase tracking-wider transition-colors"
                                        >
                                            Later
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleDownload}
                                            disabled={isDownloading}
                                            className="flex-1 h-11 bg-primary hover:bg-primary/90 text-white rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-primary/25 transition-all disabled:opacity-60 cursor-pointer"
                                        >
                                            {isDownloading ? (
                                                <>
                                                    <svg
                                                        className="h-4 w-4 animate-spin text-white"
                                                        fill="none"
                                                        viewBox="0 0 24 24"
                                                    >
                                                        <circle
                                                            className="opacity-25"
                                                            cx="12"
                                                            cy="12"
                                                            r="10"
                                                            stroke="currentColor"
                                                            strokeWidth="4"
                                                        />
                                                        <path
                                                            className="opacity-75"
                                                            fill="currentColor"
                                                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                                        />
                                                    </svg>
                                                    <span>Opening Download...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <svg
                                                        className="h-4 w-4"
                                                        fill="none"
                                                        viewBox="0 0 24 24"
                                                        stroke="currentColor"
                                                    >
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2.5}
                                                            d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                                                        />
                                                    </svg>
                                                    <span>
                                                        {installError
                                                            ? "Retry In-App Update"
                                                            : isAndroid
                                                              ? "Download & Install APK"
                                                              : "Download & Install Now"}
                                                    </span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    )}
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
        v
            .replace(/^v/i, "")
            .split(".")
            .map((n) => parseInt(n, 10) || 0);

    const [la = 0, lb = 0, lc = 0] = parse(latest);
    const [ca = 0, cb = 0, cc = 0] = parse(current);

    if (la !== ca) return la > ca;
    if (lb !== cb) return lb > cb;
    return lc > cc;
}
