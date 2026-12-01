import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma as db } from "@/lib/db";
import { sendAdminWelcomeEmail, sendTeacherWelcomeEmail } from "@/lib/email";
import { storeFileAsset } from "@/lib/file-asset-storage";
import { encryptPassword } from "@/lib/password-vault";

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
    const [school, parents] = await Promise.all([
        db.school.findUnique({
            where: { id: schoolId },
            select: { id: true, name: true, subdomain: true, group: { select: { subdomain: true } } },
        }),
        db.parentProfile.findMany({
            where: { schoolId },
            include: {
                user: { select: { id: true, name: true, email: true, createdAt: true } },
                students: {
                    where: { status: "ACTIVE" },
                    select: {
                        id: true,
                        firstName: true,
                        lastName: true,
                        admissionNumber: true,
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                    orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
                },
            },
            orderBy: { user: { createdAt: "desc" } },
        }),
    ]);

    const subdomain = school?.group?.subdomain || school?.subdomain || "";
    const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "schmgtportal.com";
    const registrationUrl = subdomain ? `https://${subdomain}.${rootDomain}/register/parent` : "";

    return {
        parents,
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
                createdAt: true,
                adminProfile: {
                    select: { id: true, roleTitle: true, isApproved: true },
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
            roleTitle: a.adminProfile?.roleTitle || "Administrator",
            isApproved: a.adminProfile?.isApproved ?? true,
            createdAt: a.createdAt,
        })),
    };
}

export async function getStaffCredentialsExport(schoolId: string, target: "STUDENTS" | "TEACHERS") {
    if (target === "TEACHERS") {
        const teachers = await db.teacherProfile.findMany({
            where: { user: { schoolId } },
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
    ctx: { schoolId: string; userId: string; userName: string; role: string }
): Promise<{ status?: number; payload: any } | null> {
    const { schoolId } = ctx;

    switch (action) {
        case "CREATE_STUDENT": {
            const firstName = String(body?.firstName || "").trim();
            const lastName = String(body?.lastName || "").trim();
            const middleName = body?.middleName ? String(body.middleName).trim() : null;
            const admissionNumber = String(body?.admissionNumber || "").trim();
            const gender = String(body?.gender || "Male").trim();
            const classId = String(body?.classId || "").trim();
            const classArmId =
                body?.classArmId && body.classArmId !== "NONE"
                    ? String(body.classArmId).trim()
                    : null;
            const parentName = String(body?.parentName || "Parent / Guardian").trim();
            const parentPhone = String(body?.parentPhone || "08000000000").trim();
            const parentEmail = body?.parentEmail ? String(body.parentEmail).trim() : null;
            const address = body?.address ? String(body.address).trim() : null;
            const dateOfBirth = body?.dateOfBirth ? new Date(body.dateOfBirth) : null;
            const customPassword = String(body?.password || "").trim();

            if (!firstName || !lastName || !admissionNumber || !classId) {
                return {
                    status: 400,
                    payload: { error: "First name, last name, admission number, and class are required." },
                };
            }

            const existingAdm = await db.studentProfile.findFirst({
                where: { schoolId, admissionNumber: { equals: admissionNumber, mode: "insensitive" } },
                select: { id: true },
            });
            if (existingAdm) {
                return {
                    status: 409,
                    payload: { error: `Admission Number "${admissionNumber}" is already assigned.` },
                };
            }

            const school = await db.school.findUnique({
                where: { id: schoolId },
                select: { subdomain: true },
            });
            const slugAdm = admissionNumber.toLowerCase().replace(/[^a-z0-9]/g, "");
            const rawEmail = body?.email
                ? String(body.email).trim().toLowerCase()
                : `${slugAdm}.${school?.subdomain || "school"}.${Date.now().toString(36)}@student.schmgt.local`;

            const emailExists = await db.user.findUnique({ where: { email: rawEmail }, select: { id: true } });
            if (emailExists) {
                return { status: 409, payload: { error: "Login email already exists." } };
            }

            let passportPhotoUrl: string | null = null;
            if (typeof body?.passportPhoto === "string" && body.passportPhoto.startsWith("data:image/")) {
                const parts = body.passportPhoto.split(",");
                const mimeType = (parts[0] || "").split(":")[1]?.split(";")[0] || "image/png";
                const buf = Buffer.from(parts[1] || "", "base64");
                if (buf.byteLength <= 2 * 1024 * 1024) {
                    const stored = await storeFileAsset({
                        buffer: buf,
                        fileName: `passport-${slugAdm}.${mimeType.split("/")[1] || "png"}`,
                        mimeType,
                        schoolFolder: schoolId,
                        subFolder: "passports",
                    });
                    passportPhotoUrl = stored.fileUrl;
                }
            }

            const rawPassword = customPassword || generateTempPassword(8);
            const hashedPassword = await bcrypt.hash(rawPassword, 12);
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
                        mustChangePassword: true,
                    },
                });
                return tx.studentProfile.create({
                    data: {
                        userId: u.id,
                        schoolId,
                        admissionNumber,
                        firstName,
                        lastName,
                        middleName,
                        gender,
                        dateOfBirth,
                        classId,
                        classArmId,
                        parentName,
                        parentPhone,
                        parentEmail,
                        address,
                        passportPhoto: passportPhotoUrl,
                        status: "ACTIVE",
                    },
                    include: {
                        class: { select: { id: true, name: true } },
                        classArm: { select: { id: true, name: true } },
                    },
                });
            });

            return {
                status: 201,
                payload: { success: true, student, tempPassword: rawPassword },
            };
        }

        case "BULK_IMPORT_STUDENTS": {
            const rows: any[] = Array.isArray(body?.students) ? body.students : [];
            if (rows.length === 0) {
                return { status: 400, payload: { error: "No student rows provided." } };
            }
            const [school, classes] = await Promise.all([
                db.school.findUnique({ where: { id: schoolId }, select: { subdomain: true } }),
                db.class.findMany({ where: { schoolId }, include: { arms: true } }),
            ]);

            const classByName = new Map(classes.map((c) => [c.name.trim().toLowerCase(), c]));
            let createdCount = 0;
            const skipped: Array<{ admissionNumber: string; reason: string }> = [];
            const credentials: Array<{ admissionNumber: string; name: string; password: string }> = [];

            for (const row of rows) {
                const adm = String(row?.admissionNumber || "").trim();
                const firstName = String(row?.firstName || "").trim();
                const lastName = String(row?.lastName || "").trim();
                const className = String(row?.className || "").trim();
                const armName = String(row?.armName || "").trim();

                if (!adm || !firstName || !lastName || !className) {
                    skipped.push({ admissionNumber: adm || "(blank)", reason: "Missing required fields" });
                    continue;
                }
                const cls = classByName.get(className.toLowerCase());
                if (!cls) {
                    skipped.push({ admissionNumber: adm, reason: `Class "${className}" not found` });
                    continue;
                }
                const existing = await db.studentProfile.findFirst({
                    where: { schoolId, admissionNumber: { equals: adm, mode: "insensitive" } },
                    select: { id: true },
                });
                if (existing) {
                    skipped.push({ admissionNumber: adm, reason: "Duplicate admission number" });
                    continue;
                }
                const matchedArm = armName
                    ? cls.arms.find((a) => a.name.trim().toLowerCase() === armName.toLowerCase())
                    : null;
                const pwd = generateTempPassword(8);
                const hashedPassword = await bcrypt.hash(pwd, 12);
                const slug = adm.toLowerCase().replace(/[^a-z0-9]/g, "");
                const email = `${slug}.${school?.subdomain || "sch"}.${Date.now().toString(36)}${createdCount}@student.schmgt.local`;

                await db.$transaction(async (tx) => {
                    const u = await tx.user.create({
                        data: {
                            name: `${firstName} ${lastName}`,
                            email,
                            hashedPassword,
                            encryptedPassword: encryptPassword(pwd),
                            role: "STUDENT",
                            schoolId,
                            mustChangePassword: true,
                        },
                    });
                    await tx.studentProfile.create({
                        data: {
                            userId: u.id,
                            schoolId,
                            admissionNumber: adm,
                            firstName,
                            lastName,
                            middleName: row?.middleName ? String(row.middleName).trim() : null,
                            gender: String(row?.gender || "Male"),
                            classId: cls.id,
                            classArmId: matchedArm?.id || null,
                            parentName: String(row?.parentName || "Parent / Guardian"),
                            parentPhone: String(row?.parentPhone || "08000000000"),
                            parentEmail: row?.parentEmail ? String(row.parentEmail).trim() : null,
                            status: "ACTIVE",
                        },
                    });
                });

                createdCount += 1;
                credentials.push({ admissionNumber: adm, name: `${firstName} ${lastName}`, password: pwd });
            }

            return {
                payload: { success: true, createdCount, skipped, credentials },
            };
        }

        case "RESET_STUDENT_PASSWORD": {
            const studentId = String(body?.studentId || "").trim();
            const student = await db.studentProfile.findFirst({
                where: { id: studentId, schoolId },
                select: { id: true, userId: true, firstName: true, lastName: true, admissionNumber: true },
            });
            if (!student) return { status: 404, payload: { error: "Student not found" } };

            const nextPwd = String(body?.password || "").trim() || generateTempPassword(8);
            if (nextPwd.length < 6) {
                return { status: 400, payload: { error: "Student password must be at least 6 characters." } };
            }
            await db.user.update({
                where: { id: student.userId },
                data: {
                    hashedPassword: await bcrypt.hash(nextPwd, 12),
                    encryptedPassword: encryptPassword(nextPwd),
                    mustChangePassword: true,
                },
            });
            return { payload: { success: true, tempPassword: nextPwd, admissionNumber: student.admissionNumber } };
        }

        case "BULK_REMOVE_STUDENTS": {
            const studentIds: string[] = Array.isArray(body?.studentIds) ? body.studentIds : [];
            if (!studentIds.length) {
                return { status: 400, payload: { error: "Select at least one student." } };
            }
            const targets = await db.studentProfile.findMany({
                where: { id: { in: studentIds }, schoolId },
                select: { userId: true },
            });
            const userIds = targets.map((t) => t.userId);
            if (userIds.length > 0) {
                await db.user.deleteMany({ where: { id: { in: userIds } } });
            }
            return { payload: { success: true, removedCount: userIds.length } };
        }

        case "DELETE_STUDENT": {
            const studentId = String(body?.studentId || "").trim();
            const st = await db.studentProfile.findFirst({
                where: { id: studentId, schoolId },
                select: { userId: true },
            });
            if (!st) return { status: 404, payload: { error: "Student not found" } };
            await db.user.delete({ where: { id: st.userId } });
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
                        encryptedPassword: encryptPassword(tempPassword),
                        role: "TEACHER",
                        schoolId,
                        mustChangePassword: true,
                    },
                });
                return tx.teacherProfile.create({
                    data: { userId: u.id, firstName, lastName, phone, gender, address },
                    include: {
                        user: { select: { id: true, name: true, email: true } },
                        subjectAssignments: true,
                        classTeacherRoles: true,
                    },
                });
            });

            if (school) {
                await sendTeacherWelcomeEmail({
                    teacherName: `${firstName} ${lastName}`.trim(),
                    teacherEmail: email,
                    schoolName: school.name,
                    subdomain: school.subdomain,
                    tempPassword,
                }).catch(() => { });
            }

            return { status: 201, payload: { success: true, teacher, tempPassword } };
        }

        case "UPDATE_TEACHER": {
            const teacherProfileId = String(body?.teacherProfileId || "").trim();
            const firstName = String(body?.firstName || "").trim();
            const lastName = String(body?.lastName || "").trim();
            const email = body?.email ? String(body.email).trim().toLowerCase() : undefined;
            const phone = String(body?.phone || "").trim();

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
            const skipped: Array<{ email: string; reason: string }> = [];
            const credentials: Array<{ name: string; email: string; password: string }> = [];

            for (const row of rows) {
                const email = String(row?.email || "").trim().toLowerCase();
                const firstName = String(row?.firstName || "").trim();
                const lastName = String(row?.lastName || "").trim();
                if (!email || !firstName || !lastName) {
                    skipped.push({ email: email || "(blank)", reason: "Missing name or email" });
                    continue;
                }
                const exists = await db.user.findUnique({ where: { email }, select: { id: true } });
                if (exists) {
                    skipped.push({ email, reason: "Duplicate email" });
                    continue;
                }
                const pwd = generateStrongStaffPassword();
                const hashedPassword = await bcrypt.hash(pwd, 12);
                await db.$transaction(async (tx) => {
                    const u = await tx.user.create({
                        data: {
                            name: `${firstName} ${lastName}`,
                            email,
                            hashedPassword,
                            encryptedPassword: encryptPassword(pwd),
                            role: "TEACHER",
                            schoolId,
                            mustChangePassword: true,
                        },
                    });
                    await tx.teacherProfile.create({
                        data: {
                            userId: u.id,
                            firstName,
                            lastName,
                            phone: String(row?.phone || ""),
                            gender: row?.gender ? String(row.gender) : null,
                        },
                    });
                });
                createdCount += 1;
                credentials.push({ name: `${firstName} ${lastName}`, email, password: pwd });
                if (school) {
                    void sendTeacherWelcomeEmail({
                        teacherName: `${firstName} ${lastName}`,
                        teacherEmail: email,
                        schoolName: school.name,
                        subdomain: school.subdomain,
                        tempPassword: pwd,
                    }).catch(() => { });
                }
            }
            return { payload: { success: true, createdCount, skipped, credentials } };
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
                    encryptedPassword: encryptPassword(nextPwd),
                    mustChangePassword: true,
                },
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
            await db.user.delete({ where: { id: tp.userId } });
            return { payload: { success: true } };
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
                        data: { teacherId: tp.id, subjectId: sub.id, classId, classArmId: armId },
                    });
                    createdCount += 1;
                }
            }
            return { payload: { success: true, count: createdCount } };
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

            const tp = await db.teacherProfile.findFirst({
                where: { id: teacherProfileId, user: { schoolId } },
                select: { id: true },
            });
            const cls = await db.class.findFirst({ where: { id: classId, schoolId }, select: { id: true } });
            if (!tp || !cls) return { status: 404, payload: { error: "Teacher or class not found" } };

            await db.classTeacher.deleteMany({
                where: { classId, classArmId },
            });
            const created = await db.classTeacher.create({
                data: { teacherId: tp.id, classId, classArmId },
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
            const [parent, student] = await Promise.all([
                db.parentProfile.findFirst({ where: { id: parentProfileId, schoolId }, select: { id: true } }),
                db.studentProfile.findFirst({
                    where: { schoolId, admissionNumber: { equals: admissionNumber, mode: "insensitive" } },
                    select: { id: true, parentId: true },
                }),
            ]);
            if (!parent) return { status: 404, payload: { error: "Parent profile not found" } };
            if (!student) {
                return { status: 404, payload: { error: `No student found with admission "${admissionNumber}".` } };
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
                select: { userId: true },
            });
            if (!parent) return { status: 404, payload: { error: "Parent account not found" } };
            await db.user.delete({ where: { id: parent.userId } });
            return { payload: { success: true } };
        }

        case "CREATE_ADMIN": {
            const name = String(body?.name || "").trim();
            const email = String(body?.email || "").trim().toLowerCase();
            const roleTitle = String(body?.roleTitle || "Campus Administrator").trim();
            const password = String(body?.password || "").trim() || generateStrongStaffPassword();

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
                        encryptedPassword: encryptPassword(password),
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
                        isApproved,
                    },
                });
            });

            if (school) {
                void sendAdminWelcomeEmail({
                    adminName: name,
                    adminEmail: email,
                    schoolName: school.name,
                    subdomain: school.subdomain,
                    onboarderName: ctx.userName,
                    onboarderRole: ctx.role,
                    tempPassword: password,
                }).catch(() => { });
            }

            return { status: 201, payload: { success: true, isApproved, tempPassword: password } };
        }

        case "DELETE_ADMIN": {
            const targetUserId = String(body?.userId || "").trim();
            if (!targetUserId || targetUserId === ctx.userId) {
                return { status: 400, payload: { error: "You cannot remove your own active administrator account." } };
            }
            const target = await db.user.findFirst({
                where: { id: targetUserId, schoolId, role: "ADMIN" },
                select: { id: true },
            });
            if (!target) return { status: 404, payload: { error: "Administrator not found" } };
            await db.user.delete({ where: { id: target.id } });
            return { payload: { success: true } };
        }

        default:
            return null;
    }
}

