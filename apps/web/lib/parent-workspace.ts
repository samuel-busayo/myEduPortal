import { prisma } from "@/lib/db";
import { parseAnnouncementContent } from "@/lib/announcements";
import { isManualGradingRequired, resolveAssessmentCategory } from "@/lib/cbt-category";
import { calculateGrade, type GradingSystem } from "@/lib/grading";

export interface ParentScopeResolution {
    parentId: string;
    userId: string;
    homeSchoolId: string;
    groupId: string | null;
    groupCampusIds: string[];
    wardCampusIds: string[];
    accessibleSchoolIds: string[];
    students: any[];
}

export interface ParentAssessmentItem {
    examId: string;
    title: string;
    subjectId: string;
    subjectName: string;
    assessmentType: string;
    category: "CBT" | "CBP" | "CBE";
    isAssignment: boolean;
    totalScore: number;
    passMark: number | null;
    startAt: string;
    endAt: string;
    examStatus: string;
    attemptStatus:
    | "GRADED"
    | "PENDING_GRADING"
    | "IN_PROGRESS"
    | "REJECTED"
    | "MISSED"
    | "NOT_STARTED";
    wardScore: number | null;
    wardPercentage: number | null;
    wardGrade: string | null;
    submittedAt: string | null;
    durationMinutes: number | null;
    totalQuestions: number;
    objectiveQuestionsCount: number;
    correctQuestionsCount: number | null;
    answeredQuestionsCount: number | null;
    classAverageScore: number | null;
    classAveragePct: number | null;
    classHighestScore: number | null;
    classHighestPct: number | null;
    cohortSize: number;
    wardRank: number | null;
    rejectionReason: string | null;
}

export interface ParentAssessmentSubjectStat {
    subjectId: string;
    subjectName: string;
    gradedCount: number;
    totalCount: number;
    wardAveragePct: number | null;
    classAveragePct: number | null;
    highestPct: number | null;
}

export interface ParentAssessmentInsight {
    tone: "positive" | "info" | "warning";
    title: string;
    detail: string;
}

export interface ParentAssessmentAnalytics {
    summary: {
        totalAssessments: number;
        testsExamsCount: number;
        assignmentsCount: number;
        attemptedCount: number;
        gradedCount: number;
        pendingGradingCount: number;
        missedCount: number;
        overallWardAvgPct: number | null;
        overallClassAvgPct: number | null;
        testsExamsAvgPct: number | null;
        assignmentsAvgPct: number | null;
        aboveAverageCount: number;
    };
    insights: ParentAssessmentInsight[];
    subjectBreakdown: ParentAssessmentSubjectStat[];
    assessments: ParentAssessmentItem[];
}

export function formatSchoolCampusLabel(school?: {
    name?: string | null;
    campusName?: string | null;
} | null): string {
    if (!school) return "Main Campus";
    return school.campusName || school.name || "Main Campus";
}

function getStandardAssessmentGrade(pct: number): string {
    if (pct >= 75) return "A";
    if (pct >= 65) return "B";
    if (pct >= 55) return "C";
    if (pct >= 45) return "D";
    if (pct >= 40) return "E";
    return "F";
}

/**
 * Resolves all active campuses belonging to the same SchoolGroup as `schoolId`.
 * For standalone schools without a `groupId`, returns `[schoolId]`.
 */
export async function resolveGroupCampusIdsForSchool(schoolId: string): Promise<{
    groupId: string | null;
    campusIds: string[];
}> {
    const school = await prisma.school.findUnique({
        where: { id: schoolId },
        select: { id: true, groupId: true },
    });
    if (!school) return { groupId: null, campusIds: [schoolId] };
    if (!school.groupId) return { groupId: null, campusIds: [school.id] };

    const campuses = await prisma.school.findMany({
        where: { groupId: school.groupId, status: "ACTIVE", deletedAt: null },
        select: { id: true },
    });
    const ids = Array.from(new Set([school.id, ...campuses.map((c) => c.id)]));
    return { groupId: school.groupId, campusIds: ids };
}

/**
 * Resolves a parent's home school, sibling group campuses, and every active campus
 * where they have a linked ward so multi-campus families work seamlessly.
 */
export async function resolveParentScope(userId: string): Promise<ParentScopeResolution | null> {
    const parent = await prisma.parentProfile.findUnique({
        where: { userId },
        include: {
            school: {
                select: {
                    id: true,
                    name: true,
                    campusName: true,
                    groupId: true,
                    status: true,
                    deletedAt: true,
                    subdomain: true,
                    logoUrl: true,
                    themePrimary: true,
                    themeSecondary: true,
                    group: {
                        select: {
                            id: true,
                            name: true,
                            subdomain: true,
                            status: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
                        },
                    },
                },
            },
            students: {
                where: { status: "ACTIVE" },
                include: {
                    school: {
                        select: {
                            id: true,
                            name: true,
                            campusName: true,
                            groupId: true,
                            status: true,
                            deletedAt: true,
                            subdomain: true,
                            logoUrl: true,
                            themePrimary: true,
                            themeSecondary: true,
                        },
                    },
                    class: {
                        select: {
                            id: true,
                            name: true,
                            classTeachers: {
                                where: { classArmId: null },
                                take: 1,
                                include: {
                                    teacher: {
                                        select: {
                                            firstName: true,
                                            lastName: true,
                                            user: { select: { name: true, email: true } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    classArm: {
                        select: {
                            id: true,
                            name: true,
                            classTeachers: {
                                take: 1,
                                include: {
                                    teacher: {
                                        select: {
                                            firstName: true,
                                            lastName: true,
                                            user: { select: { name: true, email: true } },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    reportStatuses: {
                        include: {
                            term: { select: { id: true, name: true, endDate: true, startDate: true } },
                            session: { select: { id: true, name: true, startDate: true } },
                        },
                        orderBy: [
                            { session: { startDate: "desc" } },
                            { term: { startDate: "desc" } },
                        ],
                    },
                },
                orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
            },
        },
    });

    if (!parent) return null;

    const { groupId, campusIds: groupCampusIds } = await resolveGroupCampusIdsForSchool(
        parent.schoolId
    );

    const activeWardCampuses = Array.from(
        new Set(
            parent.students
                .filter((s) => s.school && s.school.status === "ACTIVE" && s.school.deletedAt === null)
                .map((s) => s.schoolId)
        )
    );
    const accessibleSchoolIds = Array.from(new Set([parent.schoolId, ...activeWardCampuses]));

    return {
        parentId: parent.id,
        userId: parent.userId,
        homeSchoolId: parent.schoolId,
        groupId,
        groupCampusIds,
        wardCampusIds: activeWardCampuses,
        accessibleSchoolIds,
        students: parent.students,
    };
}

/**
 * Loads announcements targeted to PARENTS across all campuses where the parent has active access.
 */
export async function getParentMessagesAcrossCampuses(
    parentId: string,
    schoolIds: string[],
    campusLabelMap?: Map<string, string>
) {
    const cleanIds = Array.from(new Set(schoolIds.filter(Boolean)));
    if (cleanIds.length === 0) return { messages: [], unreadCount: 0 };

    const [rawMessages, readEntries] = await Promise.all([
        prisma.parentMessage.findMany({
            where: { schoolId: { in: cleanIds } },
            include: { school: { select: { id: true, name: true, campusName: true } } },
            orderBy: { createdAt: "desc" },
            take: 80,
        }),
        prisma.parentMessageRead.findMany({
            where: { parentId },
            select: { parentMessageId: true },
        }),
    ]);

    const readSet = new Set(readEntries.map((r) => r.parentMessageId));
    const messages = rawMessages
        .map((m) => {
            const parsed = parseAnnouncementContent(m.content);
            if (parsed.targets.length > 0 && !parsed.targets.includes("PARENTS")) {
                return null;
            }
            const campusName =
                campusLabelMap?.get(m.schoolId) || formatSchoolCampusLabel(m.school);
            return {
                id: m.id,
                schoolId: m.schoolId,
                campusName,
                title: m.title,
                content: parsed.body,
                body: parsed.body,
                targets: parsed.targets,
                senderName: parsed.senderName || "School Administration",
                attachment: parsed.attachment,
                createdAt: m.createdAt,
                isRead: readSet.has(m.id),
            };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const unreadCount = messages.filter((m) => !m.isRead).length;
    return { messages, unreadCount };
}

/**
 * Compiles comprehensive analytics, class cohort benchmarks, and insights for every
 * CBT/CBP/CBE test, exam, and assignment a ward sits for.
 */
export async function compileParentAssessmentAnalytics(student: {
    id: string;
    schoolId: string;
    classId: string;
    classArmId?: string | null;
}): Promise<ParentAssessmentAnalytics> {
    const classWideArmConditions: any[] = [
        { classArmId: null, targetArmIds: { isEmpty: true } },
        { classArmId: null, targetArmIds: { equals: [] } },
    ];
    const armFilter = student.classArmId
        ? {
            OR: [
                { classArmId: student.classArmId },
                { targetArmIds: { has: student.classArmId } },
                ...classWideArmConditions,
            ],
        }
        : { OR: classWideArmConditions };

    const [exclusions, examsRaw, reportSettings, gradingSystems] = await Promise.all([
        prisma.studentSubjectExclusion.findMany({
            where: { studentId: student.id },
            select: { subjectId: true },
        }),
        prisma.exam.findMany({
            where: {
                schoolId: student.schoolId,
                classId: student.classId,
                ...armFilter,
                status: { in: ["PUBLISHED", "ACTIVE", "CLOSED"] },
            },
            include: {
                subject: { select: { id: true, name: true } },
                questions: { select: { id: true, questionType: true } },
            },
            orderBy: { startAt: "desc" },
        }),
        prisma.reportSettings.findUnique({ where: { schoolId: student.schoolId } }),
        prisma.gradingSystem.findMany({
            where: { schoolId: student.schoolId },
            include: { rules: { orderBy: { minScore: "desc" } } },
        }),
    ]);

    const excludedIds = new Set(exclusions.map((e) => e.subjectId));
    const exams = examsRaw.filter((ex) => !excludedIds.has(ex.subjectId));

    const preferredGrading: GradingSystem | null =
        gradingSystems.find((g) => g.id === reportSettings?.gradingSystemId) ??
        gradingSystems.find((g) => g.isDefault) ??
        gradingSystems[0] ??
        null;

    if (exams.length === 0) {
        return {
            summary: {
                totalAssessments: 0,
                testsExamsCount: 0,
                assignmentsCount: 0,
                attemptedCount: 0,
                gradedCount: 0,
                pendingGradingCount: 0,
                missedCount: 0,
                overallWardAvgPct: null,
                overallClassAvgPct: null,
                testsExamsAvgPct: null,
                assignmentsAvgPct: null,
                aboveAverageCount: 0,
            },
            insights: [],
            subjectBreakdown: [],
            assessments: [],
        };
    }

    const examIds = exams.map((e) => e.id);
    const [allSubmissions, wardAnswers] = await Promise.all([
        prisma.examSubmission.findMany({
            where: {
                examId: { in: examIds },
                OR: [{ syncStatus: "SYNCED" }, { rejectionReason: { not: null } }],
            },
            select: {
                id: true,
                examId: true,
                studentId: true,
                score: true,
                percentage: true,
                grade: true,
                status: true,
                startedAt: true,
                submittedAt: true,
                rejectionReason: true,
            },
        }),
        prisma.examAnswer.findMany({
            where: {
                submission: {
                    examId: { in: examIds },
                    studentId: student.id,
                },
            },
            select: {
                submissionId: true,
                isCorrect: true,
                question: { select: { questionType: true } },
            },
        }),
    ]);

    const submissionsByExam = new Map<string, typeof allSubmissions>();
    for (const sub of allSubmissions) {
        const list = submissionsByExam.get(sub.examId) || [];
        list.push(sub);
        submissionsByExam.set(sub.examId, list);
    }

    const answersBySubmission = new Map<string, typeof wardAnswers>();
    for (const ans of wardAnswers) {
        const list = answersBySubmission.get(ans.submissionId) || [];
        list.push(ans);
        answersBySubmission.set(ans.submissionId, list);
    }

    const now = new Date();
    const assessments: ParentAssessmentItem[] = [];

    for (const ex of exams) {
        const totalMax = Number(ex.totalScore || 100);
        const category = resolveAssessmentCategory({
            assessmentType: ex.assessmentType,
            allowFileUpload: ex.allowFileUpload,
            questions: ex.questions,
        });
        const manualRequired = isManualGradingRequired({
            assessmentType: ex.assessmentType,
            allowFileUpload: ex.allowFileUpload,
            questions: ex.questions,
        });
        const isAssignment = (ex.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT");
        const peers = submissionsByExam.get(ex.id) || [];
        const wardSub = peers.find((s) => s.studentId === student.id) || null;

        const isSubmissionGraded = (s: (typeof allSubmissions)[number]): boolean => {
            if (s.rejectionReason && !s.submittedAt) return false;
            if (s.status === "IN_PROGRESS" && !s.submittedAt) return false;
            if (manualRequired) {
                return s.status === "GRADED" && s.score !== null && s.score !== undefined;
            }
            return s.score !== null && s.score !== undefined;
        };

        const gradedPeers = peers.filter(isSubmissionGraded);
        const peerScores = gradedPeers
            .map((s) => Number(s.score ?? 0))
            .sort((a, b) => b - a);
        const cohortSize = peerScores.length;
        const classAverageScore = cohortSize
            ? parseFloat((peerScores.reduce((a, b) => a + b, 0) / cohortSize).toFixed(1))
            : null;
        const classAveragePct =
            classAverageScore !== null && totalMax > 0
                ? parseFloat(((classAverageScore / totalMax) * 100).toFixed(1))
                : null;
        const classHighestScore = cohortSize ? parseFloat((peerScores[0] ?? 0).toFixed(1)) : null;
        const classHighestPct =
            classHighestScore !== null && totalMax > 0
                ? parseFloat(((classHighestScore / totalMax) * 100).toFixed(1))
                : null;

        let attemptStatus: ParentAssessmentItem["attemptStatus"] = "NOT_STARTED";
        let wardScore: number | null = null;
        let wardPercentage: number | null = null;
        let wardGrade: string | null = null;
        let wardRank: number | null = null;
        let durationMinutes: number | null = null;
        let correctQuestionsCount: number | null = null;
        let answeredQuestionsCount: number | null = null;

        const totalQuestions = ex.questions.length;
        const objectiveQuestionsCount = ex.questions.filter(
            (q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL"
        ).length;

        if (wardSub) {
            if (wardSub.rejectionReason && !wardSub.submittedAt) {
                attemptStatus = "REJECTED";
            } else if (wardSub.status === "IN_PROGRESS" && !wardSub.submittedAt) {
                attemptStatus = "IN_PROGRESS";
            } else if (!isSubmissionGraded(wardSub)) {
                attemptStatus = "PENDING_GRADING";
            } else {
                attemptStatus = "GRADED";
                wardScore = parseFloat(Number(wardSub.score ?? 0).toFixed(1));
                wardPercentage =
                    wardSub.percentage !== null && wardSub.percentage !== undefined
                        ? parseFloat(Number(wardSub.percentage).toFixed(1))
                        : totalMax > 0
                            ? parseFloat(((wardScore / totalMax) * 100).toFixed(1))
                            : 0;
                wardGrade =
                    wardSub.grade ||
                    (preferredGrading
                        ? calculateGrade(wardPercentage, preferredGrading).grade
                        : getStandardAssessmentGrade(wardPercentage));
                wardRank =
                    1 +
                    peerScores.filter((peerVal) => peerVal > (wardScore as number)).length;

                const wardSubAnswers = answersBySubmission.get(wardSub.id) || [];
                answeredQuestionsCount = wardSubAnswers.length;
                if (objectiveQuestionsCount > 0) {
                    correctQuestionsCount = wardSubAnswers.filter(
                        (a) =>
                            (a.question?.questionType || "MCQ").toUpperCase() !== "PRACTICAL" &&
                            Boolean(a.isCorrect)
                    ).length;
                }
            }

            if (wardSub.startedAt && wardSub.submittedAt) {
                const mins = Math.max(
                    1,
                    Math.round(
                        (new Date(wardSub.submittedAt).getTime() -
                            new Date(wardSub.startedAt).getTime()) /
                        60000
                    )
                );
                durationMinutes = mins;
            }
        } else if (ex.status === "CLOSED" || new Date(ex.endAt) < now) {
            attemptStatus = "MISSED";
        }

        assessments.push({
            examId: ex.id,
            title: ex.title,
            subjectId: ex.subjectId,
            subjectName: ex.subject?.name || "Subject",
            assessmentType: ex.assessmentType || category,
            category,
            isAssignment,
            totalScore: totalMax,
            passMark: ex.passMark ?? null,
            startAt: ex.startAt.toISOString(),
            endAt: ex.endAt.toISOString(),
            examStatus: ex.status,
            attemptStatus,
            wardScore,
            wardPercentage,
            wardGrade,
            submittedAt: wardSub?.submittedAt ? wardSub.submittedAt.toISOString() : null,
            durationMinutes,
            totalQuestions,
            objectiveQuestionsCount,
            correctQuestionsCount,
            answeredQuestionsCount,
            classAverageScore,
            classAveragePct,
            classHighestScore,
            classHighestPct,
            cohortSize,
            wardRank,
            rejectionReason: wardSub?.rejectionReason || null,
        });
    }

    const gradedItems = assessments.filter((a) => a.attemptStatus === "GRADED");
    const pendingGradingCount = assessments.filter(
        (a) => a.attemptStatus === "PENDING_GRADING"
    ).length;
    const missedCount = assessments.filter((a) => a.attemptStatus === "MISSED").length;
    const attemptedCount = assessments.filter((a) =>
        ["GRADED", "PENDING_GRADING", "IN_PROGRESS"].includes(a.attemptStatus)
    ).length;

    const avgPct = (items: ParentAssessmentItem[]): number | null => {
        const vals = items
            .map((x) => x.wardPercentage)
            .filter((v): v is number => v !== null && v !== undefined);
        if (!vals.length) return null;
        return parseFloat((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
    };

    const classVals = gradedItems
        .map((x) => x.classAveragePct)
        .filter((v): v is number => v !== null && v !== undefined);

    const overallWardAvgPct = avgPct(gradedItems);
    const overallClassAvgPct = classVals.length
        ? parseFloat((classVals.reduce((a, b) => a + b, 0) / classVals.length).toFixed(1))
        : null;

    const testsExamsAvgPct = avgPct(gradedItems.filter((a) => !a.isAssignment));
    const assignmentsAvgPct = avgPct(gradedItems.filter((a) => a.isAssignment));
    const aboveAverageCount = gradedItems.filter(
        (a) =>
            a.wardPercentage !== null &&
            a.classAveragePct !== null &&
            a.wardPercentage >= a.classAveragePct
    ).length;

    // Group per subject
    const subjectMap = new Map<string, ParentAssessmentItem[]>();
    for (const item of assessments) {
        const list = subjectMap.get(item.subjectId) || [];
        list.push(item);
        subjectMap.set(item.subjectId, list);
    }

    const subjectBreakdown: ParentAssessmentSubjectStat[] = Array.from(subjectMap.entries())
        .map(([subjectId, items]) => {
            const subGraded = items.filter(
                (i) => i.attemptStatus === "GRADED" && i.wardPercentage !== null
            );
            const subClassVals = subGraded
                .map((i) => i.classAveragePct)
                .filter((v): v is number => v !== null);
            const subWardPcts = subGraded.map((i) => i.wardPercentage as number);
            return {
                subjectId,
                subjectName: items[0]?.subjectName || "Subject",
                gradedCount: subGraded.length,
                totalCount: items.length,
                wardAveragePct: subWardPcts.length
                    ? parseFloat(
                        (subWardPcts.reduce((a, b) => a + b, 0) / subWardPcts.length).toFixed(1)
                    )
                    : null,
                classAveragePct: subClassVals.length
                    ? parseFloat(
                        (subClassVals.reduce((a, b) => a + b, 0) / subClassVals.length).toFixed(1)
                    )
                    : null,
                highestPct: subWardPcts.length ? Math.max(...subWardPcts) : null,
            };
        })
        .sort((a, b) => (b.wardAveragePct ?? -1) - (a.wardAveragePct ?? -1));

    // Deterministic Coaching Insights
    const insights: ParentAssessmentInsight[] = [];
    if (overallWardAvgPct !== null && overallClassAvgPct !== null) {
        const delta = parseFloat((overallWardAvgPct - overallClassAvgPct).toFixed(1));
        if (delta >= 5) {
            insights.push({
                tone: "positive",
                title: "Outperforming Class Benchmark",
                detail: `Overall assessment average (${overallWardAvgPct}%) is ${delta}% above the class cohort mean (${overallClassAvgPct}%).`,
            });
        } else if (delta <= -5) {
            insights.push({
                tone: "warning",
                title: "Trailing Class Mean",
                detail: `Overall assessment average (${overallWardAvgPct}%) is ${Math.abs(delta)}% below the class cohort average (${overallClassAvgPct}%).`,
            });
        } else {
            insights.push({
                tone: "info",
                title: "Steady With Class Pace",
                detail: `Overall assessment average (${overallWardAvgPct}%) tracks closely alongside the class benchmark (${overallClassAvgPct}%).`,
            });
        }
    }

    const gradedSubjects = subjectBreakdown.filter((s) => s.wardAveragePct !== null);
    if (gradedSubjects.length > 0) {
        const best = gradedSubjects[0];
        if (best) {
            insights.push({
                tone: "positive",
                title: `Top Subject: ${best.subjectName}`,
                detail: `Averaging ${best.wardAveragePct}% across ${best.gradedCount} graded assessment${best.gradedCount === 1 ? "" : "s"}${best.classAveragePct !== null ? ` (class avg ${best.classAveragePct}%)` : ""
                    }.`,
            });
        }
        const lowest = gradedSubjects[gradedSubjects.length - 1];
        if (lowest && gradedSubjects.length > 1 && (lowest.wardAveragePct ?? 100) < 60) {
            insights.push({
                tone: "warning",
                title: `Support Opportunity: ${lowest.subjectName}`,
                detail: `Currently at ${lowest.wardAveragePct}% across graded tests/assignments — focused practice can boost upcoming term marks.`,
            });
        }
    }

    if (pendingGradingCount > 0) {
        insights.push({
            tone: "info",
            title: `${pendingGradingCount} Submission${pendingGradingCount === 1 ? "" : "s"} Awaiting Grading`,
            detail: "Practical/written assessments (CBP/CBE) remain hidden as Pending Grading until the subject teacher finalizes scores.",
        });
    }

    if (missedCount > 0) {
        insights.push({
            tone: "warning",
            title: `${missedCount} Closed Assessment${missedCount === 1 ? "" : "s"} Missed`,
            detail: "Check deadlines early to prevent missing scheduled tests or assignments before the portal window closes.",
        });
    }

    return {
        summary: {
            totalAssessments: assessments.length,
            testsExamsCount: assessments.filter((a) => !a.isAssignment).length,
            assignmentsCount: assessments.filter((a) => a.isAssignment).length,
            attemptedCount,
            gradedCount: gradedItems.length,
            pendingGradingCount,
            missedCount,
            overallWardAvgPct,
            overallClassAvgPct,
            testsExamsAvgPct,
            assignmentsAvgPct,
            aboveAverageCount,
        },
        insights: insights.slice(0, 4),
        subjectBreakdown,
        assessments,
    };
}

