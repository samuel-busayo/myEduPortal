import React from "react";
import { prisma } from "@/lib/db";
import { DashboardClient } from "./dashboard-client";
import { SystemAlertItem } from "@/components/control-room/system-alerts-panel";
import { Role } from "@repo/db";

export const dynamic = "force-dynamic";

export default async function ControlRoomDashboard() {
    // Run aggregate SQL queries concurrently instead of loading every student/teacher row
    const [dbSchools, roleGroups, totalStudents, totalTeachers, rawAlerts, rawIncidentNotices, pendingGroups, pendingSingleSchools] = await Promise.all([
        prisma.school.findMany({
            where: { deletedAt: null },
            orderBy: { createdAt: "desc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                email: true,
                campusName: true,
                groupId: true,
                createdAt: true,
                status: true,
                suspensionReason: true,
                suspensionCount: true,
                deletionRequestedAt: true,
                deletionScheduledFor: true,
                deletionReason: true,
                group: {
                    select: {
                        id: true,
                        name: true,
                        subdomain: true,
                        maxCampuses: true,
                        deletionRequestedAt: true,
                        deletionScheduledFor: true,
                        deletionReason: true,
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
        prisma.user.count({ where: { role: Role.STUDENT } }),
        prisma.user.count({ where: { role: Role.TEACHER } }),
        prisma.systemAlert
            .findMany({
                orderBy: [{ status: "asc" }, { lastSeenAt: "desc" }],
                take: 30,
            })
            .catch(() => [] as SystemAlertItem[]),
        (prisma as any).securityIncidentNotice
            .findMany({
                orderBy: { createdAt: "desc" },
                take: 8,
            })
            .catch(() => []),
        prisma.schoolGroup.findMany({
            where: { deletedAt: null, approvalStatus: "PENDING" },
            orderBy: { approvalDeadlineAt: "asc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                email: true,
                createdAt: true,
                approvalDeadlineAt: true,
                status: true,
            },
        }),
        prisma.school.findMany({
            where: { deletedAt: null, groupId: null, approvalStatus: "PENDING" },
            orderBy: { approvalDeadlineAt: "asc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                email: true,
                createdAt: true,
                approvalDeadlineAt: true,
                status: true,
            },
        }),
    ]);

    const countsBySchool = new Map<string, { students: number; teachers: number }>();
    for (const row of roleGroups) {
        if (!row.schoolId) continue;
        const entry = countsBySchool.get(row.schoolId) ?? { students: 0, teachers: 0 };
        if (row.role === Role.STUDENT) entry.students = row._count._all;
        if (row.role === Role.TEACHER) entry.teachers = row._count._all;
        countsBySchool.set(row.schoolId, entry);
    }

    let activeSchools = 0;
    let suspendedSchools = 0;
    let multiCampusCount = 0;

    const schools = dbSchools.map((s) => {
        if (s.status === "ACTIVE") activeSchools += 1;
        else if (s.status === "SUSPENDED") suspendedSchools += 1;
        if (s.groupId) multiCampusCount += 1;

        const counts = countsBySchool.get(s.id) ?? { students: 0, teachers: 0 };

        return {
            id: s.id,
            name: s.name,
            subdomain: s.subdomain || s.group?.subdomain || "",
            email: s.email || null,
            campusName: s.campusName || null,
            groupId: s.groupId || null,
            groupName: s.group?.name || null,
            groupSubdomain: s.group?.subdomain || null,
            groupMaxCampuses: s.group?.maxCampuses || null,
            registeredAt: s.createdAt,
            status: s.status,
            suspensionReason: s.suspensionReason || null,
            suspensionCount: s.suspensionCount || 0,
            deletionRequestedAt: s.deletionRequestedAt || s.group?.deletionRequestedAt || null,
            deletionScheduledFor: s.deletionScheduledFor || s.group?.deletionScheduledFor || null,
            deletionReason: s.deletionReason || s.group?.deletionReason || null,
            studentsCount: counts.students,
            teachersCount: counts.teachers,
        };
    });

    const metrics = {
        totalSchools: schools.length,
        activeSchools,
        suspendedSchools,
        multiCampusCount,
        totalStudents,
        totalTeachers,
    };

    const systemAlerts: SystemAlertItem[] = rawAlerts.map((a) => ({
        id: a.id,
        severity: a.severity,
        category: a.category,
        provider: a.provider,
        title: a.title,
        message: a.message,
        rawError: a.rawError,
        route: a.route,
        schoolId: a.schoolId,
        schoolName: a.schoolName,
        userId: a.userId,
        metadataJson: a.metadataJson,
        status: a.status,
        occurrences: a.occurrences,
        lastSeenAt: a.lastSeenAt,
        resolvedAt: a.resolvedAt,
        resolvedBy: a.resolvedBy,
        createdAt: a.createdAt,
    }));

    const incidentNotices = (rawIncidentNotices || []).map((n: any) => ({
        id: String(n.id),
        severity: String(n.severity || "HIGH"),
        title: String(n.title || ""),
        targetScope: String(n.targetScope || "SELECTED_SCHOOLS"),
        targetSchoolIds: Array.isArray(n.targetSchoolIds) ? n.targetSchoolIds : [],
        recipientCount: Number(n.recipientCount || 0),
        failedCount: Number(n.failedCount || 0),
        discoveredAt: n.discoveredAt ? new Date(n.discoveredAt).toISOString() : new Date().toISOString(),
        ndpcDeadlineAt: n.ndpcDeadlineAt ? new Date(n.ndpcDeadlineAt).toISOString() : new Date().toISOString(),
        createdAt: n.createdAt ? new Date(n.createdAt).toISOString() : new Date().toISOString(),
    }));

    const pendingApprovals = [
        ...pendingGroups.map((g) => ({
            targetType: "GROUP" as const,
            id: g.id,
            name: g.name,
            subdomain: g.subdomain,
            email: g.email || null,
            createdAt: g.createdAt.toISOString(),
            approvalDeadlineAt: g.approvalDeadlineAt?.toISOString() ?? null,
            status: g.status,
        })),
        ...pendingSingleSchools.map((s) => ({
            targetType: "SCHOOL" as const,
            id: s.id,
            name: s.name,
            subdomain: s.subdomain,
            email: s.email || null,
            createdAt: s.createdAt.toISOString(),
            approvalDeadlineAt: s.approvalDeadlineAt?.toISOString() ?? null,
            status: s.status,
        })),
    ].sort((a, b) => {
        const ta = a.approvalDeadlineAt ? new Date(a.approvalDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
        const tb = b.approvalDeadlineAt ? new Date(b.approvalDeadlineAt).getTime() : Number.MAX_SAFE_INTEGER;
        return ta - tb;
    });

    return (
        <DashboardClient
            schools={schools}
            metrics={metrics}
            systemAlerts={systemAlerts}
            incidentNotices={incidentNotices}
            pendingApprovals={pendingApprovals}
        />
    );
}
