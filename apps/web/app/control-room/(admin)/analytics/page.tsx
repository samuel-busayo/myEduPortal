import React, { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { Role } from "@repo/db";
import { prisma } from "@/lib/db";
import { assessSchoolChurnRisk } from "@/lib/saas-billing";
import { AnalyticsClient, type SchoolAnalyticsItem } from "./analytics-client";

export const dynamic = "force-dynamic";

export default async function ClientAnalyticsPage() {
    const now = new Date();
    const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [
        dbSchools,
        roleGroups,
        newUsers7dGroups,
        growthStudents30dGroups,
        dauGroups,
        wauGroups,
        mauGroups,
        wauRoleGlobal,
        clientTelemetryRaw,
        scoreSubmissionSchools,
        publishedReportSchools,
        examSubmissions30dGroups,
        syncReceiptsGroups,
        sessionSchools,
        subjectSchools,
    ] = await Promise.all([
        prisma.school.findMany({
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                campusName: true,
                email: true,
                suspensionCount: true,
                suspensionReason: true,
                createdAt: true,
                status: true,
                approvalStatus: true,
                subscriptionStatus: true,
                lastActivityAt: true,
                group: {
                    select: {
                        name: true,
                        subdomain: true,
                        lastActivityAt: true,
                        approvalStatus: true,
                        subscriptionStatus: true,
                    },
                },
                _count: {
                    select: {
                        classes: true,
                        exams: true,
                        eNotes: true,
                        schoolBills: true,
                    },
                },
            },
        }),
        prisma.user.groupBy({
            by: ["schoolId", "role"],
            where: {
                schoolId: { not: null },
                role: { in: [Role.STUDENT, Role.TEACHER, Role.PARENT] },
            },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["schoolId"],
            where: { schoolId: { not: null }, createdAt: { gt: sevenDaysAgo } },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["schoolId"],
            where: { schoolId: { not: null }, role: Role.STUDENT, createdAt: { gt: thirtyDaysAgo } },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["schoolId"],
            where: { schoolId: { not: null }, lastLoginAt: { gte: oneDayAgo } },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["schoolId"],
            where: { schoolId: { not: null }, lastLoginAt: { gte: sevenDaysAgo } },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["schoolId"],
            where: { schoolId: { not: null }, lastLoginAt: { gte: thirtyDaysAgo } },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["role"],
            where: {
                role: { in: [Role.DIRECTOR, Role.ADMIN, Role.TEACHER, Role.STUDENT, Role.PARENT] },
                lastLoginAt: { gte: sevenDaysAgo },
            },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["lastClientPlatform", "lastClientVersion"],
            where: {
                lastLoginAt: { gte: thirtyDaysAgo },
                role: { not: Role.SUPERADMIN },
            },
            _count: { _all: true },
        }),
        prisma.scoreSubmission.groupBy({
            by: ["schoolId"],
            _count: { _all: true },
        }),
        prisma.studentReportStatus.groupBy({
            by: ["schoolId"],
            where: { isPublished: true },
            _count: { _all: true },
        }),
        prisma.examSubmission.groupBy({
            by: ["schoolId"],
            where: { submittedAt: { gte: thirtyDaysAgo } },
            _count: { _all: true },
        }),
        prisma.portalSyncReceipt.groupBy({
            by: ["schoolId"],
            where: { status: "APPLIED" },
            _count: { _all: true },
        }),
        prisma.academicSession.groupBy({
            by: ["schoolId"],
            _count: { _all: true },
        }),
        prisma.subject.groupBy({
            by: ["schoolId"],
            _count: { _all: true },
        }),
    ]);

    const roleCountMap = new Map<string, { students: number; teachers: number; parents: number }>();
    for (const row of roleGroups) {
        if (!row.schoolId) continue;
        const entry = roleCountMap.get(row.schoolId) ?? { students: 0, teachers: 0, parents: 0 };
        if (row.role === Role.STUDENT) entry.students = row._count._all;
        else if (row.role === Role.TEACHER) entry.teachers = row._count._all;
        else if (row.role === Role.PARENT) entry.parents = row._count._all;
        roleCountMap.set(row.schoolId, entry);
    }

    const toCountMap = (rows: Array<{ schoolId: string | null; _count: { _all: number } }>) => {
        const m = new Map<string, number>();
        for (const r of rows) {
            if (r.schoolId) m.set(r.schoolId, r._count._all);
        }
        return m;
    };

    const newUsers7dMap = toCountMap(newUsers7dGroups);
    const growthStudents30dMap = toCountMap(growthStudents30dGroups);
    const dauMap = toCountMap(dauGroups);
    const wauMap = toCountMap(wauGroups);
    const mauMap = toCountMap(mauGroups);
    const scoreSubMap = toCountMap(scoreSubmissionSchools);
    const pubReportMap = toCountMap(publishedReportSchools);
    const examSubs30dMap = toCountMap(examSubmissions30dGroups);
    const syncReceiptsMap = toCountMap(syncReceiptsGroups);
    const sessionsMap = toCountMap(sessionSchools);
    const subjectsMap = toCountMap(subjectSchools);

    const schools: SchoolAnalyticsItem[] = dbSchools.map((s) => {
        const counts = roleCountMap.get(s.id) ?? { students: 0, teachers: 0, parents: 0 };
        const newStudents30d = growthStudents30dMap.get(s.id) ?? 0;
        const totalPrevious = counts.students - newStudents30d;
        const growth =
            totalPrevious > 0
                ? (newStudents30d / totalPrevious) * 100
                : counts.students > 0
                  ? 100
                  : 0;

        const approvalStatus = s.group?.approvalStatus || s.approvalStatus || "APPROVED";
        const subscriptionStatus = s.group?.subscriptionStatus || s.subscriptionStatus || "ACTIVE";
        const lastActivityAt =
            s.lastActivityAt && s.group?.lastActivityAt
                ? s.lastActivityAt > s.group.lastActivityAt
                    ? s.lastActivityAt
                    : s.group.lastActivityAt
                : s.lastActivityAt || s.group?.lastActivityAt || null;

        const milestones = {
            hasSession: (sessionsMap.get(s.id) ?? 0) > 0,
            hasSubjects: (subjectsMap.get(s.id) ?? 0) > 0,
            hasTeachers: counts.teachers > 0,
            hasStudents: counts.students > 0,
            hasScores: (scoreSubMap.get(s.id) ?? 0) > 0,
            hasPublishedReports: (pubReportMap.get(s.id) ?? 0) > 0,
            hasExams: s._count.exams > 0,
        };
        const completedSteps = Object.values(milestones).filter(Boolean).length;
        const churnRisk = assessSchoolChurnRisk({
            status: s.status,
            approvalStatus,
            studentsCount: counts.students,
            teachersCount: counts.teachers,
            lastActivityAt,
            createdAt: s.createdAt,
            now,
        });

        return {
            id: s.id,
            name: s.name,
            subdomain: s.subdomain || s.group?.subdomain || "",
            campusName: s.campusName || null,
            groupName: s.group?.name || null,
            email: s.email || "not-set@school.com",
            suspensionCount: s.suspensionCount || 0,
            suspensionReason: s.suspensionReason || null,
            createdAt: s.createdAt.toISOString(),
            lastActivityAt: lastActivityAt ? lastActivityAt.toISOString() : null,
            status: s.status,
            approvalStatus,
            subscriptionStatus,
            studentsCount: counts.students,
            teachersCount: counts.teachers,
            parentsCount: counts.parents,
            classesCount: s._count.classes,
            examsCount: s._count.exams,
            examSubmissions30d: examSubs30dMap.get(s.id) ?? 0,
            eNotesCount: s._count.eNotes,
            billsCount: s._count.schoolBills,
            syncBatchesCount: syncReceiptsMap.get(s.id) ?? 0,
            growth: parseFloat(growth.toFixed(1)),
            newUsers7d: newUsers7dMap.get(s.id) ?? 0,
            dau24h: dauMap.get(s.id) ?? 0,
            wau7d: wauMap.get(s.id) ?? 0,
            mau30d: mauMap.get(s.id) ?? 0,
            milestones,
            completedSteps,
            churnRisk,
        };
    });

    const roleWau: Record<string, number> = {
        DIRECTOR: 0,
        ADMIN: 0,
        TEACHER: 0,
        STUDENT: 0,
        PARENT: 0,
    };
    for (const row of wauRoleGlobal) {
        roleWau[row.role] = row._count._all;
    }

    const clientTelemetry = clientTelemetryRaw
        .map((row) => ({
            platform: row.lastClientPlatform || "UNKNOWN",
            version: row.lastClientVersion || null,
            count: row._count._all,
        }))
        .sort((a, b) => b.count - a.count);

    return (
        <Suspense
            fallback={
                <div className="flex h-[400px] items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary opacity-30" />
                </div>
            }
        >
            <AnalyticsClient
                schools={schools}
                roleWau={roleWau}
                clientTelemetry={clientTelemetry}
            />
        </Suspense>
    );
}
