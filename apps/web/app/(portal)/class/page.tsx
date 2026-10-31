import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Card } from "@/components/ui/card";
import { Users, GraduationCap, CheckCircle2, AlertCircle, FileText, ChevronRight, PartyPopper, Gift, CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { ClassSwitcher } from "@/components/class-switcher";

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


    // Fetch School identity and Active Session & Term in parallel
    const [school, activeSession, activeTerm] = await Promise.all([
        (prisma as any).school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }).catch(() => null),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        })
    ]);

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";

    // Fetch students with their scores for this specific term/session
    const students = await (prisma as any).studentProfile.findMany({
        where: {
            classId: assignedClass.id,
            classArmId: classArm?.id || undefined,
            status: 'ACTIVE'
        },
        include: {
            scores: {
                where: {
                    sessionId: activeSession?.id,
                    termId: activeTerm?.id
                }
            }
        },
        orderBy: { lastName: 'asc' }
    });

    // ----------------------------------------------------------------------
    // Birthday Aggregation Logic
    // ----------------------------------------------------------------------
    const currentMonth = new Date().getMonth(); // 0-indexed
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    
    // Create an array of 12 empty arrays to hold students for each month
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

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Hero Section - Refined Density */}
            <div 
                className="relative rounded-2xl bg-white shadow-sm text-slate-900 p-5 md:p-6"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: "2px"
                }}
            >
                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest leading-none mb-1">
                            <GraduationCap className="h-3.5 w-3.5" /> Class Teacher Hub
                        </div>
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 leading-tight uppercase">
                            {assignedClass.name} <span className="text-slate-900 font-black whitespace-nowrap">{classArm?.name || "Global"}</span>
                        </h1>
                        <p className="text-slate-400 font-medium italic text-[12px] sm:text-[13px]">
                            Academic overview for <span className="text-slate-900 font-bold">{students.length} active students</span>.
                        </p>
                    </div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                        <ClassSwitcher
                            assignments={allAssignments}
                            activeId={classTeacherRole.id}
                        />
                        <Button className="shadow-sm border-none font-semibold transition-all hover:-translate-y-0.5 px-6 rounded-lg h-9 uppercase tracking-wider text-[10px]" asChild>
                            <Link href="/class/students">Manage Roster</Link>
                        </Button>
                    </div>
                </div>
            </div>

            {/* Class Stats Summary - Refined Density */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden flex flex-col">
                    <div className="p-4 sm:p-5 flex-1">
                        <div className="flex items-center justify-between space-y-0 pb-2 gap-2">
                            <p className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none truncate min-w-0">Enrollment</p>
                            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-md shrink-0">
                                <Users className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight truncate min-w-0">{students.length}</div>
                        <div className="flex items-center mt-2 text-[10px] font-bold text-emerald-500 uppercase truncate min-w-0">
                            Active Students
                        </div>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden flex flex-col">
                    <div className="p-4 sm:p-5 flex-1">
                        <div className="flex items-center justify-between space-y-0 pb-2 gap-2">
                            <p className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none truncate min-w-0">Curriculum</p>
                            <div className="p-1.5 bg-primary/10 text-primary rounded-md shrink-0">
                                <FileText className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight truncate min-w-0">{totalSubjects}</div>
                        <div className="flex items-center mt-2 text-[10px] font-bold text-primary/70 uppercase tracking-tight truncate min-w-0">
                            Global Subjects
                        </div>
                    </div>
                </Card>

                <Card className="shadow-sm border-slate-100 hover:shadow-md transition-all duration-300 group bg-white rounded-xl overflow-hidden flex flex-col">
                    <div className="p-4 sm:p-5 flex-1">
                        <div className="flex items-center justify-between space-y-0 pb-2 gap-2">
                            <p className="text-[10px] sm:text-[11px] font-black text-slate-400 uppercase tracking-widest leading-none truncate min-w-0">Result Progress</p>
                            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-md shrink-0">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                            </div>
                        </div>
                        <div className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight truncate min-w-0">
                            {Math.round((students.reduce((acc: number, s: any) => acc + s.scores.length, 0) / (students.length * (totalSubjects || 1))) * 100) || 0}%
                        </div>
                        <div className="flex items-center mt-2 text-[10px] font-bold text-slate-400 uppercase truncate min-w-0">
                            Overall Completion
                        </div>
                    </div>
                </Card>
            </div>

            {/* Student Birthday Celebration Charts */}
            <div className="space-y-4">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-rose-100 text-rose-600 rounded-xl flex items-center justify-center">
                        <PartyPopper className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-slate-800 tracking-tight">Student Birthdays</h2>
                        <p className="text-xs text-slate-500 font-medium">Monthly breakdowns and upcoming celebrations</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                    {/* Birthday Bar Chart */}
                    <Card className="col-span-1 lg:col-span-2 shadow-sm border-slate-100 rounded-3xl p-6 bg-white flex flex-col gap-6">
                        <div className="flex justify-between items-end pb-4 border-b border-slate-50">
                            <div>
                                <h3 className="font-bold text-slate-800">Annual Distribution</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Total Class Flow</p>
                            </div>
                            <div className="text-right">
                                <span className="text-2xl font-black text-rose-600">{students.filter((s:any)=>s.dateOfBirth).length}</span>
                                <span className="text-xs text-slate-400 font-medium ml-1">Recorded</span>
                            </div>
                        </div>
                        
                        <div className="flex items-end gap-2 sm:gap-3 h-56 mt-4">
                            {birthdaysByMonth.map((monthStudents, index) => {
                                const isCurrentMonth = index === currentMonth;
                                
                                return (
                                    <div key={index} className="flex-1 flex flex-col justify-end gap-1 h-full">
                                        <div className="flex flex-col-reverse justify-start gap-1 overflow-y-auto no-scrollbar pb-1">
                                            {monthStudents.sort((a: any, b: any) => new Date(a.dateOfBirth).getDate() - new Date(b.dateOfBirth).getDate()).map((student: any) => (
                                                <div 
                                                    key={student.id} 
                                                    className={cn(
                                                        "text-[8.5px] sm:text-[9.5px] font-bold py-1.5 px-1 rounded-md truncate text-center border transition-all hover:-translate-y-0.5 cursor-default shadow-sm",
                                                        isCurrentMonth 
                                                            ? "bg-rose-500 text-white border-rose-600" 
                                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:border-slate-300"
                                                    )}
                                                    title={`${student.firstName} ${student.lastName} - ${monthNames[index]} ${new Date(student.dateOfBirth).getDate()}`}
                                                >
                                                    {student.firstName.split(' ')[0]}
                                                </div>
                                            ))}
                                        </div>
                                        <div className={cn(
                                            "text-[9px] font-black uppercase tracking-widest text-center mt-2 border-t pt-2",
                                            isCurrentMonth ? "text-rose-600 border-rose-100" : "text-slate-400 border-slate-100"
                                        )}>
                                            {monthNames[index]}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </Card>

                    {/* Upcoming Birthdays List */}
                    <Card className="col-span-1 shadow-md border-rose-100 rounded-3xl p-0 bg-white overflow-hidden flex flex-col h-full border-t-[6px]">
                        <div className="bg-rose-50/50 p-5 border-b border-rose-100">
                            <h3 className="font-black text-rose-900 flex items-center gap-2">
                                <Gift className="h-4 w-4 text-rose-500" />
                                {monthNames[currentMonth]} Celebrations
                            </h3>
                            <p className="text-[10px] text-rose-600/70 font-bold uppercase tracking-widest mt-1">
                                {currentMonthBirthdays.length} student{currentMonthBirthdays.length !== 1 ? 's' : ''} highlighting this month
                            </p>
                        </div>
                        
                        <div className="flex-1 p-4 flex flex-col gap-3 min-h-[220px]">
                            {currentMonthBirthdays.length === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
                                    <div className="h-12 w-12 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mb-3">
                                        <CalendarDays className="h-5 w-5" />
                                    </div>
                                    <p className="text-sm font-bold text-slate-500">No Birthdays This Month</p>
                                    <p className="text-xs text-slate-400 mt-1">There are no student birthdays recorded for the month of {monthNames[currentMonth]}.</p>
                                </div>
                            ) : (
                                <ul className="space-y-3">
                                    {currentMonthBirthdays.map((student: any) => {
                                        const date = new Date(student.dateOfBirth);
                                        const isToday = date.getDate() === new Date().getDate();
                                        
                                        return (
                                            <li key={student.id} className={cn(
                                                "p-3 rounded-xl border flex items-center justify-between",
                                                isToday ? "bg-rose-50 border-rose-200" : "bg-white border-slate-100"
                                            )}>
                                                <div>
                                                    <p className="font-bold text-sm text-slate-800 uppercase leading-none mb-1">
                                                        {student.firstName} {student.lastName}
                                                    </p>
                                                    <p className="text-[10px] text-slate-400 font-bold tracking-tighter uppercase">
                                                        {student.admissionNumber}
                                                    </p>
                                                </div>
                                                <div className={cn(
                                                    "px-3 py-1.5 rounded-lg text-center flex flex-col items-center justify-center",
                                                    isToday ? "bg-rose-500 text-white" : "bg-slate-50 text-slate-600"
                                                )}>
                                                    <span className="text-xs font-black leading-none">{date.getDate()}</span>
                                                    <span className="text-[8px] uppercase tracking-widest font-black opacity-80 mt-1">{monthNames[currentMonth]}</span>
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
        </div>
    );
}

function cn(...inputs: any[]) {
    return inputs.filter(Boolean).join(" ");
}
