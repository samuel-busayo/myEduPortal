"use server";

import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { resolveActiveClassTeacher } from "@/lib/active-class";

/**
 * Validates that the current user is a CLASS_TEACHER and returns their teacher profile + active class assignment.
 * Respects the active-class cookie so teachers with multiple assignments use the currently selected one.
 */
async function authenticateClassTeacher() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) throw new Error("Unauthorized");

    const user = session.user as any;

    if (user.role !== "TEACHER") {
        throw new Error("Forbidden: Requires Teacher privileges");
    }

    const teacherProfile = await db.teacherProfile.findUnique({
        where: { userId: user.id },
    });

    if (!teacherProfile) throw new Error("Teacher profile not found");

    const { active: classAssignment } = await resolveActiveClassTeacher(user.id);

    if (!classAssignment) throw new Error("No class assignment found for this teacher");

    return { user, teacherProfile, classAssignment };
}

/**
 * Updates a student's biodata. Class teacher can only update students in their own class/arm.
 */
export async function classTeacherUpdateStudent(studentProfileId: string, formData: FormData) {
    try {
        const { classAssignment } = await authenticateClassTeacher();

        // Verify student belongs to teacher's class/arm
        const student = await (db as any).studentProfile.findFirst({
            where: {
                id: studentProfileId,
                classId: classAssignment.classId,
                ...(classAssignment.classArmId ? { classArmId: classAssignment.classArmId } : {}),
            },
        });

        if (!student) return { error: "Student not found or not in your class" };

        const firstName = formData.get("firstName") as string;
        const lastName = formData.get("lastName") as string;
        const middleName = formData.get("middleName") as string || "";
        const gender = formData.get("gender") as string;
        const dateOfBirth = formData.get("dateOfBirth") as string;
        const parentName = formData.get("parentName") as string;
        const parentPhone = formData.get("parentPhone") as string;
        const parentEmail = formData.get("parentEmail") as string || "";
        const parentAddress = formData.get("parentAddress") as string || "";
        const address = formData.get("address") as string || "";
        const passportPhoto = formData.get("passportPhoto") as string || "";

        if (!firstName || !lastName || !gender || !parentName || !parentPhone) {
            return { error: "Required fields are missing" };
        }

        // Server-side photo validation if provided (store privately rather than raw DB base64)
        let uploadedPhotoUrl: string | undefined;
        if (passportPhoto && passportPhoto.startsWith("data:image/")) {
            const base64Data = passportPhoto.split(",")[1] || "";
            const header = passportPhoto.split(",")[0] || "";
            const mimeType = header.split(":")[1]?.split(";")[0] || "image/png";
            const sizeInBytes = Math.ceil(base64Data.length * 0.75);
            if (sizeInBytes > 2 * 1024 * 1024) {
                return { error: "Image file is too large (Max 2MB)." };
            }
            const { storeFileAsset } = await import("@/lib/file-asset-storage");
            const stored = await storeFileAsset({
                buffer: Buffer.from(base64Data, "base64"),
                fileName: `${studentProfileId}-${Date.now()}.${mimeType.split("/")[1] || "png"}`,
                mimeType,
                schoolFolder: classAssignment.class.schoolId,
                subFolder: "passports",
                schoolId: classAssignment.class.schoolId,
            });
            uploadedPhotoUrl = stored.fileUrl;
        }

        await (db as any).studentProfile.update({
            where: { id: studentProfileId },
            data: {
                firstName,
                lastName,
                middleName: middleName || null,
                gender,
                dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
                parentName,
                parentPhone,
                parentEmail: parentEmail || null,
                parentAddress: parentAddress || null,
                address: address || null,
                ...(uploadedPhotoUrl ? { passportPhoto: uploadedPhotoUrl } : {}),
            },
        });

        revalidatePath("/class/students");
        revalidatePath(`/class/students/${studentProfileId}/edit`);
        revalidatePath("/class/subjects");
        revalidatePath("/teacher/scores");
        revalidatePath("/admin/students");
        revalidatePath("/", "layout");
        return { success: true };

    } catch (e: any) {
        return { error: e.message || "Failed to update student profile" };
    }
}

/**
 * Updates a student's passport photo. Accepts base64 data URL.
 * Max 2MB enforced on client; we also validate server-side.
 */
export async function classTeacherUpdateStudentPhoto(studentProfileId: string, base64DataUrl: string) {
    try {
        const { classAssignment } = await authenticateClassTeacher();

        // Verify student belongs to teacher's class/arm
        const student = await (db as any).studentProfile.findFirst({
            where: {
                id: studentProfileId,
                classId: classAssignment.classId,
                ...(classAssignment.classArmId ? { classArmId: classAssignment.classArmId } : {}),
            },
        });

        if (!student) return { error: "Student not found or not in your class" };

        // Validate it's a valid base64 image
        if (!base64DataUrl.startsWith("data:image/")) {
            return { error: "Invalid image format" };
        }

        // Enforce 2MB size limit on base64
        const parts = base64DataUrl.split(",");
        const base64Data = parts[1] || "";
        const header = parts[0] || "";
        const mimeType = header.split(":")[1]?.split(";")[0] || "image/png";
        
        const sizeInBytes = Math.ceil(base64Data.length * 0.75);
        if (sizeInBytes > 2 * 1024 * 1024) {
            return { error: "Image file is too large. Maximum allowed size is 2MB." };
        }

        const { supabase } = await import("@/lib/supabase");
        const { storeFileAsset } = await import("@/lib/file-asset-storage");
        const { toPrivateStorageReference } = await import("@/lib/private-asset-urls");
        const buffer = Buffer.from(base64Data, "base64");
        const ext = mimeType.split("/")[1]?.replace(/[^a-zA-Z0-9]/g, "") || "png";
        const storagePath = `${classAssignment.class.schoolId}/${studentProfileId}/${studentProfileId}-${Date.now()}.${ext}`;

        const { error } = await supabase.storage
            .from("student-passports")
            .upload(storagePath, buffer, {
                contentType: mimeType,
                upsert: true,
            });

        let nextPassportUrl: string;
        if (error) {
            const stored = await storeFileAsset({
                buffer,
                fileName: `${studentProfileId}-${Date.now()}.${ext}`,
                mimeType,
                schoolFolder: classAssignment.class.schoolId,
                subFolder: "passports",
                schoolId: classAssignment.class.schoolId,
            });
            nextPassportUrl = stored.fileUrl;
        } else {
            nextPassportUrl = toPrivateStorageReference("student-passports", storagePath);
        }

        await (db as any).studentProfile.update({
            where: { id: studentProfileId },
            data: { passportPhoto: nextPassportUrl },
        });

        revalidatePath("/class/students");
        revalidatePath(`/class/students/${studentProfileId}/edit`);
        return { success: true };
    } catch (e: any) {
        return { error: e.message || "Failed to upload photo" };
    }
}

/**
 * Toggles a subject exclusion for a student. Excluded = not taking the subject.
 */
export async function toggleSubjectExclusion(studentId: string, subjectId: string, isExcluded: boolean) {
    try {
        const { classAssignment } = await authenticateClassTeacher();

        // Verify student belongs to this teacher's class/arm
        const student = await (db as any).studentProfile.findFirst({
            where: {
                id: studentId,
                classId: classAssignment.classId,
                ...(classAssignment.classArmId ? { classArmId: classAssignment.classArmId } : {}),
            },
        });
        if (!student) return { error: "Student not found or not in your class" };

        // Verify the subject belongs to this class category (class-wide or arm-specific)
        const subject = await (db as any).subject.findFirst({
            where: {
                id: subjectId,
                classId: classAssignment.classId,
                ...(classAssignment.classArmId
                    ? { OR: [{ classArmId: null }, { classArmId: classAssignment.classArmId }] }
                    : {}),
            },
        });
        if (!subject) return { error: "Subject does not belong to your class" };

        if (isExcluded) {
            // Add exclusion record (Opt-out)
            await (db as any).studentSubjectExclusion.upsert({
                where: { studentId_subjectId: { studentId, subjectId } },
                update: {},
                create: { studentId, subjectId, schoolId: student.schoolId },
            });
        } else {
            // Remove exclusion record (restore default enrollment)
            await (db as any).studentSubjectExclusion.deleteMany({
                where: { studentId, subjectId },
            });
        }

        revalidatePath("/class/subjects");
        revalidatePath(`/class/subjects/${subjectId}`);
        return { success: true };
    } catch (e: any) {
        console.error("Subject exclusion error:", e);
        return { error: "Failed to toggle subject status" };
    }
}
