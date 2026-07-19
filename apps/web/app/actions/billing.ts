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

/**
 * Creates a new school bill (in DRAFT state initially)
 */
export async function createSchoolBill(data: {
    title: string;
    classId: string;
    classArmId?: string | null;
    termId: string;
    sessionId: string;
    description?: string;
}) {
    try {
        const { schoolId } = await authenticateAdmin();

        if (!data.title?.trim() || !data.classId || !data.termId || !data.sessionId) {
            return { error: "Required fields are missing (Title, Class, Term, Session)" };
        }

        const classArmId = data.classArmId === "NONE" || !data.classArmId ? null : data.classArmId;

        // Check if a bill with this title already exists for this class/arm/term/session
        const existing = await db.schoolBill.findFirst({
            where: {
                title: data.title.trim(),
                classId: data.classId,
                classArmId,
                termId: data.termId,
                sessionId: data.sessionId,
                schoolId
            }
        });

        if (existing) {
            return { error: "A bill with this title already exists for the selected class/arm, term, and session." };
        }

        const bill = await db.schoolBill.create({
            data: {
                title: data.title.trim(),
                description: data.description?.trim() || null,
                classId: data.classId,
                classArmId,
                termId: data.termId,
                sessionId: data.sessionId,
                schoolId,
                status: "DRAFT"
            }
        });

        revalidatePath("/admin/bills");
        return { success: true, billId: bill.id };
    } catch (e: any) {
        return { error: e.message || "Failed to create bill." };
    }
}

/**
 * Updates a school bill's basic details and its line items
 */
export async function updateSchoolBill(
    billId: string,
    data: {
        title: string;
        description?: string;
        items: { name: string; amount: number }[];
    }
) {
    try {
        const { schoolId } = await authenticateAdmin();

        // Find the bill and verify it belongs to this school
        const bill = await db.schoolBill.findFirst({
            where: { id: billId, schoolId }
        });

        if (!bill) {
            return { error: "Bill not found or unauthorized." };
        }

        if (!data.title?.trim()) {
            return { error: "Bill title cannot be empty." };
        }

        // We run update inside a transaction to replace the line items cleanly
        await db.$transaction(async (tx) => {
            // Update basic details
            await tx.schoolBill.update({
                where: { id: billId },
                data: {
                    title: data.title.trim(),
                    description: data.description?.trim() || null
                }
            });

            // Delete existing line items
            await tx.billItem.deleteMany({
                where: { billId }
            });

            // Create new line items
            if (data.items && data.items.length > 0) {
                await tx.billItem.createMany({
                    data: data.items.map((item) => ({
                        billId,
                        name: item.name.trim(),
                        amount: Number(item.amount)
                    }))
                });
            }
        });

        revalidatePath("/admin/bills");
        revalidatePath(`/admin/bills/${billId}`);
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to update bill." };
    }
}

/**
 * Deletes a school bill
 */
export async function deleteSchoolBill(billId: string) {
    try {
        const { schoolId } = await authenticateAdmin();

        const bill = await db.schoolBill.findFirst({
            where: { id: billId, schoolId }
        });

        if (!bill) {
            return { error: "Bill not found or unauthorized." };
        }

        await db.schoolBill.delete({
            where: { id: billId }
        });

        revalidatePath("/admin/bills");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to delete bill." };
    }
}

/**
 * Publishes a school bill (makes it visible to parents)
 */
export async function publishSchoolBill(billId: string) {
    try {
        const { schoolId } = await authenticateAdmin();

        const bill = await db.schoolBill.findFirst({
            where: { id: billId, schoolId },
            include: { items: true }
        });

        if (!bill) {
            return { error: "Bill not found or unauthorized." };
        }

        if (bill.items.length === 0) {
            return { error: "Cannot publish a bill with no line items. Please add at least one item." };
        }

        await db.schoolBill.update({
            where: { id: billId },
            data: { status: "PUBLISHED" }
        });

        revalidatePath("/admin/bills");
        revalidatePath(`/admin/bills/${billId}`);
        revalidatePath("/parent/dashboard/bills");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to publish bill." };
    }
}
