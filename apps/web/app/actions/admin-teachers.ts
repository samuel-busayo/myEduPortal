"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";

async function authenticateAdmin() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") throw new Error("Forbidden");
    if (!user.schoolId) throw new Error("No school bound");
    return { schoolId: user.schoolId };
}

// ─────────────────────────────────────────────────────
// SUBJECT ASSIGNMENTS
// ─────────────────────────────────────────────────────

export async function assignBulkSubjectToTeacher(data: {
    teacherProfileId: string;
    subjectName: string;
    placements: { classId: string; classArmIds: string[] }[];
}) {
    try {
        await authenticateAdmin();

        const results = [];
        
        for (const placement of data.placements) {
            const classId = placement.classId;
            let armIdsToProcess = placement.classArmIds;

            // Find the actual native Subject record inside this specific class dynamically by name
            const subject = await db.subject.findFirst({
                where: { classId: classId, name: { equals: data.subjectName, mode: 'insensitive' } }
            });

            if (!subject) continue; // If this class doesn't offer this subject natively, safely skip it

            // If "ALL" is in the selection, fetch all arms for this specific class
            if (armIdsToProcess.includes("ALL")) {
                const allClassArms = await db.classArm.findMany({
                    where: { classId: classId },
                    select: { id: true }
                });
                armIdsToProcess = allClassArms.map(a => a.id);
                
                // If the class has NO arms, then we use null (All Arms as a single unit)
                if (armIdsToProcess.length === 0) {
                    armIdsToProcess = [null as any];
                }
            }

            for (const armId of armIdsToProcess) {
                const actualArmId = armId; 

                const existing = await (db as any).teacherSubject.findFirst({
                    where: {
                        teacherId: data.teacherProfileId,
                        subjectId: subject.id,
                        classId: classId,
                        classArmId: actualArmId,
                    },
                });

                if (!existing) {
                    await (db as any).teacherSubject.create({
                        data: {
                            teacherId: data.teacherProfileId,
                            subjectId: subject.id,
                            classId: classId,
                            classArmId: actualArmId,
                        },
                    });
                    results.push({ success: true });
                }
            }
        }

        revalidatePath(`/admin/teachers/${data.teacherProfileId}/assignments`);
        return { success: true, count: results.length };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function removeSubjectAssignment(assignmentId: string, teacherProfileId: string) {
    try {
        await authenticateAdmin();
        await (db as any).teacherSubject.delete({ where: { id: assignmentId } });
        revalidatePath(`/admin/teachers/${teacherProfileId}/assignments`);
        return { success: true };
    } catch (e: any) {
        return { error: "Could not remove this subject assignment." };
    }
}

// ─────────────────────────────────────────────────────
// CLASS TEACHER ASSIGNMENTS
// ─────────────────────────────────────────────────────

export async function assignClassTeacher(data: {
    teacherProfileId: string;
    classId: string;
    classArmId?: string | null;
}) {
    try {
        const { schoolId } = await authenticateAdmin();

        // Verify the class belongs to this school
        const cls = await db.class.findFirst({ where: { id: data.classId, schoolId } });
        if (!cls) return { error: "Class not found." };

        // Check if this class+arm already has a different class teacher
        const existing = await (db as any).classTeacher.findFirst({
            where: {
                classId: data.classId,
                classArmId: data.classArmId ?? null,
                NOT: { teacherId: data.teacherProfileId },
            },
            include: { teacher: { include: { user: { select: { name: true } } } } },
        });

        if (existing) {
            const name = existing.teacher?.user?.name ?? "Another teacher";
            return {
                error: `${name} is already the class teacher for this group. Remove them first, or this will replace them.`,
                existingId: existing.id,
            };
        }

        // Upsert — replace if same teacher reassigning same class
        await (db as any).classTeacher.upsert({
            where: {
                id: (await (db as any).classTeacher.findFirst({
                    where: { classId: data.classId, classArmId: data.classArmId ?? null },
                    select: { id: true },
                }))?.id ?? "new",
            },
            update: { teacherId: data.teacherProfileId },
            create: {
                teacherId: data.teacherProfileId,
                classId: data.classId,
                classArmId: data.classArmId ?? null,
            },
        });

        revalidatePath(`/admin/teachers/${data.teacherProfileId}/assignments`);
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function replaceClassTeacher(existingAssignmentId: string, data: {
    teacherProfileId: string;
    classId: string;
    classArmId?: string | null;
}) {
    try {
        await authenticateAdmin();
        // Delete old, create new
        await (db as any).classTeacher.delete({ where: { id: existingAssignmentId } });
        await (db as any).classTeacher.create({
            data: {
                teacherId: data.teacherProfileId,
                classId: data.classId,
                classArmId: data.classArmId ?? null,
            },
        });
        revalidatePath(`/admin/teachers/${data.teacherProfileId}/assignments`);
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function removeClassTeacher(assignmentId: string, teacherProfileId: string) {
    try {
        await authenticateAdmin();
        await (db as any).classTeacher.delete({ where: { id: assignmentId } });
        revalidatePath(`/admin/teachers/${teacherProfileId}/assignments`);
        return { success: true };
    } catch (e: any) {
        return { error: "Could not remove this class teacher assignment." };
    }
}
