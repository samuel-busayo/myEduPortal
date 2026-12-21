import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { StudentCBTClient } from "./student-cbt-client";
import { attachAnswerPresenceFlags, LIGHTWEIGHT_ANSWER_SELECT } from "@/lib/cbt-results-query";
import { getAssessmentWindowState } from "@/lib/cbt-category";

export default async function StudentCBTPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "STUDENT") redirect("/login");

    const studentProfile = await (prisma as any).studentProfile.findUnique({
        where: { userId: user.id },
        select: {
            id: true,
            classId: true,
            classArmId: true,
            firstName: true,
            lastName: true,
            class: { select: { name: true } },
            classArm: { select: { name: true } },
            school: { select: { themePrimary: true, name: true } },
        },
    });
    if (!studentProfile) redirect("/student");

    const now = new Date();

    const classWideArmConditions: any[] = [
        { classArmId: null, targetArmIds: { isEmpty: true } },
        { classArmId: null, targetArmIds: { equals: [] } },
    ];

    const armFilter = studentProfile.classArmId
        ? {
            OR: [
                { classArmId: studentProfile.classArmId },
                { targetArmIds: { has: studentProfile.classArmId } },
                ...classWideArmConditions,
            ],
        }
        : {
            OR: classWideArmConditions,
        };

    // Parallelize sessions, terms, exams, and lightweight submissions query
    const [sessions, terms, exams, rawSubmissions]: [any[], any[], any[], any[]] = await Promise.all([
        (prisma as any).academicSession
            .findMany({
                where: { schoolId: user.schoolId },
                select: { id: true, name: true, startDate: true, endDate: true, isActive: true },
                orderBy: { startDate: "desc" },
            })
            .catch(() => []),
        (prisma as any).academicTerm
            .findMany({
                where: { schoolId: user.schoolId },
                select: { id: true, name: true, sessionId: true, startDate: true, endDate: true, isActive: true },
                orderBy: { startDate: "desc" },
            })
            .catch(() => []),
        (prisma as any).exam
            .findMany({
                where: {
                    schoolId: user.schoolId,
                    classId: studentProfile.classId,
                    ...armFilter,
                    status: { in: ["PUBLISHED", "ACTIVE", "CLOSED"] },
                },
                include: {
                    subject: { select: { name: true } },
                    class: { select: { name: true } },
                    classArm: { select: { name: true } },
                    _count: { select: { questions: true } },
                },
                orderBy: { startAt: "asc" },
            })
            .catch(() => []),
        (prisma as any).examSubmission
            .findMany({
                where: {
                    studentId: studentProfile.id,
                    OR: [{ syncStatus: "SYNCED" }, { rejectionReason: { not: null } }],
                },
                include: {
                    exam: {
                        include: {
                            subject: { select: { name: true } },
                            class: { select: { name: true } },
                            questions: {
                                include: { options: { orderBy: { label: "asc" } } },
                                orderBy: { orderIndex: "asc" },
                            },
                        },
                    },
                    answers: {
                        select: LIGHTWEIGHT_ANSWER_SELECT,
                        orderBy: { question: { orderIndex: "asc" } },
                    },
                },
                orderBy: { submittedAt: "desc" },
            })
            .catch(() => []),
    ]);

    const submissions = await attachAnswerPresenceFlags(rawSubmissions);

    // Map submission state onto exam list
    const submissionMap = new Map(submissions.map((s: any) => [s.examId, s]));

    const nowMs = now.getTime();
    const examsWithStatus = exams.map((exam: any) => {
        const win = getAssessmentWindowState(exam, nowMs);
        return {
            ...exam,
            submission: submissionMap.get(exam.id) ?? null,
            isUpcoming: win.isUpcoming,
            isActive: win.isLive,
            isClosed: win.isClosed,
        };
    });

    const classLabel = `${studentProfile.class?.name || ""}${studentProfile.classArm?.name ? ` ${studentProfile.classArm.name}` : ""
        }`.trim();

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-12">
            <StudentCBTClient
                exams={examsWithStatus}
                submissions={submissions}
                sessions={sessions}
                terms={terms}
                studentName={`${studentProfile.firstName} ${studentProfile.lastName}`}
                className={classLabel}
                schoolName={studentProfile.school?.name || "School Portal"}
            />
        </div>
    );
}
