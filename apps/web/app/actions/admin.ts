"use server";

import { prisma as db } from "@/lib/db";
import { AdminPermissionScope, inferDefaultAdminPermissions, normalizeAdminPermissions, resolvePrimaryAdminScope } from "@/lib/admin-rbac";
import { recordAuditLog } from "@/lib/audit-log";
import { requireServerAdminScope } from "@/lib/admin-server-auth";
import { normalizeConsentFlagsInput } from "@/lib/parental-consent";
import { executePersonnelLifecycleAction } from "@/lib/personnel-lifecycle";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { sendTeacherWelcomeEmail, sendAdminWelcomeEmail } from "@/lib/email";
import { encryptPassword } from "@/lib/password-vault";
import { createOneTimePasswordSetupLink } from "@/lib/password-reset";
import { uploadBrandingLogoAsset } from "@/lib/logo-storage";

/**
 * Validates the current user is an Admin/SuperAdmin and returns their associated schoolId.
 * Throws errors if unauthorized.
 */
async function authenticateAdmin(allowedScopes: AdminPermissionScope[] = ["USERS_MANAGE"]) {
    const ctx = await requireServerAdminScope(allowedScopes);
    return { schoolId: ctx.schoolId, userId: ctx.userId, role: ctx.role, userName: ctx.userName };
}

/**
 * Enrolls a new student to the platform
 */
export async function addStudent(formData: FormData) {
    try {
        const { schoolId, userId: actorUserId, role: actorRole, userName: actorName } = await authenticateAdmin();

        // Basic Info
        const firstName = formData.get("firstName") as string;
        const lastName = formData.get("lastName") as string;
        const middleName = formData.get("middleName") as string || "";
        const gender = formData.get("gender") as string;
        const dateOfBirth = formData.get("dateOfBirth") as string;

        // Academic Info
        const classId = formData.get("classId") as string;
        const classArmId = formData.get("classArmId") as string || null;
        let admissionNumber = formData.get("admissionNumber") as string;
        const enrollmentDate = formData.get("enrollmentDate") as string;

        // Parent / Guardian Info
        const parentName = formData.get("parentName") as string;
        const parentPhone = formData.get("parentPhone") as string;
        const parentEmail = formData.get("parentEmail") as string || "";
        const parentAddress = formData.get("parentAddress") as string || "";
        const address = formData.get("address") as string || "";

        const consentSubmitted = formData.get("consentFormSubmitted") === "1";
        const consentFlags = consentSubmitted
            ? normalizeConsentFlagsInput({
                consentCoreProcessing: formData.get("consentCoreProcessing") === "true",
                consentAcademicAnalytics: formData.get("consentAcademicAnalytics") === "true",
                consentMediaPublicity: formData.get("consentMediaPublicity") === "true",
                consentThirdPartyEdtech: formData.get("consentThirdPartyEdtech") === "true",
            })
            : normalizeConsentFlagsInput({
                consentCoreProcessing: formData.get("consentCoreProcessing") ?? true,
                consentAcademicAnalytics: formData.get("consentAcademicAnalytics") ?? true,
                consentMediaPublicity: formData.get("consentMediaPublicity") ?? false,
                consentThirdPartyEdtech: formData.get("consentThirdPartyEdtech") ?? false,
            });

        if (!consentFlags.consentCoreProcessing) {
            return {
                error: "Parental consent attestation for core educational processing (NDPA Section 31) is required to enroll a student.",
            };
        }

        if (!firstName || !lastName || !gender || !classId || !parentName || !parentPhone) {
            return { error: "Required core fields are missing" };
        }

        const name = `${firstName} ${lastName}`.trim();

        // Ensure the class belongs to this school
        const targetClass = await db.class.findFirst({
            where: { id: classId, schoolId }
        });

        if (!targetClass) {
            return { error: "Invalid class selection or unauthorized" };
        }

        // Logic for Sequential ID if not manually overridden or empty
        if (!admissionNumber || admissionNumber.trim() === "") {
            const yearStr = new Date().getFullYear().toString().substring(2);
            const prefix = `STD/${yearStr}/`;

            const lastStudent = await db.studentProfile.findFirst({
                where: {
                    schoolId,
                    admissionNumber: { startsWith: prefix }
                },
                orderBy: { admissionNumber: 'desc' }
            });

            let nextNum = 1;
            if (lastStudent) {
                const parts = lastStudent.admissionNumber.split('/');
                const lastNumStr = parts[parts.length - 1] || "0";
                const lastNum = parseInt(lastNumStr);
                if (!isNaN(lastNum)) nextNum = lastNum + 1;
            }
            admissionNumber = `${prefix}${nextNum.toString().padStart(4, '0')}`;
        }

        // Validate admissionNumber is unique within tenant scope
        const existingProfile = await db.studentProfile.findFirst({
            where: { admissionNumber, schoolId }
        });
        if (existingProfile) {
            return { error: `The Admission ID (${admissionNumber}) is already registered. Please use a unique ID.` };
        }

        // Standardized Password: f.lastname
        const firstInitial = firstName.charAt(0).toLowerCase();
        const defaultPassword = `${firstInitial}.${lastName.toLowerCase().replace(/\s+/g, '')}`;
        const hashedPassword = await bcrypt.hash(defaultPassword, 10); const encryptedPassword = encryptPassword(defaultPassword);

        // Student Login uses the Admission Number in specific format: id@school.edu.ng
        const school = await db.school.findUnique({ where: { id: schoolId } });
        const emailPrefix = (admissionNumber || "").toLowerCase().replace(/\//g, '');
        const portalEmail = `${emailPrefix}@${school?.subdomain || 'portal'}.edu.ng`;

        const rawPassport = formData.get("passportPhoto");
        let uploadedPassportUrl: string | null = null;
        if (
            rawPassport &&
            ((typeof rawPassport === "string" && rawPassport.startsWith("data:image/")) ||
                (typeof rawPassport !== "string" && typeof (rawPassport as File).arrayBuffer === "function" && (rawPassport as File).size > 0))
        ) {
            const { saveOptimizedPassportAsset } = await import("@/lib/passport-storage");
            const photoRes = await saveOptimizedPassportAsset({
                input: rawPassport as File | string,
                schoolId,
                studentFolderKey: admissionNumber || `stu-${Date.now()}`,
            });
            if (photoRes.error) {
                return { error: photoRes.error };
            }
            uploadedPassportUrl = photoRes.url;
        }

        const result = await db.$transaction(async (tx: any) => {
            const newUser = await tx.user.create({
                data: {
                    name,
                    email: portalEmail,
                    hashedPassword,
                    encryptedPassword,
                    role: "STUDENT",
                    schoolId
                }
            });

            const now = new Date();
            const profile = await tx.studentProfile.create({
                data: {
                    userId: newUser.id,
                    schoolId,
                    admissionNumber,
                    status: "ACTIVE",
                    classId,
                    classArmId: classArmId === "NONE" ? null : classArmId,
                    firstName,
                    lastName,
                    middleName: middleName || null,
                    gender,
                    dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
                    enrollmentDate: enrollmentDate ? new Date(enrollmentDate) : now,
                    parentName,
                    parentPhone,
                    parentEmail: parentEmail || null,
                    parentAddress: parentAddress || null,
                    address: address || null,
                    ...(uploadedPassportUrl ? { passportPhoto: uploadedPassportUrl } : {}),
                    ...consentFlags,
                    consentUpdatedAt: now,
                    consentMethod: "ENROLLMENT_ATTESTATION",
                }
            });

            await tx.parentalConsentEvent.create({
                data: {
                    studentId: profile.id,
                    schoolId,
                    actorUserId,
                    actorName,
                    actorRole,
                    ...consentFlags,
                    method: "ENROLLMENT_ATTESTATION",
                },
            });

            return profile;
        });

        await recordAuditLog({
            schoolId,
            actorUserId,
            actorName,
            actorRole,
            action: "STUDENT_ENROLL_WITH_CONSENT",
            resourceType: "STUDENT_PROFILE",
            resourceId: result.id,
            metadata: { admissionNumber, classId, ...consentFlags },
        });

        revalidatePath("/admin/students");
        return { success: true, studentId: result.id, admissionNumber };

    } catch (e: any) {
        console.error("Failed to add student:", e);
        return { error: e.message || "An unexpected error occurred processing admission" };
    }
}

/**
 * Updates a student profile
 */
export async function updateStudent(studentProfileId: string, formData: FormData) {
    try {
        const { schoolId, userId: actorUserId, role: actorRole, userName: actorName } = await authenticateAdmin();

        const firstName = formData.get("firstName") as string;
        const lastName = formData.get("lastName") as string;
        const middleName = formData.get("middleName") as string || "";
        const gender = formData.get("gender") as string;
        const dateOfBirth = formData.get("dateOfBirth") as string;
        const classId = formData.get("classId") as string;
        const classArmId = formData.get("classArmId") as string || null;
        const enrollmentDate = formData.get("enrollmentDate") as string;
        const parentName = formData.get("parentName") as string;
        const parentPhone = formData.get("parentPhone") as string;
        const parentEmail = formData.get("parentEmail") as string || "";
        const parentAddress = formData.get("parentAddress") as string || "";
        const address = formData.get("address") as string || "";
        const status = formData.get("status") as string || "ACTIVE";
        const passportPhoto = formData.get("passportPhoto") as string || "";

        if (!firstName || !lastName || !gender || !classId || !parentName || !parentPhone) {
            return { error: "Required core fields are missing" };
        }

        const student = await db.studentProfile.findFirst({
            where: { id: studentProfileId, schoolId }
        });

        if (!student) return { error: "Student not found or unauthorized" };

        // Server-side photo validation & optimization if provided
        let uploadedPhotoUrl: string | null = null;
        if (passportPhoto && passportPhoto.startsWith("data:image/")) {
            const { saveOptimizedPassportAsset } = await import("@/lib/passport-storage");
            const photoRes = await saveOptimizedPassportAsset({
                input: passportPhoto,
                schoolId,
                studentFolderKey: studentProfileId,
            });
            if (photoRes.error) {
                return { error: photoRes.error };
            }
            uploadedPhotoUrl = photoRes.url;
        }

        const school = await db.school.findUnique({ where: { id: schoolId } });
        const emailPrefix = student.admissionNumber.toLowerCase().replace(/\//g, '');
        const portalEmail = `${emailPrefix}@${school?.subdomain || 'portal'}.edu.ng`;

        await db.$transaction(async (tx: any) => {
            // Update User record (sync name and force new email format)
            await tx.user.update({
                where: { id: student.userId },
                data: {
                    name: `${firstName} ${lastName}`.trim(),
                    email: portalEmail
                }
            });

            // Update Profile - NOTE: admissionNumber is omitted to remain immutable
            await tx.studentProfile.update({
                where: { id: studentProfileId },
                data: {
                    firstName,
                    lastName,
                    middleName: middleName || null,
                    gender,
                    status,
                    dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
                    enrollmentDate: enrollmentDate ? new Date(enrollmentDate) : new Date(),
                    classId,
                    classArmId: classArmId === "NONE" ? null : classArmId,
                    parentName,
                    parentPhone,
                    parentEmail: parentEmail || null,
                    parentAddress: parentAddress || null,
                    address: address || null,
                    ...(uploadedPhotoUrl ? { passportPhoto: uploadedPhotoUrl } : {})
                }
            });
        });

        await recordAuditLog({
            schoolId,
            actorUserId,
            actorName,
            actorRole,
            action: "STUDENT_UPDATE",
            resourceType: "STUDENT_PROFILE",
            resourceId: studentProfileId,
            metadata: { classId, status },
        });

        revalidatePath("/admin/students");
        revalidatePath(`/admin/students/profile/${studentProfileId}`);
        return { success: true };

    } catch (e: any) {
        return { error: e.message || "Failed to update student profile" };
    }
}

/**
 * Resets a student password to the default format: f.lastname
 */
export async function resetStudentPassword(studentProfileId: string) {
    try {
        const { schoolId, userId: actorUserId, role: actorRole, userName: actorName } = await authenticateAdmin();

        const student = await db.studentProfile.findFirst({
            where: { id: studentProfileId, schoolId }
        });

        if (!student) return { error: "Student not found" };

        const firstInitial = student.firstName.charAt(0).toLowerCase();
        const defaultPassword = `${firstInitial}.${student.lastName.toLowerCase().replace(/\s+/g, '')}`;
        const hashedPassword = await bcrypt.hash(defaultPassword, 10); const encryptedPassword = encryptPassword(defaultPassword);

        await db.user.update({
            where: { id: student.userId },
            data: { hashedPassword, encryptedPassword }
        });

        await recordAuditLog({
            schoolId,
            actorUserId,
            actorName,
            actorRole,
            action: "STUDENT_PASSWORD_RESET",
            resourceType: "USER",
            resourceId: student.userId,
            metadata: { studentId: student.id, admissionNumber: student.admissionNumber },
        });

        return { success: true, newPassword: defaultPassword };
    } catch (e: any) {
        return { error: e.message || "Failed to reset password" };
    }
}

/**
 * Bulk enrolls students from a data array (usually from CSV)
 */
export async function bulkEnrollStudents(studentsData: any[]) {
    try {
        const { schoolId } = await authenticateAdmin();
        const school = await db.school.findUnique({ where: { id: schoolId } });

        // 1. Fetch Class/Arm data for mapping
        const [classes, arms] = await Promise.all([
            db.class.findMany({ where: { schoolId } }),
            db.classArm.findMany({ where: { class: { schoolId } } })
        ]);

        // 2. Prepare Sequential ID Seed
        const yearStr = new Date().getFullYear().toString().substring(2);
        const prefix = `STD/${yearStr}/`;
        const lastStudent = await db.studentProfile.findFirst({
            where: { schoolId, admissionNumber: { startsWith: prefix } },
            orderBy: { admissionNumber: 'desc' }
        });

        let currentNextNum = 1;
        if (lastStudent) {
            const parts = lastStudent.admissionNumber.split('/');
            const lastNumStr = parts[parts.length - 1] || "0";
            const lastNum = parseInt(lastNumStr);
            if (!isNaN(lastNum)) currentNextNum = lastNum + 1;
        }

        const results = {
            countSucceeded: 0,
            countFailed: 0,
            errors: [] as { row: number, name: string, error: string }[]
        };

        // 3. Process Batch
        // Using a loop instead of Promise.all to ensure sequential ID incrementing is accurate
        for (let i = 0; i < studentsData.length; i++) {
            const row = studentsData[i];
            const rowNum = i + 1;
            const name = `${row.firstName || ''} ${row.lastName || ''}`.trim() || `Row ${rowNum}`;

            try {
                // Validation
                if (!row.firstName || !row.lastName || !row.gender || !row.class) {
                    throw new Error("Missing required fields (First Name, Last Name, Gender, Class)");
                }

                // Flexible Class matching (case-insensitive & dot/space tolerant)
                const cleanClassInput = String(row.class || "").trim().toLowerCase();
                const stripSeparators = (s: string) => s.replace(/[\.\s_-]/g, "");
                const targetClass = classes.find(c => {
                    const cName = c.name.toLowerCase();
                    return cName === cleanClassInput || stripSeparators(cName) === stripSeparators(cleanClassInput);
                });
                if (!targetClass) throw new Error(`Class "${row.class}" not found in system.`);

                // Mapping Arm Name to ID (optional)
                let targetArmId = null;
                if (row.classArm) {
                    const cleanArmInput = String(row.classArm || "").trim().toLowerCase();
                    const targetArm = arms.find(a =>
                        a.classId === targetClass.id &&
                        (a.name.toLowerCase() === cleanArmInput || stripSeparators(a.name.toLowerCase()) === stripSeparators(cleanArmInput))
                    );
                    if (targetArm) targetArmId = targetArm.id;
                }

                // Normalize gender (M/F/Male/Female)
                let genderNormalized = String(row.gender || "").trim();
                if (/^(m|male|boy)$/i.test(genderNormalized)) genderNormalized = "Male";
                else if (/^(f|female|girl)$/i.test(genderNormalized)) genderNormalized = "Female";

                // Safe date parsing
                let parsedDob: Date | null = null;
                if (row.dateOfBirth) {
                    const d = new Date(row.dateOfBirth);
                    if (!isNaN(d.getTime())) parsedDob = d;
                }

                let parsedEnrollDate = new Date();
                if (row.enrollmentDate) {
                    const d = new Date(row.enrollmentDate);
                    if (!isNaN(d.getTime())) parsedEnrollDate = d;
                }

                // Generate Sequential ID
                const admissionNumber = `${prefix}${currentNextNum.toString().padStart(4, '0')}`;

                // Generate Password (f.lastname)
                const firstInitial = row.firstName.charAt(0).toLowerCase();
                const lastNameClean = row.lastName.toLowerCase().replace(/\s+/g, '');
                const defaultPassword = `${firstInitial}.${lastNameClean}`;
                const hashedPassword = await bcrypt.hash(defaultPassword, 10);
                const encryptedPassword = encryptPassword(defaultPassword);

                // Generate Portal Email (id@school.edu.ng)
                const emailPrefix = admissionNumber.toLowerCase().replace(/\//g, '');
                const portalEmail = `${emailPrefix}@${school?.subdomain || 'portal'}.edu.ng`;

                // Transactional Create
                await db.$transaction(async (tx: any) => {
                    const newUser = await tx.user.create({
                        data: {
                            name,
                            email: portalEmail,
                            hashedPassword,
                            encryptedPassword,
                            role: "STUDENT",
                            schoolId
                        }
                    });

                    await tx.studentProfile.create({
                        data: {
                            userId: newUser.id,
                            schoolId,
                            admissionNumber,
                            status: "ACTIVE",
                            classId: targetClass.id,
                            classArmId: targetArmId,
                            firstName: row.firstName,
                            lastName: row.lastName,
                            middleName: row.middleName || null,
                            gender: genderNormalized,
                            dateOfBirth: parsedDob,
                            enrollmentDate: parsedEnrollDate,
                            parentName: row.parentName || "Primary Guardian",
                            parentPhone: row.parentPhone || "000",
                            parentEmail: row.parentEmail || null,
                            parentAddress: row.parentAddress || null,
                            address: row.address || null,
                        }
                    });
                });

                results.countSucceeded++;
                currentNextNum++; // Increment for next student in batch

            } catch (err: any) {
                results.countFailed++;
                results.errors.push({ row: rowNum, name, error: err.message });
            }
        }

        revalidatePath("/admin/students");
        return { success: true, ...results };

    } catch (e: any) {
        return { error: e.message || "Bulk enrollment failed" };
    }
}

/**
 * Bulk removes students matching class/arm filter.
 * Deletes both StudentProfile and the associated User account.
 * Requires at least a classId to be specified for safety.
 */
export async function bulkRemoveStudents(classId: string, classArmId?: string | null) {
    try {
        const { schoolId, userId: actorUserId, role: actorRole, userName: actorName } = await authenticateAdmin();

        if (!classId) {
            return { error: "A class filter is required for bulk removal." };
        }

        // Find matching student profiles
        const where: any = { schoolId, classId };
        if (classArmId) {
            where.classArmId = classArmId;
        }

        const profiles = await db.studentProfile.findMany({
            where,
            select: { id: true, userId: true }
        });

        if (profiles.length === 0) {
            return { success: true, count: 0 };
        }

        const userIds = profiles.map(p => p.userId).filter(Boolean) as string[];

        // Delete student profiles first (FK constraint), then user accounts
        await db.studentProfile.deleteMany({ where });
        if (userIds.length > 0) {
            await db.user.deleteMany({ where: { id: { in: userIds } } });
        }

        await recordAuditLog({
            schoolId,
            actorUserId,
            actorName,
            actorRole,
            action: "STUDENT_BULK_REMOVE",
            resourceType: "STUDENT_PROFILE",
            metadata: { removedCount: profiles.length, classId, classArmId: classArmId || null },
        });

        revalidatePath("/admin/students");
        return { success: true, count: profiles.length };

    } catch (e: any) {
        return { error: e.message || "Bulk removal failed" };
    }
}

/**
 * Adds a new Teacher to the platform with profile details and auto-generated password
 */
export async function addTeacher(formData: FormData) {
    try {
        const { schoolId } = await authenticateAdmin();

        const firstName = formData.get("firstName") as string;
        const lastName = formData.get("lastName") as string;
        const email = formData.get("email") as string;
        const phone = formData.get("phone") as string;
        const gender = formData.get("gender") as string;
        const address = formData.get("address") as string;

        if (!firstName || !lastName || !email || !phone) {
            return { error: "First Name, Last Name, Email, and Phone are required." };
        }

        // Check if email exists
        const existingUser = await db.user.findUnique({ where: { email } });
        if (existingUser) {
            return { error: "This email address is already registered." };
        }

        // Auto-generate temporary strong password (one-time reset link sent via email; no plaintext password mailed)
        const tempPassword = generateTempPassword();
        const hashedPassword = await bcrypt.hash(tempPassword, 12);

        const fullName = `${firstName} ${lastName}`;

        const result = await db.$transaction(async (tx: any) => {
            const newUser = await tx.user.create({
                data: {
                    name: fullName,
                    email,
                    hashedPassword,
                    encryptedPassword: null,
                    role: "TEACHER",
                    schoolId,
                    mustChangePassword: true
                }
            });

            const profile = await tx.teacherProfile.create({
                data: {
                    userId: newUser.id,
                    schoolId,
                    firstName,
                    lastName,
                    phone,
                    gender,
                    address
                }
            });

            return { userId: newUser.id, teacherProfileId: profile.id };
        });

        const school = await db.school.findUnique({ where: { id: schoolId } });

        revalidatePath("/admin/teachers");

        // Fire welcome email with one-time activation link (no plaintext password in email)
        if (school) {
            const subdomain = school.subdomain;
            const setupLink = await createOneTimePasswordSetupLink(email);
            await sendTeacherWelcomeEmail({
                teacherName: `${firstName} ${lastName}`,
                teacherEmail: email,
                schoolName: school.name,
                subdomain,
                setupLink,
            });
        }

        return {
            success: true,
            teacherProfileId: result.teacherProfileId
        };

    } catch (e: any) {
        console.error("Failed to add teacher:", e);
        return { error: e.message || "An unexpected error occurred." };
    }
}

function generateTempPassword() {
    const uppercase = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lowercase = "abcdefghijkmnopqrstuvwxyz";
    const numbers = "23456789";
    const symbols = "@$!%*?&";
    const all = uppercase + lowercase + numbers + symbols;

    let pw = "";
    pw += uppercase[Math.floor(Math.random() * uppercase.length)];
    pw += lowercase[Math.floor(Math.random() * lowercase.length)];
    pw += numbers[Math.floor(Math.random() * numbers.length)];
    pw += symbols[Math.floor(Math.random() * symbols.length)];

    for (let i = 0; i < 6; i++) {
        pw += all[Math.floor(Math.random() * all.length)];
    }

    return pw.split('').sort(() => 0.5 - Math.random()).join('');
}


/**
 * Removes a student profile and their associated user account
 */
export async function deleteStudent(studentProfileId: string) {
    try {
        const { schoolId, userId: actorUserId, role: actorRole, userName: actorName } = await authenticateAdmin();

        // Verify the student belongs to this school
        const profile = await db.studentProfile.findFirst({
            where: { id: studentProfileId },
            include: { user: { select: { id: true, schoolId: true } } }
        });

        if (!profile || profile.user.schoolId !== schoolId) {
            return { error: "Student not found or access denied" };
        }

        // Delete the user — cascades to studentProfile via DB relation
        await db.user.delete({ where: { id: profile.user.id } });

        await recordAuditLog({
            schoolId,
            actorUserId,
            actorName,
            actorRole,
            action: "STUDENT_DELETE",
            resourceType: "STUDENT_PROFILE",
            resourceId: studentProfileId,
            metadata: { admissionNumber: profile.admissionNumber, deletedUserId: profile.user.id },
        });

        revalidatePath("/admin/students");
        revalidatePath("/admin");
        return { success: true };
    } catch (e: any) {
        console.error("Failed to delete student:", e);
        return { error: "Failed to remove student. They may have existing score records." };
    }
}

/**
 * Safely deletes an unused teacher profile (or prompts termination when historical records exist).
 */
export async function deleteTeacher(teacherProfileId: string) {
    try {
        const ctx = await requireServerAdminScope(["USERS_MANAGE"]);

        const profile = await db.teacherProfile.findFirst({
            where: { id: teacherProfileId },
            include: { user: { select: { id: true, schoolId: true } } }
        });

        if (!profile || profile.user.schoolId !== ctx.schoolId) {
            return { error: "Teacher not found or access denied" };
        }

        const res = await executePersonnelLifecycleAction({
            actor: {
                userId: ctx.userId,
                name: ctx.userName,
                role: ctx.role,
                permissions: ctx.permissions,
            },
            targetUserId: profile.user.id,
            schoolId: ctx.schoolId,
            mode: "HARD_DELETE",
        });

        if (!res.ok) {
            return { error: res.error };
        }

        revalidatePath("/admin/teachers");
        revalidatePath("/admin");
        return { success: true };
    } catch (e: any) {
        console.error("Failed to delete teacher:", e);
        return { error: e?.message || "Failed to remove teacher." };
    }
}

/**
 * Updates the school's institutional name
 */
export async function updateSchoolName(formData: FormData) {
    try {
        const { schoolId } = await authenticateAdmin(["FULL_ADMIN"]);

        // Multi-campus protection: settings belong to School Director
        const currentSchool = await db.school.findUnique({
            where: { id: schoolId },
            select: { groupId: true }
        });
        if (currentSchool?.groupId) {
            return { error: "Institutional branding and platform settings are managed centrally by the School Director." };
        }

        const name = formData.get("schoolName") as string;
        const themePrimary = formData.get("themePrimary") as string || null;
        const themeSecondary = formData.get("themeSecondary") as string || null;

        if (!name || name.trim().length < 3) {
            return { error: "School name must be at least 3 characters." };
        }

        await db.school.update({
            where: { id: schoolId },
            data: {
                name: name.trim(),
                themePrimary,
                themeSecondary
            }
        });

        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");
        revalidatePath("/admin/settings");
        revalidatePath("/admin");
        return { success: true };
    } catch (e: any) {
        console.error("Failed to update school:", e);
        return { error: e.message || "Failed to update school profile." };
    }
}

/**
 * Uploads a school-specific logo using database/blob storage (works reliably in all environments).
 */
export async function uploadSchoolLogo(file: File) {
    try {
        const { schoolId } = await authenticateAdmin(["FULL_ADMIN"]);

        // Multi-campus protection: logo belongs to School Director
        const currentSchool = await db.school.findUnique({
            where: { id: schoolId },
            select: { groupId: true }
        });
        if (currentSchool?.groupId) {
            return { error: "Institutional branding and logo are managed centrally by the School Director." };
        }

        const uploaded = await uploadBrandingLogoAsset(file, schoolId);
        if (uploaded.error || !uploaded.url) {
            return { error: uploaded.error || "Failed to upload logo" };
        }

        const logoUrl = uploaded.url;

        await db.school.update({
            where: { id: schoolId },
            data: { logoUrl }
        });

        const { updateTag } = await import("next/cache");
        updateTag("tenant-branding");
        revalidatePath("/login");
        revalidatePath("/admin/settings");
        revalidatePath("/admin");
        revalidatePath("/");
        return { success: true, url: logoUrl };
    } catch (e: any) {
        return { error: e.message || "Failed to upload logo" };
    }
}

export async function bulkHireTeachers(teachersData: any[]) {
    try {
        const { schoolId } = await authenticateAdmin();
        const school = await db.school.findUnique({ where: { id: schoolId } });

        const results = {
            countSucceeded: 0,
            countFailed: 0,
            errors: [] as { row: number, name: string, error: string }[]
        };

        for (let i = 0; i < teachersData.length; i++) {
            const row = teachersData[i];
            const rowNum = i + 1;
            const name = `${row.firstName || ''} ${row.lastName || ''}`.trim() || `Row ${rowNum}`;

            try {
                if (!row.firstName || !row.lastName || !row.email || !row.phone) {
                    throw new Error("Missing required fields (First Name, Last Name, Email, Phone)");
                }

                const email = row.email.trim();
                const existingUser = await db.user.findUnique({ where: { email } });
                if (existingUser) {
                    throw new Error(`Email "${email}" is already registered.`);
                }

                // Generate Default Password (f.lastname)
                const firstInitial = row.firstName.charAt(0).toLowerCase();
                const lastNameClean = row.lastName.toLowerCase().replace(/\s+/g, '');
                const defaultPassword = `${firstInitial}.${lastNameClean}`;
                const hashedPassword = await bcrypt.hash(defaultPassword, 12);

                await db.$transaction(async (tx: any) => {
                    const newUser = await tx.user.create({
                        data: {
                            name,
                            email,
                            hashedPassword,
                            encryptedPassword: null,
                            role: "TEACHER",
                            schoolId,
                            mustChangePassword: true
                        }
                    });

                    await tx.teacherProfile.create({
                        data: {
                            userId: newUser.id,
                            schoolId,
                            firstName: row.firstName,
                            lastName: row.lastName,
                            phone: row.phone,
                            gender: row.gender || null,
                            address: row.address || null
                        }
                    });
                });

                results.countSucceeded++;
            } catch (err: any) {
                results.countFailed++;
                results.errors.push({
                    row: rowNum,
                    name,
                    error: err.message || "Failed to compile transaction."
                });
            }
        }

        revalidatePath("/admin/teachers");
        return results;

    } catch (e: any) {
        return {
            countSucceeded: 0,
            countFailed: teachersData.length,
            errors: [{ row: 0, name: "System", error: e.message || "Processing failed." }]
        };
    }
}

/**
 * Creates a new Administrator with a specified role title.
 */
export async function createAdmin(formData: FormData) {
    try {
        const { schoolId, userId: actorUserId, role: actorRole, userName: actorName } = await authenticateAdmin(["FULL_ADMIN"]);

        const name = formData.get("name") as string;
        const email = formData.get("email") as string;
        const roleTitle = formData.get("roleTitle") as string;
        const rawPermissions = formData.getAll("permissions").map((v) => String(v));
        const resolvedPermissions =
            rawPermissions.length > 0
                ? normalizeAdminPermissions(rawPermissions)
                : inferDefaultAdminPermissions(roleTitle);
        const primaryScope = resolvePrimaryAdminScope(resolvedPermissions);

        if (!name || !email || !roleTitle) {
            return { error: "Name, Email, and Role Title are required." };
        }

        const existingUser = await db.user.findUnique({ where: { email } });
        if (existingUser) {
            return { error: "This email address is already registered." };
        }

        // Fetch onboarder info for email context
        const session = await getServerSession(authOptions);
        const onboarderUser = session?.user as any;
        const onboarderName = onboarderUser?.name || "An Administrator";

        let onboarderRole = "Administrator";
        if (onboarderUser?.id) {
            const profile = await db.adminProfile.findUnique({
                where: { userId: onboarderUser.id },
                select: { roleTitle: true }
            });
            if (profile?.roleTitle) {
                onboarderRole = profile.roleTitle;
            }
        }

        const school = await db.school.findUnique({
            where: { id: schoolId },
            select: { name: true, subdomain: true, groupId: true }
        });

        if (!school) {
            return { error: "Associated school not found." };
        }

        const isMultiCampus = Boolean(school.groupId);
        const tempPassword = generateTempPassword();
        const hashedPassword = await bcrypt.hash(tempPassword, 12);

        await db.$transaction(async (tx: any) => {
            const newUser = await tx.user.create({
                data: {
                    name,
                    email,
                    hashedPassword,
                    encryptedPassword: null,
                    role: "ADMIN",
                    schoolId,
                    mustChangePassword: true
                }
            });

            await tx.adminProfile.create({
                data: {
                    userId: newUser.id,
                    schoolId,
                    roleTitle,
                    permissionScope: primaryScope,
                    permissions: resolvedPermissions,
                    isApproved: !isMultiCampus, // Multi-campus requires School Director approval
                }
            });
        });

        const setupLink = await createOneTimePasswordSetupLink(email);

        await recordAuditLog({
            schoolId,
            actorUserId,
            actorName,
            actorRole,
            action: "ADMIN_CREATE",
            resourceType: "ADMIN_PROFILE",
            metadata: { email, roleTitle, permissions: resolvedPermissions, isMultiCampus },
        });

        // Fire admin welcome email with one-time activation link (no vault or emailed password)
        await sendAdminWelcomeEmail({
            adminName: name,
            adminEmail: email,
            schoolName: school.name,
            subdomain: school.subdomain,
            onboarderName,
            onboarderRole,
            setupLink
        });

        revalidatePath("/admin/administrators");

        return {
            success: true
        };

    } catch (e: any) {
        console.error("Failed to create admin:", e);
        return { error: e.message || "An unexpected error occurred." };
    }
}

/**
 * On-demand export query for students directory
 * Lightweight select (no photos) prevents bloated page bundles
 */
export async function getStudentsForExport(filters: {
    q?: string;
    classId?: string;
    classArmId?: string;
    status?: string;
} = {}) {
    try {
        const { schoolId } = await authenticateAdmin(["USERS_MANAGE", "COMPLIANCE_EXPORT"]);
        const where: any = { schoolId };

        if (filters.q) {
            where.OR = [
                { firstName: { contains: filters.q, mode: "insensitive" } },
                { lastName: { contains: filters.q, mode: "insensitive" } },
                { admissionNumber: { contains: filters.q, mode: "insensitive" } }
            ];
        }

        if (filters.classId && filters.classId !== "ALL") {
            where.classId = filters.classId;
        }

        if (filters.classArmId && filters.classArmId !== "ALL") {
            where.classArmId = filters.classArmId;
        }

        if (filters.status && filters.status !== "ALL") {
            where.status = filters.status;
        }

        const students = await db.studentProfile.findMany({
            where,
            select: {
                id: true,
                admissionNumber: true,
                firstName: true,
                lastName: true,
                gender: true,
                dateOfBirth: true,
                parentPhone: true,
                user: { select: { email: true } },
                class: { select: { name: true } },
                classArm: { select: { name: true } }
            },
            orderBy: [
                { class: { name: "asc" } },
                { lastName: "asc" },
                { firstName: "asc" }
            ]
        });

        return { success: true, students };
    } catch (e: any) {
        console.error("Failed to fetch students for export:", e);
        return { error: e.message || "Failed to load student records for export." };
    }
}

/**
 * Updates capability permissions for an administrator inside the current school.
 */
export async function updateSingleSchoolAdminPermissions(data: {
    targetUserId: string;
    permissions: string[];
    roleTitle?: string;
}) {
    try {
        const { schoolId, userId, role: actorRole, userName: actorName } = await authenticateAdmin(["FULL_ADMIN"]);
        const cleanTargetId = String(data.targetUserId || "").trim();
        if (!cleanTargetId) {
            return { error: "Administrator ID is required." };
        }

        const profile = await db.adminProfile.findFirst({
            where: { userId: cleanTargetId, schoolId },
            select: { id: true },
        });
        if (!profile) {
            return { error: "Administrator profile not found in this school." };
        }

        const cleanPerms = normalizeAdminPermissions(data.permissions);
        const primaryScope = resolvePrimaryAdminScope(cleanPerms);
        if (cleanTargetId === userId && primaryScope !== "FULL_ADMIN") {
            return { error: "You cannot downgrade your own Full Administrator capability." };
        }

        const cleanTitle = data.roleTitle?.trim();
        await db.adminProfile.update({
            where: { id: profile.id },
            data: {
                permissionScope: primaryScope,
                permissions: cleanPerms,
                ...(cleanTitle ? { roleTitle: cleanTitle } : {}),
            },
        });

        await recordAuditLog({
            schoolId,
            actorUserId: userId,
            actorName,
            actorRole,
            action: "ADMIN_PERMISSIONS_UPDATE",
            resourceType: "ADMIN_PROFILE",
            resourceId: profile.id,
            metadata: {
                targetUserId: cleanTargetId,
                permissionScope: primaryScope,
                permissions: cleanPerms,
                roleTitle: cleanTitle ?? null,
            },
        });

        revalidatePath("/admin/administrators");
        return { success: true, permissionScope: primaryScope, permissions: cleanPerms };
    } catch (e: any) {
        console.error("Failed to update admin permissions:", e);
        return { error: e.message || "Failed to update permissions." };
    }
}
