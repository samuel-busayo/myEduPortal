import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { ArrowLeft, User, FileText, CheckCircle2, Clock, Trophy, Medal, Award, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { resolveActiveClassTeacher } from "@/lib/active-class";

export const dynamic = "force-dynamic";

export default async function IndividualStudentBroadsheetPage({ params }: { params: { studentId: string } }) {
    // Next 15 awaits params logic
    const resolvedParams = await Promise.resolve(params);
    const { studentId } = resolvedParams;

    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");


    // Parallelize school identity, student, classmates, session, term, and subjects
    const [school, student, classmateIds, activeSession, activeTerm, fetchedSubjects] = await Promise.all([
        (prisma as any).school.findUnique({
            where: { id: user.schoolId },
            select: { themePrimary: true, name: true }
        }).catch(() => null),
        (prisma as any).studentProfile.findFirst({
            where: { id: studentId },
            include: { subjectExclusions: true }
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                status: "ACTIVE"
            },
            orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
            select: { id: true }
        }).then((rows: any[]) => rows.map((r: any) => r.id)),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).subject.findMany({
            where: {
                classId: classTeacherRole.classId,
                status: "ACTIVE",
                ...(classTeacherRole.classArmId
                    ? { OR: [{ classArmId: null }, { classArmId: classTeacherRole.classArmId }] }
                    : {}),
            },
            orderBy: { name: 'asc' }
        })
    ]);

    const schoolThemeColor = school?.themePrimary || "#1d4ed8";

    if (!student || student.classId !== classTeacherRole.classId) redirect("/class/scores/students");

    const currentIndex = classmateIds.indexOf(studentId);
    const prevStudentId = currentIndex > 0 ? classmateIds[currentIndex - 1] : null;
    const nextStudentId = currentIndex < classmateIds.length - 1 ? classmateIds[currentIndex + 1] : null;

    // Deduplicate subjects by normalized name, prioritizing arm-specific over global
    const uniqueSubjectsMap = new Map();
    fetchedSubjects.forEach((sub: any) => {
        const normalizedName = sub.name.trim().toLowerCase();
        if (uniqueSubjectsMap.has(normalizedName)) {
            if (sub.classArmId && !uniqueSubjectsMap.get(normalizedName).classArmId) {
                uniqueSubjectsMap.set(normalizedName, sub);
            }
        } else {
            uniqueSubjectsMap.set(normalizedName, sub);
        }
    });
    const allSubjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) => a.name.localeCompare(b.name));

    // Exclude opted-out subjects
    const applicableSubjects = allSubjects.filter((subject: any) => 
        !student.subjectExclusions.some((excl: any) => excl.subjectId === subject.id)
    );

    // Fetch approved submissions
    const submissions = await (prisma as any).scoreSubmission.findMany({
        where: {
            classId: classTeacherRole.classId,
            ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
            sessionId: activeSession?.id,
            termId: activeTerm?.id,
            status: "APPROVED"
        }
    });
    const approvedSubjectIds = submissions.map((sub: any) => sub.subjectId);

    // Check if ALL applicable subjects are APPROVED
    const allApproved = applicableSubjects.length > 0 && applicableSubjects.every((s: any) => approvedSubjectIds.includes(s.id));
    const scores = await (prisma as any).score.findMany({
        where: {
            studentId,
            sessionId: activeSession?.id,
            termId: activeTerm?.id
        }
    });

    // ─── Ranking Calculations ───────────────────────────────────────────────────
    // Helper: sum total scores for a student across subjects for this term/session
    const getStudentTotalScore = (scoreRows: any[]) =>
        scoreRows.reduce((sum: number, s: any) => sum + (s.totalScore || 0), 0);

    // Get this student's total for ranking
    const thisStudentTotal = getStudentTotalScore(scores);

    // 1. CLASS ARM RANK — students in same class + same arm
    let classArmRank: number | null = null;
    let classArmTotal: number = 0;
    if (student.classArmId && activeSession?.id && activeTerm?.id) {
        const armStudents = await (prisma as any).studentProfile.findMany({
            where: { classId: student.classId, classArmId: student.classArmId, status: "ACTIVE" },
            select: { id: true }
        });
        classArmTotal = armStudents.length;
        const armStudentIds = armStudents.map((s: any) => s.id);
        const armScores = await (prisma as any).score.groupBy({
            by: ["studentId"],
            where: { studentId: { in: armStudentIds }, sessionId: activeSession.id, termId: activeTerm.id },
            _sum: { totalScore: true }
        });
        // Build sorted list descending
        const armSorted = armScores.map((r: any) => r._sum.totalScore || 0).sort((a: number, b: number) => b - a);
        // Position = index of first score <= thisStudentTotal
        const pos = armSorted.findIndex((t: number) => t <= thisStudentTotal);
        classArmRank = pos === -1 ? armSorted.length + 1 : pos + 1;
    }

    // 2. CLASS RANK — students in same class, all arms
    let classRank: number | null = null;
    let classTotal: number = 0;
    if (activeSession?.id && activeTerm?.id) {
        const classStudents = await (prisma as any).studentProfile.findMany({
            where: { classId: student.classId, status: "ACTIVE" },
            select: { id: true }
        });
        classTotal = classStudents.length;
        const classStudentIds = classStudents.map((s: any) => s.id);
        const classScores = await (prisma as any).score.groupBy({
            by: ["studentId"],
            where: { studentId: { in: classStudentIds }, sessionId: activeSession.id, termId: activeTerm.id },
            _sum: { totalScore: true }
        });
        const classSorted = classScores.map((r: any) => r._sum.totalScore || 0).sort((a: number, b: number) => b - a);
        const pos = classSorted.findIndex((t: number) => t <= thisStudentTotal);
        classRank = pos === -1 ? classSorted.length + 1 : pos + 1;
    }

    // 3. DIVISION / GLOBAL RANK — students in same JSS or SS division
    // Division is inferred from the class name prefix
    let divisionRank: number | null = null;
    let divisionTotal: number = 0;
    let divisionLabel = "School";
    if (activeSession?.id && activeTerm?.id) {
        const className = classTeacherRole.class?.name || "";
        const upperName = className.toUpperCase();
        const isJSS = upperName.startsWith("JSS") || upperName.startsWith("JS") || upperName.startsWith("JNR") || upperName.startsWith("JUNIOR");
        const isSS = upperName.startsWith("SSS") || upperName.startsWith("SS") || upperName.startsWith("SNR") || upperName.startsWith("SENIOR");
        
        let divisionClasses: any[] = [];
        if (isJSS || isSS) {
            const prefix = isJSS ? ["JSS", "JS", "JNR", "JUNIOR"] : ["SSS", "SS", "SNR", "SENIOR"];
            divisionLabel = isJSS ? "JSS" : "SSS";
            // Fetch all classes in this school and filter by prefix
            const allClasses = await (prisma as any).class.findMany({
                where: { schoolId: user.schoolId },
                select: { id: true, name: true }
            });
            divisionClasses = allClasses.filter((c: any) =>
                prefix.some((p: string) => c.name.toUpperCase().startsWith(p))
            );
        } else {
            // No known division — rank in the whole school
            const allClasses = await (prisma as any).class.findMany({
                where: { schoolId: user.schoolId },
                select: { id: true }
            });
            divisionClasses = allClasses;
        }

        const divisionClassIds = divisionClasses.map((c: any) => c.id);
        const divisionStudents = await (prisma as any).studentProfile.findMany({
            where: { classId: { in: divisionClassIds }, status: "ACTIVE" },
            select: { id: true }
        });
        divisionTotal = divisionStudents.length;
        const divisionStudentIds = divisionStudents.map((s: any) => s.id);
        const divisionScores = await (prisma as any).score.groupBy({
            by: ["studentId"],
            where: { studentId: { in: divisionStudentIds }, sessionId: activeSession.id, termId: activeTerm.id },
            _sum: { totalScore: true }
        });
        const divisionSorted = divisionScores.map((r: any) => r._sum.totalScore || 0).sort((a: number, b: number) => b - a);
        const pos = divisionSorted.findIndex((t: number) => t <= thisStudentTotal);
        divisionRank = pos === -1 ? divisionSorted.length + 1 : pos + 1;
    }

    // We also need the grading system to show grades
    const reportSettings = await (prisma as any).reportSettings.findUnique({
        where: { schoolId: user.schoolId },
        include: {
            gradingSystem: {
                include: { rules: { orderBy: { minScore: 'desc' } } }
            }
        }
    });

    let gradeRules = reportSettings?.gradingSystem?.rules || [];

    if (gradeRules.length === 0) {
        const defaultGradingSystem = await (prisma as any).gradingSystem.findFirst({
            where: { schoolId: user.schoolId, isDefault: true },
            include: { rules: { orderBy: { minScore: 'desc' } } }
        });
        if (defaultGradingSystem) {
            gradeRules = defaultGradingSystem.rules;
        }
    }

    const getGrade = (total: number | null | undefined) => {
        if (total === null || total === undefined) return { grade: "-", remark: "-" };
        for (const rule of gradeRules) {
            if (total >= rule.minScore && total <= rule.maxScore) {
                return { grade: rule.grade, remark: rule.remark };
            }
        }
        return { grade: "-", remark: "-" };
    };

    let totalScoreAll = 0;
    let expectedTotalAll = applicableSubjects.length * 100;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${schoolThemeColor}`,
                    outline: `2px solid ${schoolThemeColor}33`,
                    outlineOffset: "2px"
                }}
            >
                <div>
                    <div className="flex items-center gap-2 -ml-2 mb-2">
                        <Button variant="ghost" size="sm" asChild className="h-8 px-2 rounded-lg text-slate-500 hover:text-slate-900">
                            <Link href="/class/scores/students">
                                <ArrowLeft className="h-4 w-4 mr-1" /> Back to Students
                            </Link>
                        </Button>
                        <span className="text-slate-200">|</span>
                        {prevStudentId ? (
                            <Button variant="ghost" size="sm" asChild className="h-8 px-2.5 rounded-lg text-slate-500 hover:text-slate-900">
                                <Link href={`/class/scores/students/${prevStudentId}`}>
                                    <ChevronLeft className="h-4 w-4" />
                                    <span className="text-[10px] font-black uppercase tracking-widest">Prev</span>
                                </Link>
                            </Button>
                        ) : (
                            <span className="inline-flex items-center h-8 px-2.5 text-slate-300 text-[10px] font-black uppercase tracking-widest cursor-not-allowed">
                                <ChevronLeft className="h-4 w-4" /> Prev
                            </span>
                        )}
                        {nextStudentId ? (
                            <Button variant="ghost" size="sm" asChild className="h-8 px-2.5 rounded-lg text-slate-500 hover:text-slate-900">
                                <Link href={`/class/scores/students/${nextStudentId}`}>
                                    <span className="text-[10px] font-black uppercase tracking-widest">Next</span>
                                    <ChevronRight className="h-4 w-4" />
                                </Link>
                            </Button>
                        ) : (
                            <span className="inline-flex items-center h-8 px-2.5 text-slate-300 text-[10px] font-black uppercase tracking-widest cursor-not-allowed">
                                Next <ChevronRight className="h-4 w-4" />
                            </span>
                        )}
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">
                            {currentIndex + 1} / {classmateIds.length}
                        </span>
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                        {student.lastName}, {student.firstName}
                    </h1>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-0.5">
                        {student.admissionNumber} &bull; INDIVIDUAL BROADSHEET
                    </p>
                </div>
                
                {/* Status Badge */}
                <div className="flex flex-col items-end">
                    {allApproved ? (
                        <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" /> All Subjects Approved
                        </span>
                    ) : (
                        <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-amber-600 bg-amber-50 px-3 py-1.5 rounded-full border border-amber-200">
                            <Clock className="h-3.5 w-3.5" /> Pending Approvals
                        </span>
                    )}
                </div>
            </div>

            {/* Rank Tags */}
            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-5">
                <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-4 flex items-center gap-1.5">
                    <Trophy className="h-3.5 w-3.5" /> Academic Rankings · {activeTerm?.name}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {/* Class Arm Rank */}
                    <div className="flex items-center gap-4 p-4 rounded-2xl bg-violet-50 border border-violet-100">
                        <div className="h-11 w-11 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">
                            <Medal className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black uppercase tracking-widest text-violet-500">Class Arm Rank</p>
                            <p className="text-xl font-black text-violet-700 leading-tight">
                                {classArmRank !== null ? (
                                    <>{classArmRank}<span className="text-sm text-violet-400"> / {classArmTotal}</span></>
                                ) : <span className="text-sm text-violet-400">N/A</span>}
                            </p>
                            <p className="text-[8px] font-bold text-violet-400 uppercase tracking-widest">{classTeacherRole.class?.name} {classTeacherRole.classArm?.name}</p>
                        </div>
                    </div>

                    {/* Class Rank */}
                    <div className="flex items-center gap-4 p-4 rounded-2xl bg-sky-50 border border-sky-100">
                        <div className="h-11 w-11 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0">
                            <Award className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black uppercase tracking-widest text-sky-500">Class Rank</p>
                            <p className="text-xl font-black text-sky-700 leading-tight">
                                {classRank !== null ? (
                                    <>{classRank}<span className="text-sm text-sky-400"> / {classTotal}</span></>
                                ) : <span className="text-sm text-sky-400">N/A</span>}
                            </p>
                            <p className="text-[8px] font-bold text-sky-400 uppercase tracking-widest">{classTeacherRole.class?.name} (All Arms)</p>
                        </div>
                    </div>

                    {/* Division Rank */}
                    <div className="flex items-center gap-4 p-4 rounded-2xl bg-amber-50 border border-amber-100">
                        <div className="h-11 w-11 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                            <Trophy className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black uppercase tracking-widest text-amber-500">Division Rank</p>
                            <p className="text-xl font-black text-amber-700 leading-tight">
                                {divisionRank !== null ? (
                                    <>{divisionRank}<span className="text-sm text-amber-400"> / {divisionTotal}</span></>
                                ) : <span className="text-sm text-amber-400">N/A</span>}
                            </p>
                            <p className="text-[8px] font-bold text-amber-400 uppercase tracking-widest">{divisionLabel} Division</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
                <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-center gap-3">
                    <div className="p-2 bg-primary/10 text-primary rounded-lg">
                        <FileText className="h-5 w-5" />
                    </div>
                    <div>
                        <h2 className="font-bold text-slate-900 leading-tight">Score Breakdown</h2>
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                            {activeTerm?.name} &bull; {activeSession?.name}
                        </p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left whitespace-nowrap">
                        <thead className="text-[10px] uppercase tracking-widest text-slate-500 bg-slate-50/50 font-black">
                            <tr>
                                <th className="px-6 py-4 rounded-tl-2xl">Subject</th>
                                <th className="px-6 py-4 text-center">C.A.</th>
                                <th className="px-6 py-4 text-center">Exam</th>
                                <th className="px-6 py-4 text-center">Total</th>
                                <th className="px-6 py-4 text-center">Grade</th>
                                <th className="px-6 py-4 rounded-tr-2xl">Remark</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-medium">
                            {applicableSubjects.map((subject: any) => {
                                const scoreRecord = scores.find((s: any) => s.subjectId === subject.id);
                                const ca = scoreRecord?.caScore;
                                const exam = scoreRecord?.examScore;
                                const total = scoreRecord?.totalScore;
                                const gradeInfo = getGrade(total);

                                if (total) totalScoreAll += total;

                                return (
                                    <tr key={subject.id} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="px-6 py-3 font-bold text-slate-900 border-r border-slate-50">
                                            {subject.name}
                                        </td>
                                        <td className="px-6 py-3 text-center border-r border-slate-50">
                                            {ca ?? "-"}
                                        </td>
                                        <td className="px-6 py-3 text-center border-r border-slate-50">
                                            {exam ?? "-"}
                                        </td>
                                        <td className="px-6 py-3 text-center border-r border-slate-50 font-black text-primary">
                                            {total ?? "-"}
                                        </td>
                                        <td className="px-6 py-3 text-center border-r border-slate-50 font-black">
                                            {gradeInfo.grade}
                                        </td>
                                        <td className="px-6 py-3 uppercase text-[10px] tracking-widest font-black text-slate-500">
                                            {gradeInfo.remark}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                        <tfoot className="bg-primary text-primary-foreground font-black text-[11px] uppercase tracking-widest">
                            <tr>
                                <td className="px-6 py-4 rounded-bl-2xl">OVERALL SUMMATION</td>
                                <td colSpan={2} className="px-6 py-4 text-right border-r border-white/10 text-white/70">
                                   Expected Total: {expectedTotalAll}
                                </td>
                                <td className="px-6 py-4 text-center border-r border-white/10 text-primary-foreground text-sm">
                                    {totalScoreAll.toFixed(1)}
                                </td>
                                <td colSpan={2} className="px-6 py-4 rounded-br-2xl text-right">
                                    Avg: {applicableSubjects.length > 0 ? (totalScoreAll / applicableSubjects.length).toFixed(1) : "-"}
                                </td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
            </div>
        </div>
    );
}
