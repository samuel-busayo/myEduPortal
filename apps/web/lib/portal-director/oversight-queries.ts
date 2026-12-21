import { prisma as db } from "@/lib/db";
import bcrypt from "bcryptjs";
import { normalizeAdminPermissions } from "@/lib/admin-rbac";
import { encryptPassword, decryptPassword } from "@/lib/password-vault";
import {
    buildDirectorAcademicPeriodOptions,
    computeDirectorExamSummaries,
    filterDirectorExamsByPeriod,
    resolveAssessmentCategory,
} from "@/lib/cbt-category";
import { resolveNoteArmNames } from "@/lib/enotes-targeting";
import { attachAnswerPresenceFlags, LIGHTWEIGHT_ANSWER_SELECT } from "@/lib/cbt-results-query";
import { deduplicateOpenAnswerAttachment, signEmbeddedCbtMediaUrls } from "@/lib/cbt-storage";
import { loadCampusCompiledReportSheets } from "@/lib/report-sheet-loader";
import { resolveServerPdfImageSrc } from "@/lib/logo-storage";
import type { SchoolBroadsheetBranding } from "@/lib/portal-broadsheet";

export interface DirectorGroupContext {
    id: string;
    name: string;
    subdomain: string;
    themePrimary?: string | null;
    themeSecondary?: string | null;
    logoUrl?: string | null;
    maxCampuses?: number | null;
}

/**
 * Generates a 10-character strong staff password meeting upper, lower, digit, and symbol rules.
 */
export function generateStrongPassword(): string {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghijkmnopqrstuvwxyz";
    const digits = "23456789";
    const symbols = "@$!%*?&";
    const all = upper + lower + digits + symbols;

    let pw = "";
    pw += upper[Math.floor(Math.random() * upper.length)];
    pw += lower[Math.floor(Math.random() * lower.length)];
    pw += digits[Math.floor(Math.random() * digits.length)];
    pw += symbols[Math.floor(Math.random() * symbols.length)];
    for (let i = 0; i < 6; i++) {
        pw += all[Math.floor(Math.random() * all.length)];
    }
    return pw
        .split("")
        .sort(() => 0.5 - Math.random())
        .join("");
}

/**
 * Resolves a staff user's readable password via AES vault decryption or transparent
 * `f.lastname` backfill when matching the stored bcrypt hash.
 */
export async function resolveStaffPassword(
    user: {
        id: string;
        name: string;
        role?: string | null;
        hashedPassword?: string | null;
        encryptedPassword?: string | null;
    },
    firstNameHint?: string | null,
    lastNameHint?: string | null
): Promise<{ password: string | null; isLegacyPassword: boolean }> {
    const roleUpper = String(user.role || "").toUpperCase();
    // Policy: Admins, Directors, and SuperAdmins never retain vault-encrypted passwords
    if (["ADMIN", "DIRECTOR", "SUPERADMIN"].includes(roleUpper)) {
        return { password: null, isLegacyPassword: false };
    }

    const decrypted = decryptPassword(user.encryptedPassword);
    if (decrypted) {
        return { password: decrypted, isLegacyPassword: false };
    }

    if (user.hashedPassword) {
        const parts = (user.name || "").trim().split(/\s+/);
        const fName = (firstNameHint || parts[0] || "").trim();
        const lName = (lastNameHint || parts.slice(1).join("") || "").trim();
        if (fName && lName) {
            const candidate = `${fName.charAt(0).toLowerCase()}.${lName.toLowerCase().replace(/\s+/g, "")}`;
            try {
                const matches = await bcrypt.compare(candidate, user.hashedPassword);
                if (matches) {
                    return { password: candidate, isLegacyPassword: false };
                }
            } catch {
                // ignore compare failure
            }
        }
    }

    return { password: null, isLegacyPassword: true };
}

export function computeMedian(values: number[]): number {
    if (values.length === 0) return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 0) {
        return parseFloat((((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2).toFixed(2));
    }
    return parseFloat((sorted[mid] ?? 0).toFixed(2));
}

export function computeStdDev(values: number[], mean: number): number {
    if (values.length === 0) return 0;
    const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / values.length;
    return parseFloat(Math.sqrt(variance).toFixed(2));
}

export async function fetchDirectorAdminsDirectory(group: DirectorGroupContext) {
    const campuses = await db.school.findMany({
        where: { groupId: group.id },
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            name: true,
            campusName: true,
            subdomain: true,
            status: true,
            createdAt: true,
        },
    });

    const campusIds = campuses.map((c) => c.id);
    const campusMap = new Map(campuses.map((c) => [c.id, c]));

    const adminUsers: any[] = await (db.user as any).findMany({
        where: {
            schoolId: { in: campusIds },
            role: "ADMIN",
        },
        include: {
            adminProfile: true,
            _count: {
                select: {
                    createdExams: true,
                    uploadedNotes: true,
                },
            },
        },
        orderBy: { createdAt: "asc" },
    });

    const admins = await Promise.all(
        adminUsers.map(async (u: any) => {
            const campus = campusMap.get(u.schoolId);
            const { password, isLegacyPassword } = await resolveStaffPassword(u);
            return {
                id: u.adminProfile?.id || u.id,
                userId: u.id,
                name: u.name,
                email: u.email,
                password,
                isLegacyPassword,
                mustChangePassword: Boolean(u.mustChangePassword),
                accessStatus: u.accessStatus || "ACTIVE",
                accessRevokedAt: u.accessRevokedAt?.toISOString() ?? null,
                revokedReason: u.revokedReason ?? null,
                suspendedUntil: u.suspendedUntil?.toISOString() ?? null,
                terminatedAt: u.adminProfile?.terminatedAt?.toISOString() ?? null,
                terminationCategory: u.adminProfile?.terminationCategory ?? null,
                roleTitle: u.adminProfile?.roleTitle || "Campus Administrator",
                permissionScope: u.adminProfile?.permissionScope || "FULL_ADMIN",
                permissions: normalizeAdminPermissions(
                    u.adminProfile?.permissions,
                    u.adminProfile?.permissionScope
                ),
                isApproved: u.adminProfile?.isApproved ?? true,
                campusId: u.schoolId,
                campusName: campus?.campusName || campus?.name || "Main Campus",
                campusStatus: campus?.status || "ACTIVE",
                examsCreatedCount: u._count?.createdExams ?? 0,
                notesUploadedCount: u._count?.uploadedNotes ?? 0,
                createdAt: u.createdAt.toISOString(),
                updatedAt: u.updatedAt.toISOString(),
            };
        })
    );

    const approvedAdmins = admins.filter((a) => a.isApproved && a.accessStatus === "ACTIVE").length;
    const pendingAdmins = admins.filter((a) => !a.isApproved && a.accessStatus === "ACTIVE").length;

    return {
        institutionName: group.name,
        subdomain: group.subdomain,
        campuses: campuses.map((c) => ({
            id: c.id,
            campusName: c.campusName || "Main Campus",
            status: c.status,
        })),
        admins,
        kpis: {
            totalAdmins: admins.length,
            approvedAdmins,
            pendingAdmins,
            totalCampuses: campuses.length,
        },
    };
}

export async function fetchDirectorTeachersDirectory(group: DirectorGroupContext) {
    const campuses = await db.school.findMany({
        where: { groupId: group.id },
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            name: true,
            campusName: true,
            status: true,
            sessions: {
                select: {
                    id: true,
                    name: true,
                    startDate: true,
                    endDate: true,
                    isActive: true,
                    terms: {
                        select: {
                            id: true,
                            name: true,
                            sessionId: true,
                            startDate: true,
                            endDate: true,
                            isActive: true,
                        },
                        orderBy: { startDate: "asc" },
                    },
                },
                orderBy: { startDate: "desc" },
            },
        },
    });

    const campusIds = campuses.map((c) => c.id);
    const campusMap = new Map(campuses.map((c) => [c.id, c]));

    const teacherProfiles: any[] = await (db.teacherProfile as any).findMany({
        where: {
            user: {
                schoolId: { in: campusIds },
            },
        },
        include: {
            user: {
                include: {
                    _count: {
                        select: {
                            createdExams: true,
                            uploadedNotes: true,
                        },
                    },
                },
            },
            classTeacherRoles: {
                include: {
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                },
            },
            subjectAssignments: {
                include: {
                    subject: { select: { id: true, name: true } },
                    class: { select: { id: true, name: true } },
                    classArm: { select: { id: true, name: true } },
                },
            },
            _count: {
                select: {
                    scoreSubmissions: true,
                },
            },
        },
        orderBy: { id: "desc" },
    });

    const teachers = await Promise.all(
        teacherProfiles.map(async (tp: any) => {
            const u = tp.user;
            const campus = campusMap.get(u?.schoolId);
            const { password, isLegacyPassword } = await resolveStaffPassword(
                u,
                tp.firstName,
                tp.lastName
            );

            const classRoles = (tp.classTeacherRoles || []).map((r: any) => ({
                id: r.id,
                classId: r.class?.id || r.classId,
                className: r.class?.name || "Class",
                classArmId: r.classArm?.id || null,
                classArmName: r.classArm?.name || null,
                label: `${r.class?.name || "Class"}${r.classArm?.name ? ` ${r.classArm.name}` : ""}`,
            }));

            const subjects = (tp.subjectAssignments || []).map((s: any) => ({
                id: s.id,
                subjectId: s.subject?.id || s.subjectId,
                subjectName: s.subject?.name || "Subject",
                classId: s.class?.id || s.classId,
                className: s.class?.name || "Class",
                classArmId: s.classArm?.id || null,
                classArmName: s.classArm?.name || null,
                label: `${s.subject?.name || "Subject"} (${s.class?.name || ""}${s.classArm?.name ? ` ${s.classArm.name}` : ""})`,
            }));

            return {
                id: tp.id,
                userId: u.id,
                name: u.name || `${tp.firstName} ${tp.lastName}`.trim(),
                firstName: tp.firstName || "",
                lastName: tp.lastName || "",
                email: u.email,
                password,
                isLegacyPassword,
                mustChangePassword: Boolean(u.mustChangePassword),
                accessStatus: u.accessStatus || "ACTIVE",
                accessRevokedAt: u.accessRevokedAt?.toISOString() ?? null,
                revokedReason: u.revokedReason ?? null,
                suspendedUntil: u.suspendedUntil?.toISOString() ?? null,
                terminatedAt: tp.terminatedAt?.toISOString() ?? null,
                terminationCategory: tp.terminationCategory ?? null,
                phone: tp.phone || "",
                gender: tp.gender || null,
                address: tp.address || null,
                campusId: u.schoolId,
                campusName: campus?.campusName || campus?.name || "Main Campus",
                campusStatus: campus?.status || "ACTIVE",
                isClassTeacher: classRoles.length > 0,
                isSubjectTeacher: subjects.length > 0,
                classRoles,
                subjects,
                examsCreatedCount: u._count?.createdExams ?? 0,
                notesUploadedCount: u._count?.uploadedNotes ?? 0,
                scoreSubmissionsCount: tp._count?.scoreSubmissions ?? 0,
                createdAt: u.createdAt.toISOString(),
            };
        })
    );

    const activeTeachers = teachers.filter((t) => t.accessStatus === "ACTIVE");
    const classTeachersCount = activeTeachers.filter((t) => t.isClassTeacher).length;
    const subjectTeachersCount = activeTeachers.filter((t) => t.isSubjectTeacher).length;
    const unassignedCount = activeTeachers.filter((t) => !t.isClassTeacher && !t.isSubjectTeacher).length;

    return {
        institutionName: group.name,
        subdomain: group.subdomain,
        campuses: campuses.map((c) => ({
            id: c.id,
            campusName: c.campusName || "Main Campus",
            status: c.status,
        })),
        teachers,
        kpis: {
            totalTeachers: activeTeachers.length,
            revokedTeachers: teachers.length - activeTeachers.length,
            classTeachersCount,
            subjectTeachersCount,
            unassignedCount,
            totalCampuses: campuses.length,
        },
    };
}

export async function updateDirectorStaffPassword(data: {
    groupId: string;
    userId: string;
    customPassword?: string;
    requireChangeOnLogin?: boolean;
}): Promise<{ ok: true; password: string } | { ok: false; error: string; status: number }> {
    const targetUser = await db.user.findFirst({
        where: {
            id: data.userId,
            role: { in: ["ADMIN", "TEACHER"] },
            school: { groupId: data.groupId },
        },
        select: { id: true, name: true, email: true, role: true },
    });

    if (!targetUser) {
        return {
            ok: false,
            error: "Staff account not found or outside your institution.",
            status: 404,
        };
    }

    const rawPassword = data.customPassword?.trim() || generateStrongPassword();
    if (rawPassword.length < 6) {
        return { ok: false, error: "Password must be at least 6 characters long.", status: 400 };
    }

    const hashedPassword = await bcrypt.hash(rawPassword, 12);
    const isAdminOrExec = ["ADMIN", "DIRECTOR", "SUPERADMIN"].includes(
        String(targetUser.role || "").toUpperCase()
    );

    await (db.user as any).update({
        where: { id: targetUser.id },
        data: {
            hashedPassword,
            encryptedPassword: null,
            mustChangePassword: isAdminOrExec ? true : Boolean(data.requireChangeOnLogin),
        },
    });

    return { ok: true, password: rawPassword };
}

export async function fetchDirectorExamsHub(
    group: DirectorGroupContext,
    filters?: { campusId?: string; status?: string }
) {
    const campuses = await db.school.findMany({
        where: { groupId: group.id },
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            name: true,
            campusName: true,
            status: true,
            sessions: {
                select: {
                    id: true,
                    name: true,
                    startDate: true,
                    endDate: true,
                    isActive: true,
                    terms: {
                        select: {
                            id: true,
                            name: true,
                            sessionId: true,
                            startDate: true,
                            endDate: true,
                            isActive: true,
                        },
                        orderBy: { startDate: "asc" },
                    },
                },
                orderBy: { startDate: "desc" },
            },
        },
    });

    const campusIds = campuses.map((c) => c.id);

    const rawExams: any[] = await (db as any).exam.findMany({
        where: { schoolId: { in: campusIds } },
        include: {
            school: {
                select: {
                    id: true,
                    name: true,
                    campusName: true,
                    logoUrl: true,
                    email: true,
                    themePrimary: true,
                    themeSecondary: true,
                    reportSettings: {
                        select: {
                            reportSchoolName: true,
                            address: true,
                            slogan: true,
                            telephone: true,
                            email: true,
                        },
                    },
                },
            },
            subject: { select: { id: true, name: true } },
            class: { select: { id: true, name: true, arms: { select: { id: true, name: true } } } },
            classArm: { select: { id: true, name: true } },
            creator: { select: { id: true, name: true, email: true, role: true } },
            questions: { select: { id: true, questionType: true, scoreValue: true } },
            submissions: {
                where: {
                    OR: [
                        { syncStatus: "SYNCED" },
                        { status: "GRADED" },
                        { status: "SUBMITTED" },
                    ],
                },
                select: {
                    id: true,
                    score: true,
                    percentage: true,
                    status: true,
                },
            },
        },
        orderBy: { createdAt: "desc" },
    });

    const allExams = rawExams.map((ex: any) => {
        const category = resolveAssessmentCategory({
            assessmentType: ex.assessmentType,
            allowFileUpload: ex.allowFileUpload,
            questions: ex.questions,
        });
        const hasManualGrading = category === "CBP" || category === "CBE";
        const passMark = ex.passMark ?? 50;

        const mcqCount = (ex.questions || []).filter(
            (q: any) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL"
        ).length;
        const practicalCount = (ex.questions || []).length - mcqCount;

        const subs: any[] = ex.submissions || [];
        const gradedSubs = hasManualGrading
            ? subs.filter(
                (s) =>
                    s.status === "GRADED" &&
                    s.score !== null &&
                    (category === "CBE" ? s.percentage !== null : true)
            )
            : subs.filter((s) => s.score !== null || s.percentage !== null);

        const pcts = gradedSubs.map((s) => {
            if (s.percentage !== null && s.percentage !== undefined) return Number(s.percentage);
            if (ex.totalScore > 0 && s.score !== null) {
                return parseFloat(((Number(s.score) / ex.totalScore) * 100).toFixed(2));
            }
            return 0;
        });

        const avgPercentage = pcts.length
            ? parseFloat((pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1))
            : 0;
        const passCount = pcts.filter((p) => p >= passMark).length;
        const failCount = pcts.length - passCount;
        const passRate = pcts.length
            ? parseFloat(((passCount / pcts.length) * 100).toFixed(1))
            : 0;

        const allArms: any[] = ex.class?.arms || [];
        let targetArmsLabel = "All Arms";
        if (ex.classArm?.name) {
            targetArmsLabel = ex.classArm.name;
        } else if (Array.isArray(ex.targetArmIds) && ex.targetArmIds.length > 0) {
            const matched = allArms
                .filter((a) => ex.targetArmIds.includes(a.id))
                .map((a) => a.name);
            if (matched.length > 0) targetArmsLabel = matched.join(", ");
        }

        return {
            id: ex.id,
            title: ex.title,
            status: ex.status,
            category,
            assessmentType: ex.assessmentType,
            allowFileUpload: Boolean(ex.allowFileUpload),
            shuffleItems: Boolean(ex.shuffleItems),
            campusId: ex.schoolId,
            campusName: ex.school?.campusName || ex.school?.name || "Main Campus",
            subjectName: ex.subject?.name || "Unknown Subject",
            className: ex.class?.name || "Unknown Class",
            targetArmsLabel,
            creatorName: ex.creator?.name || "Staff",
            creatorEmail: ex.creator?.email || "",
            creatorRole: ex.creator?.role || "TEACHER",
            totalScore: ex.totalScore,
            passMark,
            duration: ex.duration,
            startAt: ex.startAt?.toISOString() || null,
            endAt: ex.endAt?.toISOString() || null,
            createdAt: ex.createdAt.toISOString(),
            questionCount: (ex.questions || []).length,
            mcqCount,
            practicalCount,
            submissionsCount: subs.length,
            gradedCount: gradedSubs.length,
            ungradedCount: Math.max(0, subs.length - gradedSubs.length),
            avgPercentage,
            passCount,
            failCount,
            passRate,
        };
    });

    const campusPeriods = campuses.map((c) => ({
        id: c.id,
        campusName: c.campusName || "Main Campus",
        status: c.status,
        sessions: c.sessions,
    }));
    const periodMeta = buildDirectorAcademicPeriodOptions(campusPeriods);
    const defaultPeriodExams = filterDirectorExamsByPeriod(
        allExams,
        campusPeriods,
        periodMeta.defaultPeriodKey
    );
    const defaultComputed = computeDirectorExamSummaries(defaultPeriodExams, campusPeriods);

    let exams = allExams;
    if (filters?.campusId && filters.campusId !== "all") {
        exams = exams.filter((e) => e.campusId === filters.campusId);
    }
    if (filters?.status && filters.status !== "ALL") {
        exams = exams.filter((e) => e.status === filters.status);
    }

    return {
        institutionName: group.name,
        campuses: campusPeriods,
        periodOptions: periodMeta.options,
        defaultPeriodKey: periodMeta.defaultPeriodKey,
        campusSummaries: defaultComputed.campusSummaries,
        exams,
        kpis: defaultComputed.kpis,
    };
}

export async function fetchDirectorExamDetail(group: DirectorGroupContext, examId: string) {
    const exam: any = await (db as any).exam.findFirst({
        where: {
            id: examId,
            school: { groupId: group.id },
        },
        include: {
            school: {
                select: {
                    id: true,
                    name: true,
                    campusName: true,
                    logoUrl: true,
                    email: true,
                    themePrimary: true,
                    themeSecondary: true,
                    reportSettings: {
                        select: {
                            reportSchoolName: true,
                            address: true,
                            slogan: true,
                            telephone: true,
                            email: true,
                        },
                    },
                },
            },
            subject: { select: { id: true, name: true } },
            class: { select: { id: true, name: true, arms: { select: { id: true, name: true } } } },
            classArm: { select: { id: true, name: true } },
            creator: { select: { id: true, name: true, email: true, role: true } },
            questions: {
                include: {
                    options: { orderBy: { label: "asc" } },
                },
                orderBy: { orderIndex: "asc" },
            },
        },
    });

    if (!exam) {
        return {
            ok: false as const,
            error: "Exam not found or outside your institution.",
            status: 404,
        };
    }

    const category = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
        questions: exam.questions,
    });
    const isCbt = category === "CBT";
    const isCbe = category === "CBE";
    const hasManualGrading = category === "CBP" || category === "CBE";
    const passMark = exam.passMark ?? 50;

    const fetchedSubmissions: any[] = await (db as any).examSubmission.findMany({
        where: {
            examId,
            OR: [
                { syncStatus: "SYNCED" },
                { status: "GRADED" },
                { status: "SUBMITTED" },
                { rejectionReason: { not: null } },
            ],
        },
        include: {
            student: {
                select: {
                    id: true,
                    admissionNumber: true,
                    firstName: true,
                    lastName: true,
                    gender: true,
                    classArm: { select: { id: true, name: true } },
                },
            },
            answers: {
                select: LIGHTWEIGHT_ANSWER_SELECT,
                orderBy: { question: { orderIndex: "asc" } },
            },
        },
        orderBy: { score: "desc" },
    });
    const rawSubmissions = await attachAnswerPresenceFlags(fetchedSubmissions);

    const submissions = rawSubmissions.map((sub: any) => {
        let effectiveScore: number | null = sub.score;
        let effectivePercentage: number | null = sub.percentage;
        let effectiveStatus: string = sub.status;

        if (isCbt && effectiveScore === null && Array.isArray(sub.answers) && sub.answers.length > 0) {
            const computed = sub.answers.reduce(
                (acc: number, a: any) => acc + (a.isCorrect ? (a.question?.scoreValue ?? 0) : 0),
                0
            );
            effectiveScore = computed;
            effectivePercentage =
                exam.totalScore > 0 ? parseFloat(((computed / exam.totalScore) * 100).toFixed(2)) : 0;
            effectiveStatus = "GRADED";
        } else if (
            effectivePercentage === null &&
            effectiveScore !== null &&
            exam.totalScore > 0 &&
            !isCbe
        ) {
            effectivePercentage = parseFloat(((effectiveScore / exam.totalScore) * 100).toFixed(2));
        }

        const pct = effectivePercentage ?? 0;
        const computedGrade =
            sub.grade ||
            (effectivePercentage === null
                ? "—"
                : pct >= 70
                    ? "A"
                    : pct >= 60
                        ? "B"
                        : pct >= 50
                            ? "C"
                            : pct >= 45
                                ? "D"
                                : pct >= 40
                                    ? "E"
                                    : "F");

        return {
            id: sub.id,
            student: {
                id: sub.student?.id || "",
                admissionNumber: sub.student?.admissionNumber || "N/A",
                firstName: sub.student?.firstName || "",
                lastName: sub.student?.lastName || "",
                gender: sub.student?.gender || "",
                armName: sub.student?.classArm?.name || "General",
            },
            score: effectiveScore,
            percentage: effectivePercentage,
            grade: computedGrade,
            status: effectiveStatus,
            submissionMethod: sub.submissionMethod || "NORMAL",
            rejectionReason: sub.rejectionReason || null,
            startedAt: sub.startedAt?.toISOString() || null,
            submittedAt: sub.submittedAt?.toISOString() || null,
            answers: (sub.answers || []).map((a: any) => ({
                id: a.id,
                questionId: a.questionId,
                orderIndex: a.question?.orderIndex ?? 0,
                questionBody: a.question?.body || "",
                questionType: a.question?.questionType || "MCQ",
                scoreValue: a.question?.scoreValue ?? 0,
                filePrompt: a.question?.filePrompt || null,
                selectedOptionId: a.selectedOptionId || null,
                selectedOptionLabel: a.selectedOption?.label || null,
                selectedOptionBody: a.selectedOption?.body || null,
                isCorrect: a.isCorrect,
                openAnswer: null,
                fileUploadUrl: null,
                fileUploadName: a.fileUploadName || null,
                hasOpenAnswer: Boolean(a.hasOpenAnswer),
                hasFileUpload: Boolean(a.hasFileUpload),
            })),
        };
    });

    submissions.sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1));

    const gradedSubmissions = hasManualGrading
        ? submissions.filter(
            (s) =>
                s.status === "GRADED" &&
                s.score !== null &&
                (isCbe ? s.percentage !== null : true)
        )
        : submissions.filter((s) => s.score !== null && s.percentage !== null);

    const scores = gradedSubmissions.map((s) => s.score ?? 0);
    const percentages = gradedSubmissions.map((s) => s.percentage ?? 0);

    const meanScore = scores.length
        ? parseFloat((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2))
        : 0;
    const meanPercentage = percentages.length
        ? parseFloat((percentages.reduce((a, b) => a + b, 0) / percentages.length).toFixed(2))
        : 0;
    const medianPercentage = computeMedian(percentages);
    const stdDevPercentage = computeStdDev(percentages, meanPercentage);
    const highestScore = scores.length ? Math.max(...scores) : 0;
    const highestPercentage = percentages.length ? Math.max(...percentages) : 0;
    const lowestScore = scores.length ? Math.min(...scores) : 0;
    const lowestPercentage = percentages.length ? Math.min(...percentages) : 0;

    const passCount = percentages.filter((p) => p >= passMark).length;
    const failCount = percentages.length - passCount;
    const passRate = percentages.length
        ? parseFloat(((passCount / percentages.length) * 100).toFixed(1))
        : 0;

    const gradeBands = [
        { band: "A (70–100%)", remark: "Distinction", min: 70, max: 100.01, color: "emerald" },
        { band: "B (60–69%)", remark: "Very Good", min: 60, max: 70, color: "blue" },
        { band: "C (50–59%)", remark: "Credit", min: 50, max: 60, color: "indigo" },
        { band: "D (45–49%)", remark: "Pass", min: 45, max: 50, color: "amber" },
        { band: "E (40–44%)", remark: "Fair Pass", min: 40, max: 45, color: "orange" },
        { band: "F (0–39%)", remark: "Fail", min: -0.01, max: 40, color: "rose" },
    ].map((b) => {
        const count = percentages.filter((p) => p >= b.min && p < b.max).length;
        const share = percentages.length ? parseFloat(((count / percentages.length) * 100).toFixed(1)) : 0;
        return { ...b, count, share };
    });

    const armGroups = new Map<string, number[]>();
    for (const sub of gradedSubmissions) {
        const arm = sub.student.armName || "General";
        if (!armGroups.has(arm)) armGroups.set(arm, []);
        armGroups.get(arm)!.push(sub.percentage ?? 0);
    }
    const armBreakdown = Array.from(armGroups.entries()).map(([armName, pcts]) => {
        const avg = pcts.length ? parseFloat((pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1)) : 0;
        const passed = pcts.filter((p) => p >= passMark).length;
        return {
            armName,
            count: pcts.length,
            meanPercentage: avg,
            passRate: pcts.length ? parseFloat(((passed / pcts.length) * 100).toFixed(1)) : 0,
            highestPercentage: pcts.length ? Math.max(...pcts) : 0,
            lowestPercentage: pcts.length ? Math.min(...pcts) : 0,
        };
    });

    const questionAnalytics = (exam.questions || []).map((q: any, idx: number) => {
        const qType = (q.questionType || "MCQ").toUpperCase();
        let attemptsCount = 0;
        let correctCount = 0;
        let incorrectCount = 0;
        let unansweredCount = 0;
        const optionCounts = new Map<string, number>();

        for (const sub of submissions) {
            const ans = sub.answers.find((a: any) => a.questionId === q.id);
            if (!ans || (!ans.selectedOptionId && !ans.hasOpenAnswer && !ans.hasFileUpload && !ans.openAnswer && !ans.fileUploadUrl)) {
                unansweredCount++;
            } else {
                attemptsCount++;
                if (ans.selectedOptionId) {
                    optionCounts.set(ans.selectedOptionId, (optionCounts.get(ans.selectedOptionId) || 0) + 1);
                }
                if (qType !== "PRACTICAL") {
                    if (ans.isCorrect) correctCount++;
                    else incorrectCount++;
                }
            }
        }

        const totalSubs = submissions.length;
        const facilityRate =
            qType !== "PRACTICAL" && totalSubs > 0
                ? parseFloat(((correctCount / totalSubs) * 100).toFixed(1))
                : null;

        const difficulty =
            facilityRate === null
                ? "Manual Rubric"
                : facilityRate >= 75
                    ? "Easy"
                    : facilityRate >= 45
                        ? "Moderate"
                        : "Challenging";

        const options = (q.options || []).map((opt: any) => {
            const selectedCount = optionCounts.get(opt.id) || 0;
            const selectedPct = totalSubs > 0 ? parseFloat(((selectedCount / totalSubs) * 100).toFixed(1)) : 0;
            return {
                id: opt.id,
                label: opt.label,
                body: opt.body,
                imageUrl: opt.imageUrl || null,
                isCorrect: Boolean(opt.isCorrect),
                selectedCount,
                selectedPct,
            };
        });

        return {
            id: q.id,
            number: idx + 1,
            orderIndex: q.orderIndex,
            body: q.body,
            imageUrl: q.imageUrl || null,
            questionType: qType,
            scoreValue: q.scoreValue,
            filePrompt: q.filePrompt || null,
            attemptsCount,
            correctCount,
            incorrectCount,
            unansweredCount,
            facilityRate,
            difficulty,
            options,
        };
    });

    const allArms: any[] = exam.class?.arms || [];
    let targetArmsLabel = "All Arms";
    if (exam.classArm?.name) {
        targetArmsLabel = exam.classArm.name;
    } else if (Array.isArray(exam.targetArmIds) && exam.targetArmIds.length > 0) {
        const matched = allArms.filter((a) => exam.targetArmIds.includes(a.id)).map((a) => a.name);
        if (matched.length > 0) targetArmsLabel = matched.join(", ");
    }

    return {
        ok: true as const,
        exam: {
            id: exam.id,
            title: exam.title,
            status: exam.status,
            category,
            assessmentType: exam.assessmentType,
            allowFileUpload: Boolean(exam.allowFileUpload),
            shuffleItems: Boolean(exam.shuffleItems),
            instructions: exam.instructions || null,
            totalScore: exam.totalScore,
            passMark,
            duration: exam.duration,
            startAt: exam.startAt?.toISOString() || null,
            endAt: exam.endAt?.toISOString() || null,
            createdAt: exam.createdAt.toISOString(),
            campusId: exam.schoolId,
            campusName: exam.school?.campusName || exam.school?.name || "Main Campus",
            school: exam.school || null,
            subjectName: exam.subject?.name || "Unknown Subject",
            className: exam.class?.name || "Unknown Class",
            targetArmsLabel,
            creatorName: exam.creator?.name || "Staff",
            creatorEmail: exam.creator?.email || "",
            creatorRole: exam.creator?.role || "TEACHER",
        },
        questions: questionAnalytics,
        submissions,
        stats: {
            totalSubmissions: submissions.length,
            gradedCount: gradedSubmissions.length,
            ungradedCount: Math.max(0, submissions.length - gradedSubmissions.length),
            meanScore,
            meanPercentage,
            medianPercentage,
            stdDevPercentage,
            highestScore,
            highestPercentage,
            lowestScore,
            lowestPercentage,
            passMark,
            passCount,
            failCount,
            passRate,
            normalCount: submissions.filter((s) => s.submissionMethod === "NORMAL").length,
            timeoutCount: submissions.filter((s) => s.submissionMethod === "TIMEOUT").length,
            appExitCount: submissions.filter((s) => s.submissionMethod === "APP_EXIT").length,
            rejectedCount: submissions.filter((s) => Boolean(s.rejectionReason)).length,
            gradeBands,
            armBreakdown,
        },
    };
}

export async function fetchDirectorExamSubmissionScript(groupId: string, submissionId: string) {
    const submission = await db.examSubmission.findUnique({
        where: { id: submissionId },
        select: {
            id: true,
            examId: true,
            schoolId: true,
            studentId: true,
            school: { select: { groupId: true } },
            answers: {
                select: {
                    id: true,
                    questionId: true,
                    selectedOptionId: true,
                    isCorrect: true,
                    openAnswer: true,
                    fileUploadUrl: true,
                    fileUploadName: true,
                    question: {
                        select: {
                            id: true,
                            body: true,
                            questionType: true,
                            scoreValue: true,
                            filePrompt: true,
                            orderIndex: true,
                        },
                    },
                    selectedOption: {
                        select: {
                            id: true,
                            label: true,
                            body: true,
                        },
                    },
                },
                orderBy: { question: { orderIndex: "asc" } },
            },
        },
    });

    if (!submission) {
        return { ok: false as const, error: "Submission not found.", status: 404 };
    }
    if (submission.school?.groupId !== groupId) {
        return { ok: false as const, error: "Submission outside your institution.", status: 403 };
    }

    const sanitizedAnswers = await Promise.all(
        submission.answers.map(async (ans) => {
            const dedup = deduplicateOpenAnswerAttachment(ans.openAnswer);
            const hasAttachment = Boolean(
                ans.fileUploadUrl || dedup.extractedDataUrl || ans.fileUploadName
            );
            const fileName =
                ans.fileUploadName ||
                dedup.extractedFileName ||
                (hasAttachment ? "practical-attachment" : null);
            const downloadRoute = hasAttachment ? `/api/cbt/answers/${ans.id}/download` : null;

            const cleanedWithDownload = deduplicateOpenAnswerAttachment(
                dedup.cleanedOpenAnswer,
                downloadRoute
            );
            const resolvedOpenAnswer = await signEmbeddedCbtMediaUrls(
                cleanedWithDownload.cleanedOpenAnswer
            );

            return {
                id: ans.id,
                questionId: ans.questionId,
                selectedOptionId: ans.selectedOptionId,
                isCorrect: ans.isCorrect,
                openAnswer: resolvedOpenAnswer,
                fileUploadUrl: downloadRoute,
                fileUploadName: fileName,
                hasOpenAnswer: Boolean(resolvedOpenAnswer),
                hasFileUpload: hasAttachment,
                question: ans.question,
                selectedOption: ans.selectedOption,
            };
        })
    );

    return {
        ok: true as const,
        submissionId: submission.id,
        answers: sanitizedAnswers,
    };
}

export async function fetchDirectorBroadsheetData(
    group: DirectorGroupContext,
    params: {
        campusId?: string;
        sessionId?: string;
        termId?: string;
        classId?: string;
        armId?: string;
        includePending?: boolean;
        includeLogoData?: boolean;
    }
) {
    const campuses = await db.school.findMany({
        where: { groupId: group.id },
        orderBy: { createdAt: "asc" },
        include: {
            sessions: {
                include: { terms: { orderBy: { startDate: "asc" } } },
                orderBy: { startDate: "desc" },
            },
            classes: {
                where: { status: "ACTIVE" },
                include: { arms: { orderBy: { name: "asc" } } },
                orderBy: { name: "asc" },
            },
            reportSettings: true,
        },
    });

    if (campuses.length === 0) {
        return {
            campuses: [],
            selected: null,
            payloads: [],
            analytics: null,
        };
    }

    const selectedCampus = campuses.find((c) => c.id === params.campusId) ?? campuses[0]!;

    const selectedSession =
        selectedCampus.sessions.find((s) => s.id === params.sessionId) ??
        selectedCampus.sessions.find((s) => s.isActive) ??
        selectedCampus.sessions[0] ??
        null;

    const selectedTerm =
        selectedSession?.terms.find((t) => t.id === params.termId) ??
        selectedSession?.terms.find((t) => t.isActive) ??
        selectedSession?.terms[0] ??
        null;

    const selectedClass =
        selectedCampus.classes.find((c) => c.id === params.classId) ??
        selectedCampus.classes[0] ??
        null;

    const armIdFilter = params.armId && params.armId !== "all" ? params.armId : undefined;
    const includePending = Boolean(params.includePending);
    const promotionThreshold = selectedCampus.reportSettings?.promotionThreshold ?? 40;

    const schoolDisplayName = selectedCampus.campusName
        ? `${selectedCampus.name} (${selectedCampus.campusName})`
        : selectedCampus.name;
    const themePrimary = selectedCampus.themePrimary || group.themePrimary || "#3f51b5";
    const themeSecondary = selectedCampus.themeSecondary || group.themeSecondary || "#f59e0b";
    const resolvedLogoUrl = selectedCampus.logoUrl || group.logoUrl || null;
    const logoDataUrl =
        params.includeLogoData && resolvedLogoUrl
            ? await resolveServerPdfImageSrc(resolvedLogoUrl)
            : null;
    const broadsheetBranding: SchoolBroadsheetBranding = {
        schoolName:
            selectedCampus.reportSettings?.reportSchoolName?.trim() ||
            selectedCampus.name,
        reportSchoolName: selectedCampus.reportSettings?.reportSchoolName || null,
        campusName: selectedCampus.campusName || null,
        motto: selectedCampus.reportSettings?.slogan || null,
        address: selectedCampus.reportSettings?.address || null,
        telephone: selectedCampus.reportSettings?.telephone || null,
        email:
            selectedCampus.reportSettings?.email || selectedCampus.email || null,
        logoUrl: resolvedLogoUrl,
        logoDataUrl,
        themePrimary,
        themeSecondary,
        promotionThreshold,
    };
    const termTitle = `${selectedTerm?.name || "Unknown Term"} • ${selectedSession?.name || "Unknown Session"}`;

    let payloads: any[] = [];
    let analytics: any = null;

    if (selectedClass && selectedSession && selectedTerm) {
        let armsToRender: any[] = [];
        if (armIdFilter) {
            const specific = selectedClass.arms.find((a) => a.id === armIdFilter);
            if (specific) armsToRender = [specific];
        } else if (selectedClass.arms.length > 0) {
            armsToRender = selectedClass.arms;
        } else {
            armsToRender = [{ id: "none", name: "General" }];
        }

        const [rawStudents, rawSubjects, rawSubmissions, rawScores] = await Promise.all([
            db.studentProfile.findMany({
                where: { classId: selectedClass.id, schoolId: selectedCampus.id, status: "ACTIVE" },
                include: { subjectExclusions: true },
                orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
            }),
            db.subject.findMany({
                where: { classId: selectedClass.id, status: "ACTIVE" },
                orderBy: { name: "asc" },
            }),
            db.scoreSubmission.findMany({
                where: {
                    classId: selectedClass.id,
                    sessionId: selectedSession.id,
                    termId: selectedTerm.id,
                    status: "APPROVED",
                    schoolId: selectedCampus.id,
                },
            }),
            db.score.findMany({
                where: {
                    student: { classId: selectedClass.id, schoolId: selectedCampus.id, status: "ACTIVE" },
                    sessionId: selectedSession.id,
                    termId: selectedTerm.id,
                },
            }),
        ]);

        const allStudentStats: {
            id: string;
            name: string;
            admissionNumber: string;
            armName: string;
            total: number;
            count: number;
            avg: number;
        }[] = [];

        const subjectStatsAccumulator = new Map<
            string,
            {
                id: string;
                name: string;
                isApproved: boolean;
                enrolledCount: number;
                scores: number[];
            }
        >();

        armsToRender.forEach((arm) => {
            const isGeneral = arm.id === "none";
            const armStudents = isGeneral
                ? rawStudents
                : rawStudents.filter((s) => s.classArmId === arm.id);
            const armFetchedSubjects = isGeneral
                ? rawSubjects
                : rawSubjects.filter((su) => !su.classArmId || su.classArmId === arm.id);

            const uniqueSubjectsMap = new Map<string, any>();
            const subjectAliasMap = new Map<string, string>();
            armFetchedSubjects.forEach((sub: any) => {
                const norm = sub.name.trim().toLowerCase();
                if (uniqueSubjectsMap.has(norm)) {
                    const existing = uniqueSubjectsMap.get(norm);
                    if (sub.classArmId && !existing.classArmId) {
                        subjectAliasMap.set(existing.id, sub.id);
                        subjectAliasMap.set(sub.id, sub.id);
                        uniqueSubjectsMap.set(norm, sub);
                    } else {
                        subjectAliasMap.set(sub.id, existing.id);
                    }
                } else {
                    uniqueSubjectsMap.set(norm, sub);
                    subjectAliasMap.set(sub.id, sub.id);
                }
            });

            const armSubjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) =>
                a.name.localeCompare(b.name)
            );

            const armSubmissions = isGeneral
                ? rawSubmissions
                : rawSubmissions.filter((sub) => !sub.classArmId || sub.classArmId === arm.id);

            const approvedSubjectIds = Array.from(
                new Set(armSubmissions.map((sub: any) => subjectAliasMap.get(sub.subjectId) ?? sub.subjectId))
            );

            const effectiveApprovedIds = includePending
                ? armSubjects.map((s: any) => s.id)
                : approvedSubjectIds;

            const scoreMap: Record<string, Record<string, number | null>> = {};

            armStudents.forEach((s: any) => {
                scoreMap[s.id] = {};
                let stTotal = 0;
                let stCount = 0;

                armSubjects.forEach((sub: any) => {
                    const normSubKey = sub.name.trim().toLowerCase();
                    if (!subjectStatsAccumulator.has(normSubKey)) {
                        subjectStatsAccumulator.set(normSubKey, {
                            id: sub.id,
                            name: sub.name,
                            isApproved: approvedSubjectIds.includes(sub.id),
                            enrolledCount: 0,
                            scores: [],
                        });
                    } else if (approvedSubjectIds.includes(sub.id)) {
                        subjectStatsAccumulator.get(normSubKey)!.isApproved = true;
                    }

                    const isExcluded = s.subjectExclusions.some(
                        (e: any) => (subjectAliasMap.get(e.subjectId) ?? e.subjectId) === sub.id
                    );

                    if (isExcluded) {
                        scoreMap[s.id]![sub.id] = null;
                    } else {
                        subjectStatsAccumulator.get(normSubKey)!.enrolledCount += 1;

                        if (effectiveApprovedIds.includes(sub.id)) {
                            const aliasIds = [...subjectAliasMap.entries()]
                                .filter(([, canonical]) => canonical === sub.id)
                                .map(([aliasId]) => aliasId);
                            const record = rawScores.find(
                                (sc: any) =>
                                    sc.studentId === s.id &&
                                    (sc.subjectId === sub.id || aliasIds.includes(sc.subjectId))
                            );
                            const val = record?.totalScore ?? null;
                            scoreMap[s.id]![sub.id] = val;
                            if (val !== null && val !== undefined) {
                                stTotal += val;
                                stCount += 1;
                                subjectStatsAccumulator.get(normSubKey)!.scores.push(val);
                            }
                        } else {
                            scoreMap[s.id]![sub.id] = null;
                        }
                    }
                });

                const avg = stCount > 0 ? parseFloat((stTotal / stCount).toFixed(2)) : 0;
                allStudentStats.push({
                    id: s.id,
                    name: `${s.lastName}, ${s.firstName}`,
                    admissionNumber: s.admissionNumber,
                    armName: isGeneral ? "General" : arm.name,
                    total: parseFloat(stTotal.toFixed(1)),
                    count: stCount,
                    avg,
                });
            });

            const classTitle = `${selectedClass.name}${!isGeneral ? ` - ${arm.name}` : ""}`;

            payloads.push({
                students: armStudents,
                subjects: armSubjects,
                scoreMap,
                approvedSubjectIds: effectiveApprovedIds,
                realApprovedSubjectIds: approvedSubjectIds,
                classTitle,
                termTitle,
                schoolName: schoolDisplayName,
                themePrimary,
                branding: broadsheetBranding,
            });
        });

        const gradedStudentStats = allStudentStats.filter((s) => s.count > 0);
        const avgs = gradedStudentStats.map((s) => s.avg);
        const classMeanAvg = avgs.length
            ? parseFloat((avgs.reduce((a, b) => a + b, 0) / avgs.length).toFixed(2))
            : 0;
        const classMedianAvg = computeMedian(avgs);
        const classStdDev = computeStdDev(avgs, classMeanAvg);
        const highestAvg = avgs.length ? Math.max(...avgs) : 0;
        const lowestAvg = avgs.length ? Math.min(...avgs) : 0;
        const passCount = avgs.filter((a) => a >= promotionThreshold).length;
        const failCount = avgs.length - passCount;
        const passRate = avgs.length
            ? parseFloat(((passCount / avgs.length) * 100).toFixed(1))
            : 0;

        const performanceBands = [
            { label: "Distinction (70%+)", min: 70, max: 100.01, color: "emerald" },
            { label: "Credit (50–69%)", min: 50, max: 70, color: "blue" },
            { label: `Pass (${promotionThreshold}–49%)`, min: promotionThreshold, max: 50, color: "amber" },
            { label: `Below Threshold (<${promotionThreshold}%)`, min: -0.01, max: promotionThreshold, color: "rose" },
        ].map((b) => {
            const count = avgs.filter((a) => a >= b.min && a < b.max).length;
            const share = avgs.length ? parseFloat(((count / avgs.length) * 100).toFixed(1)) : 0;
            return { ...b, count, share };
        });

        const subjectBreakdown = Array.from(subjectStatsAccumulator.values())
            .map((sub) => {
                const sc = sub.scores;
                const mean = sc.length
                    ? parseFloat((sc.reduce((a, b) => a + b, 0) / sc.length).toFixed(1))
                    : 0;
                const passed = sc.filter((v) => v >= promotionThreshold).length;
                return {
                    id: sub.id,
                    name: sub.name,
                    isApproved: sub.isApproved,
                    enrolledCount: sub.enrolledCount,
                    recordedCount: sc.length,
                    meanScore: mean,
                    highestScore: sc.length ? Math.max(...sc) : 0,
                    lowestScore: sc.length ? Math.min(...sc) : 0,
                    passRate: sc.length ? parseFloat(((passed / sc.length) * 100).toFixed(1)) : 0,
                };
            })
            .sort((a, b) => b.meanScore - a.meanScore);

        const sortedStudents = [...gradedStudentStats].sort((a, b) => b.avg - a.avg);

        analytics = {
            totalStudents: allStudentStats.length,
            gradedStudents: gradedStudentStats.length,
            subjectsCount: subjectBreakdown.length,
            approvedSubjectsCount: subjectBreakdown.filter((s) => s.isApproved).length,
            pendingSubjectsCount: subjectBreakdown.filter((s) => !s.isApproved).length,
            promotionThreshold,
            classMeanAvg,
            classMedianAvg,
            classStdDev,
            highestAvg,
            lowestAvg,
            passCount,
            failCount,
            passRate,
            performanceBands,
            subjectBreakdown,
            topPerformers: sortedStudents.slice(0, 5),
            needsSupport: sortedStudents.filter((s) => s.avg < promotionThreshold).slice(0, 5),
        };
    }

    return {
        campuses: campuses.map((c) => ({
            id: c.id,
            campusName: c.campusName || "Main Campus",
            status: c.status,
            promotionThreshold: c.reportSettings?.promotionThreshold ?? 40,
            sessions: c.sessions.map((s) => ({
                id: s.id,
                name: s.name,
                isActive: s.isActive,
                terms: s.terms.map((t) => ({
                    id: t.id,
                    name: t.name,
                    isActive: t.isActive,
                })),
            })),
            classes: c.classes.map((cls) => ({
                id: cls.id,
                name: cls.name,
                arms: cls.arms.map((a) => ({ id: a.id, name: a.name })),
            })),
        })),
        selected: {
            campusId: selectedCampus.id,
            campusName: selectedCampus.campusName || "Main Campus",
            sessionId: selectedSession?.id || "",
            sessionName: selectedSession?.name || "",
            termId: selectedTerm?.id || "",
            termName: selectedTerm?.name || "",
            classId: selectedClass?.id || "",
            className: selectedClass?.name || "",
            armId: armIdFilter || "all",
            includePending,
        },
        payloads,
        analytics,
    };
}

export async function fetchDirectorReportCardsContext(group: DirectorGroupContext) {
    const campuses = await db.school.findMany({
        where: { groupId: group.id },
        orderBy: { createdAt: "asc" },
        include: {
            sessions: {
                include: { terms: { orderBy: { startDate: "asc" } } },
                orderBy: { startDate: "desc" },
            },
            classes: {
                where: { status: "ACTIVE" },
                include: { arms: { orderBy: { name: "asc" } } },
                orderBy: { name: "asc" },
            },
            reportSettings: true,
        },
    });

    const campusOverviews = await Promise.all(
        campuses.map(async (c) => {
            const activeSession = c.sessions.find((s) => s.isActive) ?? c.sessions[0] ?? null;
            const activeTerm =
                activeSession?.terms.find((t) => t.isActive) ??
                activeSession?.terms[0] ??
                null;

            const totalStudents = await db.studentProfile.count({
                where: { schoolId: c.id, status: "ACTIVE" },
            });

            let publishedCount = 0;
            let scoresRecorded = 0;
            let campusMeanScore = 0;
            let approvedClassReports = 0;

            if (activeSession && activeTerm) {
                const [pubCount, scoreAgg, reportSubs] = await Promise.all([
                    db.studentReportStatus.count({
                        where: {
                            sessionId: activeSession.id,
                            termId: activeTerm.id,
                            isPublished: true,
                            student: { schoolId: c.id },
                        },
                    }),
                    db.score.aggregate({
                        where: {
                            sessionId: activeSession.id,
                            termId: activeTerm.id,
                            student: { schoolId: c.id },
                            totalScore: { not: null },
                        },
                        _count: { totalScore: true },
                        _avg: { totalScore: true },
                    }),
                    db.termlyReportSubmission.count({
                        where: {
                            schoolId: c.id,
                            sessionId: activeSession.id,
                            termId: activeTerm.id,
                            status: { in: ["APPROVED", "PUBLISHED"] },
                        },
                    }),
                ]);

                publishedCount = pubCount;
                scoresRecorded = scoreAgg._count.totalScore || 0;
                campusMeanScore = scoreAgg._avg.totalScore
                    ? parseFloat(scoreAgg._avg.totalScore.toFixed(1))
                    : 0;
                approvedClassReports = reportSubs;
            }

            const publishRate =
                totalStudents > 0
                    ? parseFloat(((publishedCount / totalStudents) * 100).toFixed(1))
                    : 0;

            return {
                campusId: c.id,
                campusName: c.campusName || "Main Campus",
                status: c.status,
                activeSessionId: activeSession?.id || null,
                activeSessionName: activeSession?.name || "Not Configured",
                activeTermId: activeTerm?.id || null,
                activeTermName: activeTerm?.name || "None",
                promotionThreshold: c.reportSettings?.promotionThreshold ?? 40,
                totalStudents,
                totalClasses: c.classes.length,
                publishedCount,
                unpublishedCount: Math.max(0, totalStudents - publishedCount),
                publishRate,
                scoresRecorded,
                campusMeanScore,
                approvedClassReports,
            };
        })
    );

    return {
        institutionName: group.name,
        campusOverviews,
        campuses: campuses.map((c) => {
            const activeSession = c.sessions.find((s) => s.isActive) ?? c.sessions[0] ?? null;
            const activeTerm =
                activeSession?.terms.find((t) => t.isActive) ??
                activeSession?.terms[0] ??
                null;

            return {
                id: c.id,
                campusName: c.campusName || "Main Campus",
                status: c.status,
                promotionThreshold: c.reportSettings?.promotionThreshold ?? 40,
                activeSessionId: activeSession?.id || null,
                activeTermId: activeTerm?.id || null,
                sessions: c.sessions.map((s) => ({
                    id: s.id,
                    name: s.name,
                    isActive: s.isActive,
                    terms: s.terms.map((t) => ({
                        id: t.id,
                        name: t.name,
                        isActive: t.isActive,
                    })),
                })),
                classes: c.classes.map((cls) => ({
                    id: cls.id,
                    name: cls.name,
                    arms: cls.arms.map((a) => ({ id: a.id, name: a.name })),
                })),
            };
        }),
    };
}

export async function fetchDirectorReportCardStudents(
    groupId: string,
    params: {
        campusId: string;
        classId: string;
        classArmId?: string | null;
        sessionId: string;
        termId: string;
    }
) {
    const campus = await db.school.findFirst({
        where: { id: params.campusId, groupId },
        select: { id: true },
    });
    if (!campus) {
        return {
            ok: false as const,
            error: "Campus not found or outside your institution.",
            status: 404,
        };
    }

    const compiled = await loadCampusCompiledReportSheets({
        schoolId: campus.id,
        classId: params.classId,
        classArmId: params.classArmId || null,
        sessionId: params.sessionId,
        termId: params.termId,
    });

    return {
        ok: true as const,
        ...compiled,
    };
}

export async function fetchDirectorENotesOversight(
    group: DirectorGroupContext,
    filterCampusId?: string
) {
    const campuses = await db.school.findMany({
        where: { groupId: group.id },
        orderBy: { createdAt: "asc" },
        select: {
            id: true,
            name: true,
            campusName: true,
            status: true,
            classes: {
                orderBy: { name: "asc" },
                select: {
                    id: true,
                    name: true,
                    arms: {
                        orderBy: { name: "asc" },
                        select: { id: true, name: true },
                    },
                    subjects: {
                        orderBy: { name: "asc" },
                        select: { id: true, name: true },
                    },
                },
            },
        },
    });

    const campusIds = campuses.map((c) => c.id);

    const rawNotes = campusIds.length
        ? await db.eNote.findMany({
            where: {
                schoolId:
                    filterCampusId && campusIds.includes(filterCampusId)
                        ? filterCampusId
                        : { in: campusIds },
            },
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                title: true,
                description: true,
                fileName: true,
                fileUrl: true,
                fileSize: true,
                mimeType: true,
                schoolId: true,
                subjectId: true,
                targetArmIds: true,
                createdAt: true,
                school: {
                    select: { id: true, name: true, campusName: true, status: true },
                },
                subject: {
                    select: {
                        id: true,
                        name: true,
                        classId: true,
                        classArmId: true,
                        classArm: { select: { id: true, name: true } },
                        class: {
                            select: {
                                id: true,
                                name: true,
                                arms: {
                                    orderBy: { name: "asc" },
                                    select: { id: true, name: true },
                                },
                            },
                        },
                    },
                },
                uploader: {
                    select: { id: true, name: true, email: true, role: true },
                },
            },
        })
        : [];

    const notes = rawNotes.map((note) => {
        const classArms = note.subject?.class?.arms ?? [];
        const resolvedArmNames = resolveNoteArmNames(note.targetArmIds ?? [], classArms);
        const fallbackSubjectArm =
            resolvedArmNames.length === 0 && note.subject?.classArm?.name
                ? [note.subject.classArm.name]
                : resolvedArmNames;

        return {
            id: note.id,
            title: note.title,
            description: note.description ?? "",
            fileName: note.fileName,
            fileSize: note.fileSize,
            mimeType: note.mimeType,
            campusId: note.schoolId,
            campusName: note.school?.campusName || note.school?.name || "Main Campus",
            campusStatus: note.school?.status || "ACTIVE",
            classId: note.subject?.classId ?? "",
            className: note.subject?.class?.name ?? "General",
            subjectId: note.subjectId,
            subjectName: note.subject?.name ?? "Unknown Subject",
            targetArmIds: note.targetArmIds ?? [],
            targetArmNames: fallbackSubjectArm,
            uploaderName: note.uploader?.name || "Staff Member",
            uploaderRole: note.uploader?.role || "TEACHER",
            downloadUrl: `/api/enotes/${note.id}/download`,
            createdAt: note.createdAt.toISOString(),
        };
    });

    const campusSummaries = campuses.map((c) => {
        const campusNotes = notes.filter((n) => n.campusId === c.id);
        const totalSizeBytes = campusNotes.reduce((acc, n) => acc + (n.fileSize || 0), 0);
        const latestNote = campusNotes[0] ?? null;
        return {
            campusId: c.id,
            campusName: c.campusName || c.name || "Main Campus",
            status: c.status,
            noteCount: campusNotes.length,
            subjectCount: new Set(campusNotes.map((n) => `${n.className}::${n.subjectName}`)).size,
            contributorCount: new Set(campusNotes.map((n) => n.uploaderName)).size,
            totalSizeBytes,
            latestUploadAt: latestNote?.createdAt ?? null,
            classes: c.classes.map((cls) => ({
                id: cls.id,
                name: cls.name,
                arms: cls.arms,
                subjects: Array.from(new Set(cls.subjects.map((s) => s.name))).sort(),
            })),
        };
    });

    return {
        institutionName: group.name,
        campuses: campusSummaries,
        notes,
    };
}

