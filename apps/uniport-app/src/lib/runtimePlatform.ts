export type StudentEcosystem = "PORTAL" | "EXAM_ROOM";

declare global {
    interface Window {
        SchMgtNative?: {
            setScreenOrientation?: (mode: "portrait" | "landscape" | "auto") => void;
            openInAppBrowser?: (url: string, title: string) => void;
            saveBase64ToDownloads?: (
                filename: string,
                mimeType: string,
                base64Data: string
            ) => boolean;
            beginNativeDownload?: (filename: string, mimeType: string) => string;
            appendNativeDownloadChunk?: (
                transferId: string,
                base64Chunk: string
            ) => boolean;
            finishNativeDownload?: (transferId: string) => string;
            downloadAndInstallApkVerified?: (
                url: string,
                fileName: string,
                expectedSha256?: string
            ) => void;
            pauseApkUpdateDownload?: () => void;
            cancelApkUpdateDownload?: () => void;
            installDownloadedApk?: () => boolean;
            canRequestPackageInstalls?: () => boolean;
            getApkUpdateStateJson?: () => string;
        };
        AndroidAntiCheatBridge?: {
            setExamActive?: (active: boolean) => void;
            sendExamNotification?: (title: string, body: string) => void;
        };
    }
}

export function isTauriRuntime(): boolean {
    if (typeof window === "undefined") return false;
    return "__TAURI_INTERNALS__" in window || "__TAURI__" in window;
}

export function isAndroidRuntime(): boolean {
    if (typeof window === "undefined") return false;
    if (window.SchMgtNative || window.AndroidAntiCheatBridge) return true;
    return typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent);
}

export function isDesktopRuntime(): boolean {
    if (typeof window === "undefined") return true;
    return !isAndroidRuntime();
}

/**
 * Resolves desired Android orientation for any role + student ecosystem.
 * Desktop ALWAYS returns "landscape" because desktop windowing stays horizontal across both ecosystems.
 */
export function resolveTargetOrientation(
    role: string | null | undefined,
    ecosystem: StudentEcosystem
): "portrait" | "landscape" {
    if (isDesktopRuntime()) {
        return "landscape";
    }
    if (role === "STUDENT" && ecosystem === "EXAM_ROOM") {
        return "landscape";
    }
    return "portrait";
}

/**
 * Applies screen orientation strictly on Android while leaving Desktop landscape invariant.
 */
export function applyRoleEcosystemOrientation(
    role: string | null | undefined,
    ecosystem: StudentEcosystem = "PORTAL"
): "portrait" | "landscape" {
    const target = resolveTargetOrientation(role, ecosystem);
    if (isAndroidRuntime()) {
        try {
            window.SchMgtNative?.setScreenOrientation?.(target);
        } catch {
            // Best-effort orientation bridge
        }
    }
    return target;
}

