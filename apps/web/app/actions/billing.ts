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
 * Creates new school bills in a batch (in DRAFT state initially)
 */
export async function createSchoolBill(data: {
    title: string;
    classIds: string[];
    classArmIds: string[];
    termId: string;
    sessionId: string;
    description?: string;
}) {
    try {
        const { schoolId } = await authenticateAdmin();

        if (!data.title?.trim() || !data.classIds || data.classIds.length === 0 || !data.termId || !data.sessionId) {
            return { error: "Required fields are missing (Title, Target Class, Term, Session)" };
        }

        const classArms = await db.classArm.findMany({
            where: {
                id: { in: data.classArmIds.filter(id => id !== "NONE") },
                class: { schoolId }
            }
        });

        const createdBillIds: string[] = [];

        await db.$transaction(async (tx) => {
            for (const classId of data.classIds) {
                // Find arms checked for this specific class
                const armsForThisClass = classArms.filter(arm => arm.classId === classId);

                if (armsForThisClass.length === 0) {
                    // Create one bill with All Arms (null)
                    const existing = await tx.schoolBill.findFirst({
                        where: {
                            title: data.title.trim(),
                            classId,
                            classArmId: null,
                            termId: data.termId,
                            sessionId: data.sessionId,
                            schoolId
                        }
                    });

                    if (!existing) {
                        const bill = await tx.schoolBill.create({
                            data: {
                                title: data.title.trim(),
                                description: data.description?.trim() || null,
                                classId,
                                classArmId: null,
                                termId: data.termId,
                                sessionId: data.sessionId,
                                schoolId,
                                status: "DRAFT"
                            }
                        });
                        createdBillIds.push(bill.id);
                    }
                } else {
                    // Create a separate bill for each selected arm
                    for (const arm of armsForThisClass) {
                        const existing = await tx.schoolBill.findFirst({
                            where: {
                                title: data.title.trim(),
                                classId,
                                classArmId: arm.id,
                                termId: data.termId,
                                sessionId: data.sessionId,
                                schoolId
                            }
                        });

                        if (!existing) {
                            const bill = await tx.schoolBill.create({
                                data: {
                                    title: data.title.trim(),
                                    description: data.description?.trim() || null,
                                    classId,
                                    classArmId: arm.id,
                                    termId: data.termId,
                                    sessionId: data.sessionId,
                                    schoolId,
                                    status: "DRAFT"
                                }
                            });
                            createdBillIds.push(bill.id);
                        }
                    }
                }
            }
        });

        revalidatePath("/admin/bills");
        return { success: true, countCreated: createdBillIds.length };
    } catch (e: any) {
        return { error: e.message || "Failed to create bills." };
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

/**
 * Duplicates an existing bill and its line items for a new set of classes/arms
 */
export async function duplicateSchoolBill(
    sourceBillId: string,
    data: {
        targetClassIds: string[];
        targetClassArmIds: string[];
    }
) {
    try {
        const { schoolId } = await authenticateAdmin();

        const sourceBill = await db.schoolBill.findFirst({
            where: { id: sourceBillId, schoolId },
            include: { items: true }
        });

        if (!sourceBill) {
            return { error: "Source bill template not found." };
        }

        if (!data.targetClassIds || data.targetClassIds.length === 0) {
            return { error: "Please select at least one target class." };
        }

        const classArms = await db.classArm.findMany({
            where: {
                id: { in: data.targetClassArmIds.filter(id => id !== "NONE") },
                class: { schoolId }
            }
        });

        let duplicateCount = 0;

        await db.$transaction(async (tx) => {
            for (const classId of data.targetClassIds) {
                const armsForThisClass = classArms.filter(arm => arm.classId === classId);

                if (armsForThisClass.length === 0) {
                    const existing = await tx.schoolBill.findFirst({
                        where: {
                            title: sourceBill.title,
                            classId,
                            classArmId: null,
                            termId: sourceBill.termId,
                            sessionId: sourceBill.sessionId,
                            schoolId
                        }
                    });

                    if (!existing) {
                        const newBill = await tx.schoolBill.create({
                            data: {
                                title: sourceBill.title,
                                description: sourceBill.description,
                                classId,
                                classArmId: null,
                                termId: sourceBill.termId,
                                sessionId: sourceBill.sessionId,
                                schoolId,
                                status: "DRAFT"
                            }
                        });

                        if (sourceBill.items.length > 0) {
                            await tx.billItem.createMany({
                                data: sourceBill.items.map(item => ({
                                    billId: newBill.id,
                                    name: item.name,
                                    amount: item.amount
                                }))
                            });
                        }
                        duplicateCount++;
                    }
                } else {
                    for (const arm of armsForThisClass) {
                        const existing = await tx.schoolBill.findFirst({
                            where: {
                                title: sourceBill.title,
                                classId,
                                classArmId: arm.id,
                                termId: sourceBill.termId,
                                sessionId: sourceBill.sessionId,
                                schoolId
                            }
                        });

                        if (!existing) {
                            const newBill = await tx.schoolBill.create({
                                data: {
                                    title: sourceBill.title,
                                    description: sourceBill.description,
                                    classId,
                                    classArmId: arm.id,
                                    termId: sourceBill.termId,
                                    sessionId: sourceBill.sessionId,
                                    schoolId,
                                    status: "DRAFT"
                                }
                            });

                            if (sourceBill.items.length > 0) {
                                await tx.billItem.createMany({
                                    data: sourceBill.items.map(item => ({
                                        billId: newBill.id,
                                        name: item.name,
                                        amount: item.amount
                                    }))
                                });
                            }
                            duplicateCount++;
                        }
                    }
                }
            }
        });

        revalidatePath("/admin/bills");
        return { success: true, countDuplicated: duplicateCount };
    } catch (e: any) {
        return { error: e.message || "Failed to duplicate bill." };
    }
}

/**
 * Unpublishes a school bill (reverts it to DRAFT state)
 */
export async function unpublishSchoolBill(billId: string) {
    try {
        const { schoolId } = await authenticateAdmin();

        const bill = await db.schoolBill.findFirst({
            where: { id: billId, schoolId }
        });

        if (!bill) {
            return { error: "Bill not found or unauthorized." };
        }

        await db.schoolBill.update({
            where: { id: billId },
            data: { status: "DRAFT" }
        });

        revalidatePath("/admin/bills");
        revalidatePath(`/admin/bills/${billId}`);
        revalidatePath("/parent/dashboard/bills");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to unpublish bill." };
    }
}

/**
 * Publishes all school bills that are in DRAFT state
 */
export async function publishAllSchoolBills() {
    try {
        const { schoolId } = await authenticateAdmin();

        // Fetch all drafts that have items
        const drafts = await db.schoolBill.findMany({
            where: { schoolId, status: "DRAFT" },
            include: { items: true }
        });

        if (drafts.length === 0) {
            return { error: "No draft bills found to publish." };
        }

        const publishableDrafts = drafts.filter(d => d.items.length > 0);

        if (publishableDrafts.length === 0) {
            return { error: "None of the draft templates have fee items configured. Cannot publish empty bills." };
        }

        await db.schoolBill.updateMany({
            where: {
                id: { in: publishableDrafts.map(d => d.id) }
            },
            data: { status: "PUBLISHED" }
        });

        revalidatePath("/admin/bills");
        revalidatePath("/parent/dashboard/bills");
        
        const skipped = drafts.length - publishableDrafts.length;
        return {
            success: true,
            publishedCount: publishableDrafts.length,
            skippedCount: skipped
        };
    } catch (e: any) {
        return { error: e.message || "Failed to publish all bills." };
    }
}

