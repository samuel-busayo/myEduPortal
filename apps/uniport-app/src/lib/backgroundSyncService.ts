import type { PortalSessionState } from "./auth";
import { ENDPOINTS } from "./config";
import { uniportSyncEngine } from "./offlineSync";
import { portalFetch } from "./portalApi";
import { PORTAL_ENDPOINTS } from "./portalEndpoints";
import {
    commitVaultSnapshot,
    emitVaultReconcile,
    readVaultEntryAsync,
} from "./portalQueryStore";
import { unifiedDb } from "./unifiedDb";
import { refreshUniPortNotificationsNow } from "./uniportNotificationService";

export interface BackgroundSyncState {
    isPrewarming: boolean;
    isCheckingDigest: boolean;
    activeLabel: string | null;
    cachedSectionsCount: number;
    lastDigestAt: number | null;
    lastDeltaUpdateAt: number | null;
}

interface BackgroundTarget {
    scope: string;
    key: string;
    digestKeys: string[];
    priority: 1 | 2;
    fetcher: (token: string) => Promise<any>;
}

const DIGEST_POLL_INTERVAL_MS = 45_000;

let currentSession: PortalSessionState | null = null;
let currentCampusId: string | undefined = undefined;
let currentOnline = true;
let pollTimer: ReturnType<typeof setInterval> | null = null;
let listenersAttached = false;
let unsubSyncComplete: (() => void) | null = null;
let lastDigestMap: Record<string, string> = {};
let lastOverallDigest = "";
let activeCyclePromise: Promise<void> | null = null;

let syncState: BackgroundSyncState = {
    isPrewarming: false,
    isCheckingDigest: false,
    activeLabel: null,
    cachedSectionsCount: 0,
    lastDigestAt: null,
    lastDeltaUpdateAt: null,
};

const stateSubscribers = new Set<(state: BackgroundSyncState) => void>();

function emitSyncState(patch: Partial<BackgroundSyncState>) {
    syncState = { ...syncState, ...patch };
    stateSubscribers.forEach((cb) => {
        try {
            cb(syncState);
        } catch {
            // Isolate listener errors
        }
    });
}

export function subscribeBackgroundSync(
    listener: (state: BackgroundSyncState) => void
): () => void {
    stateSubscribers.add(listener);
    listener(syncState);
    return () => {
        stateSubscribers.delete(listener);
    };
}

export function getBackgroundSyncState(): BackgroundSyncState {
    return syncState;
}

export function getRoleVaultScope(
    session: PortalSessionState,
    campusOverrideId?: string
): string {
    const role = session.user.role;
    if (role === "DIRECTOR") {
        return `director:${session.user.id}`;
    }
    if (role === "ADMIN") {
        const effectiveCampus =
            campusOverrideId ||
            session.activeCampusId ||
            session.user.schoolId ||
            "default";
        return `admin:${session.user.id}:${effectiveCampus}`;
    }
    if (role === "TEACHER") {
        return `teacher:${session.user.id}:${session.activeClassId || "default"}`;
    }
    if (role === "STUDENT") {
        return `student:${session.user.id}`;
    }
    return `parent:${session.user.id}`;
}

export function getSharedModuleVaultScope(
    session: PortalSessionState,
    campusOverrideId?: string
): string {
    const role = session.user.role;
    if (role === "DIRECTOR") return `director:${session.user.id}`;
    if (role === "ADMIN") {
        const cId =
            campusOverrideId ||
            session.activeCampusId ||
            session.user.schoolId ||
            "default";
        return `admin:${session.user.id}:${cId}`;
    }
    if (role === "TEACHER") {
        const cId =
            campusOverrideId ||
            session.activeCampusId ||
            session.user.schoolId ||
            "default";
        return `teacher_hub:${session.user.id}:${cId}`;
    }
    return `${role.toLowerCase()}:${session.user.id}`;
}

function buildRoleTargets(
    session: PortalSessionState,
    campusOverrideId?: string
): BackgroundTarget[] {
    const role = session.user.role;
    const roleScope = getRoleVaultScope(session, campusOverrideId);
    const sharedScope = getSharedModuleVaultScope(session, campusOverrideId);
    const cId =
        campusOverrideId || session.activeCampusId || session.user.schoolId || undefined;

    if (role === "DIRECTOR") {
        return [
            {
                scope: roleScope,
                key: "bootstrap",
                digestKeys: ["bootstrap"],
                priority: 1,
                fetcher: (t) =>
                    portalFetch(ENDPOINTS.DIRECTOR_BOOTSTRAP(), { token: t }),
            },
            {
                scope: roleScope,
                key: "admins_directory",
                digestKeys: ["admins_directory"],
                priority: 1,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "admins_directory" }),
                        { token: t }
                    ),
            },
            {
                scope: roleScope,
                key: "staff_vault",
                digestKeys: ["admins_directory", "teachers_directory"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "staff_vault" }), {
                        token: t,
                    }),
            },
            {
                scope: roleScope,
                key: "teachers_directory",
                digestKeys: ["teachers_directory"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "teachers_directory" }),
                        { token: t }
                    ),
            },
            {
                scope: roleScope,
                key: "exams",
                digestKeys: ["exams"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "exams" }), {
                        token: t,
                    }),
            },
            {
                scope: roleScope,
                key: "enotes:ALL",
                digestKeys: ["enotes"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "enotes" }), {
                        token: t,
                    }),
            },
            {
                scope: roleScope,
                key: "lesson_notes:default",
                digestKeys: ["lesson_notes"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.LESSON_NOTES({ campusId: cId, scope: "all" }), {
                        token: t,
                        campusId: cId,
                    }),
            },
            {
                scope: roleScope,
                key: "curriculum:director",
                digestKeys: ["curriculum"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.CURRICULUM({ view: "director" }), {
                        token: t,
                    }),
            },
            {
                scope: roleScope,
                key: `curriculum:${cId || "default"}`,
                digestKeys: ["curriculum"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.CURRICULUM({ campusId: cId }), {
                        token: t,
                        campusId: cId,
                    }),
            },
            {
                scope: roleScope,
                key: "report_cards",
                digestKeys: ["report_cards"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({ view: "report_cards" }), {
                        token: t,
                    }),
            },
            {
                scope: roleScope,
                key: "analytics:students",
                digestKeys: ["bootstrap", "exams", "teachers_directory"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({
                            view: "analytics",
                            tab: "students",
                        }),
                        { token: t }
                    ),
            },
        ];
    }

    if (role === "ADMIN") {
        return [
            {
                scope: roleScope,
                key: "bootstrap",
                digestKeys: ["bootstrap"],
                priority: 1,
                fetcher: (t) =>
                    portalFetch(ENDPOINTS.ADMIN_BOOTSTRAP(cId), {
                        token: t,
                        campusId: cId,
                    }),
            },
            {
                scope: roleScope,
                key: "submissions",
                digestKeys: ["submissions"],
                priority: 1,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.ADMIN_ACTIONS({
                            view: "submissions",
                            campusId: cId,
                        }),
                        { token: t, campusId: cId }
                    ),
            },
            {
                scope: roleScope,
                key: "expiry",
                digestKeys: ["bootstrap"],
                priority: 1,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "expiry", campusId: cId }),
                        { token: t, campusId: cId }
                    ),
            },
            {
                scope: roleScope,
                key: "parents",
                digestKeys: ["parents"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "parents", campusId: cId }),
                        { token: t, campusId: cId }
                    ),
            },
            {
                scope: roleScope,
                key: "admins",
                digestKeys: ["admins"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "admins", campusId: cId }),
                        { token: t, campusId: cId }
                    ),
            },
            {
                scope: sharedScope,
                key: `cbt:${cId || "default"}`,
                digestKeys: ["cbt"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId: cId }), {
                        token: t,
                        campusId: cId,
                    }),
            },
            {
                scope: sharedScope,
                key: `enotes:${cId || "default"}`,
                digestKeys: ["enotes"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.ENOTES({ campusId: cId }), {
                        token: t,
                        campusId: cId,
                    }),
            },
            {
                scope: sharedScope,
                key: `lesson_notes:${cId || "default"}`,
                digestKeys: ["lesson_notes"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.LESSON_NOTES({ campusId: cId, scope: "all" }),
                        { token: t, campusId: cId }
                    ),
            },
            {
                scope: sharedScope,
                key: `curriculum:${cId || "default"}`,
                digestKeys: ["curriculum"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.CURRICULUM({ campusId: cId }),
                        { token: t, campusId: cId }
                    ),
            },
            {
                scope: roleScope,
                key: "comments",
                digestKeys: ["comments"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "comments", campusId: cId }),
                        { token: t, campusId: cId }
                    ),
            },
        ];
    }

    if (role === "TEACHER") {
        const targets: BackgroundTarget[] = [
            {
                scope: roleScope,
                key: "bootstrap",
                digestKeys: ["bootstrap"],
                priority: 1,
                fetcher: (t) =>
                    portalFetch(ENDPOINTS.TEACHER_BOOTSTRAP(), {
                        token: t,
                        activeClassId: session.activeClassId || undefined,
                    }),
            },
            {
                scope: sharedScope,
                key: `cbt:${cId || "default"}`,
                digestKeys: ["cbt"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId: cId }), {
                        token: t,
                        campusId: cId,
                    }),
            },
            {
                scope: sharedScope,
                key: `enotes:${cId || "default"}`,
                digestKeys: ["enotes"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.ENOTES({ campusId: cId }), {
                        token: t,
                        campusId: cId,
                    }),
            },
            {
                scope: sharedScope,
                key: `lesson_notes:${cId || "default"}`,
                digestKeys: ["lesson_notes"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.LESSON_NOTES({ campusId: cId, scope: "all" }),
                        { token: t, campusId: cId }
                    ),
            },
            {
                scope: sharedScope,
                key: `curriculum:${cId || "default"}`,
                digestKeys: ["curriculum"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(
                        PORTAL_ENDPOINTS.CURRICULUM({ campusId: cId }),
                        { token: t, campusId: cId }
                    ),
            },
        ];
        if (session.user.hasClassTeacherRole) {
            targets.push({
                scope: roleScope,
                key: "reports_summary",
                digestKeys: ["reports_summary"],
                priority: 1,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.TEACHER_REPORTS_SUMMARY(), {
                        token: t,
                        activeClassId: session.activeClassId || undefined,
                    }),
            });
        }
        return targets;
    }

    if (role === "STUDENT") {
        return [
            {
                scope: roleScope,
                key: "bootstrap",
                digestKeys: ["bootstrap"],
                priority: 1,
                fetcher: (t) => portalFetch(ENDPOINTS.STUDENT_BOOTSTRAP(), { token: t }),
            },
            {
                scope: roleScope,
                key: "assessments",
                digestKeys: ["assessments"],
                priority: 1,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.STUDENT_ASSESSMENTS(), { token: t }),
            },
            {
                scope: sharedScope,
                key: `enotes:${cId || "default"}`,
                digestKeys: ["enotes"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.ENOTES({ campusId: cId }), {
                        token: t,
                        campusId: cId,
                    }),
            },
            {
                scope: roleScope,
                key: "curriculum",
                digestKeys: ["curriculum"],
                priority: 2,
                fetcher: (t) =>
                    portalFetch(PORTAL_ENDPOINTS.STUDENT_CURRICULUM({ campusId: cId }), {
                        token: t,
                        campusId: cId,
                    }),
            },
        ];
    }

    // PARENT
    const parentTargets: BackgroundTarget[] = [
        {
            scope: roleScope,
            key: "bootstrap",
            digestKeys: ["bootstrap"],
            priority: 1,
            fetcher: (t) => portalFetch(ENDPOINTS.PARENT_BOOTSTRAP(), { token: t }),
        },
    ];
    for (const child of session.user.children || []) {
        parentTargets.push({
            scope: roleScope,
            key: `perf:${child.id}`,
            digestKeys: [`perf:${child.id}`],
            priority: 1,
            fetcher: (t) =>
                portalFetch(PORTAL_ENDPOINTS.PARENT_PERFORMANCE(child.id), { token: t }),
        });
        parentTargets.push({
            scope: sharedScope,
            key: `enotes:${cId || "default"}:${child.id}`,
            digestKeys: ["enotes"],
            priority: 2,
            fetcher: (t) =>
                portalFetch(
                    PORTAL_ENDPOINTS.ENOTES({ studentId: child.id, campusId: cId }),
                    { token: t }
                ),
        });
        parentTargets.push({
            scope: roleScope,
            key: `curriculum:${child.id}`,
            digestKeys: ["curriculum"],
            priority: 2,
            fetcher: (t) =>
                portalFetch(
                    PORTAL_ENDPOINTS.PARENT_CURRICULUM({ childId: child.id }),
                    { token: t }
                ),
        });
    }
    return parentTargets;
}

async function refreshSnapshotCount(scope: string) {
    try {
        const list = await unifiedDb.listSnapshotsForScope(scope);
        emitSyncState({ cachedSectionsCount: list.length });
    } catch {
        // Ignore
    }
}

async function runDigestAndPrewarm(forcePrewarmMissing = false): Promise<void> {
    const session = currentSession;
    if (!session || !currentOnline) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    if (activeCyclePromise) return activeCyclePromise;

    const job = (async () => {
        const cId =
            currentCampusId ||
            session.activeCampusId ||
            session.user.schoolId ||
            undefined;
        const targets = buildRoleTargets(session, cId);
        const roleScope = getRoleVaultScope(session, cId);

        // Step 1: Ensure every core role target has an initial offline SQLite copy when missing
        if (forcePrewarmMissing) {
            emitSyncState({
                isPrewarming: true,
                activeLabel: "Preparing offline workspace...",
            });

            const sorted = [...targets].sort((a, b) => a.priority - b.priority);
            for (const target of sorted) {
                if (!currentSession || currentSession.user.id !== session.user.id) break;
                if (typeof navigator !== "undefined" && navigator.onLine === false) break;
                const existing = await readVaultEntryAsync(target.scope, target.key);
                if (!existing) {
                    try {
                        emitSyncState({
                            activeLabel: `Syncing ${target.key.replace(/_/g, " ")}...`,
                        });
                        const data = await target.fetcher(session.token);
                        await commitVaultSnapshot(target.scope, target.key, data, {
                            source: "network",
                            lastSyncedAt: Date.now(),
                        });
                    } catch {
                        // Best-effort prewarm; section will fetch interactively on click
                    }
                }
            }

            // Profile cache
            const profileScope = `profile:${session.user.id}`;
            const existingProfile = await readVaultEntryAsync(profileScope, "profile");
            if (!existingProfile && currentSession?.user.id === session.user.id) {
                try {
                    const pRes = await portalFetch(PORTAL_ENDPOINTS.PROFILE(), {
                        token: session.token,
                    });
                    await commitVaultSnapshot(profileScope, "profile", pRes, {
                        source: "network",
                    });
                } catch {
                    // Non-blocking
                }
            }

            await refreshSnapshotCount(roleScope);
            emitSyncState({ isPrewarming: false, activeLabel: null });
        }

        // Step 2: Run ultra-lightweight change digest probe
        if (!currentSession || currentSession.user.id !== session.user.id) return;
        emitSyncState({ isCheckingDigest: true });
        try {
            const digestRes = await portalFetch<{
                unchanged: boolean;
                overallDigest: string;
                sectionDigests?: Record<string, string>;
            }>(PORTAL_ENDPOINTS.SYNC_DIGEST(cId, lastOverallDigest || undefined), {
                token: session.token,
                campusId: cId,
            });

            emitSyncState({ lastDigestAt: Date.now() });

            if (digestRes?.unchanged || !digestRes?.sectionDigests) {
                return;
            }

            const newDigests = digestRes.sectionDigests;
            const changedKeys = new Set<string>();
            for (const [k, v] of Object.entries(newDigests)) {
                if (lastDigestMap[k] !== v) {
                    changedKeys.add(k);
                }
            }

            lastOverallDigest = digestRes.overallDigest || "";
            lastDigestMap = newDigests;

            if (changedKeys.size === 0) return;

            // Update only dirty sections in SQLite & RAM
            const dirtyTargets = targets.filter((t) =>
                t.digestKeys.some((dk) => changedKeys.has(dk))
            );
            for (const dt of dirtyTargets) {
                if (!currentSession || currentSession.user.id !== session.user.id) break;
                try {
                    const fresh = await dt.fetcher(session.token);
                    await commitVaultSnapshot(dt.scope, dt.key, fresh, {
                        source: "network",
                        lastSyncedAt: Date.now(),
                    });
                } catch {
                    // Skip transient fetch failure
                }
            }

            if (changedKeys.has("notifications")) {
                void refreshUniPortNotificationsNow(false);
            }

            // Reconcile any active secondary queries (e.g. Broadsheet, Report Sheets, Analytics)
            emitVaultReconcile("background_digest");
            await refreshSnapshotCount(roleScope);
            emitSyncState({ lastDeltaUpdateAt: Date.now() });
        } catch {
            // Silently ignore network blips
        } finally {
            emitSyncState({ isCheckingDigest: false });
        }
    })();

    activeCyclePromise = job.finally(() => {
        activeCyclePromise = null;
    });
    return activeCyclePromise;
}

function handleVisibilityOrFocus() {
    if (typeof document !== "undefined" && document.hidden) return;
    void runDigestAndPrewarm(false);
}

function handleOnline() {
    currentOnline = true;
    void runDigestAndPrewarm(true);
}

export function triggerImmediateBackgroundSync(): void {
    void runDigestAndPrewarm(true);
}

export async function configureUniPortBackgroundSync(
    session: PortalSessionState | null,
    options: { isOnline: boolean; campusId?: string }
): Promise<void> {
    currentOnline = options.isOnline;

    if (!session) {
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = null;
        }
        if (listenersAttached && typeof window !== "undefined") {
            listenersAttached = false;
            window.removeEventListener("focus", handleVisibilityOrFocus);
            window.removeEventListener("online", handleOnline);
            document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
        }
        if (unsubSyncComplete) {
            unsubSyncComplete();
            unsubSyncComplete = null;
        }
        currentSession = null;
        currentCampusId = undefined;
        lastDigestMap = {};
        lastOverallDigest = "";
        emitSyncState({
            isPrewarming: false,
            isCheckingDigest: false,
            activeLabel: null,
            cachedSectionsCount: 0,
        });
        return;
    }

    const nextCampusId = options.campusId || session.activeCampusId || undefined;
    const contextChanged =
        currentSession?.user.id !== session.user.id ||
        currentSession?.token !== session.token ||
        currentSession?.activeClassId !== session.activeClassId ||
        currentCampusId !== nextCampusId;

    currentSession = session;
    currentCampusId = nextCampusId;

    if (!listenersAttached && typeof window !== "undefined") {
        listenersAttached = true;
        window.addEventListener("focus", handleVisibilityOrFocus);
        window.addEventListener("online", handleOnline);
        document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    }

    if (!unsubSyncComplete) {
        unsubSyncComplete = uniportSyncEngine.subscribeComplete(() => {
            void runDigestAndPrewarm(false);
        });
    }

    if (!pollTimer) {
        pollTimer = setInterval(() => {
            void runDigestAndPrewarm(false);
        }, DIGEST_POLL_INTERVAL_MS);
    }

    if (contextChanged) {
        lastDigestMap = {};
        lastOverallDigest = "";
        const roleScope = getRoleVaultScope(session, nextCampusId);
        void refreshSnapshotCount(roleScope);
        void runDigestAndPrewarm(true);
    }
}

