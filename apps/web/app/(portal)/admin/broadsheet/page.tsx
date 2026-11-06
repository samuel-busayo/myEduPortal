import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { BroadsheetSelector } from "./broadsheet-selector";
import { BroadsheetExportAll, BroadsheetPayload } from "./broadsheet-export-all";
import { BroadsheetArmMatrix } from "./broadsheet-arm-matrix";

export const dynamic = "force-dynamic";

export default async function AdminBroadsheetPage({
    searchParams,
}: {
    searchParams:
        | Promise<{
              classId?: string;
              armId?: string;
              sessionId?: string;
              termId?: string;
          }>
        | {
              classId?: string;
              armId?: string;
              sessionId?: string;
              termId?: string;
          };
}) {
    const session = await getServerSession(authOptions);
    if (!session || !session.user) redirect("/login");
    const user = session.user as any;

    if (user.role !== "ADMIN" && user.role !== "SUPERADMIN") redirect("/login");

    const resolvedParams = await searchParams;
    const classId = resolvedParams?.classId;
    const armId =
        resolvedParams?.armId === "all" ? undefined : resolvedParams?.armId;

    const [classes, sessions, dbUser] = await Promise.all([
        prisma.class.findMany({
            where: { schoolId: user.schoolId, status: "ACTIVE" },
            include: { arms: { orderBy: { name: "asc" } } },
            orderBy: { name: "asc" },
        }),
        (prisma as any).academicSession.findMany({
            where: { schoolId: user.schoolId },
            include: { terms: { orderBy: { startDate: "asc" } } },
            orderBy: { startDate: "desc" },
        }),
        (prisma as any).user.findUnique({
            where: { id: user.id },
            select: { school: { select: { name: true, themePrimary: true } } },
        }),
    ]);

    const defaultSession =
        sessions.find((s: any) => s.isActive) ?? sessions[0] ?? null;
    const targetSession = resolvedParams?.sessionId
        ? sessions.find((s: any) => s.id === resolvedParams.sessionId) ??
          defaultSession
        : defaultSession;

    const defaultTerm =
        defaultSession?.terms?.find((t: any) => t.isActive) ??
        defaultSession?.terms?.[0] ??
        null;
    const targetTerm = resolvedParams?.termId
        ? targetSession?.terms?.find((t: any) => t.id === resolvedParams.termId) ??
          targetSession?.terms?.find((t: any) => t.isActive) ??
          targetSession?.terms?.[0] ??
          null
        : targetSession?.terms?.find((t: any) => t.isActive) ??
          targetSession?.terms?.[0] ??
          null;

    const schoolName = dbUser?.school?.name || "School System";
    const themePrimary = dbUser?.school?.themePrimary || undefined;

    let selectedClassData: any = null;
    let armsToRender: any[] = [];
    const termTitle = `${targetTerm?.name || "Unknown Term"} · ${
        targetSession?.name || "Unknown Session"
    }`;

    if (classId) {
        selectedClassData = classes.find((c) => c.id === classId);
        if (armId) {
            const specificArm = selectedClassData?.arms.find(
                (a: any) => a.id === armId
            );
            if (specificArm) armsToRender = [specificArm];
        } else if (selectedClassData && selectedClassData.arms.length > 0) {
            armsToRender = selectedClassData.arms;
        } else if (selectedClassData) {
            armsToRender = [{ id: "none", name: "General" }];
        }
    }

    let rawStudents: any[] = [];
    let rawSubjects: any[] = [];
    let rawSubmissions: any[] = [];
    let rawPendingCount = 0;
    let rawScores: any[] = [];

    if (classId && targetSession && targetTerm) {
        const [
            fetchedStudents,
            fetchedSubjects,
            fetchedSubmissions,
            pendingSubmissionsCount,
            fetchedScores,
        ] = await Promise.all([
            (prisma as any).studentProfile
                .findMany({
                    where: { classId, status: "ACTIVE" },
                    include: { subjectExclusions: true },
                    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
                })
                .catch(() => []),
            (prisma as any).subject
                .findMany({
                    where: { classId, status: "ACTIVE" },
                    orderBy: { name: "asc" },
                })
                .catch(() => []),
            (prisma as any).scoreSubmission
                .findMany({
                    where: {
                        classId,
                        sessionId: targetSession.id,
                        termId: targetTerm.id,
                        status: "APPROVED",
                        schoolId: user.schoolId,
                    },
                })
                .catch(() => []),
            (prisma as any).scoreSubmission
                .count({
                    where: {
                        classId,
                        sessionId: targetSession.id,
                        termId: targetTerm.id,
                        status: "PENDING",
                        schoolId: user.schoolId,
                    },
                })
                .catch(() => 0),
            (prisma as any).score
                .findMany({
                    where: {
                        student: { classId, status: "ACTIVE" },
                        sessionId: targetSession.id,
                        termId: targetTerm.id,
                    },
                })
                .catch(() => []),
        ]);

        rawStudents = fetchedStudents;
        rawSubjects = fetchedSubjects;
        rawSubmissions = fetchedSubmissions;
        rawPendingCount = pendingSubmissionsCount;
        rawScores = fetchedScores;
    }

    const allArmsPayloads: BroadsheetPayload[] = [];
    const excludedLookupByArm: Record<string, string[]>[] = [];

    armsToRender.forEach((arm) => {
        const isGeneral = arm.id === "none";

        const armStudents = isGeneral
            ? rawStudents
            : rawStudents.filter((s) => s.classArmId === arm.id);

        const armFetchedSubjects = isGeneral
            ? rawSubjects
            : rawSubjects.filter(
                  (su) => !su.classArmId || su.classArmId === arm.id
              );

        const uniqueSubjectsMap = new Map();
        const subjectAliasMap = new Map<string, string>();
        armFetchedSubjects.forEach((sub: any) => {
            const normalizedName = sub.name.trim().toLowerCase();
            if (uniqueSubjectsMap.has(normalizedName)) {
                const existing = uniqueSubjectsMap.get(normalizedName);
                if (sub.classArmId && !existing.classArmId) {
                    subjectAliasMap.set(existing.id, sub.id);
                    subjectAliasMap.set(sub.id, sub.id);
                    uniqueSubjectsMap.set(normalizedName, sub);
                } else {
                    subjectAliasMap.set(sub.id, existing.id);
                }
            } else {
                uniqueSubjectsMap.set(normalizedName, sub);
                subjectAliasMap.set(sub.id, sub.id);
            }
        });
        const armSubjects = Array.from(uniqueSubjectsMap.values()).sort(
            (a: any, b: any) => a.name.localeCompare(b.name)
        );

        const armSubmissions = isGeneral
            ? rawSubmissions
            : rawSubmissions.filter(
                  (sub) => !sub.classArmId || sub.classArmId === arm.id
              );

        const approvedSubjectIds = Array.from(
            new Set(
                armSubmissions.map(
                    (sub: any) =>
                        subjectAliasMap.get(sub.subjectId) ?? sub.subjectId
                )
            )
        );

        const scoreMap: Record<string, Record<string, number | null>> = {};
        const excludedLookup: Record<string, string[]> = {};

        armStudents.forEach((s: any) => {
            scoreMap[s.id] = {};
            excludedLookup[s.id] = [];

            armSubjects.forEach((sub: any) => {
                const isExcluded = (s.subjectExclusions || []).some(
                    (e: any) =>
                        (subjectAliasMap.get(e.subjectId) ?? e.subjectId) ===
                        sub.id
                );
                if (isExcluded) {
                    excludedLookup[s.id]!.push(sub.id);
                    scoreMap[s.id]![sub.id] = null;
                } else if (approvedSubjectIds.includes(sub.id)) {
                    const aliasIds = [...subjectAliasMap.entries()]
                        .filter(([, canonical]) => canonical === sub.id)
                        .map(([aliasId]) => aliasId);
                    const record = rawScores.find(
                        (sc: any) =>
                            sc.studentId === s.id &&
                            (sc.subjectId === sub.id ||
                                aliasIds.includes(sc.subjectId))
                    );
                    scoreMap[s.id]![sub.id] = record?.totalScore ?? null;
                } else {
                    scoreMap[s.id]![sub.id] = null;
                }
            });
        });

        const classTitle = `${selectedClassData?.name || ""}${
            !isGeneral ? ` — ${arm.name}` : ""
        }`;

        allArmsPayloads.push({
            students: armStudents,
            subjects: armSubjects,
            scoreMap,
            approvedSubjectIds,
            classTitle,
            termTitle,
            schoolName,
            themePrimary,
        });
        excludedLookupByArm.push(excludedLookup);
    });

    // Aggregate Class-Level Summary KPIs when a class is selected
    let totalRenderedStudents = 0;
    const studentAverages: number[] = [];
    let totalApprovedSlotCount = 0;
    let totalSubjectSlotCount = 0;

    allArmsPayloads.forEach((p, idx) => {
        totalRenderedStudents += p.students.length;
        totalSubjectSlotCount += p.subjects.length;
        totalApprovedSlotCount += p.subjects.filter((s: any) =>
            p.approvedSubjectIds.includes(s.id)
        ).length;

        const exLookup = excludedLookupByArm[idx] || {};
        p.students.forEach((st: any) => {
            const exSet = new Set(exLookup[st.id] || []);
            let sum = 0;
            let cnt = 0;
            p.subjects.forEach((sub: any) => {
                if (exSet.has(sub.id)) return;
                if (!p.approvedSubjectIds.includes(sub.id)) return;
                const val = p.scoreMap[st.id]?.[sub.id];
                if (val != null) {
                    sum += val;
                    cnt += 1;
                }
            });
            if (cnt > 0) studentAverages.push(sum / cnt);
        });
    });

    const overallMean =
        studentAverages.length > 0
            ? studentAverages.reduce((a, b) => a + b, 0) / studentAverages.length
            : null;
    const highestAvg =
        studentAverages.length > 0 ? Math.max(...studentAverages) : null;
    const lowestAvg =
        studentAverages.length > 0 ? Math.min(...studentAverages) : null;
    const passCount = studentAverages.filter((a) => a >= 50).length;
    const passRate =
        studentAverages.length > 0
            ? Math.round((passCount / studentAverages.length) * 100)
            : null;

    const isShowingMultipleArms =
        !armId && selectedClassData && selectedClassData.arms.length > 1;

    return (
        <div className="space-y-6 pb-12">
            {/* Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-6 md:p-8 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-6 hide-print">
                <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Institutional Results
                        </span>
                        {targetSession && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                {targetSession.name}
                            </span>
                        )}
                        {targetTerm && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200">
                                {targetTerm.name}
                            </span>
                        )}
                    </div>
                    <h1 className="text-2xl md:text-3xl lg:text-4xl font-black tracking-tight text-slate-900">
                        Master Broadsheet
                    </h1>
                    <p className="text-sm md:text-base text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Inspect approved subject score matrices, student rankings, subject averages, and export landscape PDF broadsheets for any class or arm.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <Link
                        href="/admin/submissions"
                        className="inline-flex items-center justify-center bg-white hover:bg-primary/5 text-primary border border-primary/25 hover:border-primary/50 font-bold text-sm px-4 h-11 rounded-xl transition-colors"
                    >
                        Score Approvals
                        {rawPendingCount > 0 && (
                            <span className="ml-2 px-2 py-0.5 rounded-md text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                {rawPendingCount}
                            </span>
                        )}
                    </Link>
                    {isShowingMultipleArms && (
                        <BroadsheetExportAll payloads={allArmsPayloads} />
                    )}
                </div>
            </div>

            <BroadsheetSelector
                classes={classes}
                sessions={sessions}
                defaultSessionId={defaultSession?.id || ""}
                defaultTermId={defaultTerm?.id || ""}
            />

            {!classId ? (
                <div className="bg-white border border-slate-200 rounded-2xl p-14 text-center space-y-2 shadow-sm">
                    <h3 className="text-lg md:text-xl font-black tracking-tight text-slate-900">
                        Select a Class to Load Master Broadsheet
                    </h3>
                    <p className="text-sm font-medium text-slate-600 max-w-md mx-auto">
                        Choose a class level above (or click any quick-switch pill) to compile finalized subject scores, student positions, and class averages.
                    </p>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* 4-Card Analytical KPI Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 hide-print">
                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary shadow-sm p-5">
                            <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-primary">
                                Enrolled Students
                            </p>
                            <p className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2 tabular-nums">
                                {totalRenderedStudents}
                            </p>
                            <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5">
                                Across {allArmsPayloads.length}{" "}
                                {allArmsPayloads.length === 1 ? "cohort" : "arms"} in{" "}
                                {selectedClassData?.name}
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 shadow-sm p-5">
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-emerald-700">
                                    Approved Subjects
                                </p>
                                {rawPendingCount > 0 && (
                                    <Link
                                        href="/admin/submissions"
                                        className="text-xs font-bold text-amber-700 hover:underline"
                                    >
                                        {rawPendingCount} pending →
                                    </Link>
                                )}
                            </div>
                            <p className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2 tabular-nums">
                                {totalApprovedSlotCount}
                                <span className="text-base sm:text-lg font-bold text-slate-600">
                                    {" "}
                                    / {totalSubjectSlotCount}
                                </span>
                            </p>
                            <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5">
                                {totalSubjectSlotCount > 0
                                    ? `${Math.round(
                                          (totalApprovedSlotCount /
                                              totalSubjectSlotCount) *
                                              100
                                      )}% broadsheet completion`
                                    : "No active subjects configured"}
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-sky-600 shadow-sm p-5">
                            <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-sky-700">
                                Cohort Mean Average
                            </p>
                            <p className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2 tabular-nums">
                                {overallMean !== null
                                    ? `${overallMean.toFixed(1)}%`
                                    : "—"}
                            </p>
                            <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5">
                                {highestAvg !== null && lowestAvg !== null
                                    ? `Range: ${lowestAvg.toFixed(1)}% – ${highestAvg.toFixed(1)}%`
                                    : "Awaiting approved subject scores"}
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-violet-600 shadow-sm p-5">
                            <p className="text-xs sm:text-sm font-bold uppercase tracking-wider text-violet-700">
                                Pass Rate (≥ 50% Avg)
                            </p>
                            <p className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 mt-2 tabular-nums">
                                {passRate !== null ? `${passRate}%` : "—"}
                            </p>
                            <p className="text-xs sm:text-sm font-semibold text-slate-600 mt-1.5">
                                {studentAverages.length > 0
                                    ? `${passCount} of ${studentAverages.length} evaluated students`
                                    : "No evaluated scores yet"}
                            </p>
                        </div>
                    </div>

                    {/* Multi-Arm Batch Export Notice */}
                    {isShowingMultipleArms && (
                        <div className="bg-primary/[0.05] border border-primary/20 rounded-2xl px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hide-print">
                            <div>
                                <p className="text-sm sm:text-base font-bold text-slate-900">
                                    Viewing All {allArmsPayloads.length} Class Arms for{" "}
                                    {selectedClassData?.name}
                                </p>
                                <p className="text-sm font-medium text-slate-700 mt-0.5">
                                    Export each arm individually from its card header or download all {allArmsPayloads.length} arm broadsheets in one batch.
                                </p>
                            </div>
                            <BroadsheetExportAll payloads={allArmsPayloads} />
                        </div>
                    )}

                    {/* Render Each Arm Broadsheet Matrix */}
                    <div className="space-y-8">
                        {allArmsPayloads.map((payload, index) => (
                            <BroadsheetArmMatrix
                                key={`${payload.classTitle}-${index}`}
                                payload={payload}
                                excludedLookup={excludedLookupByArm[index]}
                            />
                        ))}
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
            )}
        </div>
    );
}
