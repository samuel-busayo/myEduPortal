import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { TableProperties, Info, Layers } from "lucide-react";
import { BroadsheetSelector } from "./broadsheet-selector";
import { BroadsheetExportPdf } from "../../class/scores/broadsheet/broadsheet-export-pdf";
import { BroadsheetExportAll, BroadsheetPayload } from "./broadsheet-export-all";

export const dynamic = "force-dynamic";

export default async function AdminBroadsheetPage({
    searchParams
}: {
    searchParams: Promise<{ classId?: string; armId?: string }> | { classId?: string; armId?: string }
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const classes = await prisma.class.findMany({
        where: { schoolId: user.schoolId, status: "ACTIVE" },
        include: { arms: { orderBy: { name: 'asc' } } },
        orderBy: { name: 'asc' }
    });

    const resolvedParams = await searchParams;
    const classId = resolvedParams?.classId;
    const armId = resolvedParams?.armId === "all" ? undefined : resolvedParams?.armId;

    let selectedClassData = null;
    let armsToRender: any[] = [];
    let termTitle = "N/A";
    
    const [activeSession, activeTerm, dbUser] = await Promise.all([
        (prisma as any).academicSession.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).academicTerm.findFirst({
            where: { schoolId: user.schoolId, isActive: true }
        }),
        (prisma as any).user.findUnique({
            where: { id: user.id },
            select: { school: { select: { name: true, themePrimary: true } } }
        })
    ]);

    const schoolName = dbUser?.school?.name || "School System";
    const themePrimary = dbUser?.school?.themePrimary || undefined;

    if (classId) {
        selectedClassData = classes.find(c => c.id === classId);
        termTitle = `${activeTerm?.name || 'Unknown Term'} • ${activeSession?.name || 'Unknown Session'}`;
        
        if (armId) {
            const specificArm = (selectedClassData as any)?.arms.find((a: any) => a.id === armId);
            if (specificArm) armsToRender = [specificArm];
        } else if (selectedClassData && (selectedClassData as any).arms.length > 0) {
            armsToRender = (selectedClassData as any).arms;
        } else {
            armsToRender = [{ id: 'none', name: 'General' }];
        }
    }

    // Raw Fetch Data (Unfiltered by arm)
    let rawStudents: any[] = [];
    let rawSubjects: any[] = [];
    let rawSubmissions: any[] = [];
    let rawScores: any[] = [];

    if (classId && activeSession && activeTerm) {
        const [fetchedStudents, fetchedSubjects, fetchedSubmissions, fetchedScores] = await Promise.all([
            (prisma as any).studentProfile.findMany({
                where: { classId: classId, status: "ACTIVE" },
                include: { subjectExclusions: true },
                orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }]
            }).catch(() => []),
            (prisma as any).subject.findMany({
                where: { classId: classId, status: "ACTIVE" },
                orderBy: { name: 'asc' }
            }).catch(() => []),
            (prisma as any).scoreSubmission.findMany({
                where: {
                    classId: classId,
                    sessionId: activeSession.id,
                    termId: activeTerm.id,
                    status: "APPROVED",
                    schoolId: user.schoolId
                }
            }).catch(() => []),
            (prisma as any).score.findMany({
                where: {
                    student: { classId: classId, status: "ACTIVE" },
                    sessionId: activeSession.id,
                    termId: activeTerm.id
                }
            }).catch(() => [])
        ]);

        rawStudents = fetchedStudents;
        rawSubjects = fetchedSubjects;
        rawSubmissions = fetchedSubmissions;
        rawScores = fetchedScores;
    }

    // Prepare Master Payload Array
    const allArmsPayloads: BroadsheetPayload[] = [];
    
    // Compute data for each arm
    armsToRender.forEach(arm => {
        const isGeneral = arm.id === 'none';
        
        const armStudents = isGeneral 
            ? rawStudents 
            : rawStudents.filter(s => s.classArmId === arm.id);

        const armFetchedSubjects = isGeneral
            ? rawSubjects 
            : rawSubjects.filter(su => !su.classArmId || su.classArmId === arm.id);
        
        // Deduplicate subjects — build alias map so score lookups work for BOTH subject IDs
        const uniqueSubjectsMap = new Map();
        // aliasMap: { discardedSubjectId -> canonicalSubjectId }
        const subjectAliasMap = new Map<string, string>();
        armFetchedSubjects.forEach((sub: any) => {
            const normalizedName = sub.name.trim().toLowerCase();
            if (uniqueSubjectsMap.has(normalizedName)) {
                const existing = uniqueSubjectsMap.get(normalizedName);
                if (sub.classArmId && !existing.classArmId) {
                    // prefer arm-specific over global — old becomes alias
                    subjectAliasMap.set(existing.id, sub.id);
                    subjectAliasMap.set(sub.id, sub.id);
                    uniqueSubjectsMap.set(normalizedName, sub);
                } else {
                    // new one is discarded; alias it to existing canonical
                    subjectAliasMap.set(sub.id, existing.id);
                }
            } else {
                uniqueSubjectsMap.set(normalizedName, sub);
                subjectAliasMap.set(sub.id, sub.id);
            }
        });
        const armSubjects = Array.from(uniqueSubjectsMap.values()).sort((a: any, b: any) => a.name.localeCompare(b.name));

        const armSubmissions = isGeneral
            ? rawSubmissions
            : rawSubmissions.filter(sub => !sub.classArmId || sub.classArmId === arm.id);
        
        // Resolve approval IDs through the alias map so both CCA ids count as approved
        const approvedSubjectIds = armSubmissions.map((sub: any) => subjectAliasMap.get(sub.subjectId) ?? sub.subjectId);

        const scoreMap: Record<string, Record<string, number | null>> = {};
        armStudents.forEach((s: any) => {
            scoreMap[s.id] = {};
            armSubjects.forEach((sub: any) => {
                // Check exclusion against canonical id AND all aliases
                const isExcluded = s.subjectExclusions.some((e: any) => 
                    (subjectAliasMap.get(e.subjectId) ?? e.subjectId) === sub.id
                );
                if (isExcluded) {
                    if (scoreMap[s.id]) scoreMap[s.id]![sub.id] = null;
                } else {
                    if (approvedSubjectIds.includes(sub.id)) {
                        // Find score using BOTH the canonical id AND any aliased ids
                        const aliasIds = [...subjectAliasMap.entries()]
                            .filter(([, canonical]) => canonical === sub.id)
                            .map(([aliasId]) => aliasId);
                        const record = rawScores.find((sc: any) => 
                            sc.studentId === s.id && 
                            (sc.subjectId === sub.id || aliasIds.includes(sc.subjectId))
                        );
                        if (scoreMap[s.id]) scoreMap[s.id]![sub.id] = record?.totalScore ?? null;
                    } else {
                        if (scoreMap[s.id]) scoreMap[s.id]![sub.id] = null;
                    }
                }
            });
        });

        const classTitle = `${selectedClassData?.name || ''} ${!isGeneral ? `- ${arm.name}` : ""}`;

        allArmsPayloads.push({
            students: armStudents,
            subjects: armSubjects,
            scoreMap,
            approvedSubjectIds,
            classTitle,
            termTitle,
            schoolName,
            themePrimary
        });
    });

    const isShowingMultipleArms = !armId && selectedClassData && (selectedClassData as any).arms.length > 0;

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 text-primary font-bold text-[10px] uppercase tracking-widest mb-0.5">
                    <TableProperties className="h-3.5 w-3.5" /> Institutional Results
                </div>
                <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">Master Broadsheet</h1>
                <p className="text-slate-400 font-medium italic text-xs">
                    View and export finalized academic broadsheets for any class in real-time.
                </p>
            </div>

            <BroadsheetSelector classes={classes} />

            {!classId ? (
                <div className="p-16 text-center flex flex-col items-center gap-4 bg-white rounded-3xl border-2 border-dashed border-slate-100">
                    <div className="h-16 w-16 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center">
                        <TableProperties className="h-8 w-8" />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-slate-900 uppercase">Select a Class</h3>
                        <p className="text-slate-500 font-medium">Please select a class from the dropdown above to view its broadsheet.</p>
                    </div>
                </div>
            ) : (
                <div className="space-y-10 animate-in slide-in-from-bottom-2 duration-300">
                    
                    {/* Top Action Bar for Multiple Arms */}
                    {isShowingMultipleArms && (
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-primary/5 p-4 rounded-xl border border-primary/10 shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
                                    <Layers className="h-5 w-5" />
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-900 uppercase text-sm tracking-tight">Multiple Arms Detected</h3>
                                    <p className="text-primary/70 text-[10px] font-bold italic">You are viewing multiple arms. Export them all sequentially below.</p>
                                </div>
                            </div>
                            <BroadsheetExportAll payloads={allArmsPayloads} />
                        </div>
                    )}

                    {/* Render each Arm's Table */}
                    {allArmsPayloads.map((payload, index) => (
                        <div key={index} className="space-y-4">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
                                        <Info className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-slate-900 uppercase text-sm tracking-tight">{payload.classTitle} Finalized Scores</h3>
                                        <p className="text-slate-500 text-[10px] font-bold italic">Only approved subjects format into the matrix. Pending scores show as "—".</p>
                                    </div>
                                </div>
                                <BroadsheetExportPdf 
                                    students={payload.students}
                                    subjects={payload.subjects}
                                    scoreMap={payload.scoreMap}
                                    approvedSubjectIds={payload.approvedSubjectIds}
                                    classTitle={payload.classTitle}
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
                                                {payload.classTitle}
                                            </h2>
                                            <p className="text-[10px] font-bold text-white/70 tracking-widest uppercase mt-0.5 max-w-lg print:text-slate-600">
                                                {payload.termTitle}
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
                                                {payload.subjects.map((sub: any) => (
                                                    <th key={sub.id} className="px-4 py-3 border-r border-slate-200 text-center align-bottom h-32">
                                                        <div className="writing-mode-vertical whitespace-nowrap -rotate-180 text-slate-800 tracking-tighter" style={{ writingMode: 'vertical-rl' }}>
                                                            {sub.name}
                                                        </div>
                                                        {!payload.approvedSubjectIds.includes(sub.id) && (
                                                            <div className="text-[8px] text-amber-500 mt-2 block w-full text-center tracking-tighter shadow-sm border border-amber-100 rounded bg-amber-50 mx-auto px-1 py-0.5">PENDING</div>
                                                        )}
                                                    </th>
                                                ))}
                                                <th className="px-4 py-3 text-center bg-slate-100 sticky right-0 z-10">Total</th>
                                                <th className="px-4 py-3 text-center bg-slate-100 sticky right-0 z-10">Avg</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 font-medium">
                                            {payload.students.map((student: any, idx: number) => {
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
                                                        
                                                        {payload.subjects.map((sub: any) => {
                                                            const isExcluded = student.subjectExclusions.some((e: any) => e.subjectId === sub.id);
                                                            const val = payload.scoreMap[student.id]?.[sub.id];
                                                            
                                                            if (isExcluded) {
                                                                return <td key={sub.id} className="px-4 py-2 border-r border-slate-100 bg-slate-50/50 text-slate-300 text-center text-[10px] font-black italic">N/A</td>;
                                                            }
                                                            
                                                            if (!payload.approvedSubjectIds.includes(sub.id)) {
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
                                                            {studentTotal > 0 ? studentTotal : "-"}
                                                        </td>
                                                        <td className="px-4 py-2 text-center font-black text-slate-700 bg-slate-50 sticky right-0 border-l border-slate-200">
                                                            {applicableCount > 0 ? (studentTotal / applicableCount).toFixed(1) : "-"}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                            
                                            {payload.students.length === 0 && (
                                                <tr>
                                                    <td colSpan={payload.subjects.length + 4} className="p-8 text-center text-slate-400 italic font-bold">No registered students found for this arm.</td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    ))}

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
            )}
        </div>
    );
}
