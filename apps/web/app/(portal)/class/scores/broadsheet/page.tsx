import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { BroadsheetExportPdf } from "./broadsheet-export-pdf";
import { resolveActiveClassTeacher } from "@/lib/active-class";
import { formatStudentFullName, formatStudentListName } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ClassBroadsheetPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");

    const [dbUser, activeSession, activeTerm, students, fetchedSubjects] = await Promise.all([
        (prisma as any).user.findUnique({
            where: { id: user.id },
            select: { school: { select: { name: true, themePrimary: true } } },
        }),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                status: "ACTIVE",
            },
            include: { subjectExclusions: true },
            orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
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

    const schoolName = dbUser?.school?.name || "School System";
    const themePrimary = dbUser?.school?.themePrimary || undefined;

    const classTitle = `${classTeacherRole.class.name}${classTeacherRole.classArm?.name ? ` - ${classTeacherRole.classArm.name}` : ""
        }`;
    const termTitle = `${activeTerm?.name || "Current Term"} • ${activeSession?.name || "Current Session"}`;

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
    const subjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) =>
        a.name.localeCompare(b.name)
    );

    const studentIds = students.map((s: any) => s.id);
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
        studentIds.length > 0
            ? (prisma as any).score.findMany({
                where: {
                    studentId: { in: studentIds },
                    sessionId: activeSession?.id,
                    termId: activeTerm?.id,
                },
            })
            : Promise.resolve([]),
    ]);

    const approvedSubjectIds = submissions.map((s: any) => s.subjectId);

    const scoreMap: Record<string, Record<string, number | null>> = {};
    students.forEach((s: any) => {
        scoreMap[s.id] = {};
        subjects.forEach((sub: any) => {
            const isExcluded = s.subjectExclusions.some((e: any) => e.subjectId === sub.id);
            if (isExcluded) {
                scoreMap[s.id]![sub.id] = null;
            } else if (approvedSubjectIds.includes(sub.id)) {
                const record = scores.find((sc: any) => sc.studentId === s.id && sc.subjectId === sub.id);
                scoreMap[s.id]![sub.id] = record?.totalScore ?? null;
            } else {
                scoreMap[s.id]![sub.id] = null;
            }
        });
    });

    return (
        <div className="space-y-6 pb-8">
            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hide-print">
                <div className="space-y-1.5">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                        Class Academic Broadsheet
                    </span>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900">
                        {classTitle}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed max-w-2xl">
                        {termTitle} &bull; Comprehensive score matrix displaying administrator-approved subject totals ({approvedSubjectIds.length} of {subjects.length} subjects approved).
                    </p>
                </div>

                <BroadsheetExportPdf
                    students={students}
                    subjects={subjects}
                    scoreMap={scoreMap}
                    approvedSubjectIds={approvedSubjectIds}
                    classTitle={classTitle}
                    termTitle={termTitle}
                    schoolName={schoolName}
                    themePrimary={themePrimary}
                />
            </div>

            {/* Matrix Card */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:shadow-none print:border-none print:w-full print:m-0 break-inside-avoid">
                <div className="px-4 sm:px-6 py-4 bg-primary text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 print:bg-slate-100 print:text-black">
                    <div>
                        <h2 className="font-black text-base sm:text-lg tracking-tight uppercase">
                            {classTitle}
                        </h2>
                        <p className="text-xs font-semibold text-white/85 mt-0.5 print:text-slate-700">
                            {termTitle} &bull; {students.length} Student{students.length === 1 ? "" : "s"}
                        </p>
                    </div>
                    <p className="text-xs font-bold text-white/85 md:hidden print:hidden">
                        Swipe horizontally to view all subjects →
                    </p>
                </div>

                <div className="overflow-x-auto relative">
                    <table className="w-full text-xs text-left border-collapse whitespace-nowrap">
                        <thead className="text-[11px] uppercase tracking-wider text-slate-700 bg-slate-100 font-bold border-y border-slate-200">
                            <tr>
                                <th className="px-3 py-3 border-r border-slate-200 sm:sticky sm:left-0 bg-slate-100 z-20 w-10 min-w-[40px] text-center">
                                    #
                                </th>
                                <th className="px-3.5 py-3 border-r border-slate-200 sticky left-0 sm:left-10 bg-slate-100 z-20 min-w-[165px] sm:min-w-[210px] shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
                                    Student Name
                                </th>
                                {subjects.map((sub: any) => (
                                    <th key={sub.id} className="px-3 py-3 border-r border-slate-200 text-center min-w-[54px]">
                                        <div
                                            className="writing-mode-vertical whitespace-normal break-words h-28 flex flex-col justify-end items-center rotate-180 text-slate-900 font-bold mx-auto"
                                            style={{ writingMode: "vertical-rl" }}
                                        >
                                            {sub.name}
                                        </div>
                                        {!approvedSubjectIds.includes(sub.id) && (
                                            <span className="text-[10px] text-amber-700 font-bold mt-1.5 block text-center">
                                                Pending
                                            </span>
                                        )}
                                    </th>
                                ))}
                                <th className="px-3 py-3 text-center bg-slate-100 border-l border-slate-200 md:sticky md:right-[68px] z-20 w-[68px] min-w-[68px]">
                                    Total
                                </th>
                                <th className="px-3 py-3 text-center bg-slate-100 border-l border-slate-200 md:sticky md:right-0 z-20 w-[68px] min-w-[68px]">
                                    Avg
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200/80 font-medium bg-white">
                            {students.map((student: any, idx: number) => {
                                let studentTotal = 0;
                                let applicableCount = 0;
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
                                    <tr key={student.id} className="hover:bg-primary/[0.03] transition-colors group">
                                        <td className="px-3 py-2.5 border-r border-slate-200/70 text-center sm:sticky sm:left-0 bg-white group-hover:bg-slate-50 text-slate-600 font-bold tabular-nums w-10 min-w-[40px] z-10">
                                            {idx + 1}
                                        </td>
                                        <td
                                            title={fullName}
                                            className="px-3.5 py-2.5 border-r border-slate-200/70 sticky left-0 sm:left-10 bg-white group-hover:bg-slate-50 font-bold text-slate-900 text-xs uppercase truncate max-w-[165px] sm:max-w-[220px] z-10 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]"
                                        >
                                            {listName}
                                        </td>

                                        {subjects.map((sub: any) => {
                                            const isExcluded = student.subjectExclusions.some(
                                                (e: any) => e.subjectId === sub.id
                                            );
                                            const val = scoreMap[student.id]?.[sub.id];

                                            if (isExcluded) {
                                                return (
                                                    <td
                                                        key={sub.id}
                                                        className="px-3 py-2.5 border-r border-slate-200/70 bg-slate-50 text-slate-500 text-center text-[11px] font-bold"
                                                    >
                                                        N/A
                                                    </td>
                                                );
                                            }

                                            if (!approvedSubjectIds.includes(sub.id)) {
                                                return (
                                                    <td
                                                        key={sub.id}
                                                        className="px-3 py-2.5 border-r border-slate-200/70 text-slate-400 text-center font-bold"
                                                    >
                                                        —
                                                    </td>
                                                );
                                            }

                                            if (val != null) {
                                                studentTotal += val;
                                                applicableCount++;
                                            }

                                            return (
                                                <td
                                                    key={sub.id}
                                                    className="px-3 py-2.5 border-r border-slate-200/70 text-center font-bold text-slate-900 tabular-nums"
                                                >
                                                    {val != null ? val : "—"}
                                                </td>
                                            );
                                        })}

                                        <td className="px-3 py-2.5 text-center font-black text-primary bg-primary/[0.04] border-l border-slate-200 md:sticky md:right-[68px] w-[68px] min-w-[68px] tabular-nums z-10">
                                            {studentTotal > 0 ? studentTotal : "—"}
                                        </td>
                                        <td className="px-3 py-2.5 text-center font-black text-slate-900 bg-slate-50 border-l border-slate-200 md:sticky md:right-0 w-[68px] min-w-[68px] tabular-nums z-10">
                                            {applicableCount > 0 ? (studentTotal / applicableCount).toFixed(1) : "—"}
                                        </td>
                                    </tr>
                                );
                            })}

                            {students.length === 0 && (
                                <tr>
                                    <td colSpan={subjects.length + 4} className="p-10 text-center text-slate-600 font-semibold">
                                        No students found for this class.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <style
                dangerouslySetInnerHTML={{
                    __html: `
                @media print {
                    nav, header, .hide-print { display: none !important; }
                    body { background: white !important; padding: 0 !important; }
                    main { padding: 0 !important; max-width: 100% !important; margin: 0 !important; }
                    table { page-break-inside: auto; }
                    tr { page-break-inside: avoid; page-break-after: auto; }
                    .sticky { position: static !important; }
                    .bg-white { background-color: transparent !important; }
                    * { border-color: #e2e8f0 !important; }
                }
            `,
                }}
            />
        </div>
    );
}
