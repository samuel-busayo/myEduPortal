"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { uploadFile, deleteFile } from "@/lib/upload";

/**
 * Validates the current user is a Teacher or Admin and returns their profile and schoolId.
 */
async function authenticateTeacher() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");
    
    const user = session.user as any;
    
    if (user.role !== "TEACHER" && user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        throw new Error("Forbidden: Insufficient permissions");
    }

    const teacherProfile = await db.teacherProfile.findUnique({
        where: { userId: user.id }
    });

    // Admins might not have a teacher profile but can still manage notes for the school
    if (!teacherProfile && user.role === "TEACHER") {
        throw new Error("Teacher profile not found");
    }

    return { 
        teacherId: teacherProfile?.id || "ADMIN", 
        schoolId: user.schoolId,
        isAdmin: user.role === "ADMIN" || user.role === "SUPERADMIN"
    };
}

export async function uploadENote(formData: FormData) {
    try {
        const { teacherId, schoolId } = await authenticateTeacher();

        const title = formData.get("title") as string;
        const description = formData.get("description") as string;
        const subjectId = formData.get("subjectId") as string;
        const classId = formData.get("classId") as string;
        const classArmId = formData.get("classArmId") as string;
        const files = formData.getAll("files") as unknown as File[];

        if (!title || !subjectId || !classId || files.length === 0) {
            return { error: "Missing required fields" };
        }

        // Check total size
        const totalSize = files.reduce((acc, file) => acc + (file.size || 0), 0);
        if (totalSize > 50 * 1024 * 1024) {
            return { error: "Total upload size cannot exceed 50MB" };
        }

        const results = [];
        for (const file of files) {
            if (!(file instanceof File) || file.size === 0) continue;

            const fileUrl = await uploadFile({
                file,
                bucket: "e-notes",
                folder: `${schoolId}/${subjectId}`,
            });

            const eNote = await (db as any).eNote.create({
                data: {
                    title,
                    description,
                    fileUrl,
                    fileType: file.type || file.name.split('.').pop() || 'bin',
                    fileSize: file.size,
                    subjectId,
                    classId,
                    classArmId: classArmId === "all" || !classArmId ? null : classArmId,
                    teacherId: teacherId === "ADMIN" ? null : teacherId, // Handle admin upload
                    schoolId,
                }
            });
            results.push(eNote);
        }

        revalidatePath("/teacher/e-notes");
        revalidatePath("/student/e-notes");
        return { success: true, count: results.length };
    } catch (e: any) {
        console.error("Upload E-Note error:", e);
        return { error: e.message || "Failed to upload E-Note" };
    }
}

export async function deleteENote(eNoteId: string) {
    try {
        const { teacherId, isAdmin } = await authenticateTeacher();

        const eNote = await (db as any).eNote.findUnique({
            where: { id: eNoteId }
        });

        if (!eNote) return { error: "E-Note not found" };

        // Only the owner or an admin can delete
        if (eNote.teacherId !== teacherId && !isAdmin) {
            return { error: "Unauthorized to delete this E-Note" };
        }

        // Delete from storage
        await deleteFile(eNote.fileUrl, "e-notes");

        // Delete from DB
        await (db as any).eNote.delete({
            where: { id: eNoteId }
        });

        revalidatePath("/teacher/e-notes");
        revalidatePath("/student/e-notes");
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to delete E-Note" };
    }
}

export async function getTeacherENotes() {
    try {
        const { teacherId, isAdmin, schoolId } = await authenticateTeacher();
        
        const where: any = { schoolId };
        if (!isAdmin) {
            where.teacherId = teacherId;
        }

        return await (db as any).eNote.findMany({
            where,
            include: {
                subject: { select: { name: true } },
                class: { select: { name: true } },
                classArm: { select: { name: true } },
            },
            orderBy: { createdAt: "desc" }
        });
    } catch (e) {
        return [];
    }
}

export async function getStudentENotes() {
    try {
        const session = await getServerSession(authOptions);
        if (!session || !session.user) return [];
        
        const user = session.user as any;
        if (user.role !== "STUDENT") return [];

        const student = await db.studentProfile.findUnique({
            where: { userId: user.id },
            include: {
                subjectExclusions: { select: { subjectId: true } }
            }
        });

        if (!student) return [];

        const excludedSubjectIds = student.subjectExclusions.map(e => e.subjectId);

        return await (db as any).eNote.findMany({
            where: {
                classId: student.classId,
                OR: [
                    { classArmId: null },
                    { classArmId: student.classArmId }
                ],
                subjectId: { notIn: excludedSubjectIds },
                schoolId: student.schoolId
            },
            include: {
                subject: { select: { name: true } },
                teacher: { 
                    select: { 
                        firstName: true, 
                        lastName: true,
                        user: { select: { name: true } }
                    } 
                },
            },
            orderBy: { createdAt: "desc" }
        });
    } catch (e) {
        console.error("Fetch Student E-Notes error:", e);
        return [];
    }
}
