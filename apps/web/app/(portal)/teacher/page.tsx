import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";
import { Card } from "@/components/ui/card";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { UniPortTryoutSection } from "@/components/uniport-tryout-section";
import { PortalHeroHeader } from "@/components/portal-hero-header";

export default async function TeacherDashboardPage() {
    const session = await getCachedSession();
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;
    if (user.role !== "TEACHER") redirect("/login");

    // Parallelize teacher profile, active academic session & term
    const [teacherProfile, activeSession, activeTerm] = await Promise.all([
        prisma.teacherProfile.findUnique({
            where: { userId: user.id },
            select: {
                id: true,
                subjectAssignments: {
                    select: {
                        classId: true,
                        classArmId: true,
                        subject: { select: { name: true } },
                        class: { select: { name: true } },
                        classArm: { select: { name: true } },
                    },
                },
            },
        }),
        prisma.academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
            select: { id: true, name: true },
        }),
        prisma.academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
            select: { id: true, name: true },
        }),
    ]);

    if (!teacherProfile) {
        console.error(`[TEACHER-DASHBOARD] No profile found for UserID: ${user.id}`);
        return (
            <div className="p-8 sm:p-10 text-center flex flex-col items-center gap-4 bg-white rounded-3xl border border-slate-200 shadow-sm mt-6">
                <div className="space-y-1.5">
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
                        No Teacher Profile Found
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium max-w-md mx-auto">
                        Your user account does not have an active teacher profile linked. Please contact your school administrator.
                    </p>
                </div>
                <Button asChild variant="outline" className="mt-2 h-10 px-5 rounded-xl font-bold text-xs">
                    <Link href="/login">Return to Login</Link>
                </Button>
            </div>
        );
    }

    const assignments = teacherProfile.subjectAssignments;

    // Calculate Statistics
    const uniqueSubjects = Array.from(new Set(assignments.map((a: any) => a.subject.name.toUpperCase())));
    const uniqueClassArmPairs = assignments.reduce((acc: any[], curr: any) => {
        const exists = acc.find((a) => a.classId === curr.classId && a.classArmId === curr.classArmId);
        if (!exists) {
            acc.push({
                classId: curr.classId,
                classArmId: curr.classArmId,
                name: `${curr.class.name} ${curr.classArm?.name || ""}`.trim(),
            });
        }
        return acc;
    }, []);

    // Secondary queries in parallel: Submissions & Student counts
    const orCondition =
        uniqueClassArmPairs.length > 0
            ? uniqueClassArmPairs.map((p: any) => ({
                classId: p.classId,
                classArmId: p.classArmId || null,
            }))
            : undefined;

    const [submissions, studentCountAcrossBoard, groupedCounts] = await Promise.all([
        prisma.scoreSubmission.findMany({
            where: {
                teacherId: teacherProfile.id,
                sessionId: activeSession?.id,
                termId: activeTerm?.id,
            },
            select: { status: true },
        }),
        orCondition
            ? prisma.studentProfile.count({
                where: {
                    OR: orCondition,
                    status: "ACTIVE",
                },
            })
            : Promise.resolve(0),
        orCondition
            ? prisma.studentProfile.groupBy({
                by: ["classId", "classArmId"],
                where: {
                    OR: orCondition,
                    status: "ACTIVE",
                },
                _count: { _all: true },
            })
            : Promise.resolve([]),
    ]);

    const countMap = new Map(
        groupedCounts.map((g: any) => [`${g.classId}-${g.classArmId ?? ""}`, g._count._all])
    );
    const classCountBreakdowns = uniqueClassArmPairs.map((p: any) => {
        const key = `${p.classId}-${p.classArmId ?? ""}`;
        const count = countMap.get(key) ?? 0;
        return `${p.name}: ${count}`;
    });

    const pendingCount = submissions.filter((s: any) => s.status === "PENDING").length;
    const approvedCount = submissions.filter((s: any) => s.status === "APPROVED").length;

    return (
        <div className="space-y-6 pb-12">
            {/* Executive Hero Banner (Left-to-Right) */}
            <PortalHeroHeader
                badge="Faculty Teaching Hub"
                extraBadges={
                    (activeTerm?.name || activeSession?.name) ? (
                        <span className="text-xs font-semibold text-slate-500">
                            {[activeTerm?.name, activeSession?.name].filter(Boolean).join(" • ")}
                        </span>
                    ) : undefined
                }
                title={`Welcome, ${user.name}`}
                subtitle={
                    <>
                        Academic overview for{" "}
                        <span className="text-slate-900 font-bold">
                            {activeTerm?.name || "the current"} term
                        </span>{" "}
                        across {assignments.length} assigned subject allocation{assignments.length === 1 ? "" : "s"}.
                    </>
                }
                metaPills={
                    <>
                        {activeSession?.name && (
                            <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                                Session: {activeSession.name}
                            </span>
                        )}
                        {activeTerm?.name && (
                            <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                                Term: {activeTerm.name}
                            </span>
                        )}
                        <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary">
                            Assigned Subjects: {assignments.length}
                        </span>
                    </>
                }
                actions={
                    <>
                        <Button
                            asChild
                            variant="outline"
                            className="h-10 px-4 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <Link href="/teacher/scores">Enter Scores</Link>
                        </Button>
                        <Button
                            asChild
                            variant="outline"
                            className="h-10 px-4 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <Link href="/teacher/cbt">Assessments Hub</Link>
                        </Button>
                        <Button
                            asChild
                            className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm"
                        >
                            <Link href="/teacher/classes">My Subjects</Link>
                        </Button>
                    </>
                }
            />

            {/* Triple KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-5 flex flex-col justify-between">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Assigned Subjects
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
                            {assignments.length}
                        </p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                        {uniqueSubjects.length > 0 ? (
                            uniqueSubjects.map((sub: string, i: number) => (
                                <span
                                    key={i}
                                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 uppercase tracking-tight"
                                >
                                    {sub}
                                </span>
                            ))
                        ) : (
                            <span className="text-xs font-medium text-slate-500">No subjects assigned</span>
                        )}
                    </div>
                </Card>

                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-5 flex flex-col justify-between">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                            Class Groups
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-indigo-950 mt-1 tabular-nums">
                            {uniqueClassArmPairs.length}
                        </p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                        {uniqueClassArmPairs.length > 0 ? (
                            uniqueClassArmPairs.map((p: any, i: number) => (
                                <span
                                    key={i}
                                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 uppercase tracking-tight"
                                >
                                    {p.name}
                                </span>
                            ))
                        ) : (
                            <span className="text-xs font-medium text-slate-500">No class groups assigned</span>
                        )}
                    </div>
                </Card>

                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-5 sm:col-span-2 lg:col-span-1 flex flex-col justify-between">
                    <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                            Total Students Taught
                        </p>
                        <p className="text-2xl sm:text-3xl font-black text-emerald-950 mt-1 tabular-nums">
                            {studentCountAcrossBoard}
                        </p>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                        {classCountBreakdowns.length > 0 ? (
                            classCountBreakdowns.map((bk: string, i: number) => (
                                <span
                                    key={i}
                                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 tracking-tight"
                                >
                                    {bk}
                                </span>
                            ))
                        ) : (
                            <span className="text-xs font-medium text-slate-500">No active enrollment</span>
                        )}
                    </div>
                </Card>
            </div>

            {/* Submission Status Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Link
                    href="/teacher/scores"
                    className="p-5 bg-white border border-slate-200 border-l-4 border-l-amber-500 rounded-2xl shadow-sm hover:border-amber-300 transition-colors flex items-center justify-between gap-4"
                >
                    <div>
                        <p className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">
                            Awaiting Review
                        </p>
                        <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
                            {pendingCount}{" "}
                            <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                                Submission{pendingCount === 1 ? "" : "s"}
                            </span>
                        </p>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                            Pending class teacher or administrator sign-off
                        </p>
                    </div>
                    <span className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 uppercase shrink-0">
                        View Scores
                    </span>
                </Link>

                <Link
                    href="/teacher/scores"
                    className="p-5 bg-white border border-slate-200 border-l-4 border-l-emerald-600 rounded-2xl shadow-sm hover:border-emerald-300 transition-colors flex items-center justify-between gap-4"
                >
                    <div>
                        <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
                            Finalized &amp; Approved
                        </p>
                        <p className="text-2xl font-black text-slate-900 mt-1 tabular-nums">
                            {approvedCount}{" "}
                            <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                                Subject{approvedCount === 1 ? "" : "s"}
                            </span>
                        </p>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                            Verified for broadsheets and student report sheets
                        </p>
                    </div>
                    <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800 uppercase shrink-0">
                        Score Portal
                    </span>
                </Link>
            </div>

            <UniPortTryoutSection role="TEACHER" />
        </div>
    );
}
