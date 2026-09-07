"use server";

import { cookies } from "next/headers";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export type SerializedExpiry =
    | { type: "SESSION"; session: { id: string; name: string; endDate: string } }
    | { type: "TERM"; term: { id: string; name: string; endDate: string }; session: { id: string; name: string } }
    | { type: "WIZARD_RESUME"; step: number; newSessionId: string | null; decisions: Record<string, unknown>; session: { id: string; name: string; endDate: string } }
    | null;

export async function checkExpiry(): Promise<SerializedExpiry> {
    try {
        const session = await getServerSession(authOptions);
        if (!session?.user) return null;
        const user = session.user as any;
        if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") return null;
        if (!user.schoolId) return null;
        const schoolId = user.schoolId as string;
        const now = new Date();
        const cookieStore = await cookies();

        // Helper: is there already a valid (non-expired) session for this school?
        const hasValidSession = async () => {
            try {
                const s = await (db as any).academicSession.findFirst({
                    where: { schoolId, endDate: { gt: now } },
                });
                return s !== null;
            } catch { return false; }
        };

        // -----------------------------------------------------------------------
        // 1. In-progress wizard check (isolated try/catch - table may not exist yet)
        // -----------------------------------------------------------------------
        let wizardRecord: any = null;
        try {
            wizardRecord = await (db as any).wizardProgress.findUnique({ where: { schoolId } });
        } catch { /* WizardProgress table may not exist yet - skip gracefully */ }

        if (wizardRecord && wizardRecord.step < 4) {
            if (wizardRecord.newSessionId) {
                // Validate the new session still exists
                let newSess: any = null;
                try { newSess = await (db as any).academicSession.findUnique({ where: { id: wizardRecord.newSessionId } }); } catch { /* ignore */ }
                if (!newSess) {
                    // Admin deleted new session - clear stale wizard and fall through
                    try { await (db as any).wizardProgress.deleteMany({ where: { schoolId } }); } catch { /* ignore */ }
                } else {
                    let expiringSession: any = null;
                    try { expiringSession = wizardRecord.expiringSessionId ? await (db as any).academicSession.findUnique({ where: { id: wizardRecord.expiringSessionId } }) : null; } catch { /* ignore */ }
                    return {
                        type: "WIZARD_RESUME",
                        step: wizardRecord.step,
                        newSessionId: wizardRecord.newSessionId,
                        decisions: wizardRecord.decisions ? JSON.parse(wizardRecord.decisions) : {},
                        session: {
                            id: wizardRecord.expiringSessionId ?? "",
                            name: wizardRecord.sessionName ?? expiringSession?.name ?? "Previous Session",
                            endDate: expiringSession?.endDate?.toISOString() ?? now.toISOString(),
                        },
                    };
                }
            } else {
                if (await hasValidSession()) {
                    try { await (db as any).wizardProgress.deleteMany({ where: { schoolId } }); } catch { /* ignore */ }
                } else {
                    return {
                        type: "WIZARD_RESUME",
                        step: wizardRecord.step,
                        newSessionId: null,
                        decisions: {},
                        session: {
                            id: wizardRecord.expiringSessionId ?? "",
                            name: wizardRecord.sessionName ?? "Previous Session",
                            endDate: now.toISOString(),
                        },
                    };
                }
            }
        }

        // -----------------------------------------------------------------------
        // 2. Expired active session - only trigger if no valid new session exists
        // -----------------------------------------------------------------------
        const activeSession = await (db as any).academicSession.findFirst({ where: { schoolId, isActive: true } });
        if (activeSession && new Date(activeSession.endDate) < now) {
            if (await hasValidSession()) return null; // a new session already exists
            const snoozeKey = "expiry_snoozed_session_" + activeSession.id;
            if (!cookieStore.get(snoozeKey)?.value) {
                return { type: "SESSION", session: { id: activeSession.id, name: activeSession.name, endDate: activeSession.endDate.toISOString() } };
            }
            return null; // snoozed - also skip term check
        }

        // -----------------------------------------------------------------------
        // 3. Term expiry (only if active session has NOT expired)
        // -----------------------------------------------------------------------
        
        const hasValidTerm = async () => {
            try {
                const t = await (db as any).academicTerm.findFirst({
                    where: { schoolId, endDate: { gt: now } },
                });
                return t !== null;
            } catch { return false; }
        };

        const activeTerm = await (db as any).academicTerm.findFirst({

            where: { schoolId, isActive: true },
            orderBy: { endDate: "desc" },
            include: { session: { select: { id: true, name: true } } },
        });
        if (activeTerm && new Date(activeTerm.endDate) < now) {
            if (await hasValidTerm()) return null;
            const snoozeKey = "expiry_snoozed_term_" + activeTerm.id;
            if (!cookieStore.get(snoozeKey)?.value) {
                return { type: "TERM", term: { id: activeTerm.id, name: activeTerm.name, endDate: activeTerm.endDate.toISOString() }, session: { id: activeTerm.session.id, name: activeTerm.session.name } };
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
