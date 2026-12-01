import { prisma as db } from "@/lib/db";
import { resolveAssessmentCategory } from "@/lib/cbt-category";
import { decryptPassword } from "@/lib/password-vault";

export async function resolveDirectorGroup(userId: string, role: string) {
    if (role === "SUPERADMIN") {
        const g = await db.schoolGroup.findFirst({ orderBy: { createdAt: "asc" } });
        return g;
    }
    const profile = await db.directorProfile.findUnique({
        where: { userId },
        include: { group: true },
    });
    return profile?.group ?? null;
}

export async function getDirectorStaffVault(groupId: string) {
    const campuses = await db.school.findMany({
        where: { groupId, deletedAt: null },
        select: { id: true, name: true, campusName: true, status: true },
        orderBy: { createdAt: "asc" },
    });
    const campusIds = campuses.map((c) => c.id);
    const campusNameById = new Map(campuses.map((c) => [c.id, c.campusName || c.name]));

    if (campusIds.length === 0) {
        return { campuses: [], admins: [], teachers: [] };
    }

    const [adminsRaw, teachersRaw] = await Promise.all([
        db.user.findMany({
            where: { schoolId: { in: campusIds }, role: "ADMIN" },
            select: {
                id: true,
                name: true,
                email: true,
                schoolId: true,
                encryptedPassword: true,
                createdAt: true,
                adminProfile: { select: { id: true, roleTitle: true, isApproved: true } },
            },
            orderBy: [{ name: "asc" }],
        }),
        db.teacherProfile.findMany({
            where: { user: { schoolId: { in: campusIds } } },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        schoolId: true,
                        encryptedPassword: true,
                        createdAt: true,
                    },
                },
                subjectAssignments: {
                    include: {
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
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
        }),
    ]);

    return {
        campuses: campuses.map((c) => ({
            id: c.id,
            campusName: c.campusName || c.name,
            status: c.status,
        })),
        admins: adminsRaw.map((a) => ({
            userId: a.id,
            adminProfileId: a.adminProfile?.id || a.id,
            name: a.name,
            email: a.email,
            campusId: a.schoolId || "",
            campusName: (a.schoolId && campusNameById.get(a.schoolId)) || "Campus",
            roleTitle: a.adminProfile?.roleTitle || "Campus Administrator",
            isApproved: a.adminProfile?.isApproved ?? true,
            password: decryptPassword(a.encryptedPassword) || null,
            createdAt: a.createdAt,
        })),
        teachers: teachersRaw.map((t) => ({
            teacherProfileId: t.id,
            userId: t.user.id,
            name: t.user.name,
            email: t.user.email,
            phone: t.phone || "",
            gender: t.gender || "",
            campusId: t.user.schoolId || "",
            campusName: (t.user.schoolId && campusNameById.get(t.user.schoolId)) || "Campus",
            password: decryptPassword(t.user.encryptedPassword) || null,
            subjectsCount: t.subjectAssignments.length,
            subjectsSummary: t.subjectAssignments
                .map((s) => `${s.subject.name} (${s.class.name})`)
                .slice(0, 6),
            classTeacherOf: t.classTeacherRoles.map(
                (ct) => `${ct.class.name}${ct.classArm ? ` ${ct.classArm.name}` : ""}`
            ),
            createdAt: t.user.createdAt,
        })),
    };
}

export async function getDirectorAnalyticsData(groupId: string, tab: string) {
    const campuses = await db.school.findMany({
        where: { groupId, deletedAt: null },
        select: { id: true, name: true, campusName: true, status: true },
        orderBy: { createdAt: "asc" },
    });
    const campusIds = campuses.map((c) => c.id);
    const campusLabel = (id: string) => {
        const c = campuses.find((x) => x.id === id);
        return c?.campusName || c?.name || "Campus";
    };

    if (campusIds.length === 0) {
        return { campuses: [], summary: {}, rows: [] };
    }

    switch (tab.toLowerCase()) {
        case "students": {
            const students = await db.studentProfile.findMany({
                where: { schoolId: { in: campusIds } },
                select: {
                    schoolId: true,
                    status: true,
                    gender: true,
                    class: { select: { name: true } },
                },
            });
            const perCampus = campuses.map((c) => {
                const list = students.filter((s) => s.schoolId === c.id);
                const active = list.filter((s) => s.status === "ACTIVE").length;
                const male = list.filter((s) => s.gender?.toUpperCase() === "MALE").length;
                const female = list.filter((s) => s.gender?.toUpperCase() === "FEMALE").length;
                return {
                    campusId: c.id,
                    campusName: campusLabel(c.id),
                    total: list.length,
                    active,
                    inactive: list.length - active,
                    male,
                    female,
                };
            });
            return {
                tab: "students",
                summary: {
                    total: students.length,
                    active: students.filter((s) => s.status === "ACTIVE").length,
                    male: students.filter((s) => s.gender?.toUpperCase() === "MALE").length,
                    female: students.filter((s) => s.gender?.toUpperCase() === "FEMALE").length,
                },
                campuses: perCampus,
            };
        }

        case "academics": {
            const perCampus = await Promise.all(
                campuses.map(async (c) => {
                    const activeTerm = await db.academicTerm.findFirst({
                        where: { schoolId: c.id, isActive: true },
                        select: { id: true, name: true, sessionId: true },
                    });
                    const scores = activeTerm
                        ? await db.score.findMany({
                              where: { termId: activeTerm.id, sessionId: activeTerm.sessionId, student: { schoolId: c.id } },
                              select: { totalScore: true, subject: { select: { name: true } } },
                          })
                        : [];
                    const valid = scores.filter((s) => s.totalScore !== null);
                    const avg = valid.length
                        ? parseFloat(
                              (
                                  valid.reduce((sum, s) => sum + Number(s.totalScore || 0), 0) /
                                  valid.length
                              ).toFixed(1)
                          )
                        : 0;
                    const passCount = valid.filter((s) => Number(s.totalScore || 0) >= 50).length;
                    return {
                        campusId: c.id,
                        campusName: campusLabel(c.id),
                        activeTerm: activeTerm?.name || "None",
                        scoresRecorded: valid.length,
                        meanScore: avg,
                        passRate: valid.length ? Math.round((passCount / valid.length) * 100) : 0,
                    };
                })
            );
            return { tab: "academics", campuses: perCampus };
        }

        case "cbt": {
            const [exams, submissions] = await Promise.all([
                db.exam.findMany({
                    where: { schoolId: { in: campusIds } },
                    select: { id: true, schoolId: true, assessmentType: true, allowFileUpload: true, status: true },
                }),
                db.examSubmission.findMany({
                    where: { schoolId: { in: campusIds } },
                    select: { schoolId: true, status: true, percentage: true },
                }),
            ]);

            const perCampus = campuses.map((c) => {
                const ce = exams.filter((e) => e.schoolId === c.id);
                const cs = submissions.filter((s) => s.schoolId === c.id);
                const graded = cs.filter((s) => s.percentage !== null);
                const avgPct = graded.length
                    ? parseFloat(
                          (
                              graded.reduce((sum, s) => sum + Number(s.percentage || 0), 0) /
                              graded.length
                          ).toFixed(1)
                      )
                    : 0;
                return {
                    campusId: c.id,
                    campusName: campusLabel(c.id),
                    totalAssessments: ce.length,
                    activeCount: ce.filter((e) => e.status === "ACTIVE" || e.status === "PUBLISHED").length,
                    cbtCount: ce.filter((e) => resolveAssessmentCategory(e) === "CBT").length,
                    cbpCount: ce.filter((e) => resolveAssessmentCategory(e) === "CBP").length,
                    cbeCount: ce.filter((e) => resolveAssessmentCategory(e) === "CBE").length,
                    submissionsCount: cs.length,
                    meanPercentage: avgPct,
                };
            });
            return { tab: "cbt", campuses: perCampus };
        }

        case "reports": {
            const perCampus = await Promise.all(
                campuses.map(async (c) => {
                    const [activeStudents, termSubs, publishedCount] = await Promise.all([
                        db.studentProfile.count({ where: { schoolId: c.id, status: "ACTIVE" } }),
                        db.termlyReportSubmission.findMany({
                            where: { schoolId: c.id },
                            select: { status: true },
                        }),
                        db.studentReportStatus.count({
                            where: { student: { schoolId: c.id }, isPublished: true },
                        }),
                    ]);
                    return {
                        campusId: c.id,
                        campusName: campusLabel(c.id),
                        activeStudents,
                        submittedClasses: termSubs.filter((t) => t.status === "SUBMITTED").length,
                        publishedClasses: termSubs.filter((t) => t.status === "PUBLISHED").length,
                        publishedStudentReports: publishedCount,
                    };
                })
            );
            return { tab: "reports", campuses: perCampus };
        }

        case "staff":
        default: {
            const [admins, teachers, assignments] = await Promise.all([
                db.user.findMany({
                    where: { schoolId: { in: campusIds }, role: "ADMIN" },
                    include: { adminProfile: { select: { isApproved: true } } },
                }),
                db.teacherProfile.findMany({
                    where: { user: { schoolId: { in: campusIds } } },
                    select: { id: true, user: { select: { schoolId: true } } },
                }),
                db.teacherSubject.findMany({
                    where: { teacher: { user: { schoolId: { in: campusIds } } } },
                    select: { teacher: { select: { user: { select: { schoolId: true } } } } },
                }),
            ]);

            const perCampus = campuses.map((c) => {
                const ca = admins.filter((a) => a.schoolId === c.id);
                const ct = teachers.filter((t) => t.user.schoolId === c.id);
                const cas = assignments.filter((a) => a.teacher.user.schoolId === c.id);
                return {
                    campusId: c.id,
                    campusName: campusLabel(c.id),
                    adminsCount: ca.length,
                    pendingAdmins: ca.filter((a) => a.adminProfile?.isApproved === false).length,
                    teachersCount: ct.length,
                    subjectAllocations: cas.length,
                };
            });
            return { tab: "staff", campuses: perCampus };
        }
    }
}

