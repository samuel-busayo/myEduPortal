"use server";

import { cookies } from "next/headers";
import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";

export type SerializedExpiry =
    | { type: "SESSION"; session: { id: string; name: string; endDate: string } }
    | { type: "TERM"; term: { id: string; name: string; endDate: string }; session: { id: string; name: string } }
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

        const activeSession = await (db as any).academicSession.findFirst({ where: { schoolId, isActive: true } });
        if (activeSession && new Date(activeSession.endDate) < now) {
            const snoozeKey = `expiry_snoozed_session_${activeSession.id}`;
            if (!cookieStore.get(snoozeKey)?.value) {
                return { type: "SESSION", session: { id: activeSession.id, name: activeSession.name, endDate: activeSession.endDate.toISOString() } };
            }
        }

        const activeTerm = await (db as any).academicTerm.findFirst({
            where: { schoolId, isActive: true },
            include: { session: { select: { id: true, name: true } } },
        });
        if (activeTerm && new Date(activeTerm.endDate) < now) {
            const snoozeKey = `expiry_snoozed_term_${activeTerm.id}`;
            if (!cookieStore.get(snoozeKey)?.value) {
                return { type: "TERM", term: { id: activeTerm.id, name: activeTerm.name, endDate: activeTerm.endDate.toISOString() }, session: { id: activeTerm.session.id, name: activeTerm.session.name } };
            }
        }

        return null;
    } catch { return null; }
}

export async function snoozeExpiry(entityId: string, type: "TERM" | "SESSION") {
    const cookieStore = await cookies();
    const key = type === "SESSION" ? `expiry_snoozed_session_${entityId}` : `expiry_snoozed_term_${entityId}`;
    cookieStore.set(key, "1", { httpOnly: true, sameSite: "lax", path: "/" });
    return { success: true };
}
