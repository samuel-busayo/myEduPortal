"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { hydrateStudentsPassportPhotos } from "@/lib/private-asset-urls";

async function authenticateAdmin() {
    const session = await getServerSession(authOptions);
    if (!session?.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") throw new Error("Forbidden");
    if (!user.schoolId) throw new Error("No school");
    return { user, schoolId: user.schoolId as string };
}

export interface PromotionDecision {
    studentId: string;
    action: "PROMOTED" | "REPEATED" | "GRADUATED";
    toClassId?: string;
    toClassArmId?: string | null;
}

export async function getPromotionData(sessionId: string) {
    const { schoolId } = await authenticateAdmin();
    const [students, scoreGroups, allClasses, reportSettings] = await Promise.all([
        (db as any).studentProfile.findMany({
            where: { schoolId, status: "ACTIVE" },
            include: {
                class: { select: { id: true, name: true } },
                classArm: { select: { id: true, name: true } },
            },
            orderBy: [{ class: { name: "asc" } }, { lastName: "asc" }, { firstName: "asc" }],
        }),
        (db as any).score.groupBy({
            by: ["studentId"],
            where: { sessionId },
            _avg: { totalScore: true },
            _count: { id: true },
        }),
        (db as any).class.findMany({
            where: { schoolId, status: "ACTIVE" },
            include: { arms: { select: { id: true, name: true }, orderBy: { name: "asc" } } },
            orderBy: { name: "asc" },
        }),
        (db as any).reportSettings.findUnique({ where: { schoolId }, select: { promotionThreshold: true } }),
    ]);
    const threshold: number = reportSettings?.promotionThreshold ?? 40;
    const scoreMap: Record<string, number | null> = {};
    for (const g of scoreGroups) scoreMap[g.studentId] = g._avg.totalScore;
    const enriched = students.map((s: any) => {
        const avg = scoreMap[s.id] ?? null;
        return {
            id: s.id,
            admissionNumber: s.admissionNumber,
            firstName: s.firstName,
            lastName: s.lastName,
            passportPhoto: s.passportPhoto,
            classId: s.classId,
            className: s.class?.name ?? "Unknown",
            classArmId: s.classArmId,
            classArmName: s.classArm?.name ?? null,
            sessionAverage: avg !== null ? parseFloat(avg.toFixed(1)) : null,
            belowThreshold: avg !== null ? avg < threshold : null,
        };
    });
    return {
        students: await hydrateStudentsPassportPhotos(enriched, schoolId),
        allClasses,
        threshold,
    };
}

/** Process items in chunks to avoid overwhelming the DB connection pool */
async function runInChunks<T>(items: T[], chunkSize: number, fn: (chunk: T[]) => Promise<void>) {
    for (let i = 0; i < items.length; i += chunkSize) {
        await fn(items.slice(i, i + chunkSize));
    }
}

export async function savePromotion(decisions: PromotionDecision[], sessionId: string) {
    const { user, schoolId } = await authenticateAdmin();
    if (decisions.length === 0) return { success: true };

    const studentIds = decisions.map((d) => d.studentId);
    const currentStudents = await (db as any).studentProfile.findMany({
        where: { id: { in: studentIds } },
        select: { id: true, classId: true, classArmId: true },
    });
    const currentMap: Record<string, any> = {};
    for (const s of currentStudents) currentMap[s.id] = s;

    // Build flat lists of operations to avoid sequential awaits inside a transaction
    const profileUpdates: Array<{ id: string; data: Record<string, unknown> }> = [];
    const auditRecords: Array<Record<string, unknown>> = [];

    for (const d of decisions) {
        const current = currentMap[d.studentId];
        if (!current) continue;

        if (d.action === "PROMOTED") {
            profileUpdates.push({ id: d.studentId, data: { classId: d.toClassId!, classArmId: d.toClassArmId ?? null } });
        } else if (d.action === "GRADUATED") {
            profileUpdates.push({ id: d.studentId, data: { status: "GRADUATED", classArmId: null } });
        }
        // REPEATED: no profile change, just audit

        auditRecords.push({
            studentId: d.studentId,
            fromClassId: current.classId,
            fromClassArmId: current.classArmId ?? null,
            toClassId: d.action === "PROMOTED" ? d.toClassId! : null,
            toClassArmId: d.action === "PROMOTED" ? (d.toClassArmId ?? null) : null,
            sessionId,
            action: d.action,
            promotedBy: user.id,
            schoolId,
        });
    }

    // Run profile updates in chunks of 20 (parallel within each chunk)
    // No transaction needed - updates are idempotent and audit is separate
    await runInChunks(profileUpdates, 20, async (chunk) => {
        await Promise.all(
            chunk.map((u) => (db as any).studentProfile.update({ where: { id: u.id }, data: u.data }))
        );
    });

    // Bulk-insert audit records in one shot (createMany is a single query - very fast)
    if (auditRecords.length > 0) {
        await (db as any).promotionRecord.createMany({ data: auditRecords, skipDuplicates: true });
    }

    revalidatePath("/admin");
    revalidatePath("/admin/students");
    return { success: true };
}
