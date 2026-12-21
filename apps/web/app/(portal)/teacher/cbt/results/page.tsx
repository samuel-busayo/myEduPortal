import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import {
    UnifiedResultsClient,
    UnifiedAssessmentItem,
} from "@/app/(portal)/admin/cbt/results/unified-results-client";

export const dynamic = "force-dynamic";

export default async function TeacherCBTResultsPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    const [teacherProfile, sessions, terms] = await Promise.all([
        (prisma as any).teacherProfile.findUnique({
            where: { userId: user.id },
            include: {
                subjectAssignments: {
                    include: {
                        subject: true,
                        class: {
                            include: {
                                arms: { select: { id: true, name: true } },
                                _count: { select: { students: true } },
                            },
                        },
                        classArm: true,
                    },
                },
            },
        }),
        (prisma as any).academicSession.findMany({
            where: { schoolId: user.schoolId },
            select: { id: true, name: true, startDate: true, endDate: true, isActive: true },
            orderBy: { startDate: "desc" },
        }),
        (prisma as any).academicTerm.findMany({
            where: { schoolId: user.schoolId },
            select: { id: true, name: true, sessionId: true, startDate: true, endDate: true, isActive: true },
            orderBy: { startDate: "desc" },
        }),
    ]);

    if (!teacherProfile) redirect("/teacher");

    const subjectIds = teacherProfile.subjectAssignments.map((a: any) => a.subjectId);
    const classIds = teacherProfile.subjectAssignments.map((a: any) => a.classId);

    const classesForFilter = Array.from(
        new Map<string, { id: string; name: string }>(
            teacherProfile.subjectAssignments.map((a: any) => [
                a.class.id,
                { id: a.class.id, name: a.class.name },
            ])
        ).values()
    ).sort((a, b) => a.name.localeCompare(b.name));

    const allExams =
        subjectIds.length > 0 && classIds.length > 0
            ? await (prisma as any).exam.findMany({
                where: {
                    schoolId: user.schoolId,
                    subjectId: { in: subjectIds },
                    classId: { in: classIds },
                },
                include: {
                    subject: { select: { name: true } },
                    class: {
                        select: {
                            name: true,
                            _count: { select: { students: true } },
                        },
                    },
                    classArm: { select: { name: true } },
                    _count: { select: { questions: true, submissions: true } },
                    submissions: {
                        select: {
                            percentage: true,
                            status: true,
                        },
                    },
                },
                orderBy: { createdAt: "desc" },
            })
            : [];

    // Scope strictly to class arms teacher is assigned to
    const visibleAssessments = allExams.filter((exam: any) => {
        return teacherProfile.subjectAssignments.some((a: any) => {
            if (a.subjectId !== exam.subjectId || a.classId !== exam.classId) return false;
            if (!a.classArmId) return true;

            if (exam.targetArmIds && exam.targetArmIds.length > 0) {
                return exam.targetArmIds.includes(a.classArmId);
            }
            if (exam.classArmId) {
                return exam.classArmId === a.classArmId;
            }
            return true;
        });
    });

    const formattedAssessments: UnifiedAssessmentItem[] = visibleAssessments.map((item: any) => ({
        id: item.id,
        title: item.title,
        assessmentType: item.assessmentType || "CBT",
        allowFileUpload: item.allowFileUpload,
        totalScore: item.totalScore || 100,
        passMark: item.passMark ?? 50,
        startAt: item.startAt,
        endAt: item.endAt,
        status: item.status,
        subject: { name: item.subject?.name || "Subject" },
        class: {
            name: item.class?.name || "Class",
            _count: { students: item.class?._count?.students || 0 },
        },
        classArm: item.classArm ? { name: item.classArm.name } : null,
        _count: {
            questions: item._count?.questions || 0,
            submissions: item._count?.submissions || 0,
        },
        submissions: (item.submissions || []).map((sub: any) => ({
            percentage: sub.percentage,
            status: sub.status,
        })),
    }));

    return (
        <UnifiedResultsClient
            assessments={formattedAssessments}
            classes={classesForFilter}
            sessions={sessions}
            terms={terms}
            baseUrl="/teacher/cbt"
        />
    );
}
