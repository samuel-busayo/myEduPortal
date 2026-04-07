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

// --- SESSIONS ---

export async function createSession(name: string, startDate: Date, endDate: Date, isActive = false) {
    try {
        const { schoolId } = await authenticateAdmin();
        if (isActive) {
            // Enforce: only ONE session active at a time
            await (db as any).academicSession.updateMany({ 
                where: { schoolId }, 
                data: { isActive: false } 
            });
        }
        await (db as any).academicSession.create({ 
            data: { name, startDate, endDate, isActive, schoolId } 
        });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function toggleSessionStatus(id: string, isActive: boolean) {
    try {
        const { schoolId } = await authenticateAdmin();
        if (isActive) {
            // Strictly enforce ONE active session
            await (db as any).academicSession.updateMany({ 
                where: { schoolId }, 
                data: { isActive: false } 
            });
        }
        await (db as any).academicSession.update({ where: { id }, data: { isActive } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function deleteSession(id: string) {
    try {
        await authenticateAdmin();
        await (db as any).academicSession.delete({ where: { id } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: "Cannot delete session with existing data (terms or scores)." };
    }
}

export async function updateSession(id: string, name: string, startDate: Date, endDate: Date) {
    try {
        const { schoolId } = await authenticateAdmin();
        await (db as any).academicSession.update({
            where: { id, schoolId },
            data: { name, startDate, endDate }
        });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

// --- TERMS ---

export async function createTerm(name: string, sessionId: string, startDate: Date, endDate: Date) {
    try {
        const { schoolId } = await authenticateAdmin();
        await (db as any).academicTerm.create({ 
            data: { name, sessionId, startDate, endDate, schoolId } 
        });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function toggleTermStatus(id: string, isActive: boolean) {
    try {
        const { schoolId } = await authenticateAdmin();
        if (isActive) {
            // Uniquely deactivate other terms in the SAME session
            const term = await (db as any).academicTerm.findUnique({ where: { id } });
            if (term) {
                await (db as any).academicTerm.updateMany({ 
                    where: { sessionId: term.sessionId }, 
                    data: { isActive: false } 
                });
            }
        }
        await (db as any).academicTerm.update({ where: { id }, data: { isActive } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

// --- CLASSES ---

export async function createClass(name: string, arms: string[] = []) {
    try {
        const { schoolId } = await authenticateAdmin();
        const newClass = await db.class.create({ data: { name, schoolId } });
        
        if (arms && arms.length > 0) {
            await (db as any).classArm.createMany({
                data: arms.map((armName) => ({
                    name: armName,
                    classId: newClass.id
                }))
            });
        }
        
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function updateClass(id: string, name: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        await db.class.update({ where: { id, schoolId }, data: { name } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function toggleClassStatus(id: string, status: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        await db.class.update({ where: { id, schoolId }, data: { status } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function deleteClass(id: string) {
    try {
        const { schoolId } = await authenticateAdmin();
        await db.class.delete({ where: { id, schoolId } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: "Cannot delete class with existing data." };
    }
}

// --- CLASS ARMS (NEW) ---

export async function createClassArm(name: string, classId: string) {
    try {
        await authenticateAdmin();
        await (db as any).classArm.create({ data: { name, classId } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function deleteClassArm(id: string) {
    try {
        await authenticateAdmin();
        await (db as any).classArm.delete({ where: { id } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: "Cannot delete arm with existing students." };
    }
}

export async function updateClassArm(id: string, name: string) {
    try {
        await authenticateAdmin();
        await (db as any).classArm.update({ where: { id }, data: { name } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

// --- SUBJECTS ---

export async function createSubject(name: string, classId: string) {
    try {
        await authenticateAdmin();
        await (db as any).subject.create({ data: { name, classId } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function createSubjects(names: string[], classId: string) {
    try {
        await authenticateAdmin();
        if (names.length > 0) {
            await (db as any).subject.createMany({
                data: names.map(n => ({ name: n, classId }))
            });
        }
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function updateSubject(id: string, name: string) {
    try {
        await authenticateAdmin();
        // Security constraint could enforce finding via nested logic if desired, 
        // but simple update is fine for admin
        await db.subject.update({ where: { id }, data: { name } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function toggleSubjectStatus(id: string, status: string) {
    try {
        await authenticateAdmin();
        await db.subject.update({ where: { id }, data: { status } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: e.message };
    }
}

export async function deleteSubject(id: string) {
    try {
        await authenticateAdmin();
        await db.subject.delete({ where: { id } });
        revalidatePath("/admin/academics");
        return { success: true };
    } catch (e: any) {
        return { error: "Cannot delete subject that has score data attached." };
    }
}
