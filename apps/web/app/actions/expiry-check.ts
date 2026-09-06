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
        const schoolId = user.schoolId;
        const now = new Date();
        const cookieStore = await cookies();

        // 1. Check for an in-progress wizard first (highest priority - must be completed)
        const wizardRecord = await (db as any).wizardProgress.findUnique({ where: { schoolId } });
        if (wizardRecord && wizardRecord.step < 4) {
            // Get the expiring session details for the wizard header
            const expiringSession = wizardRecord.expiringSessionId
                ? await (db as any).academicSession.findUnique({ where: { id: wizardRecord.expiringSessionId } })
                : null;
            const sessionName = wizardRecord.sessionName ?? expiringSession?.name ?? "Previous Session";
            const sessionEndDate = expiringSession?.endDate?.toISOString() ?? new Date().toISOString();
            return {
                type: "WIZARD_RESUME",
                step: wizardRecord.step,
                newSessionId: wizardRecord.newSessionId ?? null,
                decisions: wizardRecord.decisions ? JSON.parse(wizardRecord.decisions) : {},
                session: {
                    id: wizardRecord.expiringSessionId ?? "",
                    name: sessionName,
                    endDate: sessionEndDate,
                },
            };
        }

        // 2. Check for expired active SESSION
        // NOTE: if a session has expired its terms have also expired, so we suppress the TERM check
        const activeSession = await (db as any).academicSession.findFirst({ where: { schoolId, isActive: true } });
        if (activeSession && new Date(activeSession.endDate) < now) {
            const snoozeKey = "expiry_snoozed_session_" + activeSession.id;
            if (!cookieStore.get(snoozeKey)?.value) {
                return { type: "SESSION", session: { id: activeSession.id, name: activeSession.name, endDate: activeSession.endDate.toISOString() } };
            }
            // Session snoozed - skip term check too (same event)
            return null;
        }

        // 3. Only check term expiry if the session itself has NOT expired
        const activeTerm = await (db as any).academicTerm.findFirst({
            where: { schoolId, isActive: true },
            include: { session: { select: { id: true, name: true } } },
        });
        if (activeTerm && new Date(activeTerm.endDate) < now) {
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
