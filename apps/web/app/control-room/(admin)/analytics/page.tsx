import React, { Suspense } from "react";
import { prisma } from "@/lib/db";
import { Role } from "@repo/db";
import { AnalyticsClient } from "./analytics-client";
import { Loader2 } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function ClientAnalyticsPage() {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Aggregate counts in SQL instead of fetching full user/class tables into memory
    const [dbSchools, roleGroups, recentUsersGroups, growthStudentsGroups] = await Promise.all([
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
                group: {
                    select: {
                        name: true,
                        subdomain: true,
                    },
                },
                _count: {
                    select: {
                        classes: true,
                    },
                },
            },
        }),
        prisma.user.groupBy({
            by: ["schoolId", "role"],
            where: {
                schoolId: { not: null },
                role: { in: [Role.STUDENT, Role.TEACHER] },
            },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["schoolId"],
            where: {
                schoolId: { not: null },
                createdAt: { gt: sevenDaysAgo },
            },
            _count: { _all: true },
        }),
        prisma.user.groupBy({
            by: ["schoolId"],
            where: {
                schoolId: { not: null },
                role: Role.STUDENT,
                createdAt: { gt: thirtyDaysAgo },
            },
            _count: { _all: true },
        }),
    ]);

    const roleCountMap = new Map<string, { students: number; teachers: number }>();
    for (const row of roleGroups) {
        if (!row.schoolId) continue;
        const entry = roleCountMap.get(row.schoolId) ?? { students: 0, teachers: 0 };
        if (row.role === Role.STUDENT) entry.students = row._count._all;
        if (row.role === Role.TEACHER) entry.teachers = row._count._all;
        roleCountMap.set(row.schoolId, entry);
    }

    const recentUsersMap = new Map<string, number>();
    for (const row of recentUsersGroups) {
        if (row.schoolId) recentUsersMap.set(row.schoolId, row._count._all);
    }

    const growthStudentsMap = new Map<string, number>();
    for (const row of growthStudentsGroups) {
        if (row.schoolId) growthStudentsMap.set(row.schoolId, row._count._all);
    }

    const schools = dbSchools.map((s) => {
        const counts = roleCountMap.get(s.id) ?? { students: 0, teachers: 0 };
        const newStudents30d = growthStudentsMap.get(s.id) ?? 0;
        const totalPrevious = counts.students - newStudents30d;
        const growth =
            totalPrevious > 0
                ? (newStudents30d / totalPrevious) * 100
                : counts.students > 0
                  ? 100
                  : 0;

        return {
            id: s.id,
            name: s.name,
            subdomain: s.subdomain || s.group?.subdomain || "",
            campusName: s.campusName || null,
            groupName: s.group?.name || null,
            email: s.email || "not-set@school.com",
            suspensionCount: s.suspensionCount || 0,
            suspensionReason: s.suspensionReason || null,
            createdAt: s.createdAt,
            status: s.status,
            studentsCount: counts.students,
            teachersCount: counts.teachers,
            classesCount: s._count.classes,
            growth: parseFloat(growth.toFixed(1)),
            activeUsers7d: recentUsersMap.get(s.id) ?? 0,
        };
    });

    return (
        <Suspense
            fallback={
                <div className="flex h-[400px] items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-primary opacity-30" />
                </div>
            }
        >
            <AnalyticsClient schools={schools} />
        </Suspense>
    );
}
