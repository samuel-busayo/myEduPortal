import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { ClassRosterClient, ClassRosterStudent } from "./roster-client";

export const dynamic = "force-dynamic";

export default async function ClassManagementPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    // Fetch active class teacher assignment (respects class switcher cookie)
    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);

    if (!classTeacherRole) redirect("/class");

    const { class: assignedClass, classArm } = classTeacherRole;

    // Fetch active session, term, and students in parallel
    const [activeSession, activeTerm, students] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: assignedClass.id,
                classArmId: classArm?.id ?? undefined,
                status: "ACTIVE",
            },
            select: {
                id: true,
                firstName: true,
                lastName: true,
                middleName: true,
                admissionNumber: true,
                gender: true,
                passportPhoto: true,
                parentName: true,
                parentPhone: true,
                parentEmail: true,
                classArm: { select: { name: true } },
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        }),
    ]);

    const totalSubjects = assignedClass.subjects.length;
    const maleCount = students.filter((s: any) => (s.gender || "").toUpperCase() === "MALE").length;
    const femaleCount = students.filter((s: any) => (s.gender || "").toUpperCase() === "FEMALE").length;

    const serializedStudents: ClassRosterStudent[] = students.map((s: any) => ({
        id: s.id,
        firstName: s.firstName,
        lastName: s.lastName,
        middleName: s.middleName ?? null,
        admissionNumber: s.admissionNumber,
        gender: s.gender ?? null,
        passportPhoto: s.passportPhoto ?? null,
        parentName: s.parentName ?? null,
        parentPhone: s.parentPhone ?? null,
        parentEmail: s.parentEmail ?? null,
        classArm: s.classArm ? { name: s.classArm.name } : null,
    }));

    return (
        <div className="space-y-6 pb-12">
            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Class Teacher Roster
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                        {assignedClass.name} {classArm?.name ? `· ${classArm.name}` : "· All Arms"}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-2xl">
                        Official enrollment directory for{" "}
                        <span className="font-bold text-slate-900">
                            {activeSession?.name ?? "No Active Session"} · {activeTerm?.name ?? "No Active Term"}
                        </span>
                        . View guardian contacts or update student biodata and passport photographs.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                        variant="outline"
                        asChild
                        className="h-10 px-4 rounded-xl border-slate-300 text-xs font-bold text-slate-800 hover:bg-slate-50"
                    >
                        <Link href="/class/subjects">Class Subjects</Link>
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
                        Enrolled Students
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-primary mt-1 tabular-nums">
                        {students.length}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Active class members
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-indigo-700">
                        Male Students
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-indigo-800 mt-1 tabular-nums">
                        {maleCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Boys in roster
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-rose-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-rose-700">
                        Female Students
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-rose-800 mt-1 tabular-nums">
                        {femaleCount}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Girls in roster
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Class Subjects
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-emerald-800 mt-1 tabular-nums">
                        {totalSubjects}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Assigned curriculum
                    </p>
                </div>
            </div>

            {/* Interactive Student Roster (Mobile Cards + Desktop Table) */}
            <ClassRosterClient students={serializedStudents} />
        </div>
    );
}
