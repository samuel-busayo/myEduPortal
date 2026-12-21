import { useEffect, useId } from "react";

export interface LoadingTrackerSnapshot {
    activeCount: number;
    activeLabel: string | null;
    navTick: number;
    navLabel: string | null;
}

const activeLoaders = new Map<string, string>();
const listeners = new Set<(snap: LoadingTrackerSnapshot) => void>();
let navTick = 0;
let navLabel: string | null = null;
let autoIdCounter = 0;

function resolveActiveLabel(): string | null {
    if (activeLoaders.size === 0) return null;
    let latest: string | null = null;
    activeLoaders.forEach((val) => {
        if (val) latest = val;
    });
    return latest;
}

export function getLoadingTrackerSnapshot(): LoadingTrackerSnapshot {
    return {
        activeCount: activeLoaders.size,
        activeLabel: resolveActiveLabel(),
        navTick,
        navLabel,
    };
}

function notify(): void {
    const snap = getLoadingTrackerSnapshot();
    listeners.forEach((cb) => {
        try {
            cb(snap);
        } catch {
            // Isolate listener errors
        }
    });
}

export function subscribeLoadingTracker(
    listener: (snap: LoadingTrackerSnapshot) => void
): () => void {
    listeners.add(listener);
    listener(getLoadingTrackerSnapshot());
    return () => {
        listeners.delete(listener);
    };
}

export function triggerNavigationLoading(label?: string | null): void {
    navTick += 1;
    navLabel = label ? label.trim() : null;
    notify();
}

export function beginForegroundLoad(id: string, label?: string | null): void {
    if (!id) return;
    activeLoaders.set(id, (label || "Loading page...").trim());
    notify();
}

export function endForegroundLoad(id: string): void {
    if (!activeLoaders.delete(id)) return;
    notify();
}

export async function withForegroundLoad<T>(
    label: string,
    fn: () => Promise<T>
): Promise<T> {
    autoIdCounter += 1;
    const id = `fg:${autoIdCounter}`;
    beginForegroundLoad(id, label);
    try {
        return await fn();
    } finally {
        endForegroundLoad(id);
    }
}

export function useRegisterLoadingIndicator(active: boolean, label?: string | null): void {
    const id = useId();
    useEffect(() => {
        if (!active) {
            endForegroundLoad(id);
            return;
        }
        beginForegroundLoad(id, label || "Loading workspace...");
        return () => {
            endForegroundLoad(id);
        };
    }, [active, id, label]);
}

export function resetLoadingTrackerForTest(): void {
    activeLoaders.clear();
    navTick = 0;
    navLabel = null;
    autoIdCounter = 0;
    notify();
}

