import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ClassSubjectClient } from "./client";
import { resolveActiveClassTeacher } from "@/lib/active-class";

export const dynamic = "force-dynamic";

export default async function ClassSubjectManagementPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

    const { classId, classArmId, class: assignedClass, classArm } = classTeacherRole;

    const [activeSession, activeTerm, rawSubjects, students] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).subject.findMany({
            where: {
                classId,
                status: "ACTIVE",
                ...(classArmId ? { OR: [{ classArmId: null }, { classArmId }] } : {}),
            },
            orderBy: { name: "asc" },
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId,
                ...(classArmId ? { classArmId } : {}),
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

    // Deduplicate subjects by name (case-insensitive), prioritizing arm-specific over class-wide
    const uniqueSubjectsMap = new Map<string, any>();
    for (const sub of rawSubjects) {
        const key = sub.name.trim().toLowerCase();
        if (!uniqueSubjectsMap.has(key) || sub.classArmId) {
            uniqueSubjectsMap.set(key, sub);
        }
    }
    const subjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) =>
        a.name.localeCompare(b.name)
    );

    const studentIds = students.map((s: any) => s.id);
    const subjectIds = subjects.map((s: any) => s.id);

    const [exclusions, submissions] = await Promise.all([
        studentIds.length > 0
            ? (prisma as any).studentSubjectExclusion.findMany({
                  where: { studentId: { in: studentIds } },
                  select: { studentId: true, subjectId: true },
              })
            : Promise.resolve([]),
        activeSession && activeTerm && subjectIds.length > 0
            ? (prisma as any).scoreSubmission.findMany({
                  where: {
                      subjectId: { in: subjectIds },
                      classId,
                      classArmId: classArmId ?? null,
                      sessionId: activeSession.id,
                      termId: activeTerm.id,
                  },
                  select: { subjectId: true, status: true },
              })
            : Promise.resolve([]),
    ]);

    const submissionStatusMap: Record<string, string> = {};
    submissions.forEach((sub: any) => {
        submissionStatusMap[sub.subjectId] = sub.status;
    });

    const totalExclusions = exclusions.filter((e: any) => subjectIds.includes(e.subjectId)).length;
    const studentsWithExemptions = new Set(
        exclusions.filter((e: any) => subjectIds.includes(e.subjectId)).map((e: any) => e.studentId)
    ).size;
    const approvedSubjectCount = subjects.filter(
        (sub: any) => submissionStatusMap[sub.id] === "APPROVED"
    ).length;

    return (
        <div className="space-y-6 pb-12">
            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Class Subject Management
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                        {assignedClass.name} {classArm?.name ? `· ${classArm.name}` : "· All Arms"}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-2xl">
                        {activeSession?.name ?? "No Active Session"} &bull; {activeTerm?.name ?? "No Active Term"} &bull; Inspect subject score sheets or configure individual student subject exemptions.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                        variant="outline"
                        asChild
                        className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                        <Link href="/class/scores/students">Student Scores</Link>
                    </Button>
                    <Button
                        asChild
                        className="h-10 px-4 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm"
                    >
                        <Link href="/class">← Back to Hub</Link>
                    </Button>
                </div>
            </div>

            {/* Semantic KPI Stat Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-slate-600">
                        Active Subjects
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary mt-1 tabular-nums">
                        {subjects.length}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Available for this class arm
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Approved Results
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-800 mt-1 tabular-nums">
                        {approvedSubjectCount}
                        <span className="text-base font-bold text-slate-500"> / {subjects.length}</span>
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Term scores approved by admin
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-indigo-700">
                        Class Students
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-indigo-800 mt-1 tabular-nums">
                        {students.length}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Active roster enrollment
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-700">
                        Active Exemptions
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-800 mt-1 tabular-nums">
                        {totalExclusions}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Across {studentsWithExemptions} student{studentsWithExemptions === 1 ? "" : "s"}
                    </p>
                </div>
            </div>

            {/* Quick Links to Individual Subject Score Sheets */}
            {subjects.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-black text-slate-900 tracking-tight">
                                Subject Score Sheets
                            </h2>
                            <p className="text-xs sm:text-sm font-medium text-slate-600">
                                Select a subject below to view CA, Exam, and Total scores for enrolled students.
                            </p>
                        </div>
                        <span className="text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-3 py-1 rounded-lg self-start sm:self-auto">
                            {subjects.length} Subject{subjects.length === 1 ? "" : "s"}
                        </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {subjects.map((subject: any) => {
                            const status = submissionStatusMap[subject.id] || "DRAFT";
                            const statusPill =
                                status === "APPROVED"
                                    ? { label: "Approved", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" }
                                    : status === "PENDING"
                                      ? { label: "Pending Review", cls: "bg-amber-50 text-amber-800 border-amber-200" }
                                      : status === "REJECTED"
                                        ? { label: "Rejected", cls: "bg-rose-50 text-rose-800 border-rose-200" }
                                        : { label: "Draft / Unsubmitted", cls: "bg-slate-100 text-slate-700 border-slate-200" };

                            return (
                                <Link
                                    key={subject.id}
                                    href={`/class/subjects/${subject.id}`}
                                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-white hover:border-primary hover:bg-primary/[0.03] transition-colors group"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-900 group-hover:text-primary truncate uppercase">
                                            {subject.name}
                                        </p>
                                        <span
                                            className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold border ${statusPill.cls}`}
                                        >
                                            {statusPill.label}
                                        </span>
                                    </div>
                                    <span className="text-xs font-bold text-primary shrink-0">
                                        View Scores →
                                    </span>
                                </Link>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Client component handles student search + responsive exemption manager + drawer */}
            <ClassSubjectClient
                students={students}
                subjects={subjects}
                exclusions={exclusions}
                className={assignedClass.name}
                classArmName={classArm?.name ?? "All Arms"}
            />
        </div>
    );
}
