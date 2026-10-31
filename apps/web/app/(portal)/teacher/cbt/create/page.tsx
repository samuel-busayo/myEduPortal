import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { CreateExamForm } from "@/app/(portal)/admin/cbt/create/create-exam-form";
import { CreateAssignmentForm } from "@/app/(portal)/admin/cbt/create/create-assignment-form";
import { Monitor, BookOpenCheck, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default async function TeacherCreateExamPage({
    searchParams
}: {
    searchParams: Promise<{ type?: string; hub?: string }>;
}) {
    const { type, hub } = await searchParams;
    const session = await getServerSession(authOptions);
    if (!session?.user) redirect("/login");
    const user = session.user as any;
    const isTeacher = user.role === "TEACHER" || user.role === "CLASS_TEACHER";
    if (!isTeacher) redirect("/login");

    const [teacherProfile, school] = await Promise.all([
        (prisma as any).teacherProfile.findUnique({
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
        }),
        user.schoolId ? prisma.school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }) : Promise.resolve(null)
    ]);

    if (!teacherProfile) redirect("/teacher");

    const schoolThemeColor = school?.themePrimary || "#0284c7";

    // Build the same classes shape expected by CreateExamForm, scoped to teacher's assignments
    const classMap = new Map<string, any>();
    for (const assignment of teacherProfile.subjectAssignments) {
        if (!classMap.has(assignment.classId)) {
            classMap.set(assignment.classId, {
                id: assignment.classId,
                name: assignment.class.name,
                arms: [], // Start empty to strictly only include assigned arms
                subjects: [],
            });
        }
        
        const cls = classMap.get(assignment.classId)!;
        
        // Add arm if not already present
        if (assignment.classArm && !cls.arms.find((a: any) => a.id === assignment.classArmId)) {
            cls.arms.push({ id: assignment.classArmId, name: assignment.classArm.name });
        }
        
        // Add subject
        cls.subjects.push({
            id: assignment.subjectId,
            name: assignment.subject.name,
            classId: assignment.classId,
            classArmId: assignment.classArmId ?? null,
        });
    }
    const classes = Array.from(classMap.values());
    const isAssignment = hub === "ASSIGNMENT" || type?.toUpperCase().startsWith("ASSIGNMENT");

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10 w-full">
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: '2px',
                }}
            >
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-[10px] uppercase tracking-widest mb-0.5">
                        {isAssignment ? <BookOpenCheck className="h-3.5 w-3.5 text-emerald-600" /> : <Monitor className="h-3.5 w-3.5 text-indigo-600" />}
                        <span className={isAssignment ? "text-emerald-700" : "text-indigo-700"}>
                            {isAssignment ? "Assignment Hub" : "Test & Exam Hub"}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                        {isAssignment ? "Create New Assignment" : "Create New Test / Exam"}
                    </h1>
                    <p className="text-slate-500 font-medium text-xs">
                        {isAssignment 
                            ? "Create an assignment for your assigned subjects. Students can submit rich-text answers and coursework files." 
                            : "Create a CBT, CBP, or CBE assessment for your assigned subjects. Add questions after saving."}
                    </p>
                </div>

                <Button asChild variant="outline" size="sm" className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-9 gap-2 border-slate-200 self-start sm:self-center shadow-xs">
                    <Link href={`/teacher/cbt?hub=${isAssignment ? "ASSIGNMENT" : "TEST_EXAM"}`}>
                        <ArrowLeft className="h-4 w-4" /> Back to {isAssignment ? "Assignment Hub" : "Test & Exam Hub"}
                    </Link>
                </Button>
            </div>

            {isAssignment ? (
                <CreateAssignmentForm classes={classes} role={user.role} defaultType={type} />
            ) : (
                <CreateExamForm classes={classes} role={user.role} defaultType={type} />
            )}
        </div>
    );
}
