import { NextRequest } from "next/server";
import { recordPortalActivity, resolveUniPortClientTelemetry } from "@/lib/activity-tracker";
import {
    ADMIN_ACTION_REQUIRED_SCOPES,
    AdminPermissionScope,
    formatAdminScopeError,
    hasAnyAdminScope,
} from "@/lib/admin-rbac";
import { Prisma, prisma } from "@/lib/db";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { portalJson, portalOptionsResponse } from "@/lib/portal-cors";
import {
    authenticatePortalApiRequest,
    portalAuthErrorResponse,
    VerifiedPortalApiContext,
} from "@/lib/portal-token";
import { handleUsersAdminAction } from "@/lib/portal-admin/users-handlers";
import { handleAcademicsAdminAction } from "@/lib/portal-admin/academics-handlers";
import { handleReportsBillsAdminAction } from "@/lib/portal-admin/reports-bills-handlers";
import { resolveProtectedMediaUrl } from "@/lib/private-asset-urls";

export async function OPTIONS() {
    return portalOptionsResponse();
}

interface IncomingMutation {
    mutationId: string;
    action: string;
    payload: Record<string, any>;
    campusId?: string;
    activeClassId?: string;
    clientCreatedAt?: number;
    clientTempId?: string;
}

type MutationResult = {
    mutationId: string;
    status: "APPLIED" | "ALREADY_APPLIED" | "FAILED";
    error?: string;
    result?: unknown;
};

function replaceTempIdsDeep<T>(value: T, replacements: Map<string, string>): T {
    if (!replacements.size || value === null || value === undefined) return value;
    if (typeof value === "string") {
        return (replacements.get(value) ?? value) as unknown as T;
    }
    if (Array.isArray(value)) {
        return value.map((item) => replaceTempIdsDeep(item, replacements)) as unknown as T;
    }
    if (typeof value === "object") {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(value as Record<string, any>)) {
            out[k] = replaceTempIdsDeep(v, replacements);
        }
        return out as T;
    }
    return value;
}

function extractCanonicalId(data: any): string | undefined {
    if (!data || typeof data !== "object") return undefined;
    return (
        data.id ||
        data.exam?.id ||
        data.question?.id ||
        data.student?.id ||
        data.teacher?.id ||
        data.campus?.id ||
        data.bill?.id ||
        data.announcement?.id ||
        data.category?.id ||
        data.template?.id ||
        data.system?.id ||
        data.submission?.id ||
        (Array.isArray(data.notes) ? data.notes[0]?.id : undefined)
    );
}

async function verifyTeacherSubjectAccess(
    tx: Prisma.TransactionClient,
    userId: string,
    role: string,
    schoolId: string,
    subjectId: string
): Promise<{ teacherId: string | null; subject: { id: string; classId: string; classArmId: string | null } }> {
    const subject = await tx.subject.findFirst({
        where: { id: subjectId, class: { schoolId } },
        select: { id: true, classId: true, classArmId: true },
    });
    if (!subject) {
        throw new Error("Subject not found in active school");
    }

    if (role === "ADMIN" || role === "DIRECTOR") {
        return { teacherId: null, subject };
    }

    const teacher = await tx.teacherProfile.findFirst({
        where: { userId, user: { schoolId } },
        select: { id: true },
    });
    if (!teacher) {
        throw new Error("Teacher profile not found");
    }

    const assigned = await tx.teacherSubject.findFirst({
        where: { teacherId: teacher.id, subjectId },
        select: { id: true },
    });
    if (assigned) {
        return { teacherId: teacher.id, subject };
    }

    const classTeacher = await tx.classTeacher.findFirst({
        where: { teacherId: teacher.id, classId: subject.classId },
        select: { id: true, classArmId: true },
    });
    if (
        classTeacher &&
        (!classTeacher.classArmId ||
            !subject.classArmId ||
            classTeacher.classArmId === subject.classArmId)
    ) {
        return { teacherId: teacher.id, subject };
    }

    throw new Error("Not authorized to edit scores for this subject");
}

async function resolveVerifiedClassTeacher(
    context: VerifiedPortalApiContext,
    schoolId: string,
    requestedActiveClassId?: string
) {
    if (context.user.role === "ADMIN" || context.user.role === "DIRECTOR") {
        return null;
    }
    const { active: ct } = await resolveActiveClassTeacher(
        context.user.id,
        requestedActiveClassId || context.requestedActiveClassId
    );
    if (!ct || ct.class?.schoolId !== schoolId) {
        throw new Error("Active class teacher assignment not found in this school");
    }
    return ct;
}

async function verifyStudentInScope(
    tx: Prisma.TransactionClient,
    schoolId: string,
    studentId: string,
    requiredClassId?: string,
    requiredClassArmId?: string | null
) {
    const student = await tx.studentProfile.findFirst({
        where: { id: studentId, schoolId },
        select: {
            id: true,
            userId: true,
            classId: true,
            classArmId: true,
            admissionNumber: true,
        },
    });
    if (!student) {
        throw new Error("Student not found in this school");
    }
    if (requiredClassId && student.classId !== requiredClassId) {
        throw new Error("Student does not belong to your active class");
    }
    if (
        requiredClassArmId &&
        student.classArmId &&
        student.classArmId !== requiredClassArmId
    ) {
        throw new Error("Student does not belong to your active class arm");
    }
    return student;
}

function normalizeArm(raw: unknown): string | null {
    const clean = typeof raw === "string" ? raw.trim() : "";
    return clean && clean !== "NONE" ? clean : null;
}

function toNullableFloat(v: unknown): number | null {
    if (v === null || v === undefined || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
}

function assertSyncAdminScope(
    context: VerifiedPortalApiContext,
    allowedScopes: AdminPermissionScope[]
) {
    if (context.user.role !== "ADMIN") return;
    if (!hasAnyAdminScope(context.user, allowedScopes)) {
        throw new Error(formatAdminScopeError(allowedScopes));
    }
}

async function applyMutationInTx(
    tx: Prisma.TransactionClient,
    context: VerifiedPortalApiContext,
    schoolId: string,
    item: IncomingMutation
): Promise<unknown> {
    const role = context.user.role;
    const p = item.payload || {};

    switch (item.action) {
        case "SCORE_SAVE": {
            const { studentId, subjectId, termId, sessionId, caScore, examScore } = p;
            if (!studentId || !subjectId || !termId || !sessionId) {
                throw new Error("Missing SCORE_SAVE identifiers");
            }
            await verifyTeacherSubjectAccess(tx, context.user.id, role, schoolId, subjectId);
            await verifyStudentInScope(tx, schoolId, studentId);

            const ca = toNullableFloat(caScore);
            const exam = toNullableFloat(examScore);
            const total = ca === null && exam === null ? null : (ca ?? 0) + (exam ?? 0);

            const saved = await tx.score.upsert({
                where: {
                    studentId_subjectId_termId_sessionId: {
                        studentId,
                        subjectId,
                        termId,
                        sessionId,
                    },
                },
                update: { caScore: ca, examScore: exam, totalScore: total },
                create: {
                    studentId,
                    subjectId,
                    schoolId,
                    termId,
                    sessionId,
                    caScore: ca,
                    examScore: exam,
                    totalScore: total,
                },
            });
            return { id: saved.id, totalScore: saved.totalScore };
        }

        case "SCORE_BULK_SAVE": {
            const { subjectId, termId, sessionId, entries } = p;
            if (!subjectId || !termId || !sessionId || !Array.isArray(entries)) {
                throw new Error("Invalid SCORE_BULK_SAVE payload");
            }
            await verifyTeacherSubjectAccess(tx, context.user.id, role, schoolId, subjectId);
            let count = 0;
            for (const entry of entries) {
                if (!entry?.studentId) continue;
                await verifyStudentInScope(tx, schoolId, entry.studentId);
                const ca = toNullableFloat(entry.caScore);
                const exam = toNullableFloat(entry.examScore);
                const total = ca === null && exam === null ? null : (ca ?? 0) + (exam ?? 0);
                await tx.score.upsert({
                    where: {
                        studentId_subjectId_termId_sessionId: {
                            studentId: entry.studentId,
                            subjectId,
                            termId,
                            sessionId,
                        },
                    },
                    update: { caScore: ca, examScore: exam, totalScore: total },
                    create: {
                        studentId: entry.studentId,
                        subjectId,
                        schoolId,
                        termId,
                        sessionId,
                        caScore: ca,
                        examScore: exam,
                        totalScore: total,
                    },
                });
                count += 1;
            }
            return { savedCount: count };
        }

        case "SCORE_SUBMIT": {
            const { subjectId, classId, classArmId, termId, sessionId } = p;
            if (!subjectId || !classId || !termId || !sessionId) {
                throw new Error("Missing SCORE_SUBMIT fields");
            }
            const access = await verifyTeacherSubjectAccess(
                tx,
                context.user.id,
                role,
                schoolId,
                subjectId
            );
            const teacherId =
                access.teacherId ||
                p.teacherId ||
                (
                    await tx.teacherProfile.findFirst({
                        where: { user: { schoolId } },
                        select: { id: true },
                    })
                )?.id;
            if (!teacherId) throw new Error("Teacher record required to submit scores");

            const armId = normalizeArm(classArmId);
            const existing = await tx.scoreSubmission.findFirst({
                where: {
                    subjectId,
                    classId,
                    classArmId: armId,
                    termId,
                    sessionId,
                    schoolId,
                },
            });
            const row = existing
                ? await tx.scoreSubmission.update({
                    where: { id: existing.id },
                    data: { status: "PENDING", submittedAt: new Date(), teacherId },
                })
                : await tx.scoreSubmission.create({
                    data: {
                        subjectId,
                        classId,
                        classArmId: armId,
                        termId,
                        sessionId,
                        teacherId,
                        schoolId,
                        status: "PENDING",
                    },
                });
            return { id: row.id, status: row.status };
        }

        case "MOCK_SCORE_SAVE": {
            const { studentId, subjectId, mockId, examScore } = p;
            if (!studentId || !subjectId || !mockId) {
                throw new Error("Missing MOCK_SCORE_SAVE identifiers");
            }
            const mock = await tx.mockExam.findFirst({
                where: { id: mockId, schoolId },
                select: { id: true },
            });
            if (!mock) throw new Error("Mock exam not found");
            await verifyTeacherSubjectAccess(tx, context.user.id, role, schoolId, subjectId);
            await verifyStudentInScope(tx, schoolId, studentId);

            const exam = Number(examScore ?? 0);
            const row = await tx.mockScore.upsert({
                where: {
                    studentId_subjectId_mockId: { studentId, subjectId, mockId },
                },
                update: { examScore: exam, totalScore: exam },
                create: { studentId, subjectId, mockId, schoolId, examScore: exam, totalScore: exam },
            });
            return { id: row.id, examScore: row.examScore };
        }

        case "MOCK_SUBMIT": {
            const { mockId, subjectId, classId, classArmId, termId, sessionId } = p;
            if (!mockId || !subjectId || !classId || !termId || !sessionId) {
                throw new Error("Missing MOCK_SUBMIT identifiers");
            }
            const access = await verifyTeacherSubjectAccess(
                tx,
                context.user.id,
                role,
                schoolId,
                subjectId
            );
            const teacherId = access.teacherId || p.teacherId;
            if (!teacherId) throw new Error("Teacher record required");

            const armId = normalizeArm(classArmId);
            const existing = await tx.mockSubmission.findFirst({
                where: {
                    subjectId,
                    classId,
                    classArmId: armId,
                    mockId,
                    schoolId,
                },
            });
            const row = existing
                ? await tx.mockSubmission.update({
                    where: { id: existing.id },
                    data: { status: "PENDING", submittedAt: new Date(), teacherId },
                })
                : await tx.mockSubmission.create({
                    data: {
                        mockId,
                        subjectId,
                        classId,
                        classArmId: armId,
                        termId,
                        sessionId,
                        teacherId,
                        schoolId,
                        status: "PENDING",
                    },
                });
            return { id: row.id, status: row.status };
        }

        case "STUDENT_BIODATA_UPDATE": {
            const ct = await resolveVerifiedClassTeacher(
                context,
                schoolId,
                item.activeClassId
            );
            const student = await verifyStudentInScope(
                tx,
                schoolId,
                p.studentId,
                ct?.classId,
                ct?.classArmId
            );
            const firstName = String(p.firstName || "").trim();
            const lastName = String(p.lastName || "").trim();
            if (!firstName || !lastName) {
                throw new Error("First name and last name are required");
            }
            await tx.user.update({
                where: { id: student.userId },
                data: { name: `${firstName} ${lastName}`.trim() },
            });
            let uploadedPhotoUrl: string | undefined;
            if (typeof p.passportPhoto === "string" && p.passportPhoto.startsWith("data:image/")) {
                const { saveOptimizedPassportAsset } = await import("@/lib/passport-storage");
                const photoRes = await saveOptimizedPassportAsset({
                    input: p.passportPhoto,
                    schoolId,
                    studentFolderKey: student.id,
                });
                if (photoRes.url) {
                    uploadedPhotoUrl = photoRes.url;
                }
            }
            const updated = await tx.studentProfile.update({
                where: { id: student.id },
                data: {
                    firstName,
                    lastName,
                    middleName: p.middleName ? String(p.middleName).trim() : null,
                    gender: String(p.gender || "Male"),
                    dateOfBirth: p.dateOfBirth ? new Date(p.dateOfBirth) : null,
                    parentName: String(p.parentName || "").trim(),
                    parentPhone: String(p.parentPhone || "").trim(),
                    parentEmail: p.parentEmail ? String(p.parentEmail).trim() : null,
                    parentAddress: p.parentAddress ? String(p.parentAddress).trim() : null,
                    address: p.address ? String(p.address).trim() : null,
                    ...(uploadedPhotoUrl ? { passportPhoto: uploadedPhotoUrl } : {}),
                },
                select: { id: true, firstName: true, lastName: true, passportPhoto: true },
            });
            return {
                ...updated,
                passportPhoto: await resolveProtectedMediaUrl(updated.passportPhoto, {
                    schoolId,
                }),
            };
        }

        case "SUBJECT_EXCLUSION_TOGGLE": {
            const { studentId, subjectId, excluded } = p;
            if (!studentId || !subjectId) {
                throw new Error("Missing SUBJECT_EXCLUSION_TOGGLE identifiers");
            }
            const ct = await resolveVerifiedClassTeacher(
                context,
                schoolId,
                item.activeClassId
            );
            await verifyStudentInScope(tx, schoolId, studentId, ct?.classId, ct?.classArmId);
            const subject = await tx.subject.findFirst({
                where: { id: subjectId, class: { schoolId } },
                select: { id: true },
            });
            if (!subject) throw new Error("Subject not found in school");

            if (excluded) {
                const existing = await tx.studentSubjectExclusion.findUnique({
                    where: { studentId_subjectId: { studentId, subjectId } },
                });
                if (!existing) {
                    await tx.studentSubjectExclusion.create({
                        data: { studentId, subjectId, schoolId },
                    });
                }
            } else {
                await tx.studentSubjectExclusion.deleteMany({
                    where: { studentId, subjectId },
                });
            }
            return { studentId, subjectId, excluded: Boolean(excluded) };
        }

        case "REPORT_DAYS_OPENED": {
            const { classId, classArmId, termId, sessionId, daysOpened } = p;
            const ct = await resolveVerifiedClassTeacher(
                context,
                schoolId,
                item.activeClassId
            );
            const targetClassId = classId || ct?.classId;
            if (!targetClassId || !termId || !sessionId) {
                throw new Error("Missing class/term/session for REPORT_DAYS_OPENED");
            }
            if (ct && ct.classId !== targetClassId) {
                throw new Error("Cannot update days opened for another class");
            }
            const armId = normalizeArm(
                classArmId !== undefined ? classArmId : ct?.classArmId
            );
            const parsedDays = Math.max(0, Number(daysOpened ?? 0));

            const existing = await tx.reportSheetSession.findFirst({
                where: {
                    classId: targetClassId,
                    classArmId: armId,
                    termId,
                    sessionId,
                    schoolId,
                },
            });
            const row = existing
                ? await tx.reportSheetSession.update({
                    where: { id: existing.id },
                    data: { daysOpened: parsedDays },
                })
                : await tx.reportSheetSession.create({
                    data: {
                        classId: targetClassId,
                        classArmId: armId,
                        termId,
                        sessionId,
                        schoolId,
                        daysOpened: parsedDays,
                    },
                });
            return { id: row.id, daysOpened: row.daysOpened };
        }

        case "STUDENT_REPORT_DATA_UPSERT": {
            const { studentId, termId, sessionId, data } = p;
            if (!studentId || !termId || !sessionId || !data) {
                throw new Error("Missing STUDENT_REPORT_DATA_UPSERT payload");
            }
            const ct = await resolveVerifiedClassTeacher(
                context,
                schoolId,
                item.activeClassId
            );
            await verifyStudentInScope(tx, schoolId, studentId, ct?.classId, ct?.classArmId);

            const fields = {
                daysPresent:
                    data.daysPresent === null || data.daysPresent === undefined
                        ? null
                        : Number(data.daysPresent),
                psyNeatness: data.psyNeatness ?? null,
                psyPoliteness: data.psyPoliteness ?? null,
                psyPunctuality: data.psyPunctuality ?? null,
                psyCreativity: data.psyCreativity ?? null,
                psySports: data.psySports ?? null,
                psyHandwriting: data.psyHandwriting ?? null,
                psyVerbalFluency: data.psyVerbalFluency ?? null,
                affAttentiveness: data.affAttentiveness ?? null,
                affHonesty: data.affHonesty ?? null,
                affCooperation: data.affCooperation ?? null,
                affPerseverance: data.affPerseverance ?? null,
                clubs: Array.isArray(data.clubs) ? data.clubs : [],
                prefectRoles: Array.isArray(data.prefectRoles) ? data.prefectRoles : [],
                classPosition: data.classPosition ?? null,
                teacherComment: data.teacherComment ?? null,
            };

            const saved = await tx.studentReportData.upsert({
                where: {
                    studentId_termId_sessionId: { studentId, termId, sessionId },
                },
                update: fields,
                create: {
                    studentId,
                    termId,
                    sessionId,
                    schoolId,
                    ...fields,
                },
            });
            return { id: saved.id };
        }

        case "CUSTOM_LOOKUP_ADD": {
            if (!["TEACHER", "ADMIN", "DIRECTOR"].includes(role)) {
                throw new Error("Forbidden");
            }
            const kind = String(p.kind || "").toUpperCase();
            const cleanName = String(p.name || "").trim();
            if (!cleanName) throw new Error("Lookup name cannot be empty");

            const modelName =
                kind === "CLUB"
                    ? "schoolClub"
                    : kind === "PREFECT"
                        ? "prefectPosition"
                        : kind === "CLASS_POSITION"
                            ? "classPositionTitle"
                            : null;
            if (!modelName) throw new Error("Unsupported lookup kind");

            const existing = await (tx as any)[modelName].findFirst({
                where: { name: cleanName, schoolId },
            });
            if (existing) return existing;

            return (tx as any)[modelName].create({
                data: { name: cleanName, schoolId, isDefault: false },
            });
        }

        case "TERMLY_REPORT_SUBMIT": {
            const { classId, classArmId, termId, sessionId, action } = p;
            const ct = await resolveVerifiedClassTeacher(
                context,
                schoolId,
                item.activeClassId
            );
            const targetClassId = classId || ct?.classId;
            if (!targetClassId || !termId || !sessionId) {
                throw new Error("Missing class/term/session for TERMLY_REPORT_SUBMIT");
            }
            if (ct && ct.classId !== targetClassId) {
                throw new Error("Unauthorized class for termly submission");
            }
            const armId = normalizeArm(
                classArmId !== undefined ? classArmId : ct?.classArmId
            );
            const status = action === "SUBMIT" ? "SUBMITTED" : "DRAFT";

            const existing = await tx.termlyReportSubmission.findFirst({
                where: {
                    classId: targetClassId,
                    classArmId: armId,
                    termId,
                    sessionId,
                    schoolId,
                },
            });
            const row = existing
                ? await tx.termlyReportSubmission.update({
                    where: { id: existing.id },
                    data: { status },
                })
                : await tx.termlyReportSubmission.create({
                    data: {
                        classId: targetClassId,
                        classArmId: armId,
                        termId,
                        sessionId,
                        schoolId,
                        status,
                    },
                });
            return { id: row.id, status: row.status };
        }

        case "SCORE_SUBMISSION_STATUS": {
            if (role !== "ADMIN" && role !== "DIRECTOR") {
                throw new Error("Admin or Director privilege required");
            }
            assertSyncAdminScope(context, ["ACADEMICS_EXAMS"]);
            const { submissionId, status, isMock } = p;
            if (!submissionId || !["APPROVED", "REJECTED", "PENDING", "DRAFT"].includes(status)) {
                throw new Error("Invalid score submission update");
            }
            // Web Portal re-opens submissions using "DRAFT" so teachers can edit & resubmit;
            // map legacy "REJECTED" requests to "DRAFT" for cross-platform consistency.
            const normalizedStatus = status === "REJECTED" ? "DRAFT" : status;

            if (isMock) {
                const existing = await tx.mockSubmission.findFirst({
                    where: { id: submissionId, schoolId },
                    select: { id: true },
                });
                if (!existing) throw new Error("Mock score submission not found");

                const updated = await tx.mockSubmission.update({
                    where: { id: existing.id },
                    data: { status: normalizedStatus },
                });
                return { id: updated.id, status: updated.status, isMock: true };
            }

            const existing = await tx.scoreSubmission.findFirst({
                where: { id: submissionId, schoolId },
                select: { id: true },
            });
            if (!existing) throw new Error("Score submission not found");

            const updated = await tx.scoreSubmission.update({
                where: { id: existing.id },
                data: { status: normalizedStatus },
            });
            return { id: updated.id, status: updated.status };
        }

        case "SCORE_SUBMISSION_BULK_STATUS": {
            if (role !== "ADMIN" && role !== "DIRECTOR") {
                throw new Error("Admin or Director privilege required");
            }
            assertSyncAdminScope(context, ["ACADEMICS_EXAMS"]);
            const rawItems: any[] = Array.isArray(p.items) ? p.items : [];
            const rawStatus = String(p.status || "APPROVED").toUpperCase();
            const normalizedStatus = rawStatus === "REJECTED" ? "DRAFT" : rawStatus;
            if (!["APPROVED", "PENDING", "DRAFT"].includes(normalizedStatus)) {
                throw new Error("Invalid bulk score submission status");
            }
            let updatedCount = 0;
            for (const entry of rawItems) {
                const subId = String(entry?.id || "").trim();
                if (!subId) continue;
                if (entry?.isMock) {
                    const ex = await tx.mockSubmission.findFirst({
                        where: { id: subId, schoolId },
                        select: { id: true },
                    });
                    if (ex) {
                        await tx.mockSubmission.update({
                            where: { id: ex.id },
                            data: { status: normalizedStatus },
                        });
                        updatedCount += 1;
                    }
                } else {
                    const ex = await tx.scoreSubmission.findFirst({
                        where: { id: subId, schoolId },
                        select: { id: true },
                    });
                    if (ex) {
                        await tx.scoreSubmission.update({
                            where: { id: ex.id },
                            data: { status: normalizedStatus },
                        });
                        updatedCount += 1;
                    }
                }
            }
            return { updatedCount, status: normalizedStatus };
        }

        case "REPORT_BULK_PUBLISH_TOGGLE": {
            if (role !== "ADMIN" && role !== "DIRECTOR") {
                throw new Error("Admin or Director privilege required");
            }
            assertSyncAdminScope(context, ["ACADEMICS_EXAMS"]);
            const studentIds: string[] = Array.isArray(p.studentIds) ? p.studentIds : [];
            const { termId, sessionId, isPublished } = p;
            if (!termId || !sessionId || typeof isPublished !== "boolean") {
                throw new Error("Missing REPORT_BULK_PUBLISH_TOGGLE parameters");
            }
            let updatedCount = 0;
            for (const studentId of studentIds) {
                await verifyStudentInScope(tx, schoolId, studentId);
                await tx.studentReportStatus.upsert({
                    where: { studentId_termId_sessionId: { studentId, termId, sessionId } },
                    update: { isPublished },
                    create: { studentId, schoolId, termId, sessionId, isPublished },
                });
                updatedCount += 1;
            }
            return { updatedCount, isPublished };
        }

        case "TERMLY_REPORT_STATUS": {
            if (role !== "ADMIN" && role !== "DIRECTOR") {
                throw new Error("Admin or Director privilege required");
            }
            assertSyncAdminScope(context, ["ACADEMICS_EXAMS"]);
            const { submissionId, status } = p;
            if (
                !submissionId ||
                !["DRAFT", "SUBMITTED", "APPROVED", "PUBLISHED"].includes(status)
            ) {
                throw new Error("Invalid termly report status");
            }
            const submission = await tx.termlyReportSubmission.findFirst({
                where: { id: submissionId, schoolId },
            });
            if (!submission) throw new Error("Termly submission not found");

            const updated = await tx.termlyReportSubmission.update({
                where: { id: submission.id },
                data: { status },
            });

            if (status === "PUBLISHED" || status === "APPROVED") {
                const students = await tx.studentProfile.findMany({
                    where: {
                        schoolId,
                        classId: submission.classId,
                        ...(submission.classArmId
                            ? { classArmId: submission.classArmId }
                            : {}),
                        status: "ACTIVE",
                    },
                    select: { id: true },
                });
                const isPublished = status === "PUBLISHED";
                for (const st of students) {
                    await tx.studentReportStatus.upsert({
                        where: {
                            studentId_termId_sessionId: {
                                studentId: st.id,
                                termId: submission.termId,
                                sessionId: submission.sessionId,
                            },
                        },
                        update: { isPublished },
                        create: {
                            studentId: st.id,
                            schoolId,
                            termId: submission.termId,
                            sessionId: submission.sessionId,
                            isPublished,
                        },
                    });
                }
            }
            return { id: updated.id, status: updated.status };
        }

        case "REPORT_PUBLISH_TOGGLE": {
            if (role !== "ADMIN" && role !== "DIRECTOR") {
                throw new Error("Admin or Director privilege required");
            }
            assertSyncAdminScope(context, ["ACADEMICS_EXAMS"]);
            const { studentId, termId, sessionId, isPublished, principalComment, teacherComment } = p;
            if (!studentId || !termId || !sessionId) {
                throw new Error("Missing REPORT_PUBLISH_TOGGLE identifiers");
            }
            await verifyStudentInScope(tx, schoolId, studentId);

            const updateData: Record<string, any> = {};
            if (typeof isPublished === "boolean") updateData.isPublished = isPublished;
            if (principalComment !== undefined) updateData.principalComment = principalComment;
            if (teacherComment !== undefined) updateData.teacherComment = teacherComment;

            const saved = await tx.studentReportStatus.upsert({
                where: { studentId_termId_sessionId: { studentId, termId, sessionId } },
                update: updateData,
                create: {
                    studentId,
                    schoolId,
                    termId,
                    sessionId,
                    isPublished: Boolean(isPublished),
                    principalComment: principalComment ?? null,
                    teacherComment: teacherComment ?? null,
                },
            });
            return { id: saved.id, isPublished: saved.isPublished };
        }

        case "BILL_UPSERT": {
            if (role !== "ADMIN" && role !== "DIRECTOR") {
                throw new Error("Admin or Director privilege required");
            }
            assertSyncAdminScope(context, ["FINANCE_BILLS"]);
            const { billId, title, description, classId, classArmId, termId, sessionId, status, items } =
                p;
            const cleanTitle = String(title || "").trim();
            if (!cleanTitle) throw new Error("Bill title is required");

            if (billId) {
                const existing = await tx.schoolBill.findFirst({
                    where: { id: billId, schoolId },
                });
                if (!existing) throw new Error("Bill not found");

                const nextStatus =
                    status === "PUBLISHED" || status === "DRAFT"
                        ? status
                        : existing.status;

                await tx.schoolBill.update({
                    where: { id: billId },
                    data: {
                        title: cleanTitle,
                        description: description ? String(description).trim() : null,
                        status: nextStatus,
                    },
                });
                if (Array.isArray(items)) {
                    await tx.billItem.deleteMany({ where: { billId } });
                    if (items.length > 0) {
                        await tx.billItem.createMany({
                            data: items.map((it: any) => ({
                                billId,
                                schoolId,
                                name: String(it.name || "").trim(),
                                amount: Number(it.amount || 0),
                            })),
                        });
                    }
                }
                return { id: billId, status: nextStatus };
            }

            if (!classId || !termId || !sessionId) {
                throw new Error("classId, termId, and sessionId are required for new bills");
            }
            const bill = await tx.schoolBill.create({
                data: {
                    title: cleanTitle,
                    description: description ? String(description).trim() : null,
                    classId,
                    classArmId: normalizeArm(classArmId),
                    termId,
                    sessionId,
                    schoolId,
                    status: status === "PUBLISHED" ? "PUBLISHED" : "DRAFT",
                    items: Array.isArray(items) && items.length > 0
                        ? {
                            create: items.map((it: any) => ({
                                schoolId,
                                name: String(it.name || "").trim(),
                                amount: Number(it.amount || 0),
                            })),
                        }
                        : undefined,
                },
            });
            return { id: bill.id, status: bill.status };
        }

        case "STUDENT_ADMIN_UPDATE": {
            if (role !== "ADMIN" && role !== "DIRECTOR") {
                throw new Error("Admin or Director privilege required");
            }
            assertSyncAdminScope(context, ["USERS_MANAGE"]);
            const student = await verifyStudentInScope(tx, schoolId, p.studentId);
            const firstName = String(p.firstName || "").trim();
            const lastName = String(p.lastName || "").trim();
            if (!firstName || !lastName || !p.classId) {
                throw new Error("First name, last name, and class are required");
            }
            const rawStatus = String(p.status || "ACTIVE").trim().toUpperCase();
            const nextStatus =
                rawStatus === "SUSPENDED"
                    ? "INACTIVE"
                    : ["ACTIVE", "INACTIVE", "GRADUATED", "EXPELLED"].includes(rawStatus)
                        ? rawStatus
                        : "ACTIVE";

            let uploadedPhotoUrl: string | undefined;
            if (typeof p.passportPhoto === "string" && p.passportPhoto.startsWith("data:image/")) {
                const { saveOptimizedPassportAsset } = await import("@/lib/passport-storage");
                const photoRes = await saveOptimizedPassportAsset({
                    input: p.passportPhoto,
                    schoolId,
                    studentFolderKey: student.id,
                });
                if (photoRes.url) {
                    uploadedPhotoUrl = photoRes.url;
                }
            }

            await tx.user.update({
                where: { id: student.userId },
                data: { name: `${firstName} ${lastName}`.trim() },
            });
            const dobDate = p.dateOfBirth ? new Date(p.dateOfBirth) : null;
            const enrollDate = p.enrollmentDate ? new Date(p.enrollmentDate) : undefined;
            const updated = await tx.studentProfile.update({
                where: { id: student.id },
                data: {
                    firstName,
                    lastName,
                    middleName: p.middleName ? String(p.middleName).trim() : null,
                    gender: String(p.gender || "Male"),
                    status: nextStatus,
                    dateOfBirth: dobDate && !Number.isNaN(dobDate.getTime()) ? dobDate : null,
                    ...(enrollDate && !Number.isNaN(enrollDate.getTime())
                        ? { enrollmentDate: enrollDate }
                        : {}),
                    classId: p.classId,
                    classArmId: normalizeArm(p.classArmId),
                    parentName: String(p.parentName || "").trim(),
                    parentPhone: String(p.parentPhone || "").trim(),
                    parentEmail: p.parentEmail ? String(p.parentEmail).trim() : null,
                    parentAddress: p.parentAddress ? String(p.parentAddress).trim() : null,
                    address: p.address ? String(p.address).trim() : null,
                    ...(uploadedPhotoUrl ? { passportPhoto: uploadedPhotoUrl } : {}),
                },
                select: { id: true, firstName: true, lastName: true, status: true },
            });
            return updated;
        }

        case "GRADING_SETTINGS_SAVE": {
            if (role !== "ADMIN" && role !== "DIRECTOR") {
                throw new Error("Admin or Director privilege required");
            }
            assertSyncAdminScope(context, ["ACADEMICS_EXAMS"]);
            const data: Record<string, any> = {};
            if (typeof p.showRanking === "boolean") data.showRanking = p.showRanking;
            if (typeof p.autoPublish === "boolean") data.autoPublish = p.autoPublish;
            if (typeof p.principalComments === "boolean") {
                data.principalComments = p.principalComments;
            }
            if (p.gradingSystemId !== undefined) data.gradingSystemId = p.gradingSystemId || null;
            if (p.reportSchoolName !== undefined) data.reportSchoolName = p.reportSchoolName || null;
            if (p.slogan !== undefined) data.slogan = p.slogan || null;
            if (p.address !== undefined) data.address = p.address || null;
            if (p.telephone !== undefined) data.telephone = p.telephone || null;
            if (p.email !== undefined) data.email = p.email || null;
            if (p.nextTermDate !== undefined) data.nextTermDate = p.nextTermDate || null;
            if (p.promotionThreshold !== undefined) {
                data.promotionThreshold = Number(p.promotionThreshold ?? 40);
            }

            const saved = await tx.reportSettings.upsert({
                where: { schoolId },
                update: data,
                create: { schoolId, ...data },
            });
            return { id: saved.id };
        }

        default:
            throw new Error(`Unsupported offline mutation action: ${item.action}`);
    }
}

const TX_ACTIONS = new Set([
    "SCORE_SAVE",
    "SCORE_BULK_SAVE",
    "SCORE_SUBMIT",
    "MOCK_SCORE_SAVE",
    "MOCK_SUBMIT",
    "STUDENT_BIODATA_UPDATE",
    "SUBJECT_EXCLUSION_TOGGLE",
    "REPORT_DAYS_OPENED",
    "STUDENT_REPORT_DATA_UPSERT",
    "CUSTOM_LOOKUP_ADD",
    "TERMLY_REPORT_SUBMIT",
    "SCORE_SUBMISSION_STATUS",
    "SCORE_SUBMISSION_BULK_STATUS",
    "TERMLY_REPORT_STATUS",
    "REPORT_PUBLISH_TOGGLE",
    "REPORT_BULK_PUBLISH_TOGGLE",
    "BILL_UPSERT",
    "STUDENT_ADMIN_UPDATE",
    "GRADING_SETTINGS_SAVE",
]);

function buildInternalHeaders(
    sourceHeaders: Headers,
    campusId?: string | null,
    activeClassId?: string | null
): Headers {
    const h = new Headers();
    const authHeader = sourceHeaders.get("authorization");
    if (authHeader) h.set("authorization", authHeader);
    h.set("content-type", "application/json");
    if (campusId) h.set("x-portal-campus-id", campusId);
    if (activeClassId) h.set("x-active-class-id", activeClassId);
    return h;
}

async function unwrapRouteResponse(res: Response): Promise<any> {
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
        throw new Error(json?.error || json?.message || `Sync failed (HTTP ${res.status})`);
    }
    return json;
}

async function executeExtendedMutation(
    baseUrl: string,
    sourceHeaders: Headers,
    context: VerifiedPortalApiContext,
    schoolId: string | null,
    item: IncomingMutation
): Promise<unknown> {
    const role = context.user.role;
    const action = item.action.toUpperCase();
    const p = item.payload || {};
    const headers = buildInternalHeaders(sourceHeaders, item.campusId || schoolId, item.activeClassId);

    const makeReq = (method: string, bodyObj?: any, urlOverride?: string) =>
        new Request(urlOverride || baseUrl, {
            method,
            headers,
            ...(bodyObj !== undefined ? { body: JSON.stringify(bodyObj) } : {}),
        });

    const makeNextReq = (method: string, bodyObj?: any, urlOverride?: string) =>
        new NextRequest(urlOverride || baseUrl, {
            method,
            headers,
            ...(bodyObj !== undefined ? { body: JSON.stringify(bodyObj) } : {}),
        });

    // 1. Notifications & Parent Messages & Profile
    if (action === "NOTIFICATION_MARK_READ" || action === "NOTIFICATION_MARK_ALL_READ") {
        const mod = await import("../notifications/route");
        return unwrapRouteResponse(
            await mod.POST(makeReq("POST", action === "NOTIFICATION_MARK_ALL_READ" ? { markAll: true } : p))
        );
    }
    if (action === "PARENT_MESSAGE_READ") {
        const mod = await import("../parent/messages/read/route");
        return unwrapRouteResponse(await mod.POST(makeReq("POST", p)));
    }
    if (action === "PROFILE_NAME_UPDATE") {
        const mod = await import("../profile/route");
        const safeProfilePayload = {
            name: p.name,
            ...(p.roleTitle !== undefined ? { roleTitle: p.roleTitle } : {}),
        };
        return unwrapRouteResponse(await mod.PATCH(makeReq("PATCH", safeProfilePayload)));
    }

    // 2. CBT Assessment Hub actions
    if (action.startsWith("CBT_")) {
        if (!["DIRECTOR", "ADMIN", "TEACHER"].includes(role)) {
            throw new Error("Unauthorized for CBT assessment mutation");
        }
        const subAction = action === "CBT_ACTION" ? String(p.action || "").toUpperCase() : action.replace(/^CBT_/, "");
        const mod = await import("../cbt/actions/route");
        return unwrapRouteResponse(
            await mod.POST(
                makeReq("POST", {
                    ...p,
                    action: subAction,
                    campusId: item.campusId || p.campusId || schoolId,
                })
            )
        );
    }

    // 3. E-Notes & Lesson Note Studio
    if (action.startsWith("LESSON_NOTE_")) {
        if (!["DIRECTOR", "ADMIN", "TEACHER"].includes(role)) {
            throw new Error("Unauthorized for Lesson Note mutation");
        }
        const actionMap: Record<string, string> = {
            LESSON_NOTE_SAVE: "SAVE_DRAFT",
            LESSON_NOTE_SUBMIT: "SUBMIT_NOTE",
            LESSON_NOTE_DUPLICATE: "DUPLICATE_NOTE",
            LESSON_NOTE_REVIEW: "REVIEW_NOTE",
            LESSON_NOTE_BATCH_APPROVE: "BATCH_APPROVE",
            LESSON_NOTE_PUSH_ENOTES: "PUSH_TO_ENOTES",
            LESSON_NOTE_SETTINGS_UPDATE: "SAVE_SETTINGS",
            LESSON_NOTE_DEPARTMENT_SAVE: "SAVE_DEPARTMENT",
            LESSON_NOTE_DEPARTMENT_DELETE: "DELETE_DEPARTMENT",
            LESSON_NOTE_TEMPLATE_SAVE: "SAVE_TEMPLATE",
            LESSON_NOTE_TEMPLATE_DELETE: "DELETE_TEMPLATE",
        };
        const subAction = actionMap[action] || action.replace(/^LESSON_NOTE_/, "");
        const mod = await import("../lesson-notes/route");
        return unwrapRouteResponse(
            await mod.POST(
                makeReq("POST", {
                    ...p,
                    action: subAction,
                    campusId: item.campusId || p.campusId || schoolId,
                })
            )
        );
    }

    // 3b. Curriculum & Scheme of Work Hub mutations (offline queue replay)
    if (action.startsWith("CURRICULUM_")) {
        if (!["DIRECTOR", "ADMIN", "TEACHER"].includes(role)) {
            throw new Error("Unauthorized for Curriculum Hub mutation");
        }
        const subAction =
            action === "CURRICULUM_ACTION"
                ? String(p.action || "").toUpperCase()
                : action.replace(/^CURRICULUM_/, "");
        const mod = await import("../curriculum/route");
        return unwrapRouteResponse(
            await mod.POST(
                makeReq("POST", {
                    ...p,
                    action: subAction,
                    campusId: item.campusId || p.campusId || schoolId,
                })
            )
        );
    }

    if (action === "ENOTE_CREATE") {
        if (!["DIRECTOR", "ADMIN", "TEACHER"].includes(role)) {
            throw new Error("Unauthorized to upload E-Notes");
        }
        const mod = await import("../../enotes/route");
        return unwrapRouteResponse(
            await mod.POST(
                makeNextReq("POST", {
                    ...p,
                    campusId: item.campusId || p.campusId || schoolId,
                })
            )
        );
    }
    if (action === "ENOTE_DELETE") {
        if (!["DIRECTOR", "ADMIN", "TEACHER"].includes(role)) {
            throw new Error("Unauthorized to delete E-Notes");
        }
        const noteId = String(p.noteId || p.id || "").trim();
        if (!noteId) throw new Error("Missing noteId for ENOTE_DELETE");
        const mod = await import("../../enotes/[noteId]/route");
        return unwrapRouteResponse(
            await mod.DELETE(makeNextReq("DELETE"), {
                params: Promise.resolve({ noteId }),
            })
        );
    }

    // 4. School Settings
    if (action === "SCHOOL_SETTINGS_UPDATE") {
        if (role !== "ADMIN" && role !== "DIRECTOR") {
            throw new Error("Admin or Director privilege required");
        }
        const mod = await import("../admin/school/route");
        return unwrapRouteResponse(
            await mod.PATCH(
                makeReq("PATCH", {
                    ...p,
                    campusId: item.campusId || p.campusId || schoolId,
                })
            )
        );
    }

    // 5. Grading Systems CRUD
    if (action === "GRADING_SYSTEM_CREATE") {
        if (role !== "ADMIN" && role !== "DIRECTOR") {
            throw new Error("Admin or Director privilege required");
        }
        const mod = await import("../../admin/reports/grading-systems/route");
        return unwrapRouteResponse(await mod.POST(makeNextReq("POST", p)));
    }
    if (
        action === "GRADING_SYSTEM_UPDATE" ||
        action === "GRADING_SYSTEM_SET_DEFAULT" ||
        action === "GRADING_SYSTEM_DELETE"
    ) {
        if (role !== "ADMIN" && role !== "DIRECTOR") {
            throw new Error("Admin or Director privilege required");
        }
        const sysId = String(p.gradingSystemId || p.id || "").trim();
        if (!sysId) throw new Error("Missing grading system id");
        const mod = await import("../../admin/reports/grading-systems/[id]/route");
        const ctxParams = { params: Promise.resolve({ id: sysId }) };
        if (action === "GRADING_SYSTEM_UPDATE") {
            return unwrapRouteResponse(await mod.PUT(makeNextReq("PUT", p), ctxParams));
        }
        if (action === "GRADING_SYSTEM_SET_DEFAULT") {
            return unwrapRouteResponse(await mod.PATCH(makeNextReq("PATCH", p), ctxParams));
        }
        return unwrapRouteResponse(await mod.DELETE(makeNextReq("DELETE"), ctxParams));
    }

    // 6. Director Actions
    if (action === "DIRECTOR_CAMPUS_CREATE") {
        if (role !== "DIRECTOR") throw new Error("Director privilege required");
        const mod = await import("../director/campuses/route");
        return unwrapRouteResponse(await mod.POST(makeReq("POST", p)));
    }
    if (action === "DIRECTOR_CAMPUS_TOGGLE" || action === "DIRECTOR_ADMIN_DECISION") {
        if (role !== "DIRECTOR") throw new Error("Director privilege required");
        const mod = await import("../director/campuses/route");
        const patchBody =
            action === "DIRECTOR_CAMPUS_TOGGLE"
                ? { ...p, action: "TOGGLE_CAMPUS_STATUS" }
                : p;
        return unwrapRouteResponse(await mod.PATCH(makeReq("PATCH", patchBody)));
    }
    if (action.startsWith("DIRECTOR_")) {
        if (role !== "DIRECTOR") throw new Error("Director privilege required");
        const rawDirAction = action.replace(/^DIRECTOR_/, "");
        const dirAction =
            rawDirAction === "ANNOUNCEMENT_CREATE"
                ? "SEND_ANNOUNCEMENT"
                : rawDirAction === "ANNOUNCEMENT_DELETE"
                    ? "DELETE_ANNOUNCEMENT"
                    : rawDirAction;
        const mod = await import("../director/actions/route");
        return unwrapRouteResponse(
            await mod.POST(makeReq("POST", { ...p, action: dirAction }))
        );
    }

    // 7. Full Admin Actions Suite (Students, Teachers, Parents, Admins, Academics, Comments, Bills batches, Announcements)
    if (role === "ADMIN" || role === "DIRECTOR") {
        if (!schoolId) {
            throw new Error("No active campus schoolId bound for admin action");
        }
        const adminAction =
            action === "ADMIN_ACTION" ? String(p.action || p.adminAction || "").toUpperCase() : action;
        const requiredAdminScopes = ADMIN_ACTION_REQUIRED_SCOPES[adminAction];
        if (requiredAdminScopes) {
            assertSyncAdminScope(context, requiredAdminScopes);
        }
        const adminCtx = {
            schoolId,
            userId: context.user.id,
            userName: context.user.name,
            role,
            actorPermissions: context.user.adminPermissions,
        };
        const outcome =
            (await handleUsersAdminAction(adminAction, { campusId: schoolId, ...p }, adminCtx)) ??
            (await handleAcademicsAdminAction(adminAction, { campusId: schoolId, ...p }, adminCtx)) ??
            (await handleReportsBillsAdminAction(adminAction, { campusId: schoolId, ...p }, adminCtx));

        if (outcome) {
            if ((outcome.status ?? 200) >= 400) {
                throw new Error(outcome.payload?.error || `Admin action failed (${adminAction})`);
            }
            return outcome.payload;
        }
    }

    throw new Error(`Unsupported offline mutation action: ${item.action}`);
}

/**
 * POST /api/portal/sync
 * Executes FIFO queued offline mutations from SchMgt UniPort atomically with
 * strict PortalSyncReceipt idempotency & Temp-ID dependency resolution across batches.
 */
export async function POST(req: Request) {
    try {
        const body = await req.json();
        const mutations: IncomingMutation[] = Array.isArray(body?.mutations)
            ? body.mutations
            : [];

        if (mutations.length === 0) {
            return portalJson({ results: [] });
        }

        const headerAuth = await authenticatePortalApiRequest(
            req,
            ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT", "PARENT"],
            body?.campusId || mutations[0]?.campusId
        );
        if (!headerAuth.ok) {
            return portalAuthErrorResponse(headerAuth, req);
        }

        // Seed Temp-ID resolution map from recent PortalSyncReceipts for multi-batch continuity
        const batchTempIdMap = new Map<string, string>();
        try {
            const recentReceipts = await prisma.portalSyncReceipt.findMany({
                where: { userId: headerAuth.context.user.id },
                orderBy: { createdAt: "desc" },
                take: 60,
                select: { resultJson: true },
            });
            for (const rec of recentReceipts) {
                if (!rec.resultJson) continue;
                try {
                    const parsed = JSON.parse(rec.resultJson);
                    if (parsed?.__clientTempId && parsed?.id) {
                        batchTempIdMap.set(String(parsed.__clientTempId), String(parsed.id));
                    }
                } catch {
                    // Ignore malformed receipt JSON
                }
            }
        } catch {
            // Non-blocking
        }

        const results: MutationResult[] = [];

        for (const rawItem of mutations) {
            const mutationId = String(rawItem?.mutationId || "").trim();
            const action = String(rawItem?.action || "").trim();
            if (!mutationId || !action) {
                results.push({
                    mutationId: mutationId || "unknown",
                    status: "FAILED",
                    error: "Missing mutationId or action",
                });
                continue;
            }

            const resolvedPayload =
                batchTempIdMap.size > 0
                    ? replaceTempIdsDeep(rawItem.payload || {}, batchTempIdMap)
                    : rawItem.payload || {};
            const item: IncomingMutation = {
                ...rawItem,
                payload: resolvedPayload,
            };

            let itemContext = headerAuth.context;
            let effectiveSchoolId = headerAuth.context.activeSchoolId;
            if (item.campusId && item.campusId !== effectiveSchoolId) {
                const reAuth = await authenticatePortalApiRequest(
                    req,
                    ["DIRECTOR", "ADMIN", "TEACHER", "STUDENT", "PARENT"],
                    item.campusId
                );
                if (!reAuth.ok) {
                    results.push({
                        mutationId,
                        status: "FAILED",
                        error: reAuth.error,
                    });
                    continue;
                }
                itemContext = reAuth.context;
                effectiveSchoolId = reAuth.context.activeSchoolId;
            }

            const receiptSchoolId =
                effectiveSchoolId ||
                itemContext.user.schoolId ||
                itemContext.user.groupId ||
                "global";

            try {
                if (TX_ACTIONS.has(action.toUpperCase())) {
                    if (!effectiveSchoolId) {
                        throw new Error("No active campus schoolId bound for mutation");
                    }
                    const outcome = await prisma.$transaction(async (tx) => {
                        const existingReceipt = await tx.portalSyncReceipt.findUnique({
                            where: { mutationId },
                        });
                        if (existingReceipt) {
                            return {
                                status: "ALREADY_APPLIED" as const,
                                result: existingReceipt.resultJson
                                    ? JSON.parse(existingReceipt.resultJson)
                                    : null,
                            };
                        }

                        const rawResult = await applyMutationInTx(
                            tx,
                            itemContext,
                            effectiveSchoolId!,
                            item
                        );
                        const canonicalId = extractCanonicalId(rawResult);
                        const resultWithTemp =
                            item.clientTempId && canonicalId
                                ? {
                                    ...(typeof rawResult === "object" && rawResult !== null
                                        ? rawResult
                                        : {}),
                                    id: canonicalId,
                                    __clientTempId: item.clientTempId,
                                }
                                : rawResult;

                        await tx.portalSyncReceipt.create({
                            data: {
                                mutationId,
                                userId: itemContext.user.id,
                                schoolId: receiptSchoolId,
                                action,
                                status: "APPLIED",
                                resultJson:
                                    resultWithTemp === undefined
                                        ? null
                                        : JSON.stringify(resultWithTemp),
                            },
                        });

                        return {
                            status: "APPLIED" as const,
                            result: resultWithTemp,
                            canonicalId,
                        };
                    });

                    if (item.clientTempId && outcome.canonicalId) {
                        batchTempIdMap.set(item.clientTempId, outcome.canonicalId);
                    }

                    results.push({
                        mutationId,
                        status: outcome.status,
                        result: outcome.result,
                    });
                } else {
                    const existingReceipt = await prisma.portalSyncReceipt.findUnique({
                        where: { mutationId },
                    });
                    if (existingReceipt) {
                        const parsed = existingReceipt.resultJson
                            ? JSON.parse(existingReceipt.resultJson)
                            : null;
                        if (parsed?.__clientTempId && parsed?.id) {
                            batchTempIdMap.set(String(parsed.__clientTempId), String(parsed.id));
                        }
                        results.push({
                            mutationId,
                            status: "ALREADY_APPLIED",
                            result: parsed,
                        });
                        continue;
                    }

                    const rawResult = await executeExtendedMutation(
                        req.url,
                        req.headers,
                        itemContext,
                        effectiveSchoolId,
                        item
                    );
                    const canonicalId = extractCanonicalId(rawResult);
                    if (item.clientTempId && canonicalId) {
                        batchTempIdMap.set(item.clientTempId, canonicalId);
                    }

                    const resultWithTemp =
                        item.clientTempId && canonicalId
                            ? {
                                ...(typeof rawResult === "object" && rawResult !== null
                                    ? rawResult
                                    : {}),
                                id: canonicalId,
                                __clientTempId: item.clientTempId,
                            }
                            : rawResult;

                    await prisma.portalSyncReceipt.create({
                        data: {
                            mutationId,
                            userId: itemContext.user.id,
                            schoolId: receiptSchoolId,
                            action,
                            status: "APPLIED",
                            resultJson:
                                resultWithTemp === undefined
                                    ? null
                                    : JSON.stringify(resultWithTemp),
                        },
                    });

                    results.push({
                        mutationId,
                        status: "APPLIED",
                        result: resultWithTemp,
                    });
                }
            } catch (err: any) {
                results.push({
                    mutationId,
                    status: "FAILED",
                    error: err?.message || "Failed to apply mutation",
                });
            }
        }

        const telemetry = resolveUniPortClientTelemetry(req);
        await recordPortalActivity({
            userId: headerAuth.context.user.id,
            schoolId: headerAuth.context.activeSchoolId || headerAuth.context.user.schoolId,
            groupId: headerAuth.context.user.groupId,
            platform: telemetry.platform,
            clientVersion: telemetry.clientVersion,
        });

        return portalJson({ results });
    } catch (error) {
        console.error("[portal/sync POST] Error:", error);
        return portalJson(
            { error: "Failed to process offline sync batch" },
            { status: 500 }
        );
    }
}
