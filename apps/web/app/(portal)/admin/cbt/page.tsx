import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";
import { AssessmentHubClient, AssessmentRecord } from "./assessment-hub-client";

export const dynamic = "force-dynamic";

export default async function AdminCBTPage({
    searchParams,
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
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const whereClause: any = {};
    if (user.role !== "SUPERADMIN") {
        whereClause.schoolId = user.schoolId;
    }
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

    const [classesForFilter, sessions, terms, rawAssessments] = await Promise.all([
        (prisma as any).class.findMany({
            where: { schoolId: user.schoolId, status: "ACTIVE" },
            select: {
                id: true,
                name: true,
                arms: { select: { id: true, name: true } },
                subjects: { select: { id: true, name: true } },
                _count: { select: { students: true } },
            },
            orderBy: { name: "asc" },
        }),
        (prisma as any).academicSession.findMany({
            where: { schoolId: user.schoolId },
            select: { id: true, name: true, startDate: true, endDate: true, isActive: true },
            orderBy: { startDate: "desc" },
        }),
        (prisma as any).academicTerm.findMany({
            where: { schoolId: user.schoolId },
            select: {
                id: true,
                name: true,
                sessionId: true,
                startDate: true,
                endDate: true,
                isActive: true,
            },
            orderBy: { startDate: "desc" },
        }),
        (prisma as any).exam.findMany({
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
                        _count: { select: { students: true } },
                    },
                },
                classArm: { select: { name: true } },
                _count: { select: { questions: true, submissions: true } },
                submissions: {
                    select: {
                        percentage: true,
                        status: true,
                        submissionMethod: true,
                        studentId: true,
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        }),
    ]);

    const assignments: AssessmentRecord[] = [];
    const testExams: AssessmentRecord[] = [];

    for (const item of rawAssessments) {
        const itemType = (item.assessmentType || "CBT").toUpperCase();
        if (itemType === "ASSIGNMENT" || itemType.startsWith("ASSIGNMENT")) {
            assignments.push(item);
        } else {
            testExams.push(item);
        }
    }

    const initialHub =
        hub?.toUpperCase() === "EXAM" || hub?.toUpperCase() === "TEST_EXAM"
            ? "TEST_EXAM"
            : hub?.toUpperCase() === "ASSIGNMENT"
            ? "ASSIGNMENT"
            : assignments.length > 0 && testExams.length === 0
            ? "ASSIGNMENT"
            : "TEST_EXAM";

    const initialTab = tab?.toUpperCase() === "RESULTS" ? "RESULTS" : "MANAGE";

    return (
        <AssessmentHubClient
            role={user.role}
            baseUrl="/admin/cbt"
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
