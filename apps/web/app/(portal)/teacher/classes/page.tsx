import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TeacherClassesPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    if (user.role === "ADMIN" || user.role === "SUPERADMIN") redirect("/admin");

    const [teacherProfile, activeSession, activeTerm] = await Promise.all([
        (prisma as any).teacherProfile.findUnique({
            where: { userId: user.id },
            include: {
                subjectAssignments: {
                    include: {
                        subject: true,
                        class: true,
                        classArm: true,
                    },
                    orderBy: [{ class: { name: "asc" } }, { subject: { name: "asc" } }],
                },
            },
        }),
        prisma.academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        prisma.academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
    ]);

    if (!teacherProfile) {
        return (
            <div className="p-8 sm:p-10 text-center bg-white border border-slate-200 rounded-3xl shadow-sm mt-6 space-y-3">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">No Teacher Profile Found</h2>
                <p className="text-sm text-slate-600 font-medium max-w-md mx-auto">
                    Your account does not have an active teacher profile yet. Please contact your school administrator.
                </p>
                <Button asChild variant="outline" className="rounded-xl font-bold text-xs h-10 px-5">
                    <Link href="/teacher">← Back to Dashboard</Link>
                </Button>
            </div>
        );
    }

    const assignments = teacherProfile.subjectAssignments || [];

    const uniqueClassArmPairs = assignments.reduce((acc: any[], curr: any) => {
        const exists = acc.find((a) => a.classId === curr.classId && a.classArmId === curr.classArmId);
        if (!exists) {
            acc.push({
                classId: curr.classId,
                classArmId: curr.classArmId ?? null,
            });
        }
        return acc;
    }, []);

    const [submissions, studentGroups] = await Promise.all([
        activeSession && activeTerm
            ? prisma.scoreSubmission.findMany({
                  where: {
                      teacherId: teacherProfile.id,
                      sessionId: activeSession.id,
                      termId: activeTerm.id,
                  },
              })
            : Promise.resolve([]),
        uniqueClassArmPairs.length > 0
            ? prisma.studentProfile.groupBy({
                  by: ["classId", "classArmId"],
                  where: {
                      OR: uniqueClassArmPairs.map((p: any) => ({
                          classId: p.classId,
                          ...(p.classArmId ? { classArmId: p.classArmId } : {}),
                      })),
                      status: "ACTIVE",
                  },
                  _count: { _all: true },
              })
            : Promise.resolve([]),
    ]);

    const getStudentCountForAssignment = (classId: string, classArmId: string | null) => {
        if (classArmId) {
            const match = studentGroups.find(
                (g: any) => g.classId === classId && g.classArmId === classArmId
            );
            return match?._count?._all ?? 0;
        }
        return studentGroups
            .filter((g: any) => g.classId === classId)
            .reduce((sum: number, g: any) => sum + (g._count?._all ?? 0), 0);
    };

    const totalUniqueSubjects = new Set(assignments.map((a: any) => a.subject.name.trim().toLowerCase())).size;
    const totalStudentsAcrossClasses = uniqueClassArmPairs.reduce(
        (sum: number, pair: any) => sum + getStudentCountForAssignment(pair.classId, pair.classArmId),
        0
    );

    return (
        <div className="space-y-6 pb-12">
            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Subject Teaching Allocations
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                        My Classes &amp; Subjects
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-2xl">
                        {activeSession?.name ?? "Active Session"} &bull; {activeTerm?.name ?? "Active Term"} &bull; Select any subject allocation below to record continuous assessment and examination scores.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                        variant="outline"
                        asChild
                        className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                        <Link href="/teacher/cbt">Assessment Hub</Link>
                    </Button>
                    <Button
                        asChild
                        className="h-10 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm"
                    >
                        <Link href="/teacher/scores">Score Sheets Overview →</Link>
                    </Button>
                </div>
            </div>

            {/* Semantic KPI Stat Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-600">
                        Total Allocations
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary mt-1 tabular-nums">
                        {assignments.length}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Across {totalUniqueSubjects} distinct subject{totalUniqueSubjects === 1 ? "" : "s"}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-indigo-700">
                        Class Arms Covered
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-indigo-800 mt-1 tabular-nums">
                        {uniqueClassArmPairs.length}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Active teaching groups</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Students Taught
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-800 mt-1 tabular-nums">
                        {totalStudentsAcrossClasses}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Enrolled in assigned arms</p>
                </div>
            </div>

            {/* Allocations Grid */}
            {assignments.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
                    <p className="text-base font-bold text-slate-900">
                        No subject allocations assigned yet
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                        Subject teaching assignments are configured by your school administrator.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {assignments.map((assignment: any) => {
                        const studentCount = getStudentCountForAssignment(
                            assignment.classId,
                            assignment.classArmId
                        );
                        const submission = submissions.find(
                            (s: any) =>
                                s.subjectId === assignment.subjectId &&
                                s.classId === assignment.classId &&
                                (s.classArmId ?? null) === (assignment.classArmId ?? null)
                        );
                        const status = submission?.status || "DRAFT";
                        const statusBadge =
                            status === "APPROVED"
                                ? { label: "Approved", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" }
                                : status === "PENDING"
                                  ? { label: "Pending Review", cls: "bg-amber-50 text-amber-800 border-amber-200" }
                                  : status === "REJECTED"
                                    ? { label: "Rejected", cls: "bg-rose-50 text-rose-800 border-rose-200" }
                                    : { label: "Draft", cls: "bg-slate-100 text-slate-700 border-slate-200" };

                        return (
                            <div
                                key={assignment.id}
                                className="bg-white border border-slate-200 hover:border-primary/60 rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4 transition-colors"
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                                            {assignment.class.name}{" "}
                                            {assignment.classArm?.name ? `· ${assignment.classArm.name}` : "· All Arms"}
                                        </span>
                                        <span
                                            className={cn(
                                                "px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase border shrink-0",
                                                statusBadge.cls
                                            )}
                                        >
                                            {statusBadge.label}
                                        </span>
                                    </div>

                                    <div>
                                        <h3 className="text-base sm:text-lg font-black text-slate-900 uppercase leading-snug">
                                            {assignment.subject.name}
                                        </h3>
                                        <p className="text-xs font-semibold text-slate-600 mt-1">
                                            {studentCount} active student{studentCount === 1 ? "" : "s"} in{" "}
                                            {assignment.classArm?.name ? `Arm ${assignment.classArm.name}` : "whole class"}
                                        </p>
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                                    <Button
                                        asChild
                                        className="w-full h-10 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs"
                                    >
                                        <Link href={`/teacher/scores/${assignment.id}`}>
                                            Enter / Manage Scores →
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
