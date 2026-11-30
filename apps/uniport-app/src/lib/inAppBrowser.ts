import { ENDPOINTS } from "./config";
import { portalFetch } from "./portalApi";
import { isAndroidRuntime, isTauriRuntime } from "./runtimePlatform";

export async function openUrlInAppBrowser(
    url: string,
    title = "SchMgt UniPort Web Portal"
): Promise<void> {
    if (isAndroidRuntime() && window.SchMgtNative?.openInAppBrowser) {
        window.SchMgtNative.openInAppBrowser(url, title);
        return;
    }

    if (isTauriRuntime()) {
        try {
            const { invoke } = await import("@tauri-apps/api/core");
            await invoke("open_in_app_browser", { url, title });
            return;
        } catch {
            // Fall through to opener/window fallback
        }
    }

    window.open(url, "_blank", "noopener,noreferrer");
}

export async function openUrlInExternalBrowser(url: string): Promise<void> {
    if (isTauriRuntime()) {
        try {
            const { openUrl } = await import("@tauri-apps/plugin-opener");
            await openUrl(url);
            return;
        } catch {
            // Fallback below
        }
    }

    window.open(url, "_blank", "noopener,noreferrer");
}

export async function openPortalHandoffUrl(params: {
    path: string;
    token: string;
    campusId?: string | null;
    activeClassId?: string | null;
    title?: string;
}): Promise<void> {
    const res = await portalFetch<{ handoffUrl: string }>(ENDPOINTS.PORTAL_HANDOFF(), {
        method: "POST",
        token: params.token,
        campusId: params.campusId,
        activeClassId: params.activeClassId,
        body: JSON.stringify({
            path: params.path,
            campusId: params.campusId || undefined,
            activeClassId: params.activeClassId || undefined,
        }),
    });

    const url = res?.handoffUrl;
    if (!url) {
        throw new Error("Unable to mint portal WebView session URL");
    }

    await openUrlInAppBrowser(url, params.title || "SchMgt UniPort Web Portal");
}

export async function blobToBase64(blob: Blob): Promise<string> {
    return await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === "string") {
                const idx = reader.result.indexOf(",");
                resolve(idx >= 0 ? reader.result.slice(idx + 1) : reader.result);
            } else {
                reject(new Error("Failed to read file bytes"));
            }
        };
        reader.onerror = () => reject(new Error("File reader failed"));
        reader.readAsDataURL(blob);
    });
}

export async function saveDocumentInSuite(params: {
    filename: string;
    blob: Blob;
    mimeType?: string;
}): Promise<{ savedPath?: string; method: "android" | "desktop" | "browser" }> {
    const safeName = (params.filename || "document.pdf").replace(/[\\/:*?"<>|]/g, "_");
    const mimeType = params.mimeType || params.blob.type || "application/pdf";

    if (isAndroidRuntime() && window.SchMgtNative?.saveBase64ToDownloads) {
        const b64 = await blobToBase64(params.blob);
        const ok = window.SchMgtNative.saveBase64ToDownloads(safeName, mimeType, b64);
        if (!ok) {
            throw new Error("Android storage write failed");
        }
        return { method: "android", savedPath: `Downloads/SchMgt UniPort/${safeName}` };
    }

    if (isTauriRuntime()) {
        const b64 = await blobToBase64(params.blob);
        const { invoke } = await import("@tauri-apps/api/core");
        const savedPath = await invoke<string>("save_download_file", {
            filename: safeName,
            base64Data: b64,
        });
        return { method: "desktop", savedPath };
    }

    const blobUrl = URL.createObjectURL(params.blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
    return { method: "browser", savedPath: safeName };
}

