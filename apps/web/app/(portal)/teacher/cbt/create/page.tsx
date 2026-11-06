import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { CreateExamForm } from "@/app/(portal)/admin/cbt/create/create-exam-form";
import { CreateAssignmentForm } from "@/app/(portal)/admin/cbt/create/create-assignment-form";
import Link from "next/link";
import { cn } from "@/lib/utils";

export default async function TeacherCreateExamPage({
    searchParams,
}: {
    searchParams: Promise<{ type?: string; hub?: string }>;
}) {
    const { type, hub } = await searchParams;
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    const teacherProfile = await (prisma as any).teacherProfile.findUnique({
        where: { userId: user.id },
        include: {
            subjectAssignments: {
                include: {
                    class: { include: { arms: true } },
                    subject: true,
                    classArm: true,
                },
            },
        },
    });

    if (!teacherProfile) redirect("/teacher");

    // Build the same classes shape expected by CreateExamForm, scoped to teacher's assignments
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
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={`/teacher/cbt?hub=${isAssignment ? "ASSIGNMENT" : "TEST_EXAM"}`}
                            className="inline-flex items-center h-8 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
                        >
                            ← Back to {isAssignment ? "Assignment Hub" : "Test & Exam Hub"}
                        </Link>
                        <span className="text-slate-300 text-xs">/</span>
                        <span className="text-xs font-semibold text-slate-500">
                            New {isAssignment ? "Assignment" : "Examination"} Configuration
                        </span>
                    </div>

                    <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 border border-slate-200 self-start sm:self-auto">
                        <Link
                            href="/teacher/cbt/create?hub=ASSIGNMENT"
                            className={cn(
                                "px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors",
                                isAssignment
                                    ? "bg-white text-slate-900 shadow-xs border border-slate-200/80"
                                    : "text-slate-600 hover:text-slate-900"
                            )}
                        >
                            Assignment Form
                        </Link>
                        <Link
                            href="/teacher/cbt/create?hub=TEST_EXAM"
                            className={cn(
                                "px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors",
                                !isAssignment
                                    ? "bg-white text-slate-900 shadow-xs border border-slate-200/80"
                                    : "text-slate-600 hover:text-slate-900"
                            )}
                        >
                            Test & Exam Form
                        </Link>
                    </div>
                </div>

                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div className="space-y-1.5 max-w-2xl">
                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className={cn(
                                    "inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wider border",
                                    isAssignment
                                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                        : "bg-slate-900 text-white border-slate-900"
                                )}
                            >
                                {isAssignment ? "Assignment Hub" : "Test & Exam Hub"}
                            </span>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-slate-50 text-slate-600 border border-slate-200">
                                Step 1 of 2: Configuration & Schedule
                            </span>
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                            {isAssignment
                                ? "Create Continuous Assessment / Assignment"
                                : "Create Timed Test or Examination"}
                        </h1>
                        <p className="text-sm text-slate-500 leading-relaxed">
                            {isAssignment
                                ? "Configure an assignment for your allocated classes and subjects. Add prompts, coursework tasks, or questions right after saving."
                                : "Set up a CBT, CBP, or CBE evaluation for your assigned subjects. Add questions and marking guides on the next step."}
                        </p>
                    </div>

                    <div className="flex items-center gap-3 self-start lg:self-end">
                        <div className="px-3.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-right">
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Assigned Scope
                            </p>
                            <p className="text-xs font-bold text-slate-800 mt-0.5">
                                {classes.length} Classes · {totalSubjects} Subjects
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
