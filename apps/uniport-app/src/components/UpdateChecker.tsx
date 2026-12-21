import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getVersion } from "@tauri-apps/api/app";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { DownloadCloud, Pause, Play, X } from "lucide-react";
import { ENDPOINTS } from "../lib/config";
import { runtimeFetch } from "../lib/portalApi";
import { isAndroidRuntime, isTauriRuntime } from "../lib/runtimePlatform";
import {
    compareSemver,
    formatByteSize,
    formatEtaDuration,
    formatTransferSpeed,
    type UpdateProgressPayload,
} from "../lib/updateUtils";
import { CircularLoadingSpinner } from "./shared/SectionSkeleton";

export const UNIPORT_CHECK_UPDATES_EVENT = "uniport:check-for-updates";

export function triggerAppUpdateCheck() {
    if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(UNIPORT_CHECK_UPDATES_EVENT));
    }
}

interface VersionInfo {
    version: string;
    releaseNotes?: string;
    changelog?: string[];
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
    sizes?: {
        x64?: number;
        x86?: number;
        android?: number;
    };
}

export function UpdateChecker({ isOnline }: { isOnline: boolean }) {
    const [isOpen, setIsOpen] = useState(false);
    const [isBackgrounded, setIsBackgrounded] = useState(false);
    const [status, setStatus] = useState<
        "idle" | "checking" | "available" | "up-to-date" | "error"
    >("idle");
    const [errorMessage, setErrorMessage] = useState("");
    const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
    const [currentVersion, setCurrentVersion] = useState("0.1.2");
    const [arch, setArch] = useState<"x64" | "x86">("x64");
    const [probedSizes, setProbedSizes] = useState<Record<string, number>>({});
    const [progress, setProgress] = useState<UpdateProgressPayload | null>(null);
    const [androidPermissionNeeded, setAndroidPermissionNeeded] = useState(false);

    const isAndroid = isAndroidRuntime();

    useEffect(() => {
        if (!isTauriRuntime()) return;
        getVersion()
            .then((v) => {
                if (v) setCurrentVersion(v);
            })
            .catch(() => {});
    }, []);

    const activePlatformKey = isAndroid ? "android" : arch;
    const activeDownloadUrl = useMemo(() => {
        if (!versionInfo) return "";
        if (isAndroid) return versionInfo.downloads.android || "";
        return versionInfo.downloads[arch] || versionInfo.downloads.x64 || "";
    }, [arch, isAndroid, versionInfo]);

    const activeExpectedSha256 = useMemo(() => {
        if (!versionInfo?.checksums) return undefined;
        if (isAndroid) return versionInfo.checksums.android || undefined;
        return versionInfo.checksums[arch] || versionInfo.checksums.x64 || undefined;
    }, [arch, isAndroid, versionInfo]);

    const expectedTotalBytes = useMemo(() => {
        if (progress?.totalBytes && progress.totalBytes > 0) {
            return progress.totalBytes;
        }
        const manifestSize = versionInfo?.sizes?.[activePlatformKey];
        if (manifestSize && manifestSize > 0) return manifestSize;
        if (activeDownloadUrl && probedSizes[activeDownloadUrl]) {
            return probedSizes[activeDownloadUrl]!;
        }
        return 0;
    }, [activeDownloadUrl, activePlatformKey, probedSizes, progress?.totalBytes, versionInfo]);

    // Probe file size when missing from manifest
    useEffect(() => {
        if (!isOpen || status !== "available" || !activeDownloadUrl) return;
        if (expectedTotalBytes > 0) return;

        let cancelled = false;
        const probe = async () => {
            try {
                if (isTauriRuntime() && !isAndroid) {
                    const bytes = await invoke<number>("get_remote_file_size", {
                        url: activeDownloadUrl,
                    });
                    if (!cancelled && bytes > 0) {
                        setProbedSizes((prev) => ({ ...prev, [activeDownloadUrl]: bytes }));
                    }
                } else {
                    const res = await runtimeFetch(activeDownloadUrl, { method: "HEAD" });
                    const cl = Number(res.headers.get("content-length") || 0);
                    if (!cancelled && cl > 0) {
                        setProbedSizes((prev) => ({ ...prev, [activeDownloadUrl]: cl }));
                    }
                }
            } catch {
                // Non-blocking size probe
            }
        };
        void probe();
        return () => {
            cancelled = true;
        };
    }, [activeDownloadUrl, expectedTotalBytes, isAndroid, isOpen, status]);

    const performCheck = useCallback(async () => {
        setIsOpen(true);
        setIsBackgrounded(false);

        const activeStage = progress?.stage;
        if (
            activeStage === "downloading" ||
            activeStage === "paused" ||
            activeStage === "ready" ||
            activeStage === "verifying"
        ) {
            // Re-open existing active download card instead of wiping progress
            if (versionInfo) {
                setStatus("available");
                return;
            }
        }

        if (!navigator.onLine && !isOnline) {
            setStatus("error");
            setErrorMessage(
                "Connect to the internet to check for SchMgt UniPort updates."
            );
            return;
        }
        setStatus("checking");
        setErrorMessage("");
        setAndroidPermissionNeeded(false);

        try {
            const sep = ENDPOINTS.UNIPORT_VERSION().includes("?") ? "&" : "?";
            const res = await runtimeFetch(
                `${ENDPOINTS.UNIPORT_VERSION()}${sep}t=${Date.now()}`
            );
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const info: VersionInfo = await res.json();
            setVersionInfo(info);
            const hasUpdate = compareSemver(info.version, currentVersion) > 0;
            setStatus(hasUpdate ? "available" : "up-to-date");
        } catch (err: any) {
            setStatus("error");
            setErrorMessage(
                err?.message || "Unable to reach SchMgt UniPort update server."
            );
        }
    }, [currentVersion, isOnline, progress?.stage, versionInfo]);

    useEffect(() => {
        const handler = () => {
            void performCheck();
        };
        window.addEventListener(UNIPORT_CHECK_UPDATES_EVENT, handler);
        return () => window.removeEventListener(UNIPORT_CHECK_UPDATES_EVENT, handler);
    }, [performCheck]);

    // Subscribe to Desktop (Rust) & Mobile (Android bridge) progress streams
    useEffect(() => {
        if (isAndroid) {
            const handleAndroidEvent = (e: Event) => {
                const detail = (e as CustomEvent<UpdateProgressPayload>).detail;
                if (!detail) return;
                if (detail.stage === "cancelled") {
                    setProgress(null);
                    return;
                }
                setProgress(detail);
                if (detail.stage === "ready") {
                    const canInstall =
                        window.SchMgtNative?.canRequestPackageInstalls?.() ?? true;
                    setAndroidPermissionNeeded(!canInstall);
                }
                if (detail.stage === "error" && detail.message) {
                    setErrorMessage(detail.message);
                }
            };
            window.addEventListener(
                "uniport:android-update-progress",
                handleAndroidEvent
            );

            // Safety poll while active
            const timer = setInterval(() => {
                const raw = window.SchMgtNative?.getApkUpdateStateJson?.();
                if (!raw) return;
                try {
                    const parsed = JSON.parse(raw) as UpdateProgressPayload;
                    if (
                        parsed.stage === "downloading" ||
                        parsed.stage === "paused" ||
                        parsed.stage === "verifying" ||
                        parsed.stage === "ready"
                    ) {
                        setProgress(parsed);
                    }
                } catch {
                    // Ignore malformed state JSON
                }
            }, 600);

            const handleFocus = () => {
                const allowed =
                    window.SchMgtNative?.canRequestPackageInstalls?.() ?? true;
                if (allowed) {
                    setAndroidPermissionNeeded(false);
                }
            };
            window.addEventListener("focus", handleFocus);

            return () => {
                window.removeEventListener(
                    "uniport:android-update-progress",
                    handleAndroidEvent
                );
                window.removeEventListener("focus", handleFocus);
                clearInterval(timer);
            };
        }

        if (!isTauriRuntime()) return;
        let unlisten: UnlistenFn | null = null;
        listen<UpdateProgressPayload>("uniport://update-progress", (e) => {
            if (e.payload.stage === "cancelled") {
                setProgress(null);
                return;
            }
            setProgress(e.payload);
        })
            .then((fn) => {
                unlisten = fn;
            })
            .catch(() => {});
        return () => {
            unlisten?.();
        };
    }, [isAndroid]);

    const openExternalBrowserDownload = () => {
        if (!activeDownloadUrl) return;
        void openUrl(activeDownloadUrl).catch(() => {
            window.open(activeDownloadUrl, "_blank", "noopener,noreferrer");
        });
    };

    const handleDownloadInstall = async () => {
        if (!versionInfo || !activeDownloadUrl) return;
        setErrorMessage("");
        setAndroidPermissionNeeded(false);

        if (isAndroid) {
            if (progress?.stage === "ready") {
                const launched =
                    window.SchMgtNative?.installDownloadedApk?.() ?? false;
                if (!launched) {
                    setAndroidPermissionNeeded(true);
                }
                return;
            }

            if (window.SchMgtNative?.downloadAndInstallApkVerified) {
                const cleanFileName = `schmgt-uniport-android-${versionInfo.version}.apk`;
                setProgress((prev) => ({
                    stage: "downloading",
                    downloadedBytes: prev?.downloadedBytes || 0,
                    totalBytes: prev?.totalBytes || expectedTotalBytes,
                    percent: prev?.percent || 0,
                    speedBytesPerSec: 0,
                    etaSeconds: 0,
                    message: "Starting SchMgt UniPort APK download...",
                }));
                window.SchMgtNative.downloadAndInstallApkVerified(
                    activeDownloadUrl,
                    cleanFileName,
                    activeExpectedSha256
                );
                return;
            }

            // Fallback when running in pure mobile webView without native bridge
            openExternalBrowserDownload();
            return;
        }

        try {
            const outcome = await invoke<string>("download_and_install_update", {
                url: activeDownloadUrl,
                expectedSha256: activeExpectedSha256 || null,
            });
            if (outcome === "cancelled") {
                setProgress(null);
            }
        } catch (err: any) {
            setErrorMessage(err?.message || "Update installation failed.");
        }
    };

    const handlePauseOrResume = () => {
        if (progress?.stage === "paused") {
            void handleDownloadInstall();
            return;
        }
        if (isAndroid) {
            window.SchMgtNative?.pauseApkUpdateDownload?.();
        } else if (isTauriRuntime()) {
            void invoke("pause_update_download");
        }
    };

    const handleCancel = () => {
        if (isAndroid) {
            window.SchMgtNative?.cancelApkUpdateDownload?.();
        } else if (isTauriRuntime()) {
            void invoke("cancel_update_download");
        }
        setProgress(null);
        setErrorMessage("");
        setAndroidPermissionNeeded(false);
    };

    const stage = progress?.stage || "idle";
    const isTransferBusy =
        stage === "downloading" || stage === "verifying" || stage === "installing";
    const isPaused = stage === "paused";
    const isReady = stage === "ready";
    const showProgressCard = isTransferBusy || isPaused || isReady;

    // Floating compact indicator when user minimizes update to Background
    if (
        !isOpen &&
        isBackgrounded &&
        versionInfo &&
        (isTransferBusy || isPaused || isReady)
    ) {
        const speedStr = formatTransferSpeed(progress?.speedBytesPerSec);
        return (
            <button
                type="button"
                onClick={() => {
                    setIsBackgrounded(false);
                    setIsOpen(true);
                }}
                className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-2xl border border-blue-200 dark:border-blue-800 bg-white/95 dark:bg-slate-900/95 px-4 py-2.5 shadow-xl text-xs font-bold text-slate-900 dark:text-white hover:border-blue-400 transition"
            >
                <DownloadCloud
                    className={`w-4 h-4 text-blue-600 dark:text-sky-400 ${
                        isTransferBusy ? "animate-pulse" : ""
                    }`}
                />
                <span>
                    {isPaused
                        ? `Update Paused (${progress?.percent ?? 0}%)`
                        : isReady
                          ? `v${versionInfo.version} Ready — Tap to Install`
                          : `Updating v${versionInfo.version} • ${progress?.percent ?? 0}%${
                                speedStr ? ` (${speedStr})` : ""
                            }`}
                </span>
            </button>
        );
    }

    if (!isOpen) return null;

    const releaseNotesText =
        versionInfo?.releaseNotes ||
        (versionInfo?.changelog?.length
            ? `Release v${versionInfo.version}: ${versionInfo.changelog.join("; ")}.`
            : "");
    const pct = Math.min(100, Math.max(0, Number(progress?.percent || 0)));
    const downloadedBytes = Number(progress?.downloadedBytes || 0);
    const totalBytes = expectedTotalBytes || Number(progress?.totalBytes || 0);
    const speedLabel = formatTransferSpeed(progress?.speedBytesPerSec);
    const etaLabel = formatEtaDuration(progress?.etaSeconds);

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0b1224] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                {/* OMR Header: Title + Installed Version + Background Pill */}
                <div className="px-5 pt-5 pb-4 flex items-start justify-between gap-3">
                    <div>
                        <h3 className="text-lg font-black tracking-tight text-slate-900 dark:text-white">
                            SchMgt UniPort Updates
                        </h3>
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                            Installed v{currentVersion}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            if (status === "available" && (isTransferBusy || isPaused || isReady)) {
                                setIsBackgrounded(true);
                                setIsOpen(false);
                            } else {
                                setIsOpen(false);
                            }
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
                    >
                        {status === "available" ? "Background" : "Close"}
                    </button>
                </div>

                <div className="px-5 pb-6 space-y-4 text-sm">
                    {status === "checking" && (
                        <div className="py-4 flex justify-center">
                            <CircularLoadingSpinner
                                compact
                                label="Checking SchMgt UniPort release manifest..."
                            />
                        </div>
                    )}

                    {status === "up-to-date" && (
                        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 p-4 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                            You are running the latest version of SchMgt UniPort (v
                            {currentVersion}).
                        </div>
                    )}

                    {status === "error" && (
                        <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-4 text-xs text-rose-700 dark:text-rose-300 space-y-2.5 font-semibold">
                            <p>{errorMessage}</p>
                            {versionInfo && (
                                <button
                                    type="button"
                                    onClick={openExternalBrowserDownload}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                                >
                                    Download Installer in Browser
                                </button>
                            )}
                        </div>
                    )}

                    {status === "available" && versionInfo && (
                        <div className="space-y-4">
                            {/* Release Card with Scrollable Changelog & Size Badge */}
                            <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-800 p-4 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="font-black text-slate-900 dark:text-white text-sm">
                                        New Release v{versionInfo.version} Available
                                    </p>
                                    {expectedTotalBytes > 0 && (
                                        <span className="shrink-0 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[11px] font-black text-blue-700 dark:text-sky-300">
                                            {formatByteSize(expectedTotalBytes)}
                                        </span>
                                    )}
                                </div>
                                {releaseNotesText && (
                                    <div className="max-h-24 overflow-y-auto pr-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                                        {releaseNotesText}
                                    </div>
                                )}
                            </div>

                            {/* Platform / Package Format Selector */}
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-slate-500 dark:text-slate-400">
                                    Platform:
                                </span>
                                {isAndroid ? (
                                    <span className="px-3 py-1.5 rounded-xl bg-slate-800 dark:bg-blue-600 text-white font-bold">
                                        Android (.APK)
                                    </span>
                                ) : (
                                    (["x64", "x86"] as const).map((a) => (
                                        <button
                                            key={a}
                                            type="button"
                                            disabled={isTransferBusy || isPaused}
                                            onClick={() => setArch(a)}
                                            className={`px-3 py-1.5 rounded-xl border font-bold transition disabled:opacity-60 ${
                                                arch === a
                                                    ? "bg-slate-800 text-white border-slate-800 dark:bg-blue-600 dark:border-blue-600"
                                                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                                            }`}
                                        >
                                            Windows {a} (.EXE)
                                        </button>
                                    ))
                                )}
                            </div>

                            {/* Transfer Progress Card: Size + Speed + ETA + Pause/Resume + Cancel */}
                            {showProgressCard && (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-4 space-y-3">
                                    <div className="flex items-center justify-between gap-2 text-xs">
                                        <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                                            {isPaused
                                                ? "Paused SchMgt UniPort..."
                                                : isReady
                                                  ? "Verified — Ready to Install"
                                                  : stage === "verifying"
                                                    ? "Verifying SHA-256 Checksum..."
                                                    : stage === "installing"
                                                      ? "Launching Installer..."
                                                      : "Downloading SchMgt UniPort..."}
                                        </span>
                                        <span className="shrink-0 font-black text-slate-900 dark:text-white">
                                            {pct}% ({formatByteSize(downloadedBytes)})
                                        </span>
                                    </div>

                                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all duration-200 ${
                                                isPaused
                                                    ? "bg-amber-500"
                                                    : isReady
                                                      ? "bg-emerald-600"
                                                      : "bg-blue-600"
                                            }`}
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>

                                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                                        <span>
                                            {formatByteSize(downloadedBytes)}
                                            {totalBytes > 0
                                                ? ` / ${formatByteSize(totalBytes)}`
                                                : ""}
                                        </span>
                                        <span>
                                            {isPaused
                                                ? "Paused — tap Resume"
                                                : isReady
                                                  ? "Checksum verified"
                                                  : speedLabel
                                                    ? `${speedLabel}${etaLabel ? ` • ${etaLabel}` : ""}`
                                                    : "Measuring speed..."}
                                        </span>
                                    </div>

                                    {(stage === "downloading" || isPaused) && (
                                        <div className="flex items-center gap-2 pt-0.5">
                                            <button
                                                type="button"
                                                onClick={handlePauseOrResume}
                                                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 py-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                                            >
                                                {isPaused ? (
                                                    <>
                                                        <Play className="w-3.5 h-3.5" /> Resume
                                                    </>
                                                ) : (
                                                    <>
                                                        <Pause className="w-3.5 h-3.5" /> Pause
                                                    </>
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleCancel}
                                                className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                                            >
                                                <X className="w-3.5 h-3.5" /> Cancel
                                            </button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {androidPermissionNeeded && (
                                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs font-semibold text-amber-900 dark:text-amber-200">
                                    Enable &ldquo;Allow from this source&rdquo; in Android Settings, then tap{" "}
                                    <strong>Install Downloaded Update</strong> below.
                                </div>
                            )}

                            {errorMessage && (
                                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 p-3 text-xs text-rose-700 dark:text-rose-300 font-semibold">
                                    {errorMessage}
                                </div>
                            )}

                            {/* Primary Bottom CTA */}
                            <button
                                type="button"
                                disabled={isTransferBusy}
                                onClick={handleDownloadInstall}
                                className={`w-full py-3 rounded-2xl text-sm font-black text-white shadow-sm transition ${
                                    isTransferBusy
                                        ? "bg-blue-400 dark:bg-blue-700/70 cursor-not-allowed"
                                        : isReady
                                          ? "bg-emerald-600 hover:bg-emerald-500"
                                          : "bg-blue-600 hover:bg-blue-500"
                                }`}
                            >
                                {isTransferBusy
                                    ? "Downloading & Installing..."
                                    : isPaused
                                      ? "Resume Download"
                                      : isReady
                                        ? "Install Downloaded Update"
                                        : "Download & Install"}
                            </button>

                            {/* External Browser Backup Link */}
                            <div className="text-center pt-0.5">
                                <button
                                    type="button"
                                    onClick={openExternalBrowserDownload}
                                    className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 underline-offset-2 hover:underline transition"
                                >
                                    Prefer external browser? Download via Chrome / Edge
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
