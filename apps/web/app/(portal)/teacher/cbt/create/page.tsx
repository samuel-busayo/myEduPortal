import { redirect } from "next/navigation";
import dynamic from "next/dynamic";
import { prisma } from "@/lib/db";
import { getCachedSession } from "@/lib/server-session";
import Link from "next/link";
import { cn } from "@/lib/utils";

const CreateExamForm = dynamic(
    () => import("@/app/(portal)/admin/cbt/create/create-exam-form").then((m) => m.CreateExamForm),
    { loading: () => <div className="h-96 rounded-xl bg-white border border-slate-200 animate-pulse" /> }
);
const CreateAssignmentForm = dynamic(
    () => import("@/app/(portal)/admin/cbt/create/create-assignment-form").then((m) => m.CreateAssignmentForm),
    { loading: () => <div className="h-96 rounded-xl bg-white border border-slate-200 animate-pulse" /> }
);

export default async function TeacherCreateExamPage({
    searchParams,
}: {
    searchParams: Promise<{ type?: string; hub?: string }>;
}) {
    const { type, hub } = await searchParams;
    const session = await getCachedSession();
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    const teacherProfile = await (prisma as any).teacherProfile.findUnique({
        where: { userId: user.id },
        select: {
            id: true,
            subjectAssignments: {
                select: {
                    classId: true,
                    classArmId: true,
                    subjectId: true,
                    class: { select: { name: true } },
                    subject: { select: { name: true } },
                    classArm: { select: { name: true } },
                },
            },
        },
    });

    if (!teacherProfile) redirect("/teacher");

    // Build classes shape expected by CreateExamForm, scoped to teacher's assignments
    const classMap = new Map<string, any>();
    for (const assignment of teacherProfile.subjectAssignments) {
        if (!classMap.has(assignment.classId)) {
            classMap.set(assignment.classId, {
                id: assignment.classId,
                name: assignment.class.name,
                arms: [],
                subjects: [],
            });
        }

        const cls = classMap.get(assignment.classId)!;

        if (assignment.classArm && !cls.arms.find((a: any) => a.id === assignment.classArmId)) {
            cls.arms.push({ id: assignment.classArmId, name: assignment.classArm.name });
        }

        cls.subjects.push({
            id: assignment.subjectId,
            name: assignment.subject.name,
            classId: assignment.classId,
            classArmId: assignment.classArmId ?? null,
        });
    }
    const classes = Array.from(classMap.values());
    const isAssignment =
        hub === "ASSIGNMENT" || Boolean(type?.toUpperCase().startsWith("ASSIGNMENT"));

    const totalSubjects = new Set(
        classes.flatMap((c: any) => (c.subjects || []).map((s: any) => s.id))
    ).size;

    return (
        <div className="space-y-6 pb-12 w-full">
            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={`/teacher/cbt?hub=${isAssignment ? "ASSIGNMENT" : "TEST_EXAM"}`}
                            className="inline-flex items-center h-9 px-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors"
                        >
                            ← Back to {isAssignment ? "Assignment Hub" : "Test & Exam Hub"}
                        </Link>
                        <span className="text-slate-400 text-xs">/</span>
                        <span className="text-xs font-semibold text-slate-600">
                            New {isAssignment ? "Assignment" : "Examination"} Configuration
                        </span>
                    </div>

                    <div className="inline-flex items-center p-1 rounded-xl bg-primary/[0.06] border border-primary/15 self-start sm:self-auto max-w-full overflow-x-auto">
                        <Link
                            href="/teacher/cbt/create?hub=ASSIGNMENT"
                            className={cn(
                                "shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors",
                                isAssignment
                                    ? "bg-primary text-white shadow-sm"
                                    : "text-slate-700 hover:text-primary"
                            )}
                        >
                            Assignment Form
                        </Link>
                        <Link
                            href="/teacher/cbt/create?hub=TEST_EXAM"
                            className={cn(
                                "shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors",
                                !isAssignment
                                    ? "bg-primary text-white shadow-sm"
                                    : "text-slate-700 hover:text-primary"
                            )}
                        >
                            Test &amp; Exam Form
                        </Link>
                    </div>
                </div>

                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className={cn(
                                    "inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider border",
                                    isAssignment
                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                        : "bg-primary/10 text-primary border-primary/20"
                                )}
                            >
                                {isAssignment ? "Assignment Hub" : "Test & Exam Hub"}
                            </span>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                Step 1 of 2: Configuration &amp; Schedule
                            </span>
                        </div>
                        <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                            {isAssignment
                                ? "Create Continuous Assessment / Assignment"
                                : "Create Timed Test or Examination"}
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                            {isAssignment
                                ? "Configure an assignment for your allocated classes and subjects. Add prompts, coursework tasks, or questions right after saving."
                                : "Set up a CBT, CBP, or CBE evaluation for your assigned subjects. Add questions and marking guides on the next step."}
                        </p>
                    </div>

                    <div className="flex items-center gap-3 self-start lg:self-end">
                        <div className="px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-left sm:text-right">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                Assigned Scope
                            </p>
                            <p className="text-xs font-black text-slate-900 mt-0.5">
                                {classes.length} Class{classes.length === 1 ? "" : "es"} · {totalSubjects} Subject{totalSubjects === 1 ? "" : "s"}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {isAssignment ? (
                <CreateAssignmentForm classes={classes} role={user.role} defaultType={type} />
            ) : (
                <CreateExamForm classes={classes} role={user.role} defaultType={type} />
            )}
        </div>
    );
}
