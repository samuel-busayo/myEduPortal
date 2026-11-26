"use server";

import { cookies } from "next/headers";
import { unstable_cache } from "next/cache";
import { prisma as db } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";

export type SerializedExpiry =
    | { type: "SESSION"; session: { id: string; name: string; endDate: string } }
    | { type: "TERM"; term: { id: string; name: string; endDate: string }; session: { id: string; name: string } }
    | { type: "WIZARD_RESUME"; step: number; newSessionId: string | null; decisions: Record<string, unknown>; session: { id: string; name: string; endDate: string } }
    | null;

interface CachedExpirySnapshot {
    wizardResume: Extract<SerializedExpiry, { type: "WIZARD_RESUME" }> | null;
    expiredSession: { id: string; name: string; endDate: string } | null;
    expiredTerm: { id: string; name: string; endDate: string; session: { id: string; name: string } } | null;
}

const getSchoolExpirySnapshotCached = unstable_cache(
    async (schoolId: string): Promise<CachedExpirySnapshot> => {
        const now = new Date();

        const hasValidSession = async () => {
            try {
                const s = await (db as any).academicSession.findFirst({
                    where: { schoolId, endDate: { gt: now } },
                    select: { id: true },
                });
                return s !== null;
            } catch {
                return false;
            }
        };

        const hasValidTerm = async () => {
            try {
                const t = await (db as any).academicTerm.findFirst({
                    where: { schoolId, endDate: { gt: now } },
                    select: { id: true },
                });
                return t !== null;
            } catch {
                return false;
            }
        };

        // Run the 3 primary checks concurrently instead of sequentially
        const [wizardRecord, activeSession, activeTerm] = await Promise.all([
            (db as any).wizardProgress.findUnique({ where: { schoolId } }).catch(() => null),
            (db as any).academicSession.findFirst({
                where: { schoolId, isActive: true },
                select: { id: true, name: true, endDate: true },
            }).catch(() => null),
            (db as any).academicTerm.findFirst({
                where: { schoolId, isActive: true },
                orderBy: { endDate: "desc" },
                select: {
                    id: true,
                    name: true,
                    endDate: true,
                    session: { select: { id: true, name: true } },
                },
            }).catch(() => null),
        ]);

        // 1. In-progress wizard check
        if (wizardRecord && wizardRecord.step < 4) {
            if (wizardRecord.newSessionId) {
                const [newSess, expiringSession] = await Promise.all([
                    (db as any).academicSession.findUnique({
                        where: { id: wizardRecord.newSessionId },
                        select: { id: true },
                    }).catch(() => null),
                    wizardRecord.expiringSessionId
                        ? (db as any).academicSession.findUnique({
                            where: { id: wizardRecord.expiringSessionId },
                            select: { id: true, name: true, endDate: true },
                        }).catch(() => null)
                        : Promise.resolve(null),
                ]);

                if (!newSess) {
                    try { await (db as any).wizardProgress.deleteMany({ where: { schoolId } }); } catch { /* ignore */ }
                } else {
                    return {
                        wizardResume: {
                            type: "WIZARD_RESUME",
                            step: wizardRecord.step,
                            newSessionId: wizardRecord.newSessionId,
                            decisions: wizardRecord.decisions ? JSON.parse(wizardRecord.decisions) : {},
                            session: {
                                id: wizardRecord.expiringSessionId ?? "",
                                name: wizardRecord.sessionName ?? expiringSession?.name ?? "Previous Session",
                                endDate: expiringSession?.endDate?.toISOString() ?? now.toISOString(),
                            },
                        },
                        expiredSession: null,
                        expiredTerm: null,
                    };
                }
            } else if (await hasValidSession()) {
                try { await (db as any).wizardProgress.deleteMany({ where: { schoolId } }); } catch { /* ignore */ }
            } else {
                return {
                    wizardResume: {
                        type: "WIZARD_RESUME",
                        step: wizardRecord.step,
                        newSessionId: null,
                        decisions: {},
                        session: {
                            id: wizardRecord.expiringSessionId ?? "",
                            name: wizardRecord.sessionName ?? "Previous Session",
                            endDate: now.toISOString(),
                        },
                    },
                    expiredSession: null,
                    expiredTerm: null,
                };
            }
        }

        // 2. Expired active session check
        let expiredSession: CachedExpirySnapshot["expiredSession"] = null;
        if (activeSession && new Date(activeSession.endDate) < now) {
            if (!(await hasValidSession())) {
                expiredSession = {
                    id: activeSession.id,
                    name: activeSession.name,
                    endDate: activeSession.endDate.toISOString(),
                };
            }
        }

        // 3. Expired active term check
        let expiredTerm: CachedExpirySnapshot["expiredTerm"] = null;
        if (!expiredSession && activeTerm && new Date(activeTerm.endDate) < now) {
            if (!(await hasValidTerm())) {
                expiredTerm = {
                    id: activeTerm.id,
                    name: activeTerm.name,
                    endDate: activeTerm.endDate.toISOString(),
                    session: activeTerm.session,
                };
            }
        }

        return { wizardResume: null, expiredSession, expiredTerm };
    },
    ["school-expiry"],
    { revalidate: 120, tags: ["school-expiry"] }
);

export async function checkExpiry(): Promise<SerializedExpiry> {
    try {
        const [session, cookieStore] = await Promise.all([getCachedSession(), cookies()]);
        if (!session?.user) return null;
        const user = session.user as any;
        if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") return null;
        if (!user.schoolId) return null;

        const snapshot = await getSchoolExpirySnapshotCached(user.schoolId as string);
        if (snapshot.wizardResume) return snapshot.wizardResume;

        if (snapshot.expiredSession) {
            const snoozeKey = "expiry_snoozed_session_" + snapshot.expiredSession.id;
            if (!cookieStore.get(snoozeKey)?.value) {
                return { type: "SESSION", session: snapshot.expiredSession };
            }
            return null;
        }

        if (snapshot.expiredTerm) {
            const snoozeKey = "expiry_snoozed_term_" + snapshot.expiredTerm.id;
            if (!cookieStore.get(snoozeKey)?.value) {
                return {
                    type: "TERM",
                    term: {
                        id: snapshot.expiredTerm.id,
                        name: snapshot.expiredTerm.name,
                        endDate: snapshot.expiredTerm.endDate,
                    },
                    session: snapshot.expiredTerm.session,
                };
            }
        }

        return null;
    } catch { return null; }
}

export async function snoozeExpiry(entityId: string, type: "TERM" | "SESSION") {
    const cookieStore = await cookies();
    const key = type === "SESSION" ? "expiry_snoozed_session_" + entityId : "expiry_snoozed_term_" + entityId;
    cookieStore.set(key, "1", { httpOnly: true, sameSite: "lax", path: "/" });
    return { success: true };
}
