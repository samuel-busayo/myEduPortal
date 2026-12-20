import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { ReportSheetListClient, ReportSheetStudentRow } from "./report-sheet-list-client";
import { PortalHeroHeader } from "@/components/portal-hero-header";
import { hydrateStudentsPassportPhotos } from "@/lib/private-asset-urls";

export const dynamic = "force-dynamic";

export default async function ReportSheetPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

    const [activeSession, activeTerm, students] = await Promise.all([
        (prisma as any).academicSession.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
        (prisma as any).academicTerm.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                status: "ACTIVE",
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                passportPhoto: true,
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
    ]);

    const studentIds = students.map((s: any) => s.id);
    const reportDataList =
        activeSession && activeTerm && studentIds.length > 0
            ? await (prisma as any).studentReportData.findMany({
                  where: {
                      studentId: { in: studentIds },
                      termId: activeTerm.id,
                      sessionId: activeSession.id,
                  },
              })
            : [];

    const reportDataMap = new Map(reportDataList.map((r: any) => [r.studentId, r]));

    function getStageFlags(data: any): boolean[] {
        if (!data) return [false, false, false, false, false, false];
        const s1 = data.daysPresent !== null && data.daysPresent !== undefined;
        const s2 = [
            data.psyNeatness,
            data.psyPoliteness,
            data.psyPunctuality,
            data.psyCreativity,
            data.psySports,
            data.psyHandwriting,
            data.psyVerbalFluency,
        ].some((v) => v !== null && v !== undefined);
        const s3 = [
            data.affAttentiveness,
            data.affHonesty,
            data.affCooperation,
            data.affPerseverance,
        ].some((v) => v !== null && v !== undefined);
        const s4 = Boolean(data.clubs && data.clubs.length > 0);
        const s5 = Boolean((data.prefectRoles && data.prefectRoles.length > 0) || data.classPosition);
        const s6 = Boolean(data.teacherComment && data.teacherComment.trim().length > 0);
        return [s1, s2, s3, s4, s5, s6];
    }

    const hydratedStudents = await hydrateStudentsPassportPhotos(students, user.schoolId);
    const rows: ReportSheetStudentRow[] = hydratedStudents.map((student: any) => {
        const data = reportDataMap.get(student.id);
        const stageFlags = getStageFlags(data);
        const stagesComplete = stageFlags.filter(Boolean).length;

        return {
            id: student.id,
            firstName: student.firstName,
            lastName: student.lastName,
            middleName: student.middleName ?? null,
            admissionNumber: student.admissionNumber,
            passportPhoto: student.passportPhoto ?? null,
            stageFlags,
            stagesComplete,
        };
    });

    const totalStudents = rows.length;
    const completedCount = rows.filter((r) => r.stagesComplete === 6).length;
    const inProgressCount = rows.filter((r) => r.stagesComplete > 0 && r.stagesComplete < 6).length;
    const notStartedCount = rows.filter((r) => r.stagesComplete === 0).length;
    const avgPct =
        totalStudents > 0
            ? Math.round(
                  rows.reduce((sum, r) => sum + (r.stagesComplete / 6) * 100, 0) / totalStudents
              )
            : 0;

    return (
        <div className="space-y-6 pb-12">
            {/* Executive Hero Banner */}
            <PortalHeroHeader
                badge="Report Sheet Management"
                title={`${classTeacherRole.class.name} ${
                    classTeacherRole.classArm?.name
                        ? `· ${classTeacherRole.classArm.name}`
                        : "· All Arms"
                }`}
                subtitle={`${activeSession?.name ?? "No Active Session"} • ${activeTerm?.name ?? "No Active Term"} • Complete attendance, psychomotor, affective traits, clubs, leadership roles, and teacher remarks for every student.`}
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Students: {totalStudents}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
                            Complete: {completedCount}
                        </span>
                    </>
                }
                actions={
                    <Button
                        asChild
                        variant="outline"
                        className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                        <Link href="/class">← Back to Hub</Link>
                    </Button>
                }
            />

            {/* Semantic KPI Stat Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-600">
                        Class Progress
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary mt-1 tabular-nums">
                        {avgPct}%
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        {totalStudents} total student{totalStudents === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Completed (6/6)
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-800 mt-1 tabular-nums">
                        {completedCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">All stages finished</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-700">
                        In Progress
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-800 mt-1 tabular-nums">
                        {inProgressCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">1 to 5 stages completed</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-slate-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-700">
                        Not Started
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-1 tabular-nums">
                        {notStartedCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Awaiting initial entry</p>
                </div>
            </div>

            <ReportSheetListClient rows={rows} />
        </div>
    );
}
