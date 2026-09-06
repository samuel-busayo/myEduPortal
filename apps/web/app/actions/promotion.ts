"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";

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
    return { students: enriched, allClasses, threshold };
}

export async function savePromotion(decisions: PromotionDecision[], sessionId: string) {
    const { user, schoolId } = await authenticateAdmin();
    const studentIds = decisions.map((d) => d.studentId);
    const currentStudents = await (db as any).studentProfile.findMany({
        where: { id: { in: studentIds } },
        select: { id: true, classId: true, classArmId: true },
    });
    const currentMap: Record<string, any> = {};
    for (const s of currentStudents) currentMap[s.id] = s;
    await (db as any).$transaction(async (tx: any) => {
        for (const d of decisions) {
            const current = currentMap[d.studentId];
            if (!current) continue;
            if (d.action === "PROMOTED") {
                await tx.studentProfile.update({ where: { id: d.studentId }, data: { classId: d.toClassId!, classArmId: d.toClassArmId ?? null } });
            } else if (d.action === "GRADUATED") {
                await tx.studentProfile.update({ where: { id: d.studentId }, data: { status: "GRADUATED", classArmId: null } });
            }
            await tx.promotionRecord.create({
                data: {
                    studentId: d.studentId,
                    fromClassId: current.classId,
                    fromClassArmId: current.classArmId,
                    toClassId: d.action === "PROMOTED" ? d.toClassId! : null,
                    toClassArmId: d.action === "PROMOTED" ? (d.toClassArmId ?? null) : null,
                    sessionId,
                    action: d.action,
                    promotedBy: user.id,
                    schoolId,
                },
            });
        }
    });
    revalidatePath("/admin");
    revalidatePath("/admin/students");
    return { success: true };
}

export function suggestNextClassId(currentClassName: string, allClasses: Array<{ id: string; name: string }>): string | null {
    const TIERS = [
        { level: 0, re: /\b(NURSERY|CRECHE|TODDLER|KG|KINDERGARTEN|PREP|PREPARATORY|RECEPTION)\b/ },
        { level: 1, re: /\b(BASIC|PRIMARY|PRI|GRADE)\b/ },
        { level: 2, re: /\b(JSS|J\.S\.S|JNR|JUNIOR|YEAR|YR)\b/ },
        { level: 3, re: /\b(SSS|SS|SNR|SENIOR)\b/ },
    ];
    const up = currentClassName.toUpperCase().trim();
    let curLevel = -1;
    for (const t of TIERS) { if (t.re.test(up)) { curLevel = t.level; break; } }
    const numMatch = up.match(/\d+/);
    const curNum = numMatch ? parseInt(numMatch[0]) : 0;
    if (curLevel === -1 || curNum === 0) return null;
    const sameNext = allClasses.find((c) => {
        const cn = c.name.toUpperCase().trim();
        if (!TIERS[curLevel].re.test(cn)) return false;
        const nm = cn.match(/\d+/);
        return nm && parseInt(nm[0]) === curNum + 1;
    });
    if (sameNext) return sameNext.id;
    if (curLevel < 3) {
        const nextTier = allClasses.find((c) => {
            const cn = c.name.toUpperCase().trim();
            if (!TIERS[curLevel + 1].re.test(cn)) return false;
            const nm = cn.match(/\d+/);
            return nm && parseInt(nm[0]) === 1;
        });
        if (nextTier) return nextTier.id;
    }
    return null;
}
