import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { UnifiedResultsClient, UnifiedAssessmentItem } from "./unified-results-client";

export const dynamic = "force-dynamic";

export default async function AdminCBTResultsPage() {
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const whereClause: any = {};
    if (user.role !== "SUPERADMIN") {
        whereClause.schoolId = user.schoolId;
    }

    const [classes, sessions, terms, rawAssessments] = await Promise.all([
        (prisma as any).class.findMany({
            where: { schoolId: user.schoolId, status: "ACTIVE" },
            select: {
                id: true,
                name: true,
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
            select: { id: true, name: true, sessionId: true, startDate: true, endDate: true, isActive: true },
            orderBy: { startDate: "desc" },
        }),
        (prisma as any).exam.findMany({
            where: whereClause,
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
        }),
    ]);

    const formattedAssessments: UnifiedAssessmentItem[] = rawAssessments.map((item: any) => ({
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
            classes={classes}
            sessions={sessions}
            terms={terms}
            baseUrl="/admin/cbt"
        />
    );
}
