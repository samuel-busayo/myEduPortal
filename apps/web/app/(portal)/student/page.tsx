import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma as db } from "@/lib/db";
import { buildStudentENoteArmWhere } from "@/lib/enotes-targeting";
import { resolveProtectedMediaUrl } from "@/lib/private-asset-urls";
import { 
    GraduationCap, 
} from "lucide-react";
import dynamic from "next/dynamic";

const StudentDashboardClient = dynamic(
    () => import("./student-dashboard-client").then(mod => mod.StudentDashboardClient)
);

export default async function StudentDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) {
        redirect("/login");
    }
    const userSnapshot = session.user as any;
    
    if (userSnapshot.role !== "STUDENT") {
        redirect("/login");
    }

    // Fetch Student Profile with real relations
    const studentProfile = await db.studentProfile.findUnique({
        where: { userId: userSnapshot.id },
        include: {
            user: { select: { name: true, email: true } },
            class: { select: { id: true, name: true } },
            classArm: { select: { name: true } },
            school: { select: { name: true, logoUrl: true, themePrimary: true, themeSecondary: true } },
            _count: { select: { scores: true } }
        }
    });

    if (!studentProfile) {
        return (
            <div className="flex flex-col items-center justify-center min-vh-[60vh] py-20 px-4 space-y-4">
                <div className="p-6 bg-rose-50 text-rose-600 rounded-[2rem] border border-rose-100 flex items-center justify-center gap-4 shadow-sm animate-in zoom-in duration-500">
                    <GraduationCap className="h-10 w-10" />
                    <span className="font-black text-2xl tracking-tight">Access Restricted</span>
                </div>
                <div className="text-center space-y-2 max-w-sm">
                    <p className="text-slate-900 font-bold text-lg">Student Profile Not Found</p>
                    <p className="text-slate-500 font-medium">We couldn't locate your academic record. Please contact the school administrator to verify your enrollment status.</p>
                </div>
            </div>
        );
    }

    // Arm filter for exams & assignments
    const classWideArmConditions: any[] = [
        { classArmId: null, targetArmIds: { isEmpty: true } },
        { classArmId: null, targetArmIds: { equals: [] } }
    ];
    const armFilter = studentProfile.classArmId
        ? {
            OR: [
                { classArmId: studentProfile.classArmId },
                { targetArmIds: { has: studentProfile.classArmId } },
                ...classWideArmConditions
            ]
          }
        : {
            OR: classWideArmConditions
          };

    // Parallelize all independent SSR queries
    const now = new Date();
    const [
        activeSession,
        publishedReports,
        subjectsCount,
        activeExamsCount,
        activeAssignmentsCount,
        eNotesCount
    ] = await Promise.all([
        db.academicSession.findFirst({
            where: { schoolId: userSnapshot.schoolId, isActive: true },
            include: { terms: { where: { isActive: true }, take: 1 } }
        }).catch(() => null),
        db.studentReportStatus.findMany({
            where: { studentId: studentProfile.id },
            include: {
                term: { select: { name: true, endDate: true } },
                session: { select: { name: true } }
            },
            orderBy: { session: { startDate: 'desc' } }
        }).catch(() => []),
        db.subject.count({
            where: { classId: studentProfile.classId }
        }).catch(() => 0),
        (db as any).exam.count({
            where: {
                schoolId: userSnapshot.schoolId,
                classId: studentProfile.classId,
                ...armFilter,
                status: { in: ["PUBLISHED", "ACTIVE"] },
                startAt: { lte: now },
                endAt: { gte: now },
                NOT: { assessmentType: { startsWith: "ASSIGNMENT" } },
            }
        }).catch(() => 0),
        (db as any).exam.count({
            where: {
                schoolId: userSnapshot.schoolId,
                classId: studentProfile.classId,
                ...armFilter,
                status: { in: ["PUBLISHED", "ACTIVE"] },
                startAt: { lte: now },
                endAt: { gte: now },
                assessmentType: { startsWith: "ASSIGNMENT" },
            }
        }).catch(() => 0),
        (db as any).eNote.count({
            where: {
                schoolId: userSnapshot.schoolId,
                subject: {
                    classId: studentProfile.classId,
                    status: "ACTIVE",
                    ...(studentProfile.classArmId
                        ? {
                            OR: [
                                { classArmId: studentProfile.classArmId },
                                { classArmId: null },
                            ],
                          }
                        : {}),
                },
                ...buildStudentENoteArmWhere(studentProfile.classArmId),
            }
        }).catch(() => 0)
    ]);

    const activeTerm = activeSession?.terms[0];

    // Fetch approved Mock Exams for this student's active term
    let mockExams = [];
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

    const hydratedStudentProfile = {
        ...studentProfile,
        passportPhoto: await resolveProtectedMediaUrl(studentProfile.passportPhoto, {
            schoolId: userSnapshot.schoolId,
        }),
    };

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-1000">
            <StudentDashboardClient 
                student={hydratedStudentProfile}
                activeSession={activeSession}
                activeTerm={activeTerm}
                reports={publishedReports}
                mockExams={mockExams}
                subjectsCount={subjectsCount}
                activeExamsCount={activeExamsCount}
                activeAssignmentsCount={activeAssignmentsCount}
                eNotesCount={eNotesCount}
            />
        </div>
    );
}
