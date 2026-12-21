import crypto from "crypto";
import bcrypt from "bcryptjs";
import {
    inferDefaultAdminPermissions,
    normalizeAdminPermissions,
    resolvePrimaryAdminScope,
} from "@/lib/admin-rbac";
import { recordAuditLog } from "@/lib/audit-log";
import { prisma as db } from "@/lib/db";
import { normalizeConsentFlagsInput } from "@/lib/parental-consent";
import { sendAdminWelcomeEmail, sendTeacherWelcomeEmail } from "@/lib/email";
import { storeFileAsset } from "@/lib/file-asset-storage";
import { encryptPassword } from "@/lib/password-vault";
import { createOneTimePasswordSetupLink } from "@/lib/password-reset";
import { resolveGroupCampusIdsForSchool } from "@/lib/parent-workspace";
import { resolveProtectedMediaUrl } from "@/lib/private-asset-urls";
import {
    ALLOWED_OFFLINE_AUTH_DAYS,
    executePersonnelLifecycleAction,
} from "@/lib/personnel-lifecycle";

const ALLOWED_STUDENT_STATUSES = new Set(["ACTIVE", "INACTIVE", "GRADUATED", "EXPELLED"]);

const FULL_STUDENT_PROFILE_SELECT = {
    id: true,
    admissionNumber: true,
    firstName: true,
    lastName: true,
    middleName: true,
    gender: true,
    dateOfBirth: true,
    enrollmentDate: true,
    createdAt: true,
    status: true,
    passportPhoto: true,
    classId: true,
    classArmId: true,
    parentId: true,
    parentName: true,
    parentPhone: true,
    parentEmail: true,
    parentAddress: true,
    address: true,
    user: { select: { email: true } },
    parent: {
        select: {
            id: true,
            user: { select: { name: true, email: true } },
        },
    },
    class: { select: { id: true, name: true } },
    classArm: { select: { id: true, name: true } },
    _count: {
        select: {
            scores: true,
            examSubmissions: true,
            reportStatuses: true,
        },
    },
} as const;

export function buildStudentDefaultPassword(firstName: string, lastName: string): string {
    const firstInitial = (firstName || "s").trim().charAt(0).toLowerCase() || "s";
    const lastNameClean = (lastName || "student").trim().toLowerCase().replace(/\s+/g, "");
    return `${firstInitial}.${lastNameClean}`;
}

export function buildStudentPortalEmail(admissionNumber: string, subdomain?: string | null): string {
    const emailPrefix = (admissionNumber || "").trim().toLowerCase().replace(/\//g, "");
    return `${emailPrefix}@${subdomain || "portal"}.edu.ng`;
}

export function normalizeStudentGender(raw: unknown, fallback = "Male"): string {
    const g = String(raw || "").trim();
    if (/^(m|male|boy)$/i.test(g)) return "Male";
    if (/^(f|female|girl)$/i.test(g)) return "Female";
    return g || fallback;
}

export function normalizeStudentStatus(raw: unknown): string {
    const clean = String(raw || "ACTIVE").trim().toUpperCase();
    if (clean === "SUSPENDED") return "INACTIVE";
    return ALLOWED_STUDENT_STATUSES.has(clean) ? clean : "ACTIVE";
}

async function saveBase64PassportAsset(
    dataUrl: unknown,
    schoolId: string,
    fileStem: string
): Promise<{ url: string | null; error?: string }> {
    if (typeof dataUrl !== "string" || !dataUrl.startsWith("data:image/")) {
        return { url: null };
    }
    const { saveOptimizedPassportAsset } = await import("@/lib/passport-storage");
    return saveOptimizedPassportAsset({
        input: dataUrl,
        schoolId,
        studentFolderKey: fileStem,
    });
}

async function getSequentialAdmSeed(schoolId: string): Promise<{ prefix: string; nextNum: number }> {
    const yearStr = new Date().getFullYear().toString().substring(2);
    const prefix = `STD/${yearStr}/`;
    const lastStudent = await db.studentProfile.findFirst({
        where: { schoolId, admissionNumber: { startsWith: prefix } },
        orderBy: { admissionNumber: "desc" },
        select: { admissionNumber: true },
    });
    let nextNum = 1;
    if (lastStudent) {
        const parts = lastStudent.admissionNumber.split("/");
        const parsed = parseInt(parts[parts.length - 1] || "0", 10);
        if (!Number.isNaN(parsed)) nextNum = parsed + 1;
    }
    return { prefix, nextNum };
}

function generateTempPassword(length = 8): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let out = "";
    const bytes = crypto.randomBytes(length);
    for (let i = 0; i < length; i++) {
        out += chars[(bytes[i] ?? 0) % chars.length];
    }
    return out;
}

function generateStrongStaffPassword(): string {
    return `${generateTempPassword(6)}A9!`;
}

export async function getParentsDirectory(schoolId: string) {
    const [school, parents, broadcastsCount] = await Promise.all([
        db.school.findUnique({
            where: { id: schoolId },
            select: { id: true, name: true, subdomain: true, group: { select: { subdomain: true } } },
        }),
        db.parentProfile.findMany({
            where: {
                OR: [{ schoolId }, { students: { some: { schoolId } } }],
            },
            include: {
                user: { select: { id: true, name: true, email: true, createdAt: true } },
                students: {
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        middleName: true,
                        admissionNumber: true,
                        schoolId: true,
                        school: { select: { id: true, name: true, campusName: true } },
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
                },
            },
            orderBy: { user: { createdAt: "desc" } },
        }),
        db.parentMessage.count({ where: { schoolId } }).catch(() => 0),
    ]);

    const subdomain = school?.group?.subdomain || school?.subdomain || "portal";
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
    const isDev = process.env.NODE_ENV === "development";
    const registrationUrl = subdomain
        ? isDev
            ? `http://${subdomain}.localhost:3000/parent`
            : `https://${subdomain}.${rootDomain}/parent`
        : "";

    return {
        parents,
        broadcastsCount,
        registrationUrl,
        subdomain,
    };
}

export async function getAdminsDirectory(schoolId: string) {
    const [school, admins] = await Promise.all([
        db.school.findUnique({
            where: { id: schoolId },
            select: { id: true, name: true, groupId: true },
        }),
        db.user.findMany({
            where: { schoolId, role: "ADMIN" },
            select: {
                id: true,
                name: true,
                email: true,
                accessStatus: true,
                accessRevokedAt: true,
                revokedReason: true,
                suspendedUntil: true,
                mustChangePassword: true,
                createdAt: true,
                adminProfile: {
                    select: {
                        id: true,
                        roleTitle: true,
                        isApproved: true,
                        permissionScope: true,
                        permissions: true,
                        terminatedAt: true,
                        terminationCategory: true,
                    },
                },
            },
            orderBy: { createdAt: "asc" },
        }),
    ]);

    return {
        isMultiCampus: Boolean(school?.groupId),
        admins: admins.map((a) => ({
            id: a.id,
            adminProfileId: a.adminProfile?.id || null,
            name: a.name,
            email: a.email,
            accessStatus: a.accessStatus,
            accessRevokedAt: a.accessRevokedAt?.toISOString() ?? null,
            revokedReason: a.revokedReason ?? null,
            suspendedUntil: a.suspendedUntil?.toISOString() ?? null,
            terminatedAt: a.adminProfile?.terminatedAt?.toISOString() ?? null,
            terminationCategory: a.adminProfile?.terminationCategory ?? null,
            roleTitle: a.adminProfile?.roleTitle || "Administrator",
            permissionScope: a.adminProfile?.permissionScope || "FULL_ADMIN",
            permissions: normalizeAdminPermissions(
                a.adminProfile?.permissions,
                a.adminProfile?.permissionScope
            ),
            isApproved: a.adminProfile?.isApproved ?? true,
            mustChangePassword: Boolean(a.mustChangePassword),
            createdAt: a.createdAt,
        })),
    };
}

export async function getStaffCredentialsExport(schoolId: string, target: "STUDENTS" | "TEACHERS") {
    if (target === "TEACHERS") {
        const teachers = await db.teacherProfile.findMany({
            where: { user: { schoolId, accessStatus: "ACTIVE" } },
            include: {
                user: { select: { name: true, email: true } },
                subjectAssignments: {
                    include: {
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                    },
                },
                classTeacherRoles: {
                    include: {
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                    },
                },
            },
            orderBy: { user: { name: "asc" } },
        });
        return {
            rows: teachers.map((t) => ({
                name: t.user.name,
                email: t.user.email,
                phone: t.phone || "",
                gender: t.gender || "",
                subjects: t.subjectAssignments
                    .map((s) => `${s.subject.name} (${s.class.name}${s.classArm ? ` ${s.classArm.name}` : ""})`)
                    .join("; "),
                classTeacherOf: t.classTeacherRoles
                    .map((c) => `${c.class.name}${c.classArm ? ` ${c.classArm.name}` : ""}`)
                    .join("; "),
            })),
        };
    }

    const students = await db.studentProfile.findMany({
        where: { schoolId, status: "ACTIVE" },
        include: {
            class: { select: { name: true } },
            classArm: { select: { name: true } },
            user: { select: { email: true } },
        },
        orderBy: [{ class: { name: "asc" } }, { admissionNumber: "asc" }],
    });

    return {
        rows: students.map((s) => ({
            admissionNumber: s.admissionNumber,
            fullName: [s.firstName, s.lastName, s.middleName].filter(Boolean).join(" "),
            className: s.class.name,
            armName: s.classArm?.name || "",
            gender: s.gender,
            parentName: s.parentName,
            parentPhone: s.parentPhone,
        })),
    };
}

export async function handleUsersAdminAction(
    action: string,
    body: any,
    ctx: { schoolId: string; userId: string; userName: string; role: string; actorPermissions?: string[] }
): Promise<{ status?: number; payload: any } | null> {
    const { schoolId } = ctx;

    switch (action) {
        case "CREATE_STUDENT": {
            const firstName = String(body?.firstName || "").trim();
            const lastName = String(body?.lastName || "").trim();
            const middleName = body?.middleName ? String(body.middleName).trim() : null;
            let admissionNumber = String(body?.admissionNumber || "").trim();
            const gender = normalizeStudentGender(body?.gender, "");
            const classId = String(body?.classId || "").trim();
            const classArmId =
                body?.classArmId && body.classArmId !== "NONE"
                    ? String(body.classArmId).trim()
                    : null;
            const parentName = String(body?.parentName || "").trim();
            const parentPhone = String(body?.parentPhone || "").trim();
            const parentEmail = body?.parentEmail ? String(body.parentEmail).trim() : null;
            const parentAddress = body?.parentAddress ? String(body.parentAddress).trim() : null;
            const address = body?.address ? String(body.address).trim() : null;
            const dateOfBirth = body?.dateOfBirth ? new Date(body.dateOfBirth) : null;
            const enrollmentDate = body?.enrollmentDate ? new Date(body.enrollmentDate) : new Date();
            const customPassword = String(body?.password || "").trim();
            const consentFlags = normalizeConsentFlagsInput({
                consentCoreProcessing:
                    body?.consentCoreProcessing === undefined ? true : body.consentCoreProcessing,
                consentAcademicAnalytics:
                    body?.consentAcademicAnalytics === undefined
                        ? true
                        : body.consentAcademicAnalytics,
                consentMediaPublicity:
                    body?.consentMediaPublicity === undefined ? false : body.consentMediaPublicity,
                consentThirdPartyEdtech:
                    body?.consentThirdPartyEdtech === undefined
                        ? false
                        : body.consentThirdPartyEdtech,
            });

            if (!consentFlags.consentCoreProcessing) {
                return {
                    status: 400,
                    payload: {
                        error: "Parental consent attestation for core educational processing (NDPA Section 31) is required.",
                    },
                };
            }

            if (!firstName || !lastName || !gender || !classId || !parentName || !parentPhone) {
                return {
                    status: 400,
                    payload: {
                        error: "Required core fields are missing (First Name, Last Name, Gender, Class, Guardian Name, Phone).",
                    },
                };
            }

            const targetClass = await db.class.findFirst({
                where: { id: classId, schoolId },
                select: { id: true },
            });
            if (!targetClass) {
                return {
                    status: 400,
                    payload: { error: "Invalid class selection or unauthorized." },
                };
            }

            if (!admissionNumber) {
                const seed = await getSequentialAdmSeed(schoolId);
                admissionNumber = `${seed.prefix}${String(seed.nextNum).padStart(4, "0")}`;
            }

            const existingAdm = await db.studentProfile.findFirst({
                where: { schoolId, admissionNumber: { equals: admissionNumber, mode: "insensitive" } },
                select: { id: true },
            });
            if (existingAdm) {
                return {
                    status: 409,
                    payload: {
                        error: `The Admission ID (${admissionNumber}) is already registered. Please use a unique ID.`,
                    },
                };
            }

            const school = await db.school.findUnique({
                where: { id: schoolId },
                select: { subdomain: true },
            });
            const slugAdm = admissionNumber.toLowerCase().replace(/[^a-z0-9]/g, "");
            const rawEmail = body?.email
                ? String(body.email).trim().toLowerCase()
                : buildStudentPortalEmail(admissionNumber, school?.subdomain);

            const emailExists = await db.user.findUnique({ where: { email: rawEmail }, select: { id: true } });
            if (emailExists) {
                return { status: 409, payload: { error: "Login email already exists." } };
            }

            const photoRes = await saveBase64PassportAsset(body?.passportPhoto, schoolId, `passport-${slugAdm}`);
            if (photoRes.error) {
                return { status: 400, payload: { error: photoRes.error } };
            }

            const rawPassword = customPassword || buildStudentDefaultPassword(firstName, lastName);
            const hashedPassword = await bcrypt.hash(rawPassword, 10);
            const encryptedPassword = encryptPassword(rawPassword);

            const student = await db.$transaction(async (tx) => {
                const u = await tx.user.create({
                    data: {
                        name: `${firstName} ${lastName}`.trim(),
                        email: rawEmail,
                        hashedPassword,
                        encryptedPassword,
                        role: "STUDENT",
                        schoolId,
                        mustChangePassword: Boolean(customPassword),
                    },
                });
                const createdStudent = await tx.studentProfile.create({
                    data: {
                        userId: u.id,
                        schoolId,
                        admissionNumber,
                        firstName,
                        lastName,
                        middleName,
                        gender,
                        dateOfBirth:
                            dateOfBirth && !Number.isNaN(dateOfBirth.getTime()) ? dateOfBirth : null,
                        enrollmentDate:
                            enrollmentDate && !Number.isNaN(enrollmentDate.getTime())
                                ? enrollmentDate
                                : new Date(),
                        classId,
                        classArmId,
                        parentName,
                        parentPhone,
                        parentEmail,
                        parentAddress,
                        address,
                        passportPhoto: photoRes.url,
                        status: "ACTIVE",
                        ...consentFlags,
                        consentUpdatedAt: new Date(),
                        consentMethod: "ENROLLMENT_ATTESTATION",
                    },
                    select: FULL_STUDENT_PROFILE_SELECT,
                });

                await tx.parentalConsentEvent.create({
                    data: {
                        studentId: createdStudent.id,
                        schoolId,
                        actorUserId: ctx.userId,
                        actorName: ctx.userName,
                        actorRole: ctx.role,
                        ...consentFlags,
                        method: "ENROLLMENT_ATTESTATION",
                    },
                });

                return createdStudent;
            });

            const signedPhoto = await resolveProtectedMediaUrl(student.passportPhoto, {
                schoolId,
            });
            await recordAuditLog({
                schoolId,
                actorUserId: ctx.userId,
                actorName: ctx.userName,
                actorRole: ctx.role,
                action: "STUDENT_ENROLL_WITH_CONSENT",
                resourceType: "STUDENT_PROFILE",
                resourceId: student.id,
                metadata: { admissionNumber, classId, ...consentFlags },
            });
            return {
                status: 201,
                payload: {
                    success: true,
                    student: { ...student, passportPhoto: signedPhoto },
                    studentId: student.id,
                    admissionNumber,
                    tempPassword: rawPassword,
                },
            };
        }

        case "UPDATE_STUDENT": {
            const studentId = String(body?.studentId || "").trim();
            const firstName = String(body?.firstName || "").trim();
            const lastName = String(body?.lastName || "").trim();
            const middleName = body?.middleName ? String(body.middleName).trim() : null;
            const gender = normalizeStudentGender(body?.gender, "");
            const status = normalizeStudentStatus(body?.status);
            const classId = String(body?.classId || "").trim();
            const classArmId =
                body?.classArmId && body.classArmId !== "NONE"
                    ? String(body.classArmId).trim()
                    : null;
            const parentName = String(body?.parentName || "").trim();
            const parentPhone = String(body?.parentPhone || "").trim();
            const parentEmail = body?.parentEmail ? String(body.parentEmail).trim() : null;
            const parentAddress = body?.parentAddress ? String(body.parentAddress).trim() : null;
            const address = body?.address ? String(body.address).trim() : null;
            const dateOfBirth = body?.dateOfBirth ? new Date(body.dateOfBirth) : null;
            const enrollmentDate = body?.enrollmentDate ? new Date(body.enrollmentDate) : null;

            if (!studentId || !firstName || !lastName || !gender || !classId || !parentName || !parentPhone) {
                return {
                    status: 400,
                    payload: { error: "Required core fields are missing." },
                };
            }

            const existingStudent = await db.studentProfile.findFirst({
                where: { id: studentId, schoolId },
                select: { id: true, userId: true, admissionNumber: true },
            });
            if (!existingStudent) {
                return { status: 404, payload: { error: "Student not found or unauthorized." } };
            }

            const photoRes = await saveBase64PassportAsset(
                body?.passportPhoto,
                schoolId,
                `passport-${existingStudent.id}`
            );
            if (photoRes.error) {
                return { status: 400, payload: { error: photoRes.error } };
            }

            const school = await db.school.findUnique({
                where: { id: schoolId },
                select: { subdomain: true },
            });
            const expectedEmail = buildStudentPortalEmail(
                existingStudent.admissionNumber,
                school?.subdomain
            );
            const emailOwner = await db.user.findUnique({
                where: { email: expectedEmail },
                select: { id: true },
            });

            const updated = await db.$transaction(async (tx) => {
                await tx.user.update({
                    where: { id: existingStudent.userId },
                    data: {
                        name: `${firstName} ${lastName}`.trim(),
                        ...(!emailOwner || emailOwner.id === existingStudent.userId
                            ? { email: expectedEmail }
                            : {}),
                    },
                });
                return tx.studentProfile.update({
                    where: { id: existingStudent.id },
                    data: {
                        firstName,
                        lastName,
                        middleName,
                        gender,
                        status,
                        dateOfBirth:
                            dateOfBirth && !Number.isNaN(dateOfBirth.getTime()) ? dateOfBirth : null,
                        enrollmentDate:
                            enrollmentDate && !Number.isNaN(enrollmentDate.getTime())
                                ? enrollmentDate
                                : new Date(),
                        classId,
                        classArmId,
                        parentName,
                        parentPhone,
                        parentEmail,
                        parentAddress,
                        address,
                        ...(photoRes.url ? { passportPhoto: photoRes.url } : {}),
                    },
                    select: FULL_STUDENT_PROFILE_SELECT,
                });
            });

            const signedPhoto = await resolveProtectedMediaUrl(updated.passportPhoto, {
                schoolId,
            });
            await recordAuditLog({
                schoolId,
                actorUserId: ctx.userId,
                actorName: ctx.userName,
                actorRole: ctx.role,
                action: "STUDENT_UPDATE",
                resourceType: "STUDENT_PROFILE",
                resourceId: updated.id,
                metadata: { admissionNumber: updated.admissionNumber, classId, status },
            });
            return {
                payload: {
                    success: true,
                    student: { ...updated, passportPhoto: signedPhoto },
                },
            };
        }

        case "BULK_IMPORT_STUDENTS": {
            const rows: any[] = Array.isArray(body?.students) ? body.students : [];
            if (rows.length === 0) {
                return { status: 400, payload: { error: "No student rows provided." } };
            }

            const [school, classes, seed] = await Promise.all([
                db.school.findUnique({ where: { id: schoolId }, select: { subdomain: true } }),
                db.class.findMany({ where: { schoolId }, include: { arms: true } }),
                getSequentialAdmSeed(schoolId),
            ]);

            const stripSeparators = (s: string) => s.replace(/[\.\s_-]/g, "").toLowerCase();
            let currentNextNum = seed.nextNum;

            let createdCount = 0;
            const errors: Array<{ row: number; name: string; error: string }> = [];
            const skipped: Array<{ admissionNumber: string; reason: string }> = [];
            const credentials: Array<{
                admissionNumber: string;
                name: string;
                email: string;
                password: string;
            }> = [];

            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const rowNum = i + 1;
                const firstName = String(row?.firstName || "").trim();
                const lastName = String(row?.lastName || "").trim();
                const classInput = String(row?.class || row?.className || "").trim();
                const armInput = String(row?.classArm || row?.armName || "").trim();
                const rawGender = String(row?.gender || "").trim();
                const explicitAdm = String(row?.admissionNumber || "").trim();
                const displayName = `${firstName} ${lastName}`.trim() || `Row ${rowNum}`;

                try {
                    if (!firstName || !lastName || !rawGender || !classInput) {
                        throw new Error(
                            "Missing required fields (First Name, Last Name, Gender, Class)"
                        );
                    }

                    const cleanClassLower = classInput.toLowerCase();
                    const cleanClassStripped = stripSeparators(classInput);
                    const targetClass = classes.find((c) => {
                        const cName = c.name.toLowerCase();
                        return cName === cleanClassLower || stripSeparators(cName) === cleanClassStripped;
                    });
                    if (!targetClass) {
                        throw new Error(`Class "${classInput}" not found in system.`);
                    }

                    let matchedArmId: string | null = null;
                    if (armInput) {
                        const cleanArmLower = armInput.toLowerCase();
                        const cleanArmStripped = stripSeparators(armInput);
                        const armMatch = targetClass.arms.find((a) => {
                            const aName = a.name.toLowerCase();
                            return (
                                aName === cleanArmLower ||
                                stripSeparators(aName) === cleanArmStripped
                            );
                        });
                        if (armMatch) matchedArmId = armMatch.id;
                    }

                    const admissionNumber =
                        explicitAdm || `${seed.prefix}${String(currentNextNum).padStart(4, "0")}`;

                    if (explicitAdm) {
                        const existing = await db.studentProfile.findFirst({
                            where: {
                                schoolId,
                                admissionNumber: { equals: admissionNumber, mode: "insensitive" },
                            },
                            select: { id: true },
                        });
                        if (existing) {
                            throw new Error(`Duplicate admission number (${admissionNumber})`);
                        }
                    }

                    const genderNormalized = normalizeStudentGender(rawGender, "Male");
                    let parsedDob: Date | null = null;
                    if (row?.dateOfBirth) {
                        const d = new Date(row.dateOfBirth);
                        if (!Number.isNaN(d.getTime())) parsedDob = d;
                    }

                    let parsedEnrollDate = new Date();
                    if (row?.enrollmentDate) {
                        const d = new Date(row.enrollmentDate);
                        if (!Number.isNaN(d.getTime())) parsedEnrollDate = d;
                    }

                    const pwd =
                        (row?.password ? String(row.password).trim() : "") ||
                        buildStudentDefaultPassword(firstName, lastName);
                    const hashedPassword = await bcrypt.hash(pwd, 10);
                    const encryptedPassword = encryptPassword(pwd);
                    const portalEmail = buildStudentPortalEmail(admissionNumber, school?.subdomain);

                    await db.$transaction(async (tx) => {
                        const u = await tx.user.create({
                            data: {
                                name: `${firstName} ${lastName}`.trim(),
                                email: portalEmail,
                                hashedPassword,
                                encryptedPassword,
                                role: "STUDENT",
                                schoolId,
                            },
                        });
                        await tx.studentProfile.create({
                            data: {
                                userId: u.id,
                                schoolId,
                                admissionNumber,
                                status: "ACTIVE",
                                classId: targetClass.id,
                                classArmId: matchedArmId,
                                firstName,
                                lastName,
                                middleName: row?.middleName ? String(row.middleName).trim() : null,
                                gender: genderNormalized,
                                dateOfBirth: parsedDob,
                                enrollmentDate: parsedEnrollDate,
                                parentName: String(row?.parentName || "Primary Guardian").trim(),
                                parentPhone: String(row?.parentPhone || "000").trim(),
                                parentEmail: row?.parentEmail ? String(row.parentEmail).trim() : null,
                                parentAddress: row?.parentAddress
                                    ? String(row.parentAddress).trim()
                                    : null,
                                address: row?.address ? String(row.address).trim() : null,
                            },
                        });
                    });

                    createdCount += 1;
                    if (!explicitAdm) currentNextNum += 1;
                    credentials.push({
                        admissionNumber,
                        name: `${firstName} ${lastName}`.trim(),
                        email: portalEmail,
                        password: pwd,
                    });
                } catch (err: any) {
                    const reason = err?.message || "Failed to import row";
                    errors.push({ row: rowNum, name: displayName, error: reason });
                    skipped.push({ admissionNumber: explicitAdm || `Row ${rowNum}`, reason });
                }
            }

            return {
                payload: {
                    success: true,
                    countSucceeded: createdCount,
                    countFailed: errors.length,
                    errors,
                    createdCount,
                    skipped,
                    credentials,
                },
            };
        }

        case "RESET_STUDENT_PASSWORD": {
            const studentId = String(body?.studentId || "").trim();
            const student = await db.studentProfile.findFirst({
                where: { id: studentId, schoolId },
                select: {
                    id: true,
                    userId: true,
                    firstName: true,
                    lastName: true,
                    admissionNumber: true,
                },
            });
            if (!student) return { status: 404, payload: { error: "Student not found" } };

            const customPassword = body?.password ? String(body.password).trim() : "";
            if (customPassword && customPassword.length < 4) {
                return { status: 400, payload: { error: "Student password must be at least 4 characters." } };
            }
            const nextPwd =
                customPassword || buildStudentDefaultPassword(student.firstName, student.lastName);
            await db.user.update({
                where: { id: student.userId },
                data: {
                    hashedPassword: await bcrypt.hash(nextPwd, 10),
                    encryptedPassword: encryptPassword(nextPwd),
                    mustChangePassword: Boolean(customPassword),
                },
            });
            await recordAuditLog({
                schoolId,
                actorUserId: ctx.userId,
                actorName: ctx.userName,
                actorRole: ctx.role,
                action: "STUDENT_PASSWORD_RESET",
                resourceType: "USER",
                resourceId: student.userId,
                metadata: {
                    studentId: student.id,
                    admissionNumber: student.admissionNumber,
                    customPasswordUsed: Boolean(customPassword),
                },
            });
            return {
                payload: {
                    success: true,
                    newPassword: nextPwd,
                    tempPassword: nextPwd,
                    admissionNumber: student.admissionNumber,
                },
            };
        }

        case "BULK_REMOVE_STUDENTS": {
            const classId = body?.classId ? String(body.classId).trim() : "";
            const classArmId =
                body?.classArmId && body.classArmId !== "NONE" && body.classArmId !== "ALL"
                    ? String(body.classArmId).trim()
                    : null;
            const studentIds: string[] = Array.isArray(body?.studentIds) ? body.studentIds : [];

            let targets: Array<{ id: string; userId: string }> = [];
            if (classId) {
                targets = await db.studentProfile.findMany({
                    where: {
                        schoolId,
                        classId,
                        ...(classArmId ? { classArmId } : {}),
                    },
                    select: { id: true, userId: true },
                });
            } else if (studentIds.length > 0) {
                targets = await db.studentProfile.findMany({
                    where: { id: { in: studentIds }, schoolId },
                    select: { id: true, userId: true },
                });
            } else {
                return {
                    status: 400,
                    payload: { error: "A class filter or selected student list is required for bulk removal." },
                };
            }

            if (targets.length === 0) {
                return { payload: { success: true, count: 0, removedCount: 0 } };
            }

            const profileIds = targets.map((t) => t.id);
            const userIds = targets.map((t) => t.userId).filter(Boolean);
            await db.studentProfile.deleteMany({ where: { id: { in: profileIds }, schoolId } });
            if (userIds.length > 0) {
                await db.user.deleteMany({ where: { id: { in: userIds } } });
            }
            await recordAuditLog({
                schoolId,
                actorUserId: ctx.userId,
                actorName: ctx.userName,
                actorRole: ctx.role,
                action: "STUDENT_BULK_REMOVE",
                resourceType: "STUDENT_PROFILE",
                metadata: {
                    removedCount: targets.length,
                    classId: classId || null,
                    classArmId: classArmId || null,
                },
            });
            return {
                payload: { success: true, count: targets.length, removedCount: targets.length },
            };
        }

        case "DELETE_STUDENT": {
            const studentId = String(body?.studentId || "").trim();
            const st = await db.studentProfile.findFirst({
                where: { id: studentId, schoolId },
                select: { userId: true, admissionNumber: true },
            });
            if (!st) return { status: 404, payload: { error: "Student not found" } };
            await db.user.delete({ where: { id: st.userId } });
            await recordAuditLog({
                schoolId,
                actorUserId: ctx.userId,
                actorName: ctx.userName,
                actorRole: ctx.role,
                action: "STUDENT_DELETE",
                resourceType: "STUDENT_PROFILE",
                resourceId: studentId,
                metadata: { admissionNumber: st.admissionNumber, deletedUserId: st.userId },
            });
            return { payload: { success: true } };
        }

        case "CREATE_TEACHER": {
            const firstName = String(body?.firstName || "").trim();
            const lastName = String(body?.lastName || "").trim();
            const email = String(body?.email || "").trim().toLowerCase();
            const phone = String(body?.phone || "").trim();
            const gender = body?.gender ? String(body.gender).trim() : null;
            const address = body?.address ? String(body.address).trim() : null;
            const customPwd = String(body?.password || "").trim();

            if (!firstName || !lastName || !email) {
                return { status: 400, payload: { error: "First name, last name, and email are required." } };
            }
            const exists = await db.user.findUnique({ where: { email }, select: { id: true } });
            if (exists) {
                return { status: 409, payload: { error: "Email is already registered on the platform." } };
            }

            const school = await db.school.findUnique({
                where: { id: schoolId },
                select: { name: true, subdomain: true },
            });
            const tempPassword = customPwd || generateStrongStaffPassword();
            const hashedPassword = await bcrypt.hash(tempPassword, 12);

            const teacher = await db.$transaction(async (tx) => {
                const u = await tx.user.create({
                    data: {
                        name: `${firstName} ${lastName}`.trim(),
                        email,
                        hashedPassword,
                        encryptedPassword: null,
                        role: "TEACHER",
                        schoolId,
                        mustChangePassword: true,
                    },
                });
                return tx.teacherProfile.create({
                    data: { userId: u.id, schoolId, firstName, lastName, phone, gender, address },
                    include: {
                        user: {
                            select: {
                                id: true,
                                name: true,
                                email: true,
                                createdAt: true,
                                mustChangePassword: true,
                            },
                        },
                        subjectAssignments: true,
                        classTeacherRoles: true,
                    },
                });
            });

            if (school) {
                const setupLink = await createOneTimePasswordSetupLink(email).catch(() => undefined);
                await sendTeacherWelcomeEmail({
                    teacherName: `${firstName} ${lastName}`.trim(),
                    teacherEmail: email,
                    schoolName: school.name,
                    subdomain: school.subdomain,
                    setupLink,
                }).catch(() => { });
            }

            return { status: 201, payload: { success: true, teacher } };
        }

        case "UPDATE_TEACHER": {
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            const firstName = String(body?.firstName || "").trim();
            const lastName = String(body?.lastName || "").trim();
            const email = body?.email ? String(body.email).trim().toLowerCase() : undefined;
            const phone = String(body?.phone || "").trim();

            if (!firstName || !lastName) {
                return { status: 400, payload: { error: "First name and last name are required." } };
            }

            const tp = await db.teacherProfile.findFirst({
                where: { id: teacherProfileId, user: { schoolId } },
                include: { user: { select: { id: true, email: true } } },
            });
            if (!tp) return { status: 404, payload: { error: "Teacher not found" } };

            if (email && email !== tp.user.email) {
                const conflict = await db.user.findUnique({ where: { email }, select: { id: true } });
                if (conflict) return { status: 409, payload: { error: "Email already in use." } };
            }

            await db.$transaction(async (tx) => {
                await tx.user.update({
                    where: { id: tp.user.id },
                    data: {
                        name: `${firstName} ${lastName}`.trim(),
                        ...(email ? { email } : {}),
                    },
                });
                await tx.teacherProfile.update({
                    where: { id: tp.id },
                    data: {
                        firstName,
                        lastName,
                        phone,
                        ...(body?.gender !== undefined ? { gender: body.gender || null } : {}),
                        ...(body?.address !== undefined ? { address: body.address || null } : {}),
                    },
                });
            });

            return { payload: { success: true } };
        }

        case "BULK_IMPORT_TEACHERS": {
            const rows: any[] = Array.isArray(body?.teachers) ? body.teachers : [];
            if (!rows.length) return { status: 400, payload: { error: "No teacher rows provided." } };

            const school = await db.school.findUnique({
                where: { id: schoolId },
                select: { name: true, subdomain: true },
            });
            let createdCount = 0;
            const errors: Array<{ row: number; name: string; error: string }> = [];
            const skipped: Array<{ email: string; reason: string }> = [];
            const credentials: Array<{ name: string; email: string; password: string }> = [];

            for (let i = 0; i < rows.length; i++) {
                const row = rows[i];
                const rowNum = i + 1;
                const email = String(row?.email || "").trim().toLowerCase();
                const firstName = String(row?.firstName || "").trim();
                const lastName = String(row?.lastName || "").trim();
                const displayName = `${firstName} ${lastName}`.trim() || email || `Row ${rowNum}`;

                if (!email || !firstName || !lastName) {
                    const reason = "Missing required fields (First Name, Last Name, Email)";
                    errors.push({ row: rowNum, name: displayName, error: reason });
                    skipped.push({ email: email || "(blank)", reason });
                    continue;
                }
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                    const reason = `Invalid email address (${email})`;
                    errors.push({ row: rowNum, name: displayName, error: reason });
                    skipped.push({ email, reason });
                    continue;
                }
                const exists = await db.user.findUnique({ where: { email }, select: { id: true } });
                if (exists) {
                    const reason = `Duplicate email (${email})`;
                    errors.push({ row: rowNum, name: displayName, error: reason });
                    skipped.push({ email, reason: "Duplicate email" });
                    continue;
                }
                const pwd = generateStrongStaffPassword();
                const hashedPassword = await bcrypt.hash(pwd, 12);
                const rawGender = row?.gender ? String(row.gender).trim() : "";
                const gender = /^(m|male|boy)$/i.test(rawGender)
                    ? "MALE"
                    : /^(f|female|girl)$/i.test(rawGender)
                        ? "FEMALE"
                        : rawGender || null;
                await db.$transaction(async (tx) => {
                    const u = await tx.user.create({
                        data: {
                            name: `${firstName} ${lastName}`,
                            email,
                            hashedPassword,
                            encryptedPassword: null,
                            role: "TEACHER",
                            schoolId,
                            mustChangePassword: true,
                        },
                    });
                    await tx.teacherProfile.create({
                        data: {
                            userId: u.id,
                            schoolId,
                            firstName,
                            lastName,
                            phone: String(row?.phone || "").trim(),
                            gender,
                            address: row?.address ? String(row.address).trim() : null,
                        },
                    });
                });
                createdCount += 1;
                credentials.push({ name: `${firstName} ${lastName}`, email, password: pwd });
                if (school) {
                    const setupLink = await createOneTimePasswordSetupLink(email).catch(
                        () => undefined
                    );
                    void sendTeacherWelcomeEmail({
                        teacherName: `${firstName} ${lastName}`,
                        teacherEmail: email,
                        schoolName: school.name,
                        subdomain: school.subdomain,
                        ...(setupLink ? { setupLink } : { tempPassword: pwd }),
                    }).catch(() => { });
                }
            }
            return {
                payload: {
                    success: true,
                    countSucceeded: createdCount,
                    countFailed: errors.length,
                    errors,
                    createdCount,
                    skipped,
                    credentials,
                },
            };
        }

        case "RESET_TEACHER_PASSWORD": {
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            const tp = await db.teacherProfile.findFirst({
                where: { id: teacherProfileId, user: { schoolId } },
                select: { userId: true },
            });
            if (!tp) return { status: 404, payload: { error: "Teacher not found" } };

            const nextPwd = String(body?.password || "").trim() || generateStrongStaffPassword();
            await db.user.update({
                where: { id: tp.userId },
                data: {
                    hashedPassword: await bcrypt.hash(nextPwd, 12),
                    encryptedPassword: null,
                    mustChangePassword: true,
                },
            });
            await recordAuditLog({
                schoolId,
                actorUserId: ctx.userId,
                actorName: ctx.userName,
                actorRole: ctx.role,
                action: "STAFF_PASSWORD_RESET",
                resourceType: "USER",
                resourceId: tp.userId,
                metadata: { teacherProfileId, targetRole: "TEACHER" },
            });
            return { payload: { success: true, tempPassword: nextPwd } };
        }

        case "DELETE_TEACHER": {
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            const tp = await db.teacherProfile.findFirst({
                where: { id: teacherProfileId, user: { schoolId } },
                select: { userId: true },
            });
            if (!tp) return { status: 404, payload: { error: "Teacher not found" } };
            const res = await executePersonnelLifecycleAction({
                actor: {
                    userId: ctx.userId,
                    name: ctx.userName,
                    role: ctx.role,
                    permissions: ctx.actorPermissions,
                },
                targetUserId: tp.userId,
                schoolId,
                mode: "HARD_DELETE",
            });
            if (!res.ok) return { status: res.status, payload: { error: res.error } };
            return { payload: { success: true, message: res.message } };
        }

        case "TERMINATE_TEACHER":
        case "SUSPEND_TEACHER":
        case "REINSTATE_TEACHER":
        case "FORCE_SIGNOUT_TEACHER": {
            let targetUserId = String(body?.userId || "").trim();
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            if (!targetUserId && teacherProfileId) {
                const tp = await db.teacherProfile.findFirst({
                    where: { id: teacherProfileId, user: { schoolId } },
                    select: { userId: true },
                });
                targetUserId = tp?.userId || "";
            }
            if (!targetUserId) {
                return { status: 404, payload: { error: "Teacher not found" } };
            }
            const mode =
                action === "TERMINATE_TEACHER"
                    ? "TERMINATE"
                    : action === "SUSPEND_TEACHER"
                      ? "SUSPEND"
                      : action === "REINSTATE_TEACHER"
                        ? "REINSTATE"
                        : "FORCE_SIGNOUT";
            const suspendedUntil = body?.suspendedUntilIso ? new Date(body.suspendedUntilIso) : null;
            const res = await executePersonnelLifecycleAction({
                actor: {
                    userId: ctx.userId,
                    name: ctx.userName,
                    role: ctx.role,
                    permissions: ctx.actorPermissions,
                },
                targetUserId,
                schoolId,
                mode,
                category: body?.category,
                reason: body?.reason,
                suspendedUntil: suspendedUntil && !Number.isNaN(suspendedUntil.getTime()) ? suspendedUntil : null,
                replacementSubjectTeacherId: body?.replacementSubjectTeacherId,
                replacementClassTeacherId: body?.replacementClassTeacherId,
                replacementHodTeacherId: body?.replacementHodTeacherId,
                handoverNotes: body?.handoverNotes,
            });
            if (!res.ok) return { status: res.status, payload: { error: res.error } };
            return { payload: { success: true, mode: res.mode, accessStatus: res.accessStatus, message: res.message } };
        }

        case "ASSIGN_TEACHER_SUBJECT": {
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            const subjectId = String(body?.subjectId || "").trim();
            const classId = String(body?.classId || "").trim();
            const classArmIds: string[] = Array.isArray(body?.classArmIds) ? body.classArmIds : [];

            const tp = await db.teacherProfile.findFirst({
                where: { id: teacherProfileId, user: { schoolId } },
                select: { id: true },
            });
            const sub = await db.subject.findFirst({
                where: { id: subjectId, classId, class: { schoolId } },
                select: { id: true },
            });
            if (!tp || !sub) {
                return { status: 404, payload: { error: "Teacher or subject not found in this school." } };
            }

            let targetArms: (string | null)[] = classArmIds.filter((x) => x && x !== "NONE");
            if (targetArms.includes("ALL")) {
                const arms = await db.classArm.findMany({ where: { classId }, select: { id: true } });
                targetArms = arms.length ? arms.map((a) => a.id) : [null];
            } else if (targetArms.length === 0) {
                targetArms = [null];
            }

            let createdCount = 0;
            for (const armId of targetArms) {
                const exists = await db.teacherSubject.findFirst({
                    where: { teacherId: tp.id, subjectId: sub.id, classId, classArmId: armId },
                    select: { id: true },
                });
                if (!exists) {
                    await db.teacherSubject.create({
                        data: { teacherId: tp.id, subjectId: sub.id, classId, classArmId: armId, schoolId },
                    });
                    createdCount += 1;
                }
            }
            return { payload: { success: true, count: createdCount } };
        }

        case "ASSIGN_BULK_TEACHER_SUBJECT": {
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            const blocks: Array<{
                subjectName?: string;
                placements?: Array<{ classId?: string; armIds?: string[] }>;
            }> = Array.isArray(body?.blocks) ? body.blocks : [];

            const tp = await db.teacherProfile.findFirst({
                where: { id: teacherProfileId, user: { schoolId } },
                select: { id: true },
            });
            if (!tp) return { status: 404, payload: { error: "Teacher not found in this school." } };
            if (blocks.length === 0) {
                return { status: 400, payload: { error: "Provide at least one subject allocation block." } };
            }

            const schoolClasses = await db.class.findMany({
                where: { schoolId },
                include: {
                    arms: { select: { id: true } },
                    subjects: { select: { id: true, name: true, status: true } },
                },
            });
            const classMap = new Map(schoolClasses.map((c) => [c.id, c]));

            let createdCount = 0;
            let skippedClasses = 0;
            for (const block of blocks) {
                const targetSubName = String(block?.subjectName || "").trim().toLowerCase();
                if (!targetSubName) continue;
                for (const placement of block.placements || []) {
                    const classId = String(placement?.classId || "").trim();
                    const cls = classMap.get(classId);
                    if (!cls) {
                        skippedClasses += 1;
                        continue;
                    }
                    const subMatch =
                        cls.subjects.find(
                            (s) => s.status === "ACTIVE" && s.name.trim().toLowerCase() === targetSubName
                        ) || cls.subjects.find((s) => s.name.trim().toLowerCase() === targetSubName);
                    if (!subMatch) {
                        skippedClasses += 1;
                        continue;
                    }
                    const requestedArms = Array.isArray(placement.armIds)
                        ? placement.armIds.filter(Boolean)
                        : [];
                    let targetArms: (string | null)[] = [];
                    if (requestedArms.length === 0 || requestedArms.includes("ALL")) {
                        targetArms = cls.arms.length > 0 ? cls.arms.map((a) => a.id) : [null];
                    } else {
                        const validArmSet = new Set(cls.arms.map((a) => a.id));
                        targetArms = requestedArms.filter((id) => validArmSet.has(id));
                        if (targetArms.length === 0) targetArms = [null];
                    }

                    for (const armId of targetArms) {
                        const exists = await db.teacherSubject.findFirst({
                            where: {
                                teacherId: tp.id,
                                subjectId: subMatch.id,
                                classId,
                                classArmId: armId,
                            },
                            select: { id: true },
                        });
                        if (!exists) {
                            await db.teacherSubject.create({
                                data: {
                                    teacherId: tp.id,
                                    subjectId: subMatch.id,
                                    classId,
                                    classArmId: armId,
                                    schoolId,
                                },
                            });
                            createdCount += 1;
                        }
                    }
                }
            }

            return { payload: { success: true, count: createdCount, skippedClasses } };
        }

        case "REMOVE_TEACHER_SUBJECT": {
            const assignmentId = String(body?.assignmentId || "").trim();
            await db.teacherSubject.deleteMany({
                where: { id: assignmentId, teacher: { user: { schoolId } } },
            });
            return { payload: { success: true } };
        }

        case "ASSIGN_CLASS_TEACHER": {
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            const classId = String(body?.classId || "").trim();
            const classArmId =
                body?.classArmId && body.classArmId !== "NONE" ? String(body.classArmId).trim() : null;
            const replaceExisting = Boolean(body?.replaceExisting);

            const tp = await db.teacherProfile.findFirst({
                where: { id: teacherProfileId, user: { schoolId } },
                select: { id: true },
            });
            const cls = await db.class.findFirst({
                where: { id: classId, schoolId },
                select: { id: true, name: true },
            });
            if (!tp || !cls) return { status: 404, payload: { error: "Teacher or class not found" } };

            const existing = await db.classTeacher.findFirst({
                where: { classId, classArmId },
                include: {
                    teacher: { include: { user: { select: { name: true } } } },
                },
            });

            if (existing) {
                if (existing.teacherId === tp.id) {
                    return { payload: { success: true, classTeacher: existing, alreadyAssigned: true } };
                }
                if (!replaceExisting) {
                    return {
                        status: 409,
                        payload: {
                            error: `${existing.teacher?.user?.name || "Another teacher"} is already assigned as Class Teacher for this placement.`,
                            conflict: {
                                existingId: existing.id,
                                teacherProfileId: existing.teacherId,
                                teacherName: existing.teacher?.user?.name || "Existing Class Teacher",
                            },
                        },
                    };
                }
            }

            const created = await db.$transaction(async (tx) => {
                await tx.classTeacher.deleteMany({ where: { classId, classArmId } });
                return tx.classTeacher.create({
                    data: { teacherId: tp.id, classId, classArmId, schoolId },
                    include: {
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                });
            });
            return { payload: { success: true, classTeacher: created } };
        }

        case "REPLACE_CLASS_TEACHER": {
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            const classId = String(body?.classId || "").trim();
            const classArmId =
                body?.classArmId && body.classArmId !== "NONE" ? String(body.classArmId).trim() : null;
            const existingId = body?.existingId ? String(body.existingId).trim() : "";

            const tp = await db.teacherProfile.findFirst({
                where: { id: teacherProfileId, user: { schoolId } },
                select: { id: true },
            });
            const cls = await db.class.findFirst({ where: { id: classId, schoolId }, select: { id: true } });
            if (!tp || !cls) return { status: 404, payload: { error: "Teacher or class not found" } };

            const created = await db.$transaction(async (tx) => {
                if (existingId) {
                    await tx.classTeacher.deleteMany({ where: { id: existingId, class: { schoolId } } });
                }
                await tx.classTeacher.deleteMany({ where: { classId, classArmId } });
                return tx.classTeacher.create({
                    data: { teacherId: tp.id, classId, classArmId, schoolId },
                    include: {
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                });
            });
            return { payload: { success: true, classTeacher: created } };
        }

        case "REMOVE_CLASS_TEACHER": {
            const assignmentId = String(body?.assignmentId || "").trim();
            await db.classTeacher.deleteMany({
                where: { id: assignmentId, class: { schoolId } },
            });
            return { payload: { success: true } };
        }

        case "LINK_STUDENT_TO_PARENT": {
            const parentProfileId = String(body?.parentProfileId || "").trim();
            const admissionNumber = String(body?.admissionNumber || "").trim();
            const { campusIds } = await resolveGroupCampusIdsForSchool(schoolId);
            const [parent, student] = await Promise.all([
                db.parentProfile.findFirst({
                    where: { id: parentProfileId, schoolId: { in: campusIds } },
                    select: { id: true },
                }),
                db.studentProfile.findFirst({
                    where: {
                        schoolId: { in: campusIds },
                        admissionNumber: { equals: admissionNumber, mode: "insensitive" },
                    },
                    select: { id: true, parentId: true },
                }),
            ]);
            if (!parent) return { status: 404, payload: { error: "Parent profile not found in this school network." } };
            if (!student) {
                return { status: 404, payload: { error: `No student found with admission "${admissionNumber}".` } };
            }
            if (student.parentId === parent.id) {
                return { status: 400, payload: { error: "Student is already linked to this parent account." } };
            }
            if (student.parentId && student.parentId !== parent.id) {
                return { status: 409, payload: { error: "Student is already linked to another parent." } };
            }
            await db.studentProfile.update({ where: { id: student.id }, data: { parentId: parent.id } });
            return { payload: { success: true } };
        }

        case "UNLINK_STUDENT_FROM_PARENT": {
            const studentId = String(body?.studentId || "").trim();
            await db.studentProfile.updateMany({
                where: { id: studentId, schoolId },
                data: { parentId: null },
            });
            return { payload: { success: true } };
        }

        case "DELETE_PARENT": {
            const parentProfileId = String(body?.parentProfileId || "").trim();
            const parent = await db.parentProfile.findFirst({
                where: { id: parentProfileId, schoolId },
                select: { userId: true, students: { select: { schoolId: true } } },
            });
            if (!parent) return { status: 404, payload: { error: "Parent account not found on this campus." } };
            if (parent.students.some((s) => s.schoolId !== schoolId)) {
                return {
                    status: 409,
                    payload: {
                        error: "This parent also has wards enrolled in another campus. Unlink external-campus wards before deleting the account.",
                    },
                };
            }
            await db.user.delete({ where: { id: parent.userId } });
            return { payload: { success: true } };
        }

        case "CREATE_ADMIN": {
            const name = String(body?.name || "").trim();
            const email = String(body?.email || "").trim().toLowerCase();
            const roleTitle = String(body?.roleTitle || "Campus Administrator").trim();
            const password = String(body?.password || "").trim() || generateStrongStaffPassword();
            const explicitPerms = Array.isArray(body?.permissions) ? body.permissions : undefined;
            const resolvedPermissions =
                explicitPerms && explicitPerms.length > 0
                    ? normalizeAdminPermissions(explicitPerms, body?.permissionScope)
                    : body?.permissionScope
                        ? normalizeAdminPermissions(undefined, body.permissionScope)
                        : inferDefaultAdminPermissions(roleTitle);
            const primaryScope = resolvePrimaryAdminScope(resolvedPermissions);

            if (!name || !email) {
                return { status: 400, payload: { error: "Administrator name and email are required." } };
            }
            const conflict = await db.user.findUnique({ where: { email }, select: { id: true } });
            if (conflict) {
                return { status: 409, payload: { error: "Email address is already registered." } };
            }

            const school = await db.school.findUnique({
                where: { id: schoolId },
                select: { name: true, subdomain: true, groupId: true },
            });
            const isApproved = !school?.groupId || ctx.role === "DIRECTOR" || ctx.role === "SUPERADMIN";
            const hashedPassword = await bcrypt.hash(password, 12);

            await db.$transaction(async (tx) => {
                const u = await tx.user.create({
                    data: {
                        name,
                        email,
                        hashedPassword,
                        encryptedPassword: null,
                        role: "ADMIN",
                        schoolId,
                        mustChangePassword: true,
                    },
                });
                await tx.adminProfile.create({
                    data: {
                        userId: u.id,
                        schoolId,
                        roleTitle,
                        permissionScope: primaryScope,
                        permissions: resolvedPermissions,
                        isApproved,
                    },
                });
            });

            if (school) {
                const setupLink = await createOneTimePasswordSetupLink(email).catch(() => undefined);
                void sendAdminWelcomeEmail({
                    adminName: name,
                    adminEmail: email,
                    schoolName: school.name,
                    subdomain: school.subdomain,
                    onboarderName: ctx.userName,
                    onboarderRole: ctx.role,
                    setupLink,
                }).catch(() => { });
            }

            return { status: 201, payload: { success: true, isApproved } };
        }

        case "UPDATE_ADMIN_PERMISSIONS": {
            const targetUserId = String(body?.userId || "").trim();
            if (!targetUserId) {
                return { status: 400, payload: { error: "Target administrator userId is required." } };
            }
            const targetProfile = await db.adminProfile.findFirst({
                where: { userId: targetUserId, schoolId },
                select: { id: true, userId: true, permissionScope: true, permissions: true },
            });
            if (!targetProfile) {
                return { status: 404, payload: { error: "Administrator profile not found in campus." } };
            }
            const nextPermissions = normalizeAdminPermissions(body?.permissions, body?.permissionScope);
            const nextScope = resolvePrimaryAdminScope(nextPermissions);
            if (targetUserId === ctx.userId && nextScope !== "FULL_ADMIN" && ctx.role === "ADMIN") {
                return {
                    status: 400,
                    payload: { error: "You cannot downgrade your own Full Administrator capability." },
                };
            }
            const nextRoleTitle =
                typeof body?.roleTitle === "string" && body.roleTitle.trim()
                    ? body.roleTitle.trim()
                    : undefined;
            const updated = await db.adminProfile.update({
                where: { id: targetProfile.id },
                data: {
                    permissionScope: nextScope,
                    permissions: nextPermissions,
                    ...(nextRoleTitle ? { roleTitle: nextRoleTitle } : {}),
                },
                select: {
                    id: true,
                    userId: true,
                    roleTitle: true,
                    permissionScope: true,
                    permissions: true,
                },
            });
            await recordAuditLog({
                schoolId,
                actorUserId: ctx.userId,
                actorName: ctx.userName,
                actorRole: ctx.role,
                action: "ADMIN_PERMISSIONS_UPDATE",
                resourceType: "ADMIN_PROFILE",
                resourceId: updated.id,
                metadata: {
                    targetUserId,
                    permissionScope: nextScope,
                    permissions: nextPermissions,
                    roleTitle: updated.roleTitle,
                },
            });
            return { payload: { success: true, adminProfile: updated } };
        }

        case "DELETE_ADMIN": {
            const targetUserId = String(body?.userId || "").trim();
            const res = await executePersonnelLifecycleAction({
                actor: {
                    userId: ctx.userId,
                    name: ctx.userName,
                    role: ctx.role,
                    permissions: ctx.actorPermissions,
                },
                targetUserId,
                schoolId,
                mode: "HARD_DELETE",
            });
            if (!res.ok) return { status: res.status, payload: { error: res.error } };
            return { payload: { success: true, message: res.message } };
        }

        case "TERMINATE_ADMIN":
        case "SUSPEND_ADMIN":
        case "REINSTATE_ADMIN":
        case "FORCE_SIGNOUT_ADMIN": {
            const targetUserId = String(body?.userId || "").trim();
            if (!targetUserId) {
                return { status: 400, payload: { error: "Target administrator userId is required." } };
            }
            const mode =
                action === "TERMINATE_ADMIN"
                    ? "TERMINATE"
                    : action === "SUSPEND_ADMIN"
                      ? "SUSPEND"
                      : action === "REINSTATE_ADMIN"
                        ? "REINSTATE"
                        : "FORCE_SIGNOUT";
            const suspendedUntil = body?.suspendedUntilIso ? new Date(body.suspendedUntilIso) : null;
            const res = await executePersonnelLifecycleAction({
                actor: {
                    userId: ctx.userId,
                    name: ctx.userName,
                    role: ctx.role,
                    permissions: ctx.actorPermissions,
                },
                targetUserId,
                schoolId,
                mode,
                category: body?.category,
                reason: body?.reason,
                suspendedUntil: suspendedUntil && !Number.isNaN(suspendedUntil.getTime()) ? suspendedUntil : null,
                handoverNotes: body?.handoverNotes,
            });
            if (!res.ok) return { status: res.status, payload: { error: res.error } };
            return { payload: { success: true, mode: res.mode, accessStatus: res.accessStatus, message: res.message } };
        }

        case "UPDATE_OFFLINE_POLICY": {
            const maxDays = Number(body?.offlineAuthMaxDays);
            if (!(ALLOWED_OFFLINE_AUTH_DAYS as readonly number[]).includes(maxDays)) {
                return {
                    status: 400,
                    payload: { error: "Offline verification limit must be Unlimited (0), 7, 14, or 30 days." },
                };
            }
            const school = await db.school.findUnique({
                where: { id: schoolId },
                select: { groupId: true },
            });
            if (school?.groupId && ctx.role !== "DIRECTOR" && ctx.role !== "SUPERADMIN") {
                return {
                    status: 403,
                    payload: { error: "In multi-campus networks, only the School Director may configure Offline Auth Policy." },
                };
            }
            if (school?.groupId) {
                await db.$transaction([
                    db.schoolGroup.update({
                        where: { id: school.groupId },
                        data: { offlineAuthMaxDays: maxDays },
                    }),
                    db.school.updateMany({
                        where: { groupId: school.groupId, deletedAt: null },
                        data: { offlineAuthMaxDays: maxDays },
                    }),
                ]);
            } else {
                await db.school.update({
                    where: { id: schoolId },
                    data: { offlineAuthMaxDays: maxDays },
                });
            }
            await recordAuditLog({
                schoolId,
                groupId: school?.groupId ?? null,
                actorUserId: ctx.userId,
                actorName: ctx.userName,
                actorRole: ctx.role,
                action: "OFFLINE_AUTH_POLICY_UPDATED",
                resourceType: school?.groupId ? "SCHOOL_GROUP" : "SCHOOL",
                resourceId: school?.groupId || schoolId,
                metadata: { offlineAuthMaxDays: maxDays },
            });
            return { payload: { success: true, offlineAuthMaxDays: maxDays } };
        }

        default:
            return null;
    }
}

