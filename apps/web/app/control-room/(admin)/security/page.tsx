import React from "react";
import { prisma } from "@/lib/db";
import { SecurityClient } from "./security-client";

export const dynamic = "force-dynamic";

export const metadata = {
    title: "Security Ops & Offboarding Queue | Control Room",
};

export default async function ControlRoomSecurityPage() {
    const now = new Date();
    const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [
        failedLogins24h,
        exports7d,
        adminTotpUsers,
        scheduledSchools,
        scheduledGroups,
        purgeReceipts,
        schoolsMapRows,
    ] = await Promise.all([
        prisma.auditLog.findMany({
            where: {
                action: "AUTH_LOGIN_FAILED",
                createdAt: { gte: twentyFourHoursAgo },
            },
            orderBy: { createdAt: "desc" },
            take: 150,
            select: {
                id: true,
                schoolId: true,
                ipAddress: true,
                actorRole: true,
                metadata: true,
                createdAt: true,
            },
        }),
        prisma.auditLog.count({
            where: {
                action: { startsWith: "PORTABILITY_EXPORT" },
                createdAt: { gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000) },
            },
        }),
        prisma.user.findMany({
            where: { role: { in: ["SUPERADMIN", "DIRECTOR", "ADMIN"] } },
            select: {
                role: true,
                totpEnabled: true,
                schoolId: true,
            },
        }),
        prisma.school.findMany({
            where: { deletionScheduledFor: { not: null } },
            orderBy: { deletionScheduledFor: "asc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                campusName: true,
                status: true,
                requireAdmin2FA: true,
                deletionRequestedAt: true,
                deletionScheduledFor: true,
                deletionReason: true,
            },
        }),
        prisma.schoolGroup.findMany({
            where: { deletionScheduledFor: { not: null }, deletedAt: null },
            orderBy: { deletionScheduledFor: "asc" },
            select: {
                id: true,
                name: true,
                subdomain: true,
                deletionScheduledFor: true,
                deletionReason: true,
            },
        }),
        prisma.auditLog.findMany({
            where: { action: "SCHOOL_PURGE_HARD_DELETE" },
            orderBy: { createdAt: "desc" },
            take: 15,
            select: {
                id: true,
                actorEmail: true,
                resourceId: true,
                metadata: true,
                createdAt: true,
            },
        }),
        prisma.school.findMany({
            where: { deletedAt: null },
            select: {
                id: true,
                name: true,
                subdomain: true,
                requireAdmin2FA: true,
                group: { select: { requireAdmin2FA: true } },
            },
        }),
    ]);

    const schoolNameById = new Map(schoolsMapRows.map((s) => [s.id, s]));

    // Aggregate failed logins by IP + schoolId
    const ipFailureMap = new Map<
        string,
        { ip: string; count: number; latestAt: string; targetLabel: string }
    >();
    for (const row of failedLogins24h) {
        const ip = row.ipAddress || "Unknown IP";
        const key = `${ip}::${row.schoolId || "global"}`;
        const sch = row.schoolId ? schoolNameById.get(row.schoolId) : null;
        const entry = ipFailureMap.get(key) ?? {
            ip,
            count: 0,
            latestAt: row.createdAt.toISOString(),
            targetLabel: sch ? `${sch.name} (${sch.subdomain})` : "Control Room / Global",
        };
        entry.count += 1;
        ipFailureMap.set(key, entry);
    }

    const topFailedIps = Array.from(ipFailureMap.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 12);

    const totalAdminAccounts = adminTotpUsers.length;
    const enrolled2faCount = adminTotpUsers.filter((u) => u.totpEnabled).length;
    const mandate2faSchoolsCount = schoolsMapRows.filter(
        (s) => s.requireAdmin2FA || s.group?.requireAdmin2FA
    ).length;

    return (
        <SecurityClient
            metrics={{
                failedLogins24h: failedLogins24h.length,
                exports7d,
                totalAdminAccounts,
                enrolled2faCount,
                mandate2faSchoolsCount,
                totalActiveSchools: schoolsMapRows.length,
            }}
            topFailedIps={topFailedIps}
            scheduledSchools={scheduledSchools.map((s) => ({
                id: s.id,
                name: s.name,
                subdomain: s.subdomain,
                campusName: s.campusName,
                deletionScheduledFor: s.deletionScheduledFor!.toISOString(),
                deletionReason: s.deletionReason,
                isDue: s.deletionScheduledFor!.getTime() <= now.getTime(),
            }))}
            scheduledGroups={scheduledGroups.map((g) => ({
                id: g.id,
                name: g.name,
                subdomain: g.subdomain,
                deletionScheduledFor: g.deletionScheduledFor!.toISOString(),
                deletionReason: g.deletionReason,
                isDue: g.deletionScheduledFor!.getTime() <= now.getTime(),
            }))}
            purgeReceipts={purgeReceipts.map((r) => ({
                id: r.id,
                actorEmail: r.actorEmail || "SuperAdmin",
                resourceId: r.resourceId || "",
                schoolName:
                    typeof (r.metadata as any)?.schoolName === "string"
                        ? (r.metadata as any).schoolName
                        : "Deleted Institution",
                subdomain:
                    typeof (r.metadata as any)?.subdomain === "string"
                        ? (r.metadata as any).subdomain
                        : "",
                createdAt: r.createdAt.toISOString(),
            }))}
        />
    );
}

