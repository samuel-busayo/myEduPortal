/**
 * Runtime compatibility layer allowing `cbt-app` to run unchanged inside Tauri
 * (Windows desktop & Android APK) AND seamlessly as a standard browser Web App
 * served from `/cbt-app/` inside the web portal.
 */

export type RuntimeFetchInit = RequestInit & {
  connectTimeout?: number;
};

const WEB_KV_PREFIX = "schmgt_cbt_web:";
const WEB_SESSION_KV_PREFIX = "schmgt_cbt_web_session:";
const WEB_SIGNOUT_SESSION_KEY = "schmgt_cbt_web_manual_signout";

const BASE_PORTAL_DOMAINS = [
  "schmgtportal.com",
  "schmgtportal.vercel.app",
  "schmgtportal.app",
  "schmgtportal.org",
  "localhost",
] as const;

const memoryKv = new Map<string, string>();
const memorySessionKv = new Map<string, string>();
let memoryManualSignout = false;
let cachedAuthToken: string | null = null;

function isSessionScopedWebKey(key: string): boolean {
  return key === "student" || key === "token";
}

function getWebStorageArea(sessionScoped: boolean): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return sessionScoped ? window.sessionStorage : window.localStorage;
  } catch {
    return null;
  }
}

export function isBrowserPageReload(): boolean {
  if (typeof window === "undefined" || typeof performance === "undefined") return false;
  try {
    const entries = performance.getEntriesByType?.("navigation") as
      | PerformanceNavigationTiming[]
      | undefined;
    if (Array.isArray(entries) && entries.length > 0) {
      return entries[0]?.type === "reload";
    }
    const legacyNav = (performance as unknown as { navigation?: { type?: number } }).navigation;
    return legacyNav?.type === 1;
  } catch {
    return false;
  }
}

/**
 * Extracts the tenant school subdomain when the Web CBT Player is accessed on a
 * subdomain host such as `itgen.schmgtportal.com` or `itgen.localhost`.
 */
export function extractWebSubdomainFromHost(rawHostname?: string): string {
  const hostInput =
    rawHostname ??
    (typeof window !== "undefined" ? window.location?.hostname || "" : "");
  const hostname = hostInput.trim().toLowerCase().replace(/:\d+$/, "");
  if (!hostname) return "";

  for (const domain of BASE_PORTAL_DOMAINS) {
    if (
      hostname !== domain &&
      hostname !== `www.${domain}` &&
      hostname.endsWith(`.${domain}`)
    ) {
      const sub = hostname.slice(0, hostname.length - domain.length - 1);
      if (sub && sub !== "www" && !sub.includes(".")) {
        return sub.replace(/[^a-z0-9-]/g, "");
      }
    }
  }
  return "";
}

export function isTauriRuntime(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.__TAURI_INTERNALS__ || w.__TAURI__);
}

export function isWebPortalRuntime(): boolean {
  return !isTauriRuntime();
}

function readRawKv(key: string): string | null {
  const sessionScoped = isSessionScopedWebKey(key);
  const storageKey = `${sessionScoped ? WEB_SESSION_KV_PREFIX : WEB_KV_PREFIX}${key}`;
  try {
    const storage = getWebStorageArea(sessionScoped);
    if (storage) {
      return storage.getItem(storageKey);
    }
  } catch {
    // Fallback to memory store
  }
  return (sessionScoped ? memorySessionKv : memoryKv).get(key) ?? null;
}

function writeRawKv(key: string, val: string): void {
  const sessionScoped = isSessionScopedWebKey(key);
  const storageKey = `${sessionScoped ? WEB_SESSION_KV_PREFIX : WEB_KV_PREFIX}${key}`;
  try {
    const storage = getWebStorageArea(sessionScoped);
    if (storage) {
      storage.setItem(storageKey, val);
      return;
    }
  } catch {
    // Fallback to memory store
  }
  (sessionScoped ? memorySessionKv : memoryKv).set(key, val);
}

function removeRawKv(key: string): void {
  const sessionScoped = isSessionScopedWebKey(key);
  const storageKey = `${sessionScoped ? WEB_SESSION_KV_PREFIX : WEB_KV_PREFIX}${key}`;
  try {
    const storage = getWebStorageArea(sessionScoped);
    if (storage) {
      storage.removeItem(storageKey);
      return;
    }
  } catch {
    // Fallback to memory store
  }
  (sessionScoped ? memorySessionKv : memoryKv).delete(key);
}

export function isWebManualSignout(): boolean {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      return window.sessionStorage.getItem(WEB_SIGNOUT_SESSION_KEY) === "1";
    }
  } catch {
    // Ignore storage restriction
  }
  return memoryManualSignout;
}

export function setWebManualSignout(signedOut: boolean): void {
  memoryManualSignout = signedOut;
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      if (signedOut) {
        window.sessionStorage.setItem(WEB_SIGNOUT_SESSION_KEY, "1");
      } else {
        window.sessionStorage.removeItem(WEB_SIGNOUT_SESSION_KEY);
      }
    }
  } catch {
    // Ignore storage restriction
  }
}

export async function kvGet<T = unknown>(key: string): Promise<T | null> {
  if (isTauriRuntime()) {
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
    const val = await store.get<T>(key);
    if (key === "token" && typeof val === "string") {
      cachedAuthToken = val;
    }
    return val ?? null;
  }

  const raw = readRawKv(key);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as T;
    if (key === "token" && typeof parsed === "string") {
      cachedAuthToken = parsed;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  if (key === "token") {
    cachedAuthToken = typeof value === "string" ? value : null;
  }

  if (isTauriRuntime()) {
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
    await store.set(key, value);
    await store.save();
    return;
  }

  writeRawKv(key, JSON.stringify(value));
}

export async function kvDelete(key: string): Promise<void> {
  if (key === "token") {
    cachedAuthToken = null;
  }

  if (isTauriRuntime()) {
    const { Store } = await import("@tauri-apps/plugin-store");
    const store = await Store.load("settings.json");
    await store.delete(key);
    await store.save();
    return;
  }

  removeRawKv(key);
}

export function getWebAuthTokenSync(): string | null {
  if (cachedAuthToken) return cachedAuthToken;
  const raw = readRawKv("token");
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed === "string" && parsed.trim()) {
      cachedAuthToken = parsed.trim();
      return cachedAuthToken;
    }
  } catch {
    // Ignore malformed value
  }
  return null;
}

export function isSameOriginRequestUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("/") && !url.startsWith("//")) return true;
  if (typeof window === "undefined" || !window.location?.origin) return false;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.origin === window.location.origin;
  } catch {
    return false;
  }
}

export async function runtimeFetch(
  input: string | URL,
  init: RuntimeFetchInit = {}
): Promise<Response> {
  if (isTauriRuntime()) {
    const { fetch: tauriFetch } = await import("@tauri-apps/plugin-http");
    return tauriFetch(input, init as RequestInit);
  }

  const url = typeof input === "string" ? input : input.toString();
  const { connectTimeout, headers: rawHeaders, ...rest } = init;
  const headers = new Headers(rawHeaders);

  const sameOrigin = isSameOriginRequestUrl(url);
  if (sameOrigin && !headers.has("Authorization")) {
    const token = getWebAuthTokenSync();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let controller: AbortController | undefined;
  let timerId: ReturnType<typeof setTimeout> | undefined;
  if (typeof connectTimeout === "number" && connectTimeout > 0 && !rest.signal && typeof AbortController !== "undefined") {
    controller = new AbortController();
    timerId = setTimeout(() => controller?.abort(), connectTimeout);
  }

  try {
    return await globalThis.fetch(url, {
      ...rest,
      headers,
      ...(sameOrigin ? { credentials: rest.credentials ?? "include" } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    });
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
}

export function isBrowserFullscreenSupported(): boolean {
  if (typeof document === "undefined") return false;
  const docEl = document.documentElement as any;
  return Boolean(
    docEl?.requestFullscreen ||
      docEl?.webkitRequestFullscreen ||
      docEl?.mozRequestFullScreen ||
      docEl?.msRequestFullscreen
  );
}

export function isBrowserFullscreenActive(): boolean {
  if (typeof document === "undefined") return false;
  return Boolean(
    document.fullscreenElement ||
      (document as any).webkitFullscreenElement ||
      (document as any).mozFullScreenElement ||
      (document as any).msFullscreenElement
  );
}

export async function enterExamFullscreen(): Promise<boolean> {
  if (isTauriRuntime()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    await win.setFullscreen(true);
    await win.setAlwaysOnTop(true);
    await win.setResizable(false);
    await win.setSkipTaskbar(true);
    await win.setDecorations(false);
    return true;
  }

  if (typeof document === "undefined") return false;
  const docEl = document.documentElement as any;
  const reqFullscreen =
    docEl?.requestFullscreen ||
    docEl?.webkitRequestFullscreen ||
    docEl?.mozRequestFullScreen ||
    docEl?.msRequestFullscreen;

  if (!isBrowserFullscreenActive() && reqFullscreen) {
    try {
      try {
        await reqFullscreen.call(docEl, { navigationUI: "hide" });
      } catch {
        await reqFullscreen.call(docEl);
      }
    } catch {
      // Browsers require user gesture if triggered outside click; UI lock screen provides immediate re-entry.
    }
  }

  const entered = isBrowserFullscreenActive();
  if (entered && typeof navigator !== "undefined" && (navigator as any).keyboard?.lock) {
    try {
      await (navigator as any).keyboard.lock(["Escape", "F11", "Tab"]).catch(() => {});
    } catch {
      // Keyboard Lock API is progressive enhancement (Chromium HTTPS only)
    }
  }

  return entered;
}

export async function exitExamFullscreen(): Promise<void> {
  if (isTauriRuntime()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    await win.setFullscreen(false);
    await win.setAlwaysOnTop(false);
    await win.setResizable(true);
    await win.setSkipTaskbar(false);
    await win.setDecorations(true);
    return;
  }

  try {
    if (typeof navigator !== "undefined" && (navigator as any).keyboard?.unlock) {
      try {
        (navigator as any).keyboard.unlock();
      } catch {}
    }
    if (typeof document !== "undefined" && isBrowserFullscreenActive()) {
      const exitFn =
        document.exitFullscreen ||
        (document as any).webkitExitFullscreen ||
        (document as any).mozCancelFullScreen ||
        (document as any).msExitFullscreen;
      await exitFn?.call(document)?.catch?.(() => {});
    }
  } catch {
    // Safe to ignore
  }
}

export async function focusAppWindow(): Promise<void> {
  if (isTauriRuntime()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    await win.setFocus().catch(() => {});
    return;
  }
  if (typeof window !== "undefined") {
    window.focus();
  }
}

export async function isWindowMinimizedOrHidden(): Promise<boolean> {
  const domHidden =
    typeof document !== "undefined" ? document.hidden || !document.hasFocus() : false;
  if (!isTauriRuntime()) return domHidden;
  if (domHidden) return true;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    const [minimized, focused] = await Promise.all([
      win.isMinimized().catch(() => false),
      win.isFocused().catch(() => true),
    ]);
    return Boolean(minimized || !focused);
  } catch {
    return domHidden;
  }
}

export async function restoreAppWindow(): Promise<void> {
  if (typeof window !== "undefined") {
    window.focus();
  }
  if (!isTauriRuntime()) return;
  try {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    const win = getCurrentWindow();
    await win.unminimize().catch(() => {});
    await win.show().catch(() => {});
    await win.setFocus().catch(() => {});
  } catch {
    // Safe fallback
  }
}

async function finishWebPortalReturn(returnPath: string): Promise<void> {
  await exitExamFullscreen();
  setWebManualSignout(true);
  await kvDelete("student");
  await kvDelete("token");
  if (typeof window !== "undefined") {
    window.location.assign(returnPath);
  }
}

export async function exitApplicationOrReturn(returnPath = "/student/cbt"): Promise<void> {
  if (isTauriRuntime()) {
    const { exit } = await import("@tauri-apps/plugin-process");
    await exit(0);
    return;
  }
  await finishWebPortalReturn(returnPath);
}

export async function closeWindowOrReturn(returnPath = "/student/cbt"): Promise<void> {
  if (isTauriRuntime()) {
    const { getCurrentWindow } = await import("@tauri-apps/api/window");
    await getCurrentWindow().close();
    return;
  }
  await finishWebPortalReturn(returnPath);
}

