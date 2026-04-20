import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ReportSheetWizard } from "./report-sheet-wizard";

export const dynamic = "force-dynamic";

export default async function StudentReportSheetPage({ params }: { params: { studentId: string } }) {
    const { studentId } = await Promise.resolve(params);

    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const classTeacherRole = await (prisma as any).classTeacher.findFirst({
        where: { teacher: { userId: user.id } },
        include: { class: true, classArm: true },
    });
    if (!classTeacherRole) redirect("/class");

    const student = await (prisma as any).studentProfile.findFirst({
        where: { id: studentId },
    });
    if (!student || student.classId !== classTeacherRole.classId) redirect("/class/report-sheet");

    // Ordered classmate IDs for Prev/Next navigation
    const classmateIds = await (prisma as any).studentProfile
        .findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                status: "ACTIVE",
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
            select: { id: true },
        })
        .then((rows: any[]) => rows.map((r: any) => r.id));

    const currentIndex = classmateIds.indexOf(studentId);
    const prevStudentId = currentIndex > 0 ? classmateIds[currentIndex - 1] : null;
    const nextStudentId = currentIndex < classmateIds.length - 1 ? classmateIds[currentIndex + 1] : null;

    const [activeSession, activeTerm] = await Promise.all([
        (prisma as any).academicSession.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
        (prisma as any).academicTerm.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
    ]);

    // Fetch shared attendance (days opened)
    const sharedAttendance = activeSession && activeTerm
        ? await (prisma as any).reportSheetSession.findFirst({
            where: {
                classId: classTeacherRole.classId,
                classArmId: classTeacherRole.classArmId ?? null,
                termId: activeTerm.id,
                sessionId: activeSession.id,
            },
        })
        : null;

    // Fetch this student's report data
    const reportData = activeSession && activeTerm
        ? await (prisma as any).studentReportData.findFirst({
            where: { studentId, termId: activeTerm.id, sessionId: activeSession.id },
        })
        : null;

    // Fetch lookup lists, seeding defaults if needed
    const [clubs, prefects, positions] = activeSession && activeTerm
        ? await Promise.all([
            (prisma as any).schoolClub.findMany({ where: { schoolId: user.schoolId }, orderBy: { name: "asc" } }),
            (prisma as any).prefectPosition.findMany({ where: { schoolId: user.schoolId }, orderBy: { name: "asc" } }),
            (prisma as any).classPositionTitle.findMany({ where: { schoolId: user.schoolId }, orderBy: { name: "asc" } }),
        ])
        : [[], [], []];

    return (
        <ReportSheetWizard
            student={student}
            classTeacherRole={classTeacherRole}
            activeSession={activeSession}
            activeTerm={activeTerm}
            sharedAttendance={sharedAttendance}
            reportData={reportData}
            clubs={clubs}
            prefects={prefects}
            positions={positions}
            prevStudentId={prevStudentId}
            nextStudentId={nextStudentId}
            currentIndex={currentIndex}
            totalStudents={classmateIds.length}
        />
    );
}
