import { prisma as db } from "@/lib/db";
import { resolveAssessmentCategory } from "@/lib/cbt-category";
import {
    fetchDirectorAdminsDirectory,
    fetchDirectorTeachersDirectory,
} from "@/lib/portal-director/oversight-queries";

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
    const group = await db.schoolGroup.findUnique({ where: { id: groupId } });
    if (!group) {
        return { campuses: [], admins: [], teachers: [] };
    }

    const [adminsDir, teachersDir] = await Promise.all([
        fetchDirectorAdminsDirectory(group),
        fetchDirectorTeachersDirectory(group),
    ]);

    return {
        campuses: adminsDir.campuses,
        admins: adminsDir.admins,
        teachers: teachersDir.teachers,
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
        return { tab: tab.toLowerCase(), campuses: [], summary: {}, rows: [] };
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
                const classMap: Record<string, number> = {};
                list.forEach((s) => {
                    const clsName = s.class?.name || "Unassigned";
                    classMap[clsName] = (classMap[clsName] || 0) + 1;
                });
                return {
                    campusId: c.id,
                    campusName: campusLabel(c.id),
                    status: c.status,
                    total: list.length,
                    active,
                    inactive: list.length - active,
                    male,
                    female,
                    maleCount: male,
                    femaleCount: female,
                    classes: classMap,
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
                    const [currentSession, totalClasses, totalSubjects] = await Promise.all([
                        db.academicSession.findFirst({
                            where: { schoolId: c.id, isActive: true },
                            include: { terms: { orderBy: { startDate: "asc" } } },
                        }),
                        db.class.count({ where: { schoolId: c.id } }),
                        db.subject.count({ where: { class: { schoolId: c.id } } }),
                    ]);
                    const activeTerm =
                        currentSession?.terms.find((t) => t.isActive) ??
                        (await db.academicTerm.findFirst({
                            where: { schoolId: c.id, isActive: true },
                            select: { id: true, name: true, sessionId: true },
                        }));
                    const scores = activeTerm
                        ? await db.score.findMany({
                            where: {
                                termId: activeTerm.id,
                                sessionId: activeTerm.sessionId,
                                student: { schoolId: c.id },
                            },
                            select: { totalScore: true },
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
                        status: c.status,
                        currentSessionName: currentSession?.name || "Not Configured",
                        currentTermName: activeTerm?.name || "None",
                        activeTerm: activeTerm?.name || "None",
                        totalClasses,
                        totalSubjects,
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
                    select: {
                        id: true,
                        schoolId: true,
                        assessmentType: true,
                        allowFileUpload: true,
                        status: true,
                    },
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
                const activeCount = ce.filter(
                    (e) => e.status === "ACTIVE" || e.status === "PUBLISHED"
                ).length;
                return {
                    campusId: c.id,
                    campusName: campusLabel(c.id),
                    status: c.status,
                    totalExams: ce.length,
                    totalAssessments: ce.length,
                    activeExams: ce.filter((e) => e.status === "ACTIVE").length,
                    activeCount,
                    cbtCount: ce.filter((e) => resolveAssessmentCategory(e) === "CBT").length,
                    cbpCount: ce.filter((e) => resolveAssessmentCategory(e) === "CBP").length,
                    cbeCount: ce.filter((e) => resolveAssessmentCategory(e) === "CBE").length,
                    totalSubmissions: cs.length,
                    submissionsCount: cs.length,
                    meanPercentage: avgPct,
                };
            });
            return { tab: "cbt", campuses: perCampus };
        }

        case "reports": {
            const perCampus = await Promise.all(
                campuses.map(async (c) => {
                    const [activeStudents, studentCount, totalScoresRecorded, termSubs, publishedCount] =
                        await Promise.all([
                            db.studentProfile.count({ where: { schoolId: c.id, status: "ACTIVE" } }),
                            db.studentProfile.count({ where: { schoolId: c.id } }),
                            db.score.count({
                                where: { term: { session: { schoolId: c.id } } },
                            }),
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
                        status: c.status,
                        studentCount,
                        activeStudents,
                        totalScoresRecorded,
                        submittedClasses: termSubs.filter((t) => t.status === "SUBMITTED").length,
                        approvedClasses: termSubs.filter((t) => t.status === "APPROVED").length,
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
                db.adminProfile.findMany({
                    where: { schoolId: { in: campusIds } },
                    include: { user: { select: { id: true, name: true, email: true } } },
                }),
                db.teacherProfile.findMany({
                    where: { user: { schoolId: { in: campusIds } } },
                    include: { user: { select: { id: true, name: true, email: true, schoolId: true } } },
                }),
                db.teacherSubject.findMany({
                    where: { teacher: { user: { schoolId: { in: campusIds } } } },
                    select: { teacher: { select: { user: { select: { schoolId: true } } } } },
                }),
            ]);

            const perCampus = campuses.map((c) => {
                const ca = admins.filter((a) => a.schoolId === c.id);
                const ct = teachers.filter((t) => t.user?.schoolId === c.id);
                const cas = assignments.filter((a) => a.teacher.user.schoolId === c.id);
                return {
                    campusId: c.id,
                    campusName: campusLabel(c.id),
                    status: c.status,
                    adminsCount: ca.length,
                    pendingAdmins: ca.filter((a) => a.isApproved === false).length,
                    approvedAdmins: ca.filter((a) => a.isApproved !== false).length,
                    teachersCount: ct.length,
                    subjectAllocations: cas.length,
                    admins: ca.map((a) => ({
                        id: a.id,
                        userId: a.user.id,
                        name: a.user.name,
                        email: a.user.email,
                        roleTitle: a.roleTitle,
                        isApproved: a.isApproved,
                    })),
                    teachers: ct.map((t) => ({
                        id: t.id,
                        userId: t.user?.id,
                        name: t.user?.name || `${t.firstName} ${t.lastName}`.trim(),
                        email: t.user?.email || "N/A",
                        phone: t.phone || null,
                    })),
                };
            });
            return { tab: "staff", campuses: perCampus };
        }
    }
}
