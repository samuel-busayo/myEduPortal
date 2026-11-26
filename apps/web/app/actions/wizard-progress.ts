"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { updateTag } from "next/cache";

async function getSchoolId(): Promise<string | null> {
    const session = await getServerSession(authOptions);
    if (!session?.user) return null;
    const user = session.user as any;
    if (!user.schoolId) return null;
    return user.schoolId as string;
}

export interface WizardProgressData {
    step: number;
    newSessionId: string | null;
    decisions: Record<string, { action: string; toClassId?: string; toClassArmId?: string | null }>;
    sessionName: string | null;
    expiringSessionId: string | null;
}

export async function getWizardProgress(): Promise<WizardProgressData | null> {
    try {
        const schoolId = await getSchoolId();
        if (!schoolId) return null;
        const record = await (db as any).wizardProgress.findUnique({ where: { schoolId } });
        if (!record) return null;
        return {
            step: record.step,
            newSessionId: record.newSessionId ?? null,
            decisions: record.decisions ? JSON.parse(record.decisions) : {},
            sessionName: record.sessionName ?? null,
            expiringSessionId: record.expiringSessionId ?? null,
        };
    } catch { return null; }
}

export async function saveWizardProgress(params: {
    step: number;
    newSessionId?: string | null;
    decisions?: Record<string, unknown>;
    sessionName?: string | null;
    expiringSessionId?: string | null;
}): Promise<void> {
    try {
        const schoolId = await getSchoolId();
        if (!schoolId) return;
        await (db as any).wizardProgress.upsert({
            where: { schoolId },
            create: {
                schoolId,
                step: params.step,
                newSessionId: params.newSessionId ?? null,
                decisions: params.decisions ? JSON.stringify(params.decisions) : null,
                sessionName: params.sessionName ?? null,
                expiringSessionId: params.expiringSessionId ?? null,
            },
            update: {
                step: params.step,
                ...(params.newSessionId !== undefined && { newSessionId: params.newSessionId }),
                ...(params.decisions !== undefined && { decisions: JSON.stringify(params.decisions) }),
                ...(params.sessionName !== undefined && { sessionName: params.sessionName }),
                ...(params.expiringSessionId !== undefined && { expiringSessionId: params.expiringSessionId }),
            },
        });
        updateTag("school-expiry");
    } catch { /* silent fail */ }
}

export async function clearWizardProgress(): Promise<void> {
    try {
        const schoolId = await getSchoolId();
        if (!schoolId) return;
        await (db as any).wizardProgress.deleteMany({ where: { schoolId } });
        updateTag("school-expiry");
    } catch { /* silent fail */ }
}
