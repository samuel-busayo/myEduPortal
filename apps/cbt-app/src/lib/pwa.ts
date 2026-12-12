import { isTauriRuntime } from "./runtime";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export interface PwaInstallSnapshot {
  canPrompt: boolean;
  isInstalled: boolean;
  isIosSafari: boolean;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
const listeners = new Set<(snap: PwaInstallSnapshot) => void>();

export function detectIosSafari(userAgent: string, maxTouchPoints = 0): boolean {
  const ua = userAgent || "";
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) || (/Macintosh/i.test(ua) && maxTouchPoints > 1);
  if (!isIosDevice) return false;
  return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
}

export function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  if (isTauriRuntime()) return false;
  try {
    return Boolean(
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
        window.matchMedia?.("(display-mode: fullscreen)")?.matches ||
        (window.navigator as any)?.standalone === true
    );
  } catch {
    return false;
  }
}

export function getPwaInstallSnapshot(): PwaInstallSnapshot {
  const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
  const touchPts = typeof navigator !== "undefined" ? navigator.maxTouchPoints || 0 : 0;
  return {
    canPrompt: Boolean(deferredInstallPrompt),
    isInstalled: isStandalonePwa(),
    isIosSafari: detectIosSafari(ua, touchPts),
  };
}

function notifyListeners(): void {
  const snap = getPwaInstallSnapshot();
  listeners.forEach((cb) => cb(snap));
}

export function initPwaSupport(): void {
  if (initialized || typeof window === "undefined" || isTauriRuntime()) return;
  initialized = true;

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    notifyListeners();
  });

  try {
    const mq = window.matchMedia?.("(display-mode: standalone)");
    mq?.addEventListener?.("change", notifyListeners);
  } catch {
    // Safari <14 fallback ignored
  }

  if ("serviceWorker" in navigator) {
    const registerSw = () => {
      const baseUrl = import.meta.env.BASE_URL || "/cbt-app/";
      const swUrl = baseUrl.startsWith("/") ? `${baseUrl}sw.js` : "/cbt-app/sw.js";
      const scope = baseUrl.startsWith("/") ? baseUrl : "/cbt-app/";
      navigator.serviceWorker.register(swUrl, { scope }).catch((err) => {
        console.warn("[CBT PWA] Service worker registration skipped:", err);
      });
    };

    if (document.readyState === "complete") {
      window.setTimeout(registerSw, 1000);
    } else {
      window.addEventListener(
        "load",
        () => {
          window.setTimeout(registerSw, 500);
        },
        { once: true }
      );
    }
  }
}

export function subscribePwaInstallState(
  cb: (snap: PwaInstallSnapshot) => void
): () => void {
  initPwaSupport();
  listeners.add(cb);
  cb(getPwaInstallSnapshot());
  return () => {
    listeners.delete(cb);
  };
}

export async function triggerPwaInstall(): Promise<
  "accepted" | "dismissed" | "unavailable"
> {
  if (!deferredInstallPrompt) return "unavailable";
  try {
    await deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === "accepted") {
      deferredInstallPrompt = null;
    }
    notifyListeners();
    return outcome;
  } catch {
    return "dismissed";
  }
}

