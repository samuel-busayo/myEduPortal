import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma as db } from "@/lib/db";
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

    // Fetch Active Session and Term for the school
    const activeSession = await db.academicSession.findFirst({
        where: { schoolId: userSnapshot.schoolId, isActive: true },
        include: { terms: { where: { isActive: true }, take: 1 } }
    });

    const activeTerm = activeSession?.terms[0];

    // Fetch Published Reports for this student
    const publishedReports = await db.studentReportStatus.findMany({
        where: { 
            studentId: studentProfile.id,
        },
        include: {
            term: { select: { name: true, endDate: true } },
            session: { select: { name: true } }
        },
        orderBy: {
            session: { startDate: 'desc' }
        }
    });

    // Fetch count of subjects for student's class
    const subjectsCount = await db.subject.count({
        where: { classId: studentProfile.classId }
    });

    // Fetch approved Mock Exams for this student's active term
    let mockExams = [];
    if (activeTerm) {
        mockExams = await (db as any).mockExam.findMany({
            where: {
                termId: activeTerm.id,
                submissions: {
                    some: {   // At least one approved submission indicates it's accessible 
                              // (simplified flow - mocks don't wait for "Publish" button globally)
                        classId: studentProfile.classId,
                        status: "APPROVED"
                    }
                }
            }
        });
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

    // Active exams count (excluding assignments)
    const activeExamsCount = await (db as any).exam.count({
        where: {
            schoolId: userSnapshot.schoolId,
            classId: studentProfile.classId,
            ...armFilter,
            status: { in: ["PUBLISHED", "ACTIVE"] },
            assessmentType: { not: "ASSIGNMENT" }
        }
    }).catch(() => 0);

    // Active assignments count
    const activeAssignmentsCount = await (db as any).exam.count({
        where: {
            schoolId: userSnapshot.schoolId,
            classId: studentProfile.classId,
            ...armFilter,
            status: { in: ["PUBLISHED", "ACTIVE"] },
            assessmentType: "ASSIGNMENT"
        }
    }).catch(() => 0);

    // Available eNotes count
    const eNotesCount = await (db as any).eNote.count({
        where: {
            schoolId: userSnapshot.schoolId,
            subject: { classId: studentProfile.classId }
        }
    }).catch(() => 0);

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-1000">
            <StudentDashboardClient 
                student={studentProfile}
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
