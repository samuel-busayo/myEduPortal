import { prisma } from "@/lib/db";
import { computeTermTeachingSchedule, sanitizeNonTeachingBlocks } from "./calendar";
import { projectPublishedSchemeForStakeholder } from "./workflow";

async function loadApprovedStakeholderSchemes(params: {
    schoolId: string;
    classId: string;
    classArmId?: string | null;
    excludedSubjectIds: string[];
    audience: "STUDENT" | "PARENT";
    sessionId?: string | null;
    termId?: string | null;
}) {
    const sessions = await prisma.academicSession.findMany({
        where: { schoolId: params.schoolId },
        include: { terms: { orderBy: { startDate: "asc" } } },
        orderBy: { startDate: "desc" },
    });

    const activeSession =
        sessions.find((s) => s.id === params.sessionId) ||
        sessions.find((s) => s.isActive) ||
        sessions[0] ||
        null;
    const activeTerm =
        activeSession?.terms.find((t) => t.id === params.termId) ||
        activeSession?.terms.find((t) => t.isActive) ||
        activeSession?.terms[0] ||
        null;

    if (!activeSession || !activeTerm) {
        return {
            sessions,
            activeSessionId: null,
            activeTermId: null,
            schedule: null,
            schemes: [],
        };
    }

    const calendar = await prisma.academicTermCalendar.findUnique({
        where: { termId: activeTerm.id },
    });

    const schedule = computeTermTeachingSchedule({
        termStartDate: activeTerm.startDate,
        termEndDate: activeTerm.endDate,
        resumptionDate: calendar?.resumptionDate || activeTerm.startDate,
        officialWeekOneStartDate: calendar?.officialWeekOneStartDate,
        weekOneVerified: Boolean(calendar?.weekOneVerified),
        plannedTeachingWeeks: calendar?.plannedTeachingWeeks ?? 12,
        nonTeachingBlocks: sanitizeNonTeachingBlocks(calendar?.nonTeachingBlocksJson),
    });

    const audiencePredicate =
        params.audience === "STUDENT"
            ? { publishedToStudents: true }
            : { publishedToParents: true };

    const armScopeFilter = params.classArmId
        ? { in: ["ALL", params.classArmId] }
        : { in: ["ALL"] };

    // Strict SELECT allowlist: never selects internal review comments, author metadata, or LessonNote content
    const rawSchemes = await prisma.schemeOfWork.findMany({
        where: {
            schoolId: params.schoolId,
            sessionId: activeSession.id,
            termId: activeTerm.id,
            classId: params.classId,
            status: "APPROVED",
            armScopeKey: armScopeFilter,
            ...(params.excludedSubjectIds.length > 0
                ? { subjectId: { notIn: params.excludedSubjectIds } }
                : {}),
            ...audiencePredicate,
        },
        select: {
            id: true,
            status: true,
            publishedToStudents: true,
            publishedToParents: true,
            currentVersion: true,
            subjectId: true,
            classId: true,
            subject: { select: { id: true, name: true } },
            class: { select: { id: true, name: true } },
            session: { select: { name: true } },
            term: { select: { name: true } },
            weeks: {
                orderBy: { weekNumber: "asc" },
                select: {
                    id: true,
                    weekNumber: true,
                    topic: true,
                    subtopic: true,
                    learningObjectivesJson: true,
                },
            },
            teachingProgress: {
                where: {
                    classId: params.classId,
                    armScopeKey: armScopeFilter,
                },
                select: {
                    schemeWeekId: true,
                    armScopeKey: true,
                    status: true,
                    updatedAt: true,
                },
            },
        },
        orderBy: { subject: { name: "asc" } },
    });

    const schemes = rawSchemes
        .map((sch) => {
            const progressByWeek = new Map<string, string>();
            for (const p of sch.teachingProgress) {
                const isExactArm =
                    params.classArmId && p.armScopeKey === params.classArmId;
                if (isExactArm || !progressByWeek.has(p.schemeWeekId)) {
                    progressByWeek.set(p.schemeWeekId, p.status);
                }
            }

            return projectPublishedSchemeForStakeholder({
                scheme: {
                    id: sch.id,
                    status: sch.status,
                    publishedToStudents: sch.publishedToStudents,
                    publishedToParents: sch.publishedToParents,
                    currentVersion: sch.currentVersion,
                    subjectId: sch.subjectId,
                    subjectName: sch.subject.name,
                    classId: sch.classId,
                    className: sch.class.name,
                    sessionName: sch.session.name,
                    termName: sch.term.name,
                    weeks: sch.weeks.map((wk) => ({
                        id: wk.id,
                        weekNumber: wk.weekNumber,
                        topic: wk.topic,
                        subtopic: wk.subtopic,
                        learningObjectivesJson: wk.learningObjectivesJson,
                        deliveryStatus: progressByWeek.get(wk.id) || "NOT_STARTED",
                    })),
                },
                audience: params.audience,
                schedule,
            });
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

    return {
        sessions: sessions.map((s) => ({
            id: s.id,
            name: s.name,
            isActive: s.isActive,
            terms: s.terms.map((t) => ({
                id: t.id,
                name: t.name,
                isActive: t.isActive,
            })),
        })),
        activeSessionId: activeSession.id,
        activeTermId: activeTerm.id,
        schedule: {
            weekOneVerified: schedule.weekOneVerified,
            currentVerifiedWeekNumber: schedule.currentVerifiedWeekNumber,
            plannedTeachingWeeks: schedule.plannedTeachingWeeks,
        },
        schemes,
    };
}

export async function getStudentPublishedCurriculum(params: {
    schoolId: string;
    userId: string;
    sessionId?: string | null;
    termId?: string | null;
}) {
    const student = await prisma.studentProfile.findFirst({
        where: {
            schoolId: params.schoolId,
            userId: params.userId,
            status: "ACTIVE",
        },
        select: {
            id: true,
            firstName: true,
            lastName: true,
            classId: true,
            classArmId: true,
            class: { select: { name: true } },
            classArm: { select: { name: true } },
            subjectExclusions: { select: { subjectId: true } },
        },
    });

    if (!student) {
        throw new Error("Active student profile not found for this campus.");
    }

    const data = await loadApprovedStakeholderSchemes({
        schoolId: params.schoolId,
        classId: student.classId,
        classArmId: student.classArmId,
        excludedSubjectIds: student.subjectExclusions.map((e) => e.subjectId),
        audience: "STUDENT",
        sessionId: params.sessionId,
        termId: params.termId,
    });

    return {
        student: {
            id: student.id,
            name: `${student.firstName} ${student.lastName}`.trim(),
            className: student.class.name,
            classArmName: student.classArm?.name || null,
        },
        ...data,
    };
}

export async function getParentPublishedCurriculum(params: {
    parentUserId: string;
    childId?: string | null;
    sessionId?: string | null;
    termId?: string | null;
}) {
    const parent = await prisma.parentProfile.findUnique({
        where: { userId: params.parentUserId },
        select: {
            id: true,
            students: {
                where: { status: "ACTIVE" },
                select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    schoolId: true,
                    classId: true,
                    classArmId: true,
                    school: { select: { id: true, name: true, campusName: true } },
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    subjectExclusions: { select: { subjectId: true } },
                },
                orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
            },
        },
    });

    if (!parent) {
        throw new Error("Parent profile not found.");
    }

    const wards = parent.students.map((w) => ({
        id: w.id,
        firstName: w.firstName,
        lastName: w.lastName,
        schoolId: w.schoolId,
        campusName: w.school.campusName || w.school.name,
        className: w.class.name,
        classArmName: w.classArm?.name || null,
    }));

    const selected =
        (params.childId
            ? parent.students.find((w) => w.id === params.childId)
            : null) || parent.students[0] || null;

    if (!selected) {
        return {
            children: wards,
            activeChild: null,
            sessions: [],
            activeSessionId: null,
            activeTermId: null,
            schedule: null,
            schemes: [],
        };
    }

    const data = await loadApprovedStakeholderSchemes({
        schoolId: selected.schoolId,
        classId: selected.classId,
        classArmId: selected.classArmId,
        excludedSubjectIds: selected.subjectExclusions.map((e) => e.subjectId),
        audience: "PARENT",
        sessionId: params.sessionId,
        termId: params.termId,
    });

    return {
        children: wards,
        activeChild: {
            id: selected.id,
            name: `${selected.firstName} ${selected.lastName}`.trim(),
            schoolId: selected.schoolId,
            campusName: selected.school.campusName || selected.school.name,
            className: selected.class.name,
            classArmName: selected.classArm?.name || null,
        },
        ...data,
    };
}

