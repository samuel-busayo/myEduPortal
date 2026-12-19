import { useEffect, useState, type ReactNode } from "react";

export interface KeepAlivePane {
    id: string;
    render: () => ReactNode;
    /** Set true for panes that should not remain mounted in the background (e.g., exam-only locks). */
    unloadOnExit?: boolean;
}

export function useVisitedTabs(activeTab: string, resetKey = "default") {
    const [visitedIds, setVisitedIds] = useState<Set<string>>(() => new Set([activeTab]));

    useEffect(() => {
        setVisitedIds(new Set([activeTab]));
    }, [resetKey]);

    useEffect(() => {
        setVisitedIds((prev) => {
            if (prev.has(activeTab)) return prev;
            const next = new Set(prev);
            next.add(activeTab);
            return next;
        });
    }, [activeTab]);

    return { visitedIds };
}

export function KeepAlivePanel({
    id,
    activeTab,
    visitedIds,
    unloadOnExit = false,
    children,
}: {
    id: string;
    activeTab: string;
    visitedIds: Set<string>;
    unloadOnExit?: boolean;
    children: ReactNode;
}) {
    const isActive = id === activeTab;
    if (unloadOnExit) {
        return isActive ? <div>{children}</div> : null;
    }
    if (!isActive && !visitedIds.has(id)) {
        return null;
    }
    return (
        <div className={isActive ? "block" : "hidden"} aria-hidden={!isActive}>
            {children}
        </div>
    );
}

interface VisitedTabsKeepAliveProps {
    activeTab: string;
    /** Changing resetKey (e.g., campusId, userId, activeClassId) resets mounted panes cleanly. */
    resetKey?: string;
    panes: KeepAlivePane[];
}

/**
 * WhatsApp-style keep-alive tab host:
 * - Lazy-mounts a section on its first visit.
 * - Preserves visited sections cleanly in DOM when navigating elsewhere so filters,
 *   open detail views, scroll position, and unsaved drafts never wipe on tab hops.
 */
export function VisitedTabsKeepAlive({
    activeTab,
    resetKey = "default",
    panes,
}: VisitedTabsKeepAliveProps) {
    const { visitedIds } = useVisitedTabs(activeTab, resetKey);

    return (
        <>
            {panes.map((pane) => (
                <KeepAlivePanel
                    key={`${resetKey}:${pane.id}`}
                    id={pane.id}
                    activeTab={activeTab}
                    visitedIds={visitedIds}
                    unloadOnExit={pane.unloadOnExit}
                >
                    {pane.render()}
                </KeepAlivePanel>
            ))}
        </>
    );
}

