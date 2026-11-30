// ── Debounced callback hook ──────────────────────────────────────────────────
// Delays onWorkChange so we're not serialising the entire document on every keystroke.

import { useRef, useCallback, useEffect } from "react";

/**
 * Returns a debounced version of the callback.
 * The callback is invoked after `delay` ms of inactivity.
 * Also exposes `flush()` to force immediate execution (e.g. before exam submit).
 */
export function useDebounce<T extends (...args: any[]) => void>(
  callback: T,
  delay: number = 1500
): { debounced: T; flush: () => void; isPending: () => boolean } {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingArgsRef = useRef<Parameters<T> | null>(null);
  const callbackRef = useRef(callback);

  // Keep callback ref fresh without re-creating the debounced function
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pendingArgsRef.current !== null) {
      callbackRef.current(...pendingArgsRef.current);
      pendingArgsRef.current = null;
    }
  }, []);

  const debounced = useCallback(
    ((...args: Parameters<T>) => {
      pendingArgsRef.current = args;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        if (pendingArgsRef.current !== null) {
          callbackRef.current(...pendingArgsRef.current);
          pendingArgsRef.current = null;
        }
      }, delay);
    }) as T,
    [delay]
  );

  const isPending = useCallback(() => timerRef.current !== null, []);

  // Flush on unmount so pending changes are never lost
  useEffect(() => {
    return () => {
      flush();
    };
  }, [flush]);

  return { debounced, flush, isPending };
}
