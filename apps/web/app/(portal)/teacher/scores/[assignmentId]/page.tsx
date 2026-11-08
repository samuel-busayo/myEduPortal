import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { ScoreEntryTable } from "./score-table";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function ScoreEntryPage({
    params,
}: {
    params: Promise<{ assignmentId: string }>;
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "TEACHER" && user.role !== "CLASS_TEACHER") redirect("/login");

    const { assignmentId } = await params;

    const [assignment, activeSession, activeTerm] = await Promise.all([
        (prisma as any).teacherSubject.findUnique({
            where: { id: assignmentId },
            include: {
                subject: true,
                class: true,
                classArm: true,
                teacher: true,
            },
        }),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
    ]);

    if (!assignment || assignment.teacher.userId !== user.id) {
        return notFound();
    }

    if (!activeSession || !activeTerm) {
        return (
            <div className="p-8 sm:p-10 bg-amber-50 border border-amber-200 rounded-3xl text-center shadow-sm space-y-3">
                <h2 className="text-xl sm:text-2xl font-black text-amber-900">
                    Active Academic Period Required
                </h2>
                <p className="text-sm text-amber-800 font-medium max-w-md mx-auto">
                    Neither an active session nor an active term is configured right now. Contact the school administrator to activate the current term before uploading scores.
                </p>
                <Button asChild variant="outline" className="rounded-xl font-bold text-xs h-10 px-4">
                    <Link href="/teacher/scores">← Back to Score Sheets</Link>
                </Button>
            </div>
        );
    }

    const [activeMocks, exclusions, allStudents, submission] = await Promise.all([
        (prisma as any).mockExam.findMany({
            where: { termId: activeTerm.id, schoolId: user.schoolId, isActive: true },
            orderBy: { name: "asc" },
        }),
        (prisma as any).studentSubjectExclusion.findMany({
            where: { subjectId: assignment.subjectId },
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: assignment.classId,
                classArmId: assignment.classArmId || undefined,
                status: "ACTIVE",
                schoolId: user.schoolId,
            },
            include: {
                scores: {
                    where: {
                        subjectId: assignment.subjectId,
                        sessionId: activeSession.id,
                        termId: activeTerm.id,
                    },
                },
                mockScores: {
                    where: {
                        subjectId: assignment.subjectId,
                        mock: { termId: activeTerm.id },
                    },
                },
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
        (prisma as any).scoreSubmission.findFirst({
            where: {
                subjectId: assignment.subjectId,
                classId: assignment.classId,
                classArmId: assignment.classArmId ?? null,
                termId: activeTerm.id,
                sessionId: activeSession.id,
                schoolId: user.schoolId,
            },
        }),
    ]);

    const excludedStudentIds = new Set(exclusions.map((e: any) => e.studentId));
    const students = allStudents.filter((s: any) => !excludedStudentIds.has(s.id));

    const mockSubmissions =
        activeMocks.length > 0
            ? await (prisma as any).mockSubmission.findMany({
                  where: {
                      subjectId: assignment.subjectId,
                      classId: assignment.classId,
                      classArmId: assignment.classArmId || null,
                      mockId: { in: activeMocks.map((m: any) => m.id) },
                      schoolId: user.schoolId,
                  },
              })
            : [];

    const classScopeLabel = `${assignment.class.name}${
        assignment.classArm ? ` · ${assignment.classArm.name}` : " · All Arms"
    }`;

    return (
        <div className="space-y-6 pb-16">
            {/* Breadcrumb */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                <Link href="/teacher/scores" className="text-primary hover:underline">
                    Upload Scores
                </Link>
                <span className="text-slate-400">/</span>
                <span className="text-slate-900">
                    {assignment.subject.name} ({classScopeLabel})
                </span>
            </div>

            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            {classScopeLabel}
                        </span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-slate-100 text-slate-800 border border-slate-200 tabular-nums">
                            {students.length} Eligible Student{students.length === 1 ? "" : "s"}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900 uppercase">
                        {assignment.subject.name} Results
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium">
                        {activeSession.name} &bull; {activeTerm.name} &bull; Enter CA and Examination marks directly (saves on field blur) or import via CSV spreadsheet.
                    </p>
                </div>

                <Button
                    asChild
                    variant="outline"
                    className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50 self-start lg:self-center shrink-0"
                >
                    <Link href="/teacher/scores">← Back to Score Sheets</Link>
                </Button>
            </div>

            <ScoreEntryTable
                initialStudents={students}
                subjectId={assignment.subjectId}
                classId={assignment.classId}
                classArmId={assignment.classArmId}
                sessionId={activeSession.id}
                termId={activeTerm.id}
                termName={activeTerm.name}
                teacherId={assignment.teacher.id}
                schoolId={user.schoolId}
                initialStatus={submission?.status || "DRAFT"}
                activeMocks={activeMocks}
                mockSubmissions={mockSubmissions}
            />
        </div>
    );
}
