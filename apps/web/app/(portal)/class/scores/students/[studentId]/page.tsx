import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { cn, formatStudentFullName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function IndividualStudentBroadsheetPage({
    params,
}: {
    params: Promise<{ studentId: string }> | { studentId: string };
}) {
    const resolvedParams = await Promise.resolve(params);
    const { studentId } = resolvedParams;

    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

    const [student, classmateIds, activeSession, activeTerm, fetchedSubjects] = await Promise.all([
        (prisma as any).studentProfile.findFirst({
            where: { id: studentId },
            include: { subjectExclusions: true, classArm: true },
        }),
        (prisma as any).studentProfile
            .findMany({
                where: {
                    classId: classTeacherRole.classId,
                    ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                    status: "ACTIVE",
                },
                orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
                select: { id: true },
            })
            .then((rows: any[]) => rows.map((r: any) => r.id)),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).subject.findMany({
            where: {
                classId: classTeacherRole.classId,
                status: "ACTIVE",
                ...(classTeacherRole.classArmId
                    ? { OR: [{ classArmId: null }, { classArmId: classTeacherRole.classArmId }] }
                    : {}),
            },
            orderBy: { name: "asc" },
        }),
    ]);

    if (!student || student.classId !== classTeacherRole.classId) redirect("/class/scores/students");

    const fullName = formatStudentFullName(
        student.lastName,
        student.firstName,
        student.middleName
    );

    const currentIndex = classmateIds.indexOf(studentId);
    const prevStudentId = currentIndex > 0 ? classmateIds[currentIndex - 1] : null;
    const nextStudentId = currentIndex < classmateIds.length - 1 ? classmateIds[currentIndex + 1] : null;

    const uniqueSubjectsMap = new Map<string, any>();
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
    const allSubjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) =>
        a.name.localeCompare(b.name)
    );

    const applicableSubjects = allSubjects.filter(
        (subject: any) => !student.subjectExclusions.some((excl: any) => excl.subjectId === subject.id)
    );

    const [submissions, scores] = await Promise.all([
        (prisma as any).scoreSubmission.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                sessionId: activeSession?.id,
                termId: activeTerm?.id,
                status: "APPROVED",
            },
        }),
        (prisma as any).score.findMany({
            where: {
                studentId,
                sessionId: activeSession?.id,
                termId: activeTerm?.id,
            },
        }),
    ]);

    const approvedSubjectIds = submissions.map((sub: any) => sub.subjectId);
    const allApproved =
        applicableSubjects.length > 0 &&
        applicableSubjects.every((s: any) => approvedSubjectIds.includes(s.id));

    const getStudentTotalScore = (scoreRows: any[]) =>
        scoreRows.reduce((sum: number, s: any) => sum + (s.totalScore || 0), 0);
    const thisStudentTotal = getStudentTotalScore(scores);

    // 1. Class Arm Rank
    let classArmRank: number | null = null;
    let classArmTotal = 0;
    if (student.classArmId && activeSession?.id && activeTerm?.id) {
        const armStudents = await (prisma as any).studentProfile.findMany({
            where: { classId: student.classId, classArmId: student.classArmId, status: "ACTIVE" },
            select: { id: true },
        });
        classArmTotal = armStudents.length;
        const armScores = await (prisma as any).score.groupBy({
            by: ["studentId"],
            where: {
                studentId: { in: armStudents.map((s: any) => s.id) },
                sessionId: activeSession.id,
                termId: activeTerm.id,
            },
            _sum: { totalScore: true },
        });
        const armSorted = armScores
            .map((r: any) => r._sum.totalScore || 0)
            .sort((a: number, b: number) => b - a);
        const pos = armSorted.findIndex((t: number) => t <= thisStudentTotal);
        classArmRank = pos === -1 ? armSorted.length + 1 : pos + 1;
    }

    // 2. Class Rank
    let classRank: number | null = null;
    let classTotal = 0;
    if (activeSession?.id && activeTerm?.id) {
        const classStudents = await (prisma as any).studentProfile.findMany({
            where: { classId: student.classId, status: "ACTIVE" },
            select: { id: true },
        });
        classTotal = classStudents.length;
        const classScores = await (prisma as any).score.groupBy({
            by: ["studentId"],
            where: {
                studentId: { in: classStudents.map((s: any) => s.id) },
                sessionId: activeSession.id,
                termId: activeTerm.id,
            },
            _sum: { totalScore: true },
        });
        const classSorted = classScores
            .map((r: any) => r._sum.totalScore || 0)
            .sort((a: number, b: number) => b - a);
        const pos = classSorted.findIndex((t: number) => t <= thisStudentTotal);
        classRank = pos === -1 ? classSorted.length + 1 : pos + 1;
    }

    // 3. Division / Global Rank
    let divisionRank: number | null = null;
    let divisionTotal = 0;
    let divisionLabel = "School";
    if (activeSession?.id && activeTerm?.id) {
        const className = classTeacherRole.class?.name || "";
        const upperName = className.toUpperCase();
        const isJSS =
            upperName.startsWith("JSS") ||
            upperName.startsWith("JS") ||
            upperName.startsWith("JNR") ||
            upperName.startsWith("JUNIOR");
        const isSS =
            upperName.startsWith("SSS") ||
            upperName.startsWith("SS") ||
            upperName.startsWith("SNR") ||
            upperName.startsWith("SENIOR");

        const allClasses = await (prisma as any).class.findMany({
            where: { schoolId: user.schoolId },
            select: { id: true, name: true },
        });
        let divisionClasses: any[] = allClasses;
        if (isJSS || isSS) {
            const prefix = isJSS ? ["JSS", "JS", "JNR", "JUNIOR"] : ["SSS", "SS", "SNR", "SENIOR"];
            divisionLabel = isJSS ? "JSS" : "SSS";
            divisionClasses = allClasses.filter((c: any) =>
                prefix.some((p: string) => c.name.toUpperCase().startsWith(p))
            );
        }

        const divisionStudents = await (prisma as any).studentProfile.findMany({
            where: { classId: { in: divisionClasses.map((c: any) => c.id) }, status: "ACTIVE" },
            select: { id: true },
        });
        divisionTotal = divisionStudents.length;
        const divisionScores = await (prisma as any).score.groupBy({
            by: ["studentId"],
            where: {
                studentId: { in: divisionStudents.map((s: any) => s.id) },
                sessionId: activeSession.id,
                termId: activeTerm.id,
            },
            _sum: { totalScore: true },
        });
        const divisionSorted = divisionScores
            .map((r: any) => r._sum.totalScore || 0)
            .sort((a: number, b: number) => b - a);
        const pos = divisionSorted.findIndex((t: number) => t <= thisStudentTotal);
        divisionRank = pos === -1 ? divisionSorted.length + 1 : pos + 1;
    }

    // Grading rules
    const reportSettings = await (prisma as any).reportSettings.findUnique({
        where: { schoolId: user.schoolId },
        include: {
            gradingSystem: {
                include: { rules: { orderBy: { minScore: "desc" } } },
            },
        },
    });

    let gradeRules = reportSettings?.gradingSystem?.rules || [];
    if (gradeRules.length === 0) {
        const defaultGradingSystem = await (prisma as any).gradingSystem.findFirst({
            where: { schoolId: user.schoolId, isDefault: true },
            include: { rules: { orderBy: { minScore: "desc" } } },
        });
        if (defaultGradingSystem) gradeRules = defaultGradingSystem.rules;
    }

    const getGrade = (total: number | null | undefined) => {
        if (total === null || total === undefined) return { grade: "—", remark: "—" };
        for (const rule of gradeRules) {
            if (total >= rule.minScore && total <= rule.maxScore) {
                return { grade: rule.grade, remark: rule.remark };
            }
        }
        return { grade: "—", remark: "—" };
    };

    const totalScoreAll = applicableSubjects.reduce((sum: number, subject: any) => {
        const rec = scores.find((s: any) => s.subjectId === subject.id);
        return sum + (rec?.totalScore || 0);
    }, 0);
    const expectedTotalAll = applicableSubjects.length * 100;
    const avgScoreAll =
        applicableSubjects.length > 0 ? (totalScoreAll / applicableSubjects.length).toFixed(1) : "—";

    return (
        <div className="space-y-6 pb-8">
            {/* Navigation & Pagination Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                    <Link href="/class/scores/students" className="text-primary hover:underline">
                        ← Back to Students
                    </Link>
                    <span className="text-slate-300">/</span>
                    <span className="text-slate-900 truncate max-w-[220px]">{fullName}</span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg tabular-nums">
                        {currentIndex + 1} of {classmateIds.length}
                    </span>
                    {prevStudentId ? (
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-9 px-3 rounded-xl border-slate-300 text-xs font-bold text-slate-800"
                        >
                            <Link href={`/class/scores/students/${prevStudentId}`}>‹ Prev</Link>
                        </Button>
                    ) : (
                        <Button
                            variant="outline"
                            size="sm"
                            disabled
                            className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold"
                        >
                            ‹ Prev
                        </Button>
                    )}
                    {nextStudentId ? (
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-9 px-3 rounded-xl border-slate-300 text-xs font-bold text-slate-800"
                        >
                            <Link href={`/class/scores/students/${nextStudentId}`}>Next ›</Link>
                        </Button>
                    ) : (
                        <Button
                            variant="outline"
                            size="sm"
                            disabled
                            className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold"
                        >
                            Next ›
                        </Button>
                    )}
                </div>
            </div>

            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Individual Broadsheet
                        </span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-slate-100 text-slate-800 border border-slate-200 font-mono">
                            {student.admissionNumber}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900 uppercase break-words">
                        {fullName}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium">
                        {classTeacherRole.class?.name}{" "}
                        {student.classArm?.name || classTeacherRole.classArm?.name || ""} &bull;{" "}
                        {activeTerm?.name ?? "No Active Term"} &bull; {activeSession?.name ?? "No Active Session"}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                        className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-bold border",
                            allApproved
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                        )}
                    >
                        {allApproved ? "All Subjects Approved" : "Approvals Pending"}
                    </span>
                    <Button
                        asChild
                        variant="outline"
                        className="h-9 px-3.5 rounded-xl border-slate-300 text-xs font-bold text-slate-800"
                    >
                        <Link href={`/class/report-sheet/${student.id}`}>Report Sheet Builder →</Link>
                    </Button>
                </div>
            </div>

            {/* Academic Rankings KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-violet-700">
                        Class Arm Rank
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-violet-900 mt-1 tabular-nums">
                        {classArmRank !== null ? (
                            <>
                                #{classArmRank}
                                <span className="text-base font-bold text-slate-500"> / {classArmTotal}</span>
                            </>
                        ) : (
                            <span className="text-base font-bold text-slate-500">N/A</span>
                        )}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        {classTeacherRole.class?.name} {classTeacherRole.classArm?.name || ""}
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-sky-600 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-sky-700">
                        Class Rank (All Arms)
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-sky-900 mt-1 tabular-nums">
                        {classRank !== null ? (
                            <>
                                #{classRank}
                                <span className="text-base font-bold text-slate-500"> / {classTotal}</span>
                            </>
                        ) : (
                            <span className="text-base font-bold text-slate-500">N/A</span>
                        )}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        {classTeacherRole.class?.name} cohort
                    </p>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 shadow-sm p-4">
                    <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-amber-700">
                        {divisionLabel} Division Rank
                    </p>
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-amber-900 mt-1 tabular-nums">
                        {divisionRank !== null ? (
                            <>
                                #{divisionRank}
                                <span className="text-base font-bold text-slate-500"> / {divisionTotal}</span>
                            </>
                        ) : (
                            <span className="text-base font-bold text-slate-500">N/A</span>
                        )}
                    </p>
                    <p className="text-xs font-medium text-slate-600 mt-0.5">
                        Across {divisionLabel} classes
                    </p>
                </div>
            </div>

            {/* Subject Score Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                        <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight">
                            Subject Score Breakdown
                        </h2>
                        <p className="text-xs sm:text-sm font-medium text-slate-600">
                            {applicableSubjects.length} applicable subject
                            {applicableSubjects.length === 1 ? "" : "s"} &bull; {activeTerm?.name}
                        </p>
                    </div>
                    <span className="text-xs font-bold text-slate-800 bg-slate-100 border border-slate-200 px-3 py-1 rounded-lg self-start sm:self-auto tabular-nums">
                        Aggregate: {totalScoreAll.toFixed(1)} / {expectedTotalAll} · Avg: {avgScoreAll}
                    </span>
                </div>

                {applicableSubjects.length === 0 ? (
                    <div className="py-16 px-6 text-center">
                        <p className="text-base font-bold text-slate-900">No applicable subjects</p>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1">
                            Verify subject allocations on the Class Subjects page.
                        </p>
                    </div>
                ) : (
                    <>
                        {/* Mobile Card Breakdown */}
                        <div className="md:hidden divide-y divide-slate-200">
                            {applicableSubjects.map((subject: any) => {
                                const scoreRecord = scores.find((s: any) => s.subjectId === subject.id);
                                const ca = scoreRecord?.caScore;
                                const exam = scoreRecord?.examScore;
                                const total = scoreRecord?.totalScore;
                                const gradeInfo = getGrade(total);

                                return (
                                    <div key={subject.id} className="p-4 space-y-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <p className="font-bold text-slate-900 text-sm uppercase">
                                                {subject.name}
                                            </p>
                                            <span className="px-2.5 py-0.5 rounded-md text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                                                Grade: {gradeInfo.grade}
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 text-center">
                                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                                                <span className="text-[11px] font-bold text-slate-600 block">CA</span>
                                                <span className="text-sm font-bold text-slate-900 tabular-nums">
                                                    {ca ?? "—"}
                                                </span>
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                                                <span className="text-[11px] font-bold text-slate-600 block">Exam</span>
                                                <span className="text-sm font-bold text-slate-900 tabular-nums">
                                                    {exam ?? "—"}
                                                </span>
                                            </div>
                                            <div className="bg-slate-50 border border-slate-200 rounded-xl p-2">
                                                <span className="text-[11px] font-bold text-slate-600 block">Total</span>
                                                <span className="text-sm font-black text-primary tabular-nums">
                                                    {total ?? "—"}
                                                </span>
                                            </div>
                                        </div>
                                        <p className="text-xs font-semibold text-slate-700">
                                            Remark: <span className="uppercase">{gradeInfo.remark}</span>
                                        </p>
                                    </div>
                                );
                            })}

                            {/* Mobile Summation Footer */}
                            <div className="p-4 bg-primary text-white flex items-center justify-between gap-3">
                                <div>
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                                        Overall Total
                                    </p>
                                    <p className="text-lg font-black tabular-nums">
                                        {totalScoreAll.toFixed(1)} / {expectedTotalAll}
                                    </p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                                        Term Average
                                    </p>
                                    <p className="text-lg font-black tabular-nums">{avgScoreAll}</p>
                                </div>
                            </div>
                        </div>

                        {/* Desktop Table Breakdown */}
                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm text-left border-collapse">
                                <thead>
                                    <tr className="bg-primary/[0.05] border-b border-primary/15">
                                        <th className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-primary">
                                            Subject
                                        </th>
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            C.A. (40)
                                        </th>
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            Exam (60)
                                        </th>
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            Total (100)
                                        </th>
                                        <th className="px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-primary text-center">
                                            Grade
                                        </th>
                                        <th className="px-6 py-3.5 text-xs font-bold uppercase tracking-wider text-primary">
                                            Remark
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200/70">
                                    {applicableSubjects.map((subject: any) => {
                                        const scoreRecord = scores.find((s: any) => s.subjectId === subject.id);
                                        const ca = scoreRecord?.caScore;
                                        const exam = scoreRecord?.examScore;
                                        const total = scoreRecord?.totalScore;
                                        const gradeInfo = getGrade(total);

                                        return (
                                            <tr key={subject.id} className="hover:bg-primary/[0.02] transition-colors">
                                                <td className="px-6 py-3.5 font-bold text-slate-900">
                                                    {subject.name}
                                                </td>
                                                <td className="px-5 py-3.5 text-center font-semibold text-slate-800 tabular-nums">
                                                    {ca ?? "—"}
                                                </td>
                                                <td className="px-5 py-3.5 text-center font-semibold text-slate-800 tabular-nums">
                                                    {exam ?? "—"}
                                                </td>
                                                <td className="px-5 py-3.5 text-center font-black text-primary tabular-nums">
                                                    {total ?? "—"}
                                                </td>
                                                <td className="px-5 py-3.5 text-center font-black text-slate-900">
                                                    {gradeInfo.grade}
                                                </td>
                                                <td className="px-6 py-3.5 uppercase text-xs font-bold text-slate-700">
                                                    {gradeInfo.remark}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                                <tfoot className="bg-primary text-white font-bold text-xs uppercase tracking-wider">
                                    <tr>
                                        <td className="px-6 py-4">Overall Summation</td>
                                        <td colSpan={2} className="px-5 py-4 text-right text-white/85">
                                            Max Possible: {expectedTotalAll}
                                        </td>
                                        <td className="px-5 py-4 text-center text-base font-black tabular-nums">
                                            {totalScoreAll.toFixed(1)}
                                        </td>
                                        <td colSpan={2} className="px-6 py-4 text-right text-sm font-black tabular-nums">
                                            Average: {avgScoreAll}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
