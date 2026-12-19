import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { ClassSwitcher } from "@/components/class-switcher";
import { cn, formatStudentListName, formatStudentFullName } from "@/lib/utils";
import { UniPortTryoutSection } from "@/components/uniport-tryout-section";
import { PortalHeroHeader } from "@/components/portal-hero-header";

export default async function ClassTeacherDashboardPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    // Resolve active class --- respects cookie preference for multi-class teachers
    const { active: classTeacherRole, allAssignments } = await resolveActiveClassTeacher(user.id);

    if (!classTeacherRole) {
        redirect("/teacher"); // Fallback to standard teacher dashboard
    }

    const { class: assignedClass, classArm } = classTeacherRole;
    const totalSubjects = assignedClass.subjects.length;

    // Fetch Active Session & Term in parallel
    const [activeSession, activeTerm] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
            select: { id: true, name: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
            select: { id: true, name: true },
        }),
    ]);

    // Fetch students with their scores for this specific term/session
    const students = await (prisma as any).studentProfile.findMany({
        where: {
            classId: assignedClass.id,
            classArmId: classArm?.id || undefined,
            status: "ACTIVE",
        },
        include: {
            scores: {
                where: {
                    sessionId: activeSession?.id,
                    termId: activeTerm?.id,
                },
            },
        },
        orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });

    const completionPct =
        Math.round(
            (students.reduce((acc: number, s: any) => acc + s.scores.length, 0) /
                Math.max(1, students.length * (totalSubjects || 1))) *
                100
        ) || 0;

    // ----------------------------------------------------------------------
    // Birthday Aggregation Logic
    // ----------------------------------------------------------------------
    const currentMonth = new Date().getMonth(); // 0-indexed
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const birthdaysByMonth: typeof students[] = Array.from({ length: 12 }, () => []);
    const currentMonthBirthdays: typeof students = [];

    students.forEach((student: any) => {
        if (student.dateOfBirth) {
            const birthDate = new Date(student.dateOfBirth);
            if (!isNaN(birthDate.getTime())) {
                const month = birthDate.getMonth();
                birthdaysByMonth[month].push(student);

                if (month === currentMonth) {
                    currentMonthBirthdays.push(student);
                }
            }
        }
    });

    currentMonthBirthdays.sort((a: any, b: any) => {
        return new Date(a.dateOfBirth!).getDate() - new Date(b.dateOfBirth!).getDate();
    });

    const recordedBirthdays = students.filter((s: any) => s.dateOfBirth).length;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-12">
            {/* Executive Hero Banner (Left-to-Right) */}
            <PortalHeroHeader
                badge="Class Teacher Hub"
                extraBadges={
                    (activeTerm?.name || activeSession?.name) ? (
                        <span className="text-xs font-semibold text-slate-500">
                            {[activeTerm?.name, activeSession?.name].filter(Boolean).join(" • ")}
                        </span>
                    ) : undefined
                }
                title={
                    <span className="uppercase">
                        {assignedClass.name}{" "}
                        <span className="text-primary">{classArm?.name || "Global Arm"}</span>
                    </span>
                }
                subtitle={
                    <>
                        Academic overview for{" "}
                        <span className="text-slate-900 font-bold">
                            {students.length} active student{students.length === 1 ? "" : "s"}
                        </span>{" "}
                        across {totalSubjects} scheduled subject{totalSubjects === 1 ? "" : "s"}.
                    </>
                }
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Class Size: {students.length}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200">
                            Subjects: {totalSubjects}
                        </span>
                        {(activeTerm?.name || activeSession?.name) && (
                            <span className="px-3 py-1 rounded-xl bg-primary/5 border border-primary/20 text-primary">
                                {[activeTerm?.name, activeSession?.name].filter(Boolean).join(" · ")}
                            </span>
                        )}
                    </>
                }
                actions={
                    <>
                        <ClassSwitcher
                            assignments={allAssignments}
                            activeId={classTeacherRole.id}
                        />
                        <Button
                            asChild
                            variant="outline"
                            className="h-10 px-4 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <Link href="/class/scores/students">Student Scores</Link>
                        </Button>
                        <Button
                            asChild
                            variant="outline"
                            className="h-10 px-4 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <Link href="/class/report-sheet">Report Sheets</Link>
                        </Button>
                        <Button
                            asChild
                            className="h-10 px-5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-sm"
                        >
                            <Link href="/class/students">Manage Roster</Link>
                        </Button>
                    </>
                }
            />

            {/* Class KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        Class Enrollment
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
                        {students.length}
                    </p>
                    <p className="text-xs font-semibold text-emerald-700 mt-1">
                        Active enrolled students
                    </p>
                </Card>

                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 shadow-sm p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                        Curriculum Subjects
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-indigo-950 mt-1 tabular-nums">
                        {totalSubjects}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-1">
                        Registered class subjects
                    </p>
                </Card>

                <Card className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        Result Progress
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-emerald-950 mt-1 tabular-nums">
                        {completionPct}%
                    </p>
                    <p className="text-xs font-semibold text-slate-500 mt-1">
                        Active term score completion
                    </p>
                </Card>
            </div>

            {/* Student Birthdays Section */}
            <div className="space-y-4">
                <div>
                    <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight uppercase">
                        Student Birthdays &amp; Celebrations
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium">
                        Annual calendar breakdown and {monthNames[currentMonth]} celebrations for your arm.
                    </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
                    {/* Annual Birthday Chart (horizontally scrollable on small phones) */}
                    <Card className="col-span-1 lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col gap-4 overflow-hidden">
                        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-100">
                            <div>
                                <h3 className="text-sm font-black text-slate-900 uppercase tracking-tight">
                                    Annual Distribution
                                </h3>
                                <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">
                                    Month-by-Month Student Calendar
                                </p>
                            </div>
                            <div className="sm:text-right">
                                <span className="text-xl sm:text-2xl font-black text-rose-600 tabular-nums">
                                    {recordedBirthdays}
                                </span>
                                <span className="text-xs text-slate-600 font-semibold ml-1.5">
                                    DOB Recorded
                                </span>
                            </div>
                        </div>

                        <div className="overflow-x-auto pb-2 -mx-1 px-1">
                            <div className="flex items-end gap-2 sm:gap-3 h-56 min-w-[580px] pt-2">
                                {birthdaysByMonth.map((monthStudents, index) => {
                                    const isCurrentMonth = index === currentMonth;

                                    return (
                                        <div key={index} className="flex-1 flex flex-col justify-end gap-1 h-full min-w-[40px]">
                                            <div className="flex flex-col-reverse justify-start gap-1 overflow-y-auto no-scrollbar pb-1">
                                                {monthStudents
                                                    .sort(
                                                        (a: any, b: any) =>
                                                            new Date(a.dateOfBirth).getDate() -
                                                            new Date(b.dateOfBirth).getDate()
                                                    )
                                                    .map((student: any) => {
                                                        const fullName = formatStudentFullName(
                                                            student.lastName,
                                                            student.firstName,
                                                            student.middleName
                                                        );
                                                        const day = new Date(student.dateOfBirth).getDate();
                                                        return (
                                                            <div
                                                                key={student.id}
                                                                className={cn(
                                                                    "text-[10px] font-bold py-1.5 px-1 rounded-md truncate text-center border transition-colors cursor-default",
                                                                    isCurrentMonth
                                                                        ? "bg-rose-600 text-white border-rose-700 shadow-xs"
                                                                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                                                                )}
                                                                title={`${fullName} — ${monthNames[index]} ${day}`}
                                                            >
                                                                {student.firstName.split(" ")[0]}
                                                            </div>
                                                        );
                                                    })}
                                            </div>
                                            <div
                                                className={cn(
                                                    "text-[10px] font-black uppercase tracking-wider text-center mt-2 border-t pt-2",
                                                    isCurrentMonth
                                                        ? "text-rose-700 border-rose-200"
                                                        : "text-slate-600 border-slate-200"
                                                )}
                                            >
                                                {monthNames[index]}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </Card>

                    {/* Current Month Celebrations */}
                    <Card className="col-span-1 bg-white rounded-2xl border border-slate-200 border-t-4 border-t-rose-600 shadow-sm overflow-hidden flex flex-col h-full">
                        <div className="bg-rose-50/70 px-5 py-4 border-b border-rose-100">
                            <h3 className="text-sm font-black text-rose-950 uppercase tracking-tight">
                                {monthNames[currentMonth]} Celebrations
                            </h3>
                            <p className="text-[11px] text-rose-700 font-bold uppercase tracking-wider mt-0.5">
                                {currentMonthBirthdays.length} student
                                {currentMonthBirthdays.length === 1 ? "" : "s"} celebrating this month
                            </p>
                        </div>

                        <div className="flex-1 p-4 flex flex-col gap-2.5 min-h-[220px]">
                            {currentMonthBirthdays.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center text-center px-4 py-8">
                                    <p className="text-sm font-bold text-slate-700">
                                        No Birthdays in {monthNames[currentMonth]}
                                    </p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        There are no recorded student birthdays for the current month.
                                    </p>
                                </div>
                            ) : (
                                <ul className="space-y-2.5">
                                    {currentMonthBirthdays.map((student: any) => {
                                        const date = new Date(student.dateOfBirth);
                                        const isToday = date.getDate() === new Date().getDate();
                                        const listName = formatStudentListName(
                                            student.lastName,
                                            student.firstName,
                                            student.middleName
                                        );
                                        const fullName = formatStudentFullName(
                                            student.lastName,
                                            student.firstName,
                                            student.middleName
                                        );

                                        return (
                                            <li
                                                key={student.id}
                                                className={cn(
                                                    "p-3 rounded-xl border flex items-center justify-between gap-3",
                                                    isToday
                                                        ? "bg-rose-50 border-rose-300"
                                                        : "bg-white border-slate-200"
                                                )}
                                            >
                                                <div className="min-w-0">
                                                    <p
                                                        title={fullName}
                                                        className="font-bold text-sm text-slate-900 leading-tight truncate"
                                                    >
                                                        {listName}
                                                    </p>
                                                    <p className="text-[11px] text-slate-500 font-bold uppercase tracking-wider mt-0.5">
                                                        {student.admissionNumber}
                                                        {isToday ? " • Today" : ""}
                                                    </p>
                                                </div>
                                                <div
                                                    className={cn(
                                                        "px-3 py-1.5 rounded-lg text-center flex flex-col items-center justify-center shrink-0 border",
                                                        isToday
                                                            ? "bg-rose-600 text-white border-rose-700"
                                                            : "bg-slate-50 text-slate-800 border-slate-200"
                                                    )}
                                                >
                                                    <span className="text-xs font-black leading-none tabular-nums">
                                                        {date.getDate()}
                                                    </span>
                                                    <span className="text-[9px] uppercase tracking-wider font-bold mt-1">
                                                        {monthNames[currentMonth]}
                                                    </span>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>
                    </Card>
                </div>
            </div>

            <UniPortTryoutSection role="CLASS_TEACHER" />
        </div>
    );
}
