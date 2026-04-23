import React from "react";
import { prisma } from "@/lib/db";
import { DashboardClient } from "./dashboard-client";
import { Role } from "@repo/db";

export default async function ControlRoomDashboard() {
    // 1. Fetch Global Metrics natively in standard SQL via Prisma
    const [totalSchools, totalStudents, totalTeachers] = await Promise.all([
        prisma.school.count({ where: { deletedAt: null } }),
        prisma.user.count({ where: { role: Role.STUDENT } }),
        prisma.user.count({ where: { role: Role.TEACHER } }),
    ]);

    const metrics = {
        totalSchools,
        totalStudents,
        totalTeachers
    };

    // 2. Fetch the School list with aggregated sub-counts
    const dbSchools = await prisma.school.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        include: {
            users: {
                select: { role: true }
            }
        }
    });

    // 3. Map to standard flat object for the client
    const schools = dbSchools.map((s) => {
        const studentCount = s.users?.filter((u) => u.role === Role.STUDENT).length || 0;
        const teacherCount = s.users?.filter((u) => u.role === Role.TEACHER).length || 0;

        return {
            id: s.id,
            name: s.name,
            subdomain: s.subdomain,
            registeredAt: s.createdAt,
            status: s.status,
            studentsCount: studentCount,
            teachersCount: teacherCount
        };
    });

    return <DashboardClient schools={schools} metrics={metrics} />;
}
