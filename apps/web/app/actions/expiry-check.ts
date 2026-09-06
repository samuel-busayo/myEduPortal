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

        // --- Helper: is there already a valid (non-expired) session for this school? ---
        const hasValidSession = async () => {
            const s = await (db as any).academicSession.findFirst({
                where: { schoolId, endDate: { gt: now } },
            });
            return s !== null;
        };

        // -----------------------------------------------------------------------
        // 1. In-progress wizard (highest priority - admin must finish it)
        // -----------------------------------------------------------------------
        const wizardRecord = await (db as any).wizardProgress.findUnique({ where: { schoolId } });
        if (wizardRecord && wizardRecord.step < 4) {
            // Validate: if newSessionId was set, make sure that session still exists
            if (wizardRecord.newSessionId) {
                const newSess = await (db as any).academicSession.findUnique({
                    where: { id: wizardRecord.newSessionId },
                });
                if (!newSess) {
                    // Admin deleted the new session - clear stale wizard and fall through
                    await (db as any).wizardProgress.deleteMany({ where: { schoolId } });
                    // Fall through to SESSION check below
                } else {
                    // New session still exists - resume wizard from saved step
                    const expiringSession = wizardRecord.expiringSessionId
                        ? await (db as any).academicSession.findUnique({ where: { id: wizardRecord.expiringSessionId } })
                        : null;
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
                // newSessionId not set yet (still at step 1/2 before creation)
                // Check if a valid session was somehow created already
                if (await hasValidSession()) {
                    // A valid session already exists - stale wizard, clear it
                    await (db as any).wizardProgress.deleteMany({ where: { schoolId } });
                } else {
                    // No valid session yet - resume wizard at step 1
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
        // 2. Expired active session check
        // Only retrigger if there is NO valid (non-expired) session already in DB
        // This handles: admin deleted new session & reactivated old expired one
        // -----------------------------------------------------------------------
        const activeSession = await (db as any).academicSession.findFirst({ where: { schoolId, isActive: true } });
        if (activeSession && new Date(activeSession.endDate) < now) {
            // Check: is there already a valid non-expired session for this school?
            if (await hasValidSession()) {
                // A valid new session exists (just not activated yet) - do not retrigger
                return null;
            }
            const snoozeKey = "expiry_snoozed_session_" + activeSession.id;
            if (!cookieStore.get(snoozeKey)?.value) {
                return {
                    type: "SESSION",
                    session: { id: activeSession.id, name: activeSession.name, endDate: activeSession.endDate.toISOString() },
                };
            }
            // Snoozed - also skip term check (same event)
            return null;
        }

        // -----------------------------------------------------------------------
        // 3. Term expiry - only fires when the active SESSION itself has NOT expired
        // -----------------------------------------------------------------------
        const activeTerm = await (db as any).academicTerm.findFirst({
            where: { schoolId, isActive: true },
            include: { session: { select: { id: true, name: true } } },
        });
        if (activeTerm && new Date(activeTerm.endDate) < now) {
            const snoozeKey = "expiry_snoozed_term_" + activeTerm.id;
            if (!cookieStore.get(snoozeKey)?.value) {
                return {
                    type: "TERM",
                    term: { id: activeTerm.id, name: activeTerm.name, endDate: activeTerm.endDate.toISOString() },
                    session: { id: activeTerm.session.id, name: activeTerm.session.name },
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
