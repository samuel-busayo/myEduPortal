import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { TableProperties } from "lucide-react";
import { BroadsheetExportPdf } from "./broadsheet-export-pdf";
import { resolveActiveClassTeacher } from "@/lib/active-class";

export const dynamic = "force-dynamic";

export default async function ClassBroadsheetPage() {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    const { active: classTeacherRole } = await resolveActiveClassTeacher(user.id);
    if (!classTeacherRole) redirect("/class");


    // Fetch school, activeSession, activeTerm, students, and subjects in parallel
    const [dbUser, activeSession, activeTerm, students, fetchedSubjects] = await Promise.all([
        (prisma as any).user.findUnique({
            where: { id: user.id },
            select: { school: { select: { name: true, themePrimary: true } } }
        }),
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).studentProfile.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                status: "ACTIVE"
            },
            include: { subjectExclusions: true },
            orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }]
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

    const schoolName = dbUser?.school?.name || "School System";
    const themePrimary = dbUser?.school?.themePrimary || undefined;

    const classTitle = `${classTeacherRole.class.name} ${classTeacherRole.classArm?.name ? `- ${classTeacherRole.classArm.name}` : ""}`;
    const termTitle = `${activeTerm?.name} • ${activeSession?.name}`;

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
    const subjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) => a.name.localeCompare(b.name));

    // Parallelize submissions and scores queries
    const studentIds = students.map((s: any) => s.id);
    const [submissions, scores] = await Promise.all([
        (prisma as any).scoreSubmission.findMany({
            where: {
                classId: classTeacherRole.classId,
                ...(classTeacherRole.classArmId ? { classArmId: classTeacherRole.classArmId } : {}),
                sessionId: activeSession?.id,
                termId: activeTerm?.id,
                status: "APPROVED"
            }
        }),
        (prisma as any).score.findMany({
            where: {
                studentId: { in: studentIds },
                sessionId: activeSession?.id,
                termId: activeTerm?.id
            }
        })
    ]);

    const approvedSubjectIds = submissions.map((s: any) => s.subjectId);

    // Create a map for quick lookup: [studentId][subjectId] = totalScore
    const scoreMap: Record<string, Record<string, number | null>> = {};
    students.forEach((s: any) => {
        scoreMap[s.id] = {};
        subjects.forEach((sub: any) => {
            // Is student excluded?
            const isExcluded = s.subjectExclusions.some((e: any) => e.subjectId === sub.id);
            if (isExcluded) {
                if (scoreMap[s.id]) scoreMap[s.id]![sub.id] = null; // N/A
            } else {
                // Is subject approved?
                if (approvedSubjectIds.includes(sub.id)) {
                    const record = scores.find((sc: any) => sc.studentId === s.id && sc.subjectId === sub.id);
                    if (scoreMap[s.id]) scoreMap[s.id]![sub.id] = record?.totalScore ?? null;
                } else {
                    // Pending/Draft score
                    if (scoreMap[s.id]) scoreMap[s.id]![sub.id] = null;
                }
            }
        });
    });

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div 
                className="relative overflow-hidden rounded-2xl bg-white shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{
                    border: `2px solid ${themePrimary || "#1d4ed8"}`,
                    outline: `2px solid ${themePrimary || "#1d4ed8"}33`,
                    outlineOffset: "2px"
                }}
            >
                <div className="flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                        <TableProperties className="h-3.5 w-3.5" /> Class Scores Management
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Class Broadsheet</h1>
                    <p className="text-slate-400 font-medium italic text-xs">
                        A comprehensive matrix of all student scores (Approved only).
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

            <div className="bg-white rounded-3xl border border-slate-100 shadow-sm overflow-x-auto print:shadow-none print:border-none print:w-full print:m-0 break-inside-avoid relative">
                <div className="w-max min-w-full">
                    <div className="p-4 bg-primary text-primary-foreground flex justify-between items-center print:bg-slate-100 print:text-black">
                        <div>
                            <h2 className="font-black text-lg tracking-tight uppercase">
                                {classTeacherRole.class.name} {classTeacherRole.classArm?.name ? `- ${classTeacherRole.classArm.name}` : ""}
                            </h2>
                            <p className="text-[10px] font-bold text-white/70 tracking-widest uppercase mt-0.5 max-w-lg print:text-slate-600">
                                {activeTerm?.name} &bull; {activeSession?.name}
                            </p>
                        </div>
                    </div>

                    <table className="w-full text-xs text-left whitespace-nowrap">
                    <thead className="text-[10px] uppercase tracking-widest text-slate-500 bg-slate-50 font-black border-y border-slate-200">
                        <tr>
                            <th className="px-4 py-3 border-r border-slate-200 sticky left-0 bg-slate-50 z-10 w-10 text-center">
                                #
                            </th>
                            <th className="px-4 py-3 border-r border-slate-200 sticky left-10 bg-slate-50 z-10 min-w-[200px]">
                                Student Name
                            </th>
                            {subjects.map((sub: any) => (
                                <th key={sub.id} className="px-4 py-3 border-r border-slate-200 text-center">
                                    <div className="writing-mode-vertical whitespace-normal break-words h-32 flex flex-col justify-end items-center rotate-180 text-slate-900" style={{ writingMode: 'vertical-rl' }}>
                                        {sub.name}
                                    </div>
                                    {!approvedSubjectIds.includes(sub.id) && (
                                        <div className="text-[8px] text-amber-500 mt-2 block w-full text-center tracking-tighter">PENDING</div>
                                    )}
                                </th>
                            ))}
                            <th className="px-4 py-3 text-center bg-slate-100 sticky right-0 z-10">Total</th>
                            <th className="px-4 py-3 text-center bg-slate-100 sticky right-0 z-10">Avg</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                        {students.map((student: any, idx: number) => {
                            let studentTotal = 0;
                            let applicableCount = 0;

                            return (
                                <tr key={student.id} className="hover:bg-primary/5 transition-colors group">
                                    <td className="px-4 py-2 border-r border-slate-100 text-center sticky left-0 bg-white group-hover:bg-primary/5 text-slate-400 font-bold">
                                        {idx + 1}
                                    </td>
                                    <td className="px-4 py-2 border-r border-slate-100 sticky left-10 bg-white group-hover:bg-primary/5 font-bold text-slate-900 text-[11px] uppercase truncate max-w-[200px]">
                                        {student.lastName}, {student.firstName} {student.middleName?.charAt(0) || ''}
                                    </td>
                                    
                                    {subjects.map((sub: any) => {
                                        const isExcluded = student.subjectExclusions.some((e: any) => e.subjectId === sub.id);
                                        const val = scoreMap[student.id]?.[sub.id];
                                        
                                        if (isExcluded) {
                                            return <td key={sub.id} className="px-4 py-2 border-r border-slate-100 bg-slate-50/50 text-slate-300 text-center text-[10px] font-black italic">N/A</td>;
                                        }
                                        
                                        if (!approvedSubjectIds.includes(sub.id)) {
                                            return <td key={sub.id} className="px-4 py-2 border-r border-slate-100 text-slate-300 text-center font-bold">—</td>;
                                        }

                                        if (val != null) {
                                            studentTotal += val;
                                            applicableCount++;
                                        }

                                        return (
                                            <td key={sub.id} className="px-4 py-2 border-r border-slate-100 text-center font-black text-slate-700">
                                                {val != null ? val : "-"}
                                            </td>
                                        );
                                    })}
                                    
                                    <td className="px-4 py-2 text-center font-black text-primary bg-primary/5 sticky right-0">
                                        {studentTotal || "-"}
                                    </td>
                                    <td className="px-4 py-2 text-center font-black text-slate-700 bg-slate-50 sticky right-0 border-l border-slate-200">
                                        {applicableCount > 0 ? (studentTotal / applicableCount).toFixed(1) : "-"}
                                    </td>
                                </tr>
                            );
                        })}
                        
                        {students.length === 0 && (
                            <tr>
                                <td colSpan={subjects.length + 4} className="p-8 text-center text-slate-400 italic">No students found for this class.</td>
                            </tr>
                        )}
                    </tbody>
                </table>
                </div>
            </div>

            <style dangerouslySetInnerHTML={{__html: `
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
            `}} />
        </div>
    );
}
