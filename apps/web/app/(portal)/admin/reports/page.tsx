import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { ReportsDashboardClient } from "./reports-dashboard-client";

export default async function ReportsManagementPage({
    searchParams,
}: {
    searchParams?: Promise<{ tab?: string }>;
}) {
    const resolvedSearchParams = searchParams ? await searchParams : undefined;
    if (resolvedSearchParams?.tab === "management_comments") {
        redirect("/admin/management-comments");
    }

    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const user = session.user as any;

    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }

    if (!user.schoolId) {
        return (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-6 text-sm font-semibold text-rose-700">
                Administrator account is not bound to an active school database.
            </div>
        );
    }

    const schoolId = user.schoolId;

    const [classes, activeSession, gradingSystems, reportSettings, school] =
        await Promise.all([
            db.class.findMany({
                where: { schoolId },
                include: {
                    _count: {
                        select: { students: true },
                    },
                },
                orderBy: { name: "asc" },
            }),
            db.academicSession.findFirst({
                where: { schoolId, isActive: true },
                include: {
                    terms: {
                        where: { isActive: true },
                        include: { mockExams: { orderBy: { name: "asc" } } },
                    },
                },
            }),
            db.gradingSystem.findMany({
                where: { schoolId },
                include: { rules: { orderBy: { minScore: "desc" } } },
                orderBy: { createdAt: "desc" },
            }),
            db.reportSettings.findUnique({
                where: { schoolId },
            }),
            db.school.findUnique({
                where: { id: schoolId },
                select: { name: true, subdomain: true, logoUrl: true },
            }),
        ]);

    let finalSettings = reportSettings;
    if (!finalSettings) {
        finalSettings = await db.reportSettings.create({
            data: {
                schoolId,
                showRanking: true,
                autoPublish: false,
                principalComments: true,
            },
        });
    }

    return (
        <ReportsDashboardClient
            classes={classes}
            activeSession={activeSession}
            gradingSystems={gradingSystems}
            reportSettings={finalSettings}
            school={school || { name: "Institution", subdomain: "" }}
        />
    );
}
