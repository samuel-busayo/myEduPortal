import { useEffect, useRef, useCallback } from "react";

// ── Types ─────────────────────────────────────────────────────────────────────

export type IntegrityEventType =
  | "copy"
  | "cut"
  | "paste"
  | "right_click"
  | "tab_blur"
  | "window_blur"
  | "print_attempt"
  | "screenshot_attempt"
  | "devtools_open"
  | "fullscreen_exit"
  | "drag"
  | "visibility_hidden";

export interface IntegrityEvent {
  type: IntegrityEventType;
  timestamp: string;
  detail?: string;
}

export interface IntegrityReport {
  events: IntegrityEvent[];
  summary: {
    copyCount: number;
    cutCount: number;
    pasteCount: number;
    tabBlurCount: number;
    windowBlurCount: number;
    printCount: number;
    screenshotAttempts: number;
    devtoolsOpenCount: number;
    totalFlags: number;
    riskLevel: "low" | "medium" | "high";
  };
}

export interface UseIntegrityOptions {
  enabled?: boolean;
  onEvent?: (e: IntegrityEvent) => void;
  logToConsole?: boolean;
}

// ── Helper ────────────────────────────────────────────────────────────────────

function now() { return new Date().toISOString(); }

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useIntegrity({ enabled = true, onEvent, logToConsole = false }: UseIntegrityOptions = {}) {
  const events = useRef<IntegrityEvent[]>([]);

  const log = useCallback((type: IntegrityEventType, detail?: string) => {
    const e: IntegrityEvent = { type, timestamp: now(), detail };
    events.current.push(e);
    onEvent?.(e);
    if (logToConsole) console.warn(`[INTEGRITY] ${type}`, detail ?? "");
  }, [onEvent, logToConsole]);

  useEffect(() => {
    if (!enabled) return;

    // Copy / Cut / Paste
    const handleCopy = () => log("copy");
    const handleCut = () => log("cut");
    const handlePaste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text")?.slice(0, 80) || "";
      log("paste", text ? `"${text}…"` : undefined);
    };

    // Right-click
    const handleContextMenu = () => log("right_click");

    // Drag
    const handleDrag = () => log("drag");

    // Window / tab blur
    const handleBlur = () => log("window_blur");
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") log("visibility_hidden");
    };

    // Print
    const handleBeforePrint = () => log("print_attempt");

    // Fullscreen exit
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) log("fullscreen_exit");
    };

    // DevTools detection (size heuristic)
    let devtoolsOpen = false;
    const devtoolsCheck = setInterval(() => {
      const threshold = 160;
      const widthDiff = window.outerWidth - window.innerWidth > threshold;
      const heightDiff = window.outerHeight - window.innerHeight > threshold;
      const nowOpen = widthDiff || heightDiff;
      if (nowOpen && !devtoolsOpen) { log("devtools_open"); devtoolsOpen = true; }
      if (!nowOpen) devtoolsOpen = false;
    }, 2000);

    // Screenshot key combos (PrintScreen, Ctrl+Shift+S, etc.)
    const handleKeydown = (e: KeyboardEvent) => {
      if (e.key === "PrintScreen") { log("screenshot_attempt", "PrintScreen key"); }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "s") {
        log("screenshot_attempt", "Ctrl+Shift+S");
      }
      // Windows Snipping Tool shortcut
      if (e.metaKey && e.shiftKey && ["s", "x"].includes(e.key.toLowerCase())) {
        log("screenshot_attempt", `Win+Shift+${e.key.toUpperCase()}`);
      }
      // Prevent F12 DevTools
      if (e.key === "F12") { e.preventDefault(); log("devtools_open", "F12 blocked"); }
    };

    document.addEventListener("copy", handleCopy);
    document.addEventListener("cut", handleCut);
    document.addEventListener("paste", handlePaste);
    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("drag", handleDrag);
    document.addEventListener("visibilitychange", handleVisibility);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("beforeprint", handleBeforePrint);
    window.addEventListener("keydown", handleKeydown);

    return () => {
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("cut", handleCut);
      document.removeEventListener("paste", handlePaste);
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("drag", handleDrag);
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("beforeprint", handleBeforePrint);
      window.removeEventListener("keydown", handleKeydown);
      clearInterval(devtoolsCheck);
    };
  }, [enabled, log]);

  const getReport = useCallback((): IntegrityReport => {
    const all = events.current;
    const count = (t: IntegrityEventType) => all.filter(e => e.type === t).length;

    const copyCount = count("copy");
    const cutCount = count("cut");
    const pasteCount = count("paste");
    const tabBlurCount = count("tab_blur") + count("visibility_hidden");
    const windowBlurCount = count("window_blur");
    const printCount = count("print_attempt");
    const screenshotAttempts = count("screenshot_attempt");
    const devtoolsOpenCount = count("devtools_open");

    const totalFlags = copyCount + cutCount + pasteCount + tabBlurCount * 2 + printCount * 3 + screenshotAttempts * 5 + devtoolsOpenCount * 4;

    const riskLevel: "low" | "medium" | "high" =
      totalFlags >= 20 ? "high" : totalFlags >= 8 ? "medium" : "low";

    return {
      events: all,
      summary: { copyCount, cutCount, pasteCount, tabBlurCount, windowBlurCount, printCount, screenshotAttempts, devtoolsOpenCount, totalFlags, riskLevel },
    };
  }, []);

  const clearEvents = useCallback(() => { events.current = []; }, []);

  return { log, getReport, clearEvents };
}
