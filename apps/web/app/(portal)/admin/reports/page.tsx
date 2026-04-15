import { prisma as db } from "@/lib/db";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import dynamic from "next/dynamic";

const ReportsDashboardClient = dynamic(
    () => import("./reports-dashboard-client").then(mod => mod.ReportsDashboardClient)
);

export default async function ReportsManagementPage() {
    // 1. Authenticate and enforce Tenant Isolation
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const user = session.user as any;
    
    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") {
        redirect("/login");
    }
    
    if (!user.schoolId) {
        return <div className="p-10 font-bold text-rose-500">Error: Admin not bound to a school database.</div>;
    }

    const schoolId = user.schoolId;

    // 2. Fetch classes, grading systems, and settings in parallel
    const [classes, activeSession, gradingSystems, reportSettings, school] = await Promise.all([
        db.class.findMany({
            where: { schoolId },
            include: {
                _count: {
                    select: { students: true }
                }
            },
            orderBy: { name: 'asc' }
        }),
        db.academicSession.findFirst({
            where: { schoolId, isActive: true },
            include: { 
                terms: { 
                    where: { isActive: true },
                    include: { mockExams: { orderBy: { name: 'asc' } } }
                } 
            }
        }),
        db.gradingSystem.findMany({
            where: { schoolId },
            include: { rules: { orderBy: { minScore: 'desc' } } },
            orderBy: { createdAt: 'desc' }
        }),
        db.reportSettings.findUnique({
            where: { schoolId }
        }),
        db.school.findUnique({
            where: { id: schoolId },
            select: { name: true, subdomain: true, logoUrl: true }
        })
    ]);

    // Ensure settings exist (Auto-create if missing for first-time use)
    let finalSettings = reportSettings;
    if (!finalSettings) {
        finalSettings = await db.reportSettings.create({
            data: {
                schoolId,
                showRanking: true,
                autoPublish: false,
                principalComments: true
            }
        });
    }

    return (
        <ReportsDashboardClient 
            classes={classes}
            activeSession={activeSession}
            gradingSystems={gradingSystems}
            reportSettings={finalSettings}
            school={school || { name: 'Unknown', subdomain: '' }}
        />
    );
}
