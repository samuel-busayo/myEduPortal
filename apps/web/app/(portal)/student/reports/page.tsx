import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma as db } from "@/lib/db";
import { GraduationCap } from "lucide-react";
import dynamic from "next/dynamic";

const ReportsDashboardClient = dynamic(
    () => import("./reports-dashboard-client").then(mod => mod.ReportsDashboardClient)
);

export default async function StudentReportsPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const userSnapshot = session.user as any;

    if (userSnapshot.role !== "STUDENT") {
        redirect("/login");
    }

    // Fetch Student Profile
    const studentProfile = await db.studentProfile.findUnique({
        where: { userId: userSnapshot.id },
        include: {
            user: { select: { name: true, email: true } },
            class: { select: { id: true, name: true } },
            classArm: { select: { name: true } },
            school: { select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true } }
        }
    });

    if (!studentProfile) {
        return (
            <div className="flex flex-col items-center justify-center min-vh-[60vh] py-20 px-4 space-y-4">
                <div className="p-6 bg-rose-50 text-rose-600 rounded-[2rem] border border-rose-100 flex items-center justify-center gap-4 shadow-sm">
                    <GraduationCap className="h-10 w-10" />
                    <span className="font-black text-2xl tracking-tight">Access Restricted</span>
                </div>
            </div>
        );
    }

    // Parallelize Fetching Published Reports and Academic Configuration
    const [reports, activeSession] = await Promise.all([
        db.studentReportStatus.findMany({
            where: { studentId: studentProfile.id },
            include: {
                term: { select: { name: true, endDate: true } },
                session: { select: { name: true, startDate: true } }
            },
            orderBy: { session: { startDate: 'desc' } }
        }).catch(() => []),
        db.academicSession.findFirst({
            where: { schoolId: userSnapshot.schoolId, isActive: true },
            include: { terms: { where: { isActive: true }, take: 1 } }
        }).catch(() => null)
    ]);

    const activeTerm = activeSession?.terms[0];

    let mockExams: any[] = [];
    if (activeTerm) {
        mockExams = await (db as any).mockExam.findMany({
            where: {
                termId: activeTerm.id,
                submissions: {
                    some: {
                        classId: studentProfile.classId,
                        status: "APPROVED"
                    }
                }
            }
        }).catch(() => []);
    }

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <ReportsDashboardClient
                student={studentProfile}
                reports={reports}
                mockExams={mockExams}
                activeSession={activeSession}
                activeTerm={activeTerm}
            />
        </div>
    );
}
