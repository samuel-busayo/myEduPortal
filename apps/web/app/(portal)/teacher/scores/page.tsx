import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PortalHeroHeader } from "@/components/portal-hero-header";

export const dynamic = "force-dynamic";

export default async function TeacherScoresSelectionPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    if (user.role === "ADMIN" || user.role === "SUPERADMIN") redirect("/admin");

    const [teacherProfile, activeSession, activeTerm] = await Promise.all([
        prisma.teacherProfile.findUnique({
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
                    Please contact your school administrator to configure your teacher profile.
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
        if (!exists) acc.push({ classId: curr.classId, classArmId: curr.classArmId ?? null });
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

    const getStudentCount = (classId: string, classArmId: string | null) => {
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

    const assignmentItems = assignments.map((assignment: any) => {
        const submission = submissions.find(
            (s: any) =>
                s.subjectId === assignment.subjectId &&
                s.classId === assignment.classId &&
                (s.classArmId ?? null) === (assignment.classArmId ?? null)
        );
        return {
            assignment,
            status: submission?.status || "DRAFT",
            studentCount: getStudentCount(assignment.classId, assignment.classArmId),
        };
    });

    const approvedCount = assignmentItems.filter((item) => item.status === "APPROVED").length;
    const pendingCount = assignmentItems.filter((item) => item.status === "PENDING").length;
    const draftOrRejectedCount = assignmentItems.filter(
        (item) => item.status === "DRAFT" || item.status === "REJECTED"
    ).length;

    return (
        <div className="space-y-6 pb-12">
            {/* Executive Hero Banner */}
            <PortalHeroHeader
                badge="Academic Score Management"
                title="Upload Subject Scores"
                subtitle={`${activeSession?.name ?? "Active Session"} • ${activeTerm?.name ?? "Active Term"} • Record continuous assessment (40) and examination (60) scores or upload via CSV template.`}
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Score Sheets: {assignmentItems.length}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800">
                            Approved: {approvedCount}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
                            Pending: {pendingCount}
                        </span>
                    </>
                }
                actions={
                    <Button
                        variant="outline"
                        asChild
                        className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                        <Link href="/teacher/classes">My Classes Overview</Link>
                    </Button>
                }
            />

            {/* Semantic KPI Stat Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-600">
                        Total Score Sheets
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-1 tabular-nums">
                        {assignmentItems.length}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Assigned classes</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Approved
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-800 mt-1 tabular-nums">
                        {approvedCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Published by admin</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-700">
                        Pending Review
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-800 mt-1 tabular-nums">
                        {pendingCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Awaiting approval</p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-slate-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-700">
                        Draft / Needs Action
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 mt-1 tabular-nums">
                        {draftOrRejectedCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">Not yet submitted</p>
                </div>
            </div>

            {/* Score Sheets Grid */}
            {assignmentItems.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
                    <p className="text-base font-bold text-slate-900">
                        No subject allocations found for score entry
                    </p>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1">
                        Ask your school administrator to assign subjects and class arms to your profile.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {assignmentItems.map(({ assignment, status, studentCount }) => {
                        const badge =
                            status === "APPROVED"
                                ? { label: "Approved", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" }
                                : status === "PENDING"
                                    ? { label: "Pending Review", cls: "bg-amber-50 text-amber-800 border-amber-200" }
                                    : status === "REJECTED"
                                        ? { label: "Rejected — Revise", cls: "bg-rose-50 text-rose-800 border-rose-200" }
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
                                            {assignment.classArm?.name ? `· ${assignment.classArm.name}` : "· Global"}
                                        </span>
                                        <span
                                            className={cn(
                                                "px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase border shrink-0",
                                                badge.cls
                                            )}
                                        >
                                            {badge.label}
                                        </span>
                                    </div>

                                    <div>
                                        <h3 className="text-base sm:text-lg font-black text-slate-900 uppercase leading-snug">
                                            {assignment.subject.name}
                                        </h3>
                                        <p className="text-xs font-semibold text-slate-600 mt-1">
                                            {studentCount} enrolled student{studentCount === 1 ? "" : "s"}
                                        </p>
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-slate-100">
                                    <Button
                                        asChild
                                        className="w-full h-10 rounded-xl bg-slate-900 hover:bg-primary text-white font-bold text-xs transition-colors"
                                    >
                                        <Link href={`/teacher/scores/${assignment.id}`}>
                                            Manage Results Sheet →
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
