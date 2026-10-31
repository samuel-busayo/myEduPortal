import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BookMarked, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { resolveActiveClassTeacher } from "@/lib/active-class";

export const dynamic = "force-dynamic";

export default async function ReportSheetPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");


    // Parallelize School identity, Session, Term, and Students
    const [school, activeSession, activeTerm, students] = await Promise.all([
        (prisma as any).school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }).catch(() => null),
        (prisma as any).academicSession.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
        (prisma as any).academicTerm.findFirst({ where: { schoolId: user.schoolId, isActive: true } }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                status: "ACTIVE",
            },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
        })
    ]);

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";

    // Fetch all report data for these students for active term/session
    const studentIds = students.map((s: any) => s.id);
    const reportDataList = activeSession && activeTerm
        ? await (prisma as any).studentReportData.findMany({
            where: { studentId: { in: studentIds }, termId: activeTerm.id, sessionId: activeSession.id },
        })
        : [];

    const reportDataMap = new Map(reportDataList.map((r: any) => [r.studentId, r]));

    // Compute stage completion (6 stages total)
    function getStagesComplete(data: any): number {
        if (!data) return 0;
        let count = 0;
        // Stage 1: Attendance
        if (data.daysPresent !== null && data.daysPresent !== undefined) count++;
        // Stage 2: Psychomotor
        if ([data.psyNeatness, data.psyPoliteness, data.psyPunctuality, data.psyCreativity, data.psySports, data.psyHandwriting, data.psyVerbalFluency].some((v) => v !== null && v !== undefined)) count++;
        // Stage 3: Affective
        if ([data.affAttentiveness, data.affHonesty, data.affCooperation, data.affPerseverance].some((v) => v !== null && v !== undefined)) count++;
        // Stage 4: Clubs
        if (data.clubs && data.clubs.length > 0) count++;
        // Stage 5: Prefect / Class Position
        if ((data.prefectRoles && data.prefectRoles.length > 0) || data.classPosition) count++;
        // Stage 6: Teacher Comment
        if (data.teacherComment && data.teacherComment.trim().length > 0) count++;
        return count;
    }

    const TOTAL_STAGES = 6;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Header */}
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: "2px"
                }}
            >
                <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[9px] uppercase tracking-widest">
                        <BookMarked className="h-3.5 w-3.5" /> Report Sheet Management
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 uppercase">
                        {classTeacherRole.class.name}{" "}
                        <span className="text-slate-900 font-black">{classTeacherRole.classArm?.name ?? "All Arms"}</span>
                    </h1>
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
                        {activeSession?.name ?? "No Active Session"} &bull; {activeTerm?.name ?? "No Active Term"}
                        &bull; {students.length} students
                    </p>
                </div>

                <Button asChild variant="outline" size="sm" className="rounded-xl font-bold uppercase tracking-wider text-[11px] h-9 gap-2 border-slate-200 self-start sm:self-center shadow-sm shrink-0">
                    <Link href="/class">Back to Hub</Link>
                </Button>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100 bg-slate-50/50">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                        Student Report Sheet Progress
                    </p>
                    <p className="text-xs text-slate-400 font-medium mt-0.5">
                        Click a student to fill or continue their report sheet data.
                    </p>
                </div>

                <div className="divide-y divide-slate-100">
                    {students.map((student: any) => {
                        const data = reportDataMap.get(student.id);
                        const stagesComplete = getStagesComplete(data);
                        const progressPct = Math.round((stagesComplete / TOTAL_STAGES) * 100);
                        const isComplete = stagesComplete === TOTAL_STAGES;

                        return (
                            <div key={student.id} className="p-5 flex flex-col xl:flex-row xl:items-center gap-5 hover:bg-slate-50/50 transition-colors">
                                {/* Avatar + Name */}
                                <div className="flex items-center gap-4 xl:w-72 shrink-0">
                                    <div className="h-11 w-11 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 relative flex items-center justify-center">
                                        {student.passportPhoto ? (
                                            <Image src={student.passportPhoto} alt="Passport" fill className="object-cover" />
                                        ) : (
                                            <span className="text-lg font-black text-slate-400">
                                                {student.firstName[0]}{student.lastName[0]}
                                            </span>
                                        )}
                                    </div>
                                    <div>
                                        <p className="text-sm font-black text-slate-900 uppercase">
                                            {student.lastName}, {student.firstName}
                                        </p>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-slate-100 px-1.5 py-0.5 rounded">
                                            {student.admissionNumber}
                                        </span>
                                    </div>
                                </div>

                                {/* Progress */}
                                <div className="flex-1 flex flex-col gap-2">
                                    <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-500">
                                        <span>{stagesComplete} / {TOTAL_STAGES} Stages</span>
                                        <span className={cn(isComplete ? "text-emerald-600" : "text-primary")}>
                                            {progressPct}% Complete
                                        </span>
                                    </div>
                                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className={cn("h-full rounded-full transition-all duration-500", isComplete ? "bg-emerald-500" : "bg-primary")}
                                            style={{ width: `${progressPct}%` }}
                                        />
                                    </div>
                                    {/* Stage pills */}
                                    <div className="flex flex-wrap gap-1 mt-0.5">
                                        {["Attendance", "Psychomotor", "Affective", "Clubs", "Prefect/Position", "Comment"].map((label, i) => {
                                            const done = i < stagesComplete;
                                            return (
                                                <span key={label} className={cn(
                                                    "text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border",
                                                    done ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-100 text-slate-400 border-slate-200"
                                                )}>
                                                    {label}
                                                </span>
                                            );
                                        })}
                                    </div>
                                </div>

                                {/* CTA */}
                                <div className="shrink-0 xl:w-40 flex items-center xl:justify-end">
                                    <Button asChild variant="outline" size="sm" className="rounded-lg font-bold text-[10px] uppercase tracking-widest h-9 w-full xl:w-auto hover:bg-slate-100 hover:text-primary transition-all border-slate-200">
                                        <Link href={`/class/report-sheet/${student.id}`}>
                                            <Eye className="mr-1.5 h-3.5 w-3.5" />
                                            {stagesComplete === 0 ? "Start" : isComplete ? "Review" : "Continue"}
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        );
                    })}

                    {students.length === 0 && (
                        <div className="p-16 text-center text-slate-500 font-medium italic bg-slate-50">
                            No students found in this class.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
