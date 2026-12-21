import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";
import { AssessmentHubClient, AssessmentRecord } from "@/app/(portal)/admin/cbt/assessment-hub-client";

export default async function TeacherCBTPage({
    searchParams
}: {
    searchParams: Promise<{
        classId?: string;
        startDate?: string;
        endDate?: string;
        sessionId?: string;
        termId?: string;
        type?: string;
        hub?: string;
        tab?: string;
    }>;
}) {
    const { classId, startDate, endDate, sessionId, termId, type, hub, tab } = await searchParams;
    const session = await getCachedSession();
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    // Parallelize teacher profile, sessions, and terms in batch 1 (branding is handled by PortalLayout)
    const [teacherProfile, sessions, terms] = await Promise.all([
        (prisma as any).teacherProfile.findUnique({
            where: { userId: user.id },
            select: {
                id: true,
                subjectAssignments: {
                    select: {
                        subjectId: true,
                        classId: true,
                        classArmId: true,
                        subject: { select: { id: true, name: true } },
                        class: {
                            select: {
                                id: true,
                                name: true,
                                arms: { select: { id: true, name: true } },
                                _count: { select: { students: true } },
                            },
                        },
                    },
                },
            },
        }),
        (prisma as any).academicSession.findMany({
            where: { schoolId: user.schoolId },
            select: { id: true, name: true, startDate: true, endDate: true, isActive: true },
            orderBy: { startDate: "desc" }
        }),
        (prisma as any).academicTerm.findMany({
            where: { schoolId: user.schoolId },
            select: { id: true, name: true, sessionId: true, startDate: true, endDate: true, isActive: true },
            orderBy: { startDate: "desc" }
        })
    ]);

    if (!teacherProfile) redirect("/teacher");

    const subjectIds = teacherProfile.subjectAssignments.map((a: any) => a.subjectId);
    const classIds = teacherProfile.subjectAssignments.map((a: any) => a.classId);

    // Build unique classes for filter from assignments
    const classesForFilter = Array.from(new Map<string, any>(
        teacherProfile.subjectAssignments.map((a: any) => [
            a.class.id,
            {
                id: a.class.id,
                name: a.class.name,
                arms: a.class.arms || [],
                subjects: teacherProfile.subjectAssignments
                    .filter((sa: any) => sa.classId === a.class.id)
                    .map((sa: any) => ({ id: sa.subject.id, name: sa.subject.name })),
                _count: a.class._count || { students: 0 }
            }
        ])
    ).values()).sort((a, b) => a.name.localeCompare(b.name));

    const whereClause: any = {
        schoolId: user.schoolId,
        subjectId: { in: subjectIds },
        classId: { in: classIds },
    };
    if (classId && classId !== "all") {
        whereClause.classId = classId;
    }
    if (type && type !== "all") {
        whereClause.assessmentType = type.toUpperCase();
    }
    if (startDate || endDate) {
        whereClause.startAt = {};
        if (startDate) whereClause.startAt.gte = new Date(startDate);
        if (endDate) {
            const end = new Date(endDate);
            end.setHours(23, 59, 59, 999);
            whereClause.startAt.lte = end;
        }
    }

    const allExams = await (prisma as any).exam.findMany({
        where: whereClause,
        select: {
            id: true,
            title: true,
            subjectId: true,
            classId: true,
            classArmId: true,
            targetArmIds: true,
            totalScore: true,
            duration: true,
            startAt: true,
            endAt: true,
            status: true,
            assessmentType: true,
            allowFileUpload: true,
            instructions: true,
            passMark: true,
            subject: { select: { name: true } },
            class: {
                select: {
                    name: true,
                    arms: { select: { id: true, name: true } },
                    _count: { select: { students: true } }
                }
            },
            classArm: { select: { name: true } },
            _count: { select: { questions: true, submissions: true } },
            submissions: {
                select: {
                    percentage: true,
                    status: true,
                    submissionMethod: true,
                    studentId: true,
                }
            }
        },
        orderBy: { createdAt: "desc" },
    });

    // Scoped strictly to arms teacher has access to
    const visibleAssessments = allExams.filter((exam: any) => {
        return teacherProfile.subjectAssignments.some((a: any) => {
            if (a.subjectId !== exam.subjectId || a.classId !== exam.classId) return false;
            if (!a.classArmId) return true; // Assigned to whole class

            if (exam.targetArmIds && exam.targetArmIds.length > 0) {
                return exam.targetArmIds.includes(a.classArmId);
            }
            if (exam.classArmId) {
                return exam.classArmId === a.classArmId;
            }
            return true;
        });
    });

    const assignments: AssessmentRecord[] = [];
    const testExams: AssessmentRecord[] = [];

    for (const item of visibleAssessments) {
        const itemType = (item.assessmentType || "CBT").toUpperCase();
        if (itemType === "ASSIGNMENT" || itemType.startsWith("ASSIGNMENT")) {
            assignments.push(item);
        } else {
            testExams.push(item);
        }
    }

    const initialHub = (hub?.toUpperCase() === "EXAM" || hub?.toUpperCase() === "TEST_EXAM")
        ? "TEST_EXAM"
        : (hub?.toUpperCase() === "ASSIGNMENT")
            ? "ASSIGNMENT"
            : (assignments.length > 0 && testExams.length === 0 ? "ASSIGNMENT" : "TEST_EXAM");

    const initialTab = tab?.toUpperCase() === "RESULTS" ? "RESULTS" : "MANAGE";

    return (
        <AssessmentHubClient
            role={user.role}
            baseUrl="/teacher/cbt"
            classes={classesForFilter}
            sessions={sessions}
            terms={terms}
            assignments={assignments}
            testExams={testExams}
            initialHub={initialHub}
            initialTab={initialTab}
            initialSessionId={sessionId}
            initialTermId={termId}
        />
    );
}
