import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileText, Loader2, RefreshCw, Search } from "lucide-react";
import { formatOrdinal } from "../../lib/academicsUtils";
import type { PortalSessionState } from "../../lib/auth";
import { buildCsvBlob, prepareBlobDownload } from "../../lib/csvExport";
import {
    computeArmMatrixStats,
    computeBroadsheetSummary,
    getBroadsheetCellState,
    type BroadsheetMatrixLike,
} from "../../lib/parityHelpers";
import { portalFetch, portalFetchBlob } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { armNextPreviewAutoSave } from "../RichFilePreviewCanvas";

interface InAppBroadsheetViewProps {
    session: PortalSessionState;
    classes: any[];
    sessions: any[];
    campusId?: string;
    directorCampuses?: Array<{ id: string; campusName: string }>;
    lockedClassId?: string;
    lockedArmId?: string | null;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
}

export function InAppBroadsheetView({
    session,
    classes: initialClasses,
    sessions: initialSessions,
    campusId,
    directorCampuses,
    lockedClassId,
    lockedArmId,
    onOpenDocument,
}: InAppBroadsheetViewProps) {
    const isDirector = Boolean(directorCampuses && directorCampuses.length > 0);
    const [selectedCampusId, setSelectedCampusId] = useState(
        directorCampuses?.[0]?.id || campusId || ""
    );

    const [classes, setClasses] = useState<any[]>(initialClasses);
    const [sessions, setSessions] = useState<any[]>(initialSessions);

    const [classId, setClassId] = useState(lockedClassId || initialClasses[0]?.id || "");
    const [armId, setArmId] = useState<string>(lockedArmId || "all");
    const [sessionId, setSessionId] = useState(() => {
        const active = initialSessions.find((s) => s.isActive);
        return active?.id || initialSessions[0]?.id || "";
    });
    const [termId, setTermId] = useState(() => {
        const activeSes = initialSessions.find((s) => s.isActive) || initialSessions[0];
        const activeT = activeSes?.terms?.find((t: any) => t.isActive);
        return activeT?.id || activeSes?.terms?.[0]?.id || "";
    });

    const [compiled, setCompiled] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [sortMode, setSortMode] = useState<"ALPHA" | "RANK">("ALPHA");

    useEffect(() => {
        if (initialClasses.length > 0 && !isDirector) setClasses(initialClasses);
        if (initialSessions.length > 0 && !isDirector) setSessions(initialSessions);
    }, [initialClasses, initialSessions, isDirector]);

    useEffect(() => {
        if (lockedClassId) setClassId(lockedClassId);
        if (lockedArmId) setArmId(lockedArmId);
    }, [lockedClassId, lockedArmId]);

    const selectedClassObj = useMemo(
        () => classes.find((c) => c.id === classId),
        [classes, classId]
    );

    const selectedSessionObj = useMemo(
        () => sessions.find((s) => s.id === sessionId),
        [sessions, sessionId]
    );

    const availableTerms: any[] = selectedSessionObj?.terms || [];

    const loadBroadsheet = useCallback(
        async (overrideCampus?: string, overrideClassId?: string) => {
            const targetCampus = overrideCampus ?? selectedCampusId;
            const targetClass = overrideClassId ?? classId;
            if (!targetClass && !isDirector) return;

            setLoading(true);
            setError(null);
            try {
                if (isDirector) {
                    const res = await portalFetch<any>(
                        PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({
                            view: "broadsheet",
                            campusId: targetCampus || undefined,
                            classId: targetClass || undefined,
                            armId: armId !== "all" ? armId : undefined,
                            sessionId: sessionId || undefined,
                            termId: termId || undefined,
                        }),
                        { token: session.token }
                    );
                    if (res?.classes) setClasses(res.classes);
                    if (res?.sessions) setSessions(res.sessions);
                    if (res?.broadsheet) {
                        setCompiled(res.broadsheet);
                        if (!targetClass && res.broadsheet.classId) setClassId(res.broadsheet.classId);
                        if (!sessionId && res.broadsheet.sessionId) setSessionId(res.broadsheet.sessionId);
                        if (!termId && res.broadsheet.termId) setTermId(res.broadsheet.termId);
                    } else {
                        setCompiled(null);
                    }
                } else {
                    const endpointBuilder =
                        session.user.role === "TEACHER"
                            ? PORTAL_ENDPOINTS.TEACHER_ACTIONS
                            : PORTAL_ENDPOINTS.ADMIN_ACTIONS;
                    const res = await portalFetch<any>(
                        endpointBuilder({
                            view: "broadsheet",
                            campusId,
                            classId: targetClass,
                            armId: armId !== "all" ? armId : undefined,
                            sessionId: sessionId || undefined,
                            termId: termId || undefined,
                        }),
                        { token: session.token }
                    );
                    setCompiled(res);
                }
            } catch (err: any) {
                setError(err?.message || "Failed to compile class broadsheet");
            } finally {
                setLoading(false);
            }
        },
        [armId, campusId, classId, isDirector, selectedCampusId, session.token, session.user.role, sessionId, termId]
    );

    useEffect(() => {
        void loadBroadsheet();
    }, [loadBroadsheet]);

    const matrices: BroadsheetMatrixLike[] = compiled?.matrices || [];
    const summaryStats = useMemo(
        () => computeBroadsheetSummary(matrices, compiled?.pendingSubmissionsCount ?? 0),
        [matrices, compiled?.pendingSubmissionsCount]
    );

    const handleExportPdf = (targetArmId?: string | null, autoDownload = false) => {
        if (!compiled?.classId) return;
        if (autoDownload) armNextPreviewAutoSave();
        const effectiveArm =
            targetArmId !== undefined ? targetArmId || undefined : armId !== "all" ? armId : undefined;
        const armSuffix =
            effectiveArm && matrices.length === 1 ? `_${matrices[0].armName}` : "";

        onOpenDocument(
            {
                title: `${compiled.className}${armSuffix.replace(/_/g, " ")} Broadsheet`,
                subtitle: compiled.termTitle || `${compiled.termName} ${compiled.sessionName}`,
                filename: `Broadsheet_${compiled.className.replace(/\s+/g, "_")}${armSuffix}.pdf`,
                mimeType: "application/pdf",
            },
            () =>
                portalFetchBlob(PORTAL_ENDPOINTS.EXPORT_BROADSHEET_PDF(), {
                    method: "POST",
                    token: session.token,
                    body: JSON.stringify({
                        campusId: isDirector ? selectedCampusId : campusId,
                        classId: compiled.classId,
                        armId: effectiveArm,
                        sessionId: compiled.sessionId,
                        termId: compiled.termId,
                    }),
                })
        );
    };

    const handleExportCsv = (matrix: BroadsheetMatrixLike) => {
        const headers = [
            "#",
            "Adm No",
            "Student Name",
            ...matrix.subjects.map((s) => s.name),
            "Total",
            "Average %",
            "Grade",
            "Position",
        ];
        const approvedSet = matrix.approvedSubjectIds ? new Set(matrix.approvedSubjectIds) : null;
        const rows = matrix.students.map((st, idx) => [
            String(idx + 1),
            st.admissionNumber,
            st.fullName,
            ...matrix.subjects.map((sub) => {
                const cell = getBroadsheetCellState(st, sub.id, approvedSet);
                if (cell.kind === "EXCLUDED") return "N/A";
                if (cell.kind === "PENDING") return "PEND";
                if (cell.kind === "EMPTY") return "-";
                return String(Math.round(cell.total));
            }),
            st.subjectsTaken > 0 ? String(st.grandTotal) : "-",
            st.subjectsTaken > 0 ? st.average.toFixed(1) : "-",
            st.subjectsTaken > 0 ? st.overallGrade || "-" : "-",
            st.position ? formatOrdinal(st.position) : "-",
        ]);
        const dl = prepareBlobDownload({
            blob: buildCsvBlob(headers, rows),
            title: `${compiled?.className || ""} ${matrix.armName} Broadsheet CSV`,
            filename: `Broadsheet_${(compiled?.className || "Class").replace(/\s+/g, "_")}_${matrix.armName.replace(/\s+/g, "_")}.csv`,
            mimeType: "text/csv;charset=utf-8",
        });
        onOpenDocument(dl.doc, dl.fetchFn);
    };

    const isMultipleArms = matrices.length > 1;

    return (
        <div className="space-y-5">
            {/* Hero Banner matching Web /admin/broadsheet */}
            <div className="rounded-3xl border-2 border-primary/25 bg-white dark:bg-[#090f24] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent border border-primary/20">
                            Institutional Results
                        </span>
                        {compiled?.sessionName && (
                            <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                                {compiled.sessionName}
                            </span>
                        )}
                        {compiled?.termName && (
                            <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-sky-50 text-sky-800 dark:bg-sky-950/60 dark:text-sky-200 border border-sky-200 dark:border-sky-800">
                                {compiled.termName}
                            </span>
                        )}
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
                        Master Broadsheet
                    </h2>
                    <p className="text-xs text-slate-500 max-w-2xl">
                        Inspect approved subject score matrices, student rankings, subject averages, and export landscape PDF or CSV broadsheets for any class or arm.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {summaryStats.pendingSubmissionsCount > 0 && (
                        <span className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800 text-xs font-bold">
                            {summaryStats.pendingSubmissionsCount} Pending Approval
                        </span>
                    )}
                    {compiled && (
                        <button
                            type="button"
                            onClick={() => handleExportPdf(undefined, true)}
                            className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                        >
                            <Download className="w-3.5 h-3.5" />
                            {isMultipleArms ? `Export All Arms PDF (${matrices.length})` : "Download PDF"}
                        </button>
                    )}
                </div>
            </div>

            {/* Selector Toolbar */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-end gap-3 justify-between">
                    <div className="flex flex-wrap items-end gap-2.5">
                        {isDirector && (
                            <label className="space-y-1">
                                <span className="font-bold text-slate-500 block">Campus</span>
                                <select
                                    value={selectedCampusId}
                                    onChange={(e) => {
                                        const next = e.target.value;
                                        setSelectedCampusId(next);
                                        setClassId("");
                                        setArmId("all");
                                        void loadBroadsheet(next, "");
                                    }}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                >
                                    {directorCampuses!.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.campusName}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}

                        {!lockedClassId && (
                            <label className="space-y-1">
                                <span className="font-bold text-slate-500 block">Class Level</span>
                                <select
                                    value={classId}
                                    onChange={(e) => {
                                        setClassId(e.target.value);
                                        setArmId("all");
                                    }}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                >
                                    {classes.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}

                        {!lockedArmId && (
                            <label className="space-y-1">
                                <span className="font-bold text-slate-500 block">Class Arm</span>
                                <select
                                    value={armId}
                                    onChange={(e) => setArmId(e.target.value)}
                                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                >
                                    <option value="all">All Arms</option>
                                    {(selectedClassObj?.arms || []).map((a: any) => (
                                        <option key={a.id} value={a.id}>
                                            {a.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}

                        <label className="space-y-1">
                            <span className="font-bold text-slate-500 block">Session</span>
                            <select
                                value={sessionId}
                                onChange={(e) => {
                                    const nextSesId = e.target.value;
                                    setSessionId(nextSesId);
                                    const sesObj = sessions.find((s) => s.id === nextSesId);
                                    const activeT = sesObj?.terms?.find((t: any) => t.isActive);
                                    setTermId(activeT?.id || sesObj?.terms?.[0]?.id || "");
                                }}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            >
                                {sessions.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>
                        </label>

                        <label className="space-y-1">
                            <span className="font-bold text-slate-500 block">Term</span>
                            <select
                                value={termId}
                                onChange={(e) => setTermId(e.target.value)}
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                            >
                                {availableTerms.map((t: any) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={() => void loadBroadsheet()}
                            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                            Compile
                        </button>
                        {compiled && (
                            <button
                                type="button"
                                onClick={() => handleExportPdf(undefined, false)}
                                className="px-3.5 py-2 rounded-xl border border-primary/30 text-primary dark:text-primary-accent font-bold inline-flex items-center gap-1.5"
                            >
                                <FileText className="w-3.5 h-3.5" />
                                Preview PDF
                            </button>
                        )}
                    </div>
                </div>

                {!lockedClassId && classes.length > 1 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-[11px] font-bold text-slate-400 mr-1">Quick Switch:</span>
                        {classes.map((c) => (
                            <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                    setClassId(c.id);
                                    setArmId("all");
                                }}
                                className={`px-2.5 py-1 rounded-lg font-bold transition ${
                                    classId === c.id
                                        ? "bg-primary text-white"
                                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-primary"
                                }`}
                            >
                                {c.name}
                            </button>
                        ))}
                    </div>
                )}
            </div>

            {loading ? (
                <div className="py-12 flex items-center justify-center text-xs text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" /> Compiling Master Broadsheet...
                </div>
            ) : error ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-200">
                    {error}
                </div>
            ) : !compiled || matrices.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                    No broadsheet data compiled for the selected class/term.
                </div>
            ) : (
                <div className="space-y-5">
                    {/* 4-Card Analytical KPI Strip */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                                Enrolled Students
                            </p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 tabular-nums">
                                {summaryStats.totalStudents}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                                Across {matrices.length} {matrices.length === 1 ? "cohort" : "arms"} in{" "}
                                {compiled.className}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                Approved Subjects
                            </p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 tabular-nums">
                                {summaryStats.totalApprovedSlotCount}{" "}
                                <span className="text-sm font-bold text-slate-400">
                                    / {summaryStats.totalSubjectSlotCount}
                                </span>
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                                {summaryStats.totalSubjectSlotCount > 0
                                    ? `${Math.round(
                                          (summaryStats.totalApprovedSlotCount /
                                              summaryStats.totalSubjectSlotCount) *
                                              100
                                      )}% broadsheet completion`
                                    : "No active subjects configured"}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-sky-600 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                                Cohort Mean Average
                            </p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 tabular-nums">
                                {summaryStats.overallMean !== null
                                    ? `${summaryStats.overallMean.toFixed(1)}%`
                                    : "—"}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                                {summaryStats.highestAvg !== null && summaryStats.lowestAvg !== null
                                    ? `Range: ${summaryStats.lowestAvg.toFixed(1)}% – ${summaryStats.highestAvg.toFixed(1)}%`
                                    : "Awaiting approved subject scores"}
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-violet-600 bg-white dark:bg-[#090f24] p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-400">
                                Pass Rate (≥ 50% Avg)
                            </p>
                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1.5 tabular-nums">
                                {summaryStats.passRate !== null ? `${summaryStats.passRate}%` : "—"}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                                {summaryStats.evaluatedCount > 0
                                    ? `${summaryStats.passCount} of ${summaryStats.evaluatedCount} evaluated students`
                                    : "No evaluated scores yet"}
                            </p>
                        </div>
                    </div>

                    {/* Global Search, Legend & Sort Toolbar */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="relative flex-1 min-w-[210px] max-w-sm">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter students by name or admission no..."
                                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <div className="hidden md:flex items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300">
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                                    Score &lt; 40
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                                    Score ≥ 75
                                </span>
                            </div>

                            <div className="inline-flex items-center bg-primary/[0.06] border border-primary/15 p-1 rounded-xl gap-1">
                                <button
                                    type="button"
                                    onClick={() => setSortMode("ALPHA")}
                                    className={`px-3 py-1.5 rounded-lg font-bold transition ${
                                        sortMode === "ALPHA"
                                            ? "bg-primary text-white shadow-sm"
                                            : "text-slate-600 dark:text-slate-300 hover:text-primary"
                                    }`}
                                >
                                    Alphabetical
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSortMode("RANK")}
                                    className={`px-3 py-1.5 rounded-lg font-bold transition ${
                                        sortMode === "RANK"
                                            ? "bg-primary text-white shadow-sm"
                                            : "text-slate-600 dark:text-slate-300 hover:text-primary"
                                    }`}
                                >
                                    Rank by Average
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Render Each Arm Broadsheet Matrix */}
                    {matrices.map((matrix, mIdx) => {
                        const armStats = computeArmMatrixStats(matrix);
                        const approvedSet = matrix.approvedSubjectIds
                            ? new Set(matrix.approvedSubjectIds)
                            : null;
                        const q = searchQuery.trim().toLowerCase();
                        const filtered = q
                            ? matrix.students.filter(
                                  (st) =>
                                      st.fullName.toLowerCase().includes(q) ||
                                      (st.admissionNumber || "").toLowerCase().includes(q)
                              )
                            : matrix.students;
                        const displayedRows =
                            sortMode === "RANK"
                                ? [...filtered].sort((a, b) => {
                                      if (a.subjectsTaken === 0 && b.subjectsTaken === 0) return 0;
                                      if (a.subjectsTaken === 0) return 1;
                                      if (b.subjectsTaken === 0) return -1;
                                      return b.average - a.average;
                                  })
                                : filtered;

                        return (
                            <div
                                key={matrix.armId || mIdx}
                                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden shadow-sm"
                            >
                                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                                                {compiled.className}
                                                {matrix.armName ? ` — ${matrix.armName}` : ""}
                                            </h3>
                                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                                                {matrix.students.length} Students
                                            </span>
                                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
                                                {armStats.approvedCount}/{matrix.subjects.length} Subjects Approved
                                            </span>
                                            {armStats.pendingCount > 0 && (
                                                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                                                    {armStats.pendingCount} Pending
                                                </span>
                                            )}
                                            {armStats.armMean !== null && (
                                                <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent border border-primary/20">
                                                    Arm Mean: {armStats.armMean.toFixed(1)}%
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-slate-500">
                                            {compiled.termTitle} · Approved subjects show scores; pending subjects show &ldquo;—&rdquo; and exempted subjects show &ldquo;N/A&rdquo;.
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            onClick={() => handleExportPdf(matrix.armId, true)}
                                            className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1"
                                        >
                                            <Download className="w-3.5 h-3.5" /> PDF
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleExportCsv(matrix)}
                                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1"
                                        >
                                            <Download className="w-3.5 h-3.5" /> CSV
                                        </button>
                                    </div>
                                </div>

                                <div className="overflow-x-auto">
                                    <table className="w-full text-xs text-left whitespace-nowrap border-collapse">
                                        <thead className="bg-primary/[0.05] dark:bg-slate-800/80 uppercase text-[11px] font-bold text-primary dark:text-slate-300 border-b border-primary/15 dark:border-slate-700">
                                            <tr>
                                                <th className="p-2.5 text-center sticky left-0 bg-white dark:bg-[#090f24] z-10 w-10 border-r border-slate-200 dark:border-slate-800">
                                                    #
                                                </th>
                                                <th className="p-2.5 sticky left-10 bg-white dark:bg-[#090f24] z-10 min-w-[180px] border-r border-slate-200 dark:border-slate-800">
                                                    Student &amp; Adm No.
                                                </th>
                                                {matrix.subjects.map((sub) => {
                                                    const isApproved = !approvedSet || approvedSet.has(sub.id);
                                                    return (
                                                        <th
                                                            key={sub.id}
                                                            className="p-2.5 text-center border-r border-slate-100 dark:border-slate-800"
                                                            title={sub.name}
                                                        >
                                                            <div className="max-w-[80px] truncate mx-auto">
                                                                {sub.name}
                                                            </div>
                                                            {!isApproved && (
                                                                <span className="mt-1 inline-block px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                                    PEND
                                                                </span>
                                                            )}
                                                        </th>
                                                    );
                                                })}
                                                <th className="p-2.5 text-center bg-primary/10 text-primary dark:text-primary-accent border-r border-slate-200 dark:border-slate-800">
                                                    Total
                                                </th>
                                                <th className="p-2.5 text-center bg-primary/10 text-primary dark:text-primary-accent border-r border-slate-200 dark:border-slate-800">
                                                    Avg%
                                                </th>
                                                <th className="p-2.5 text-center bg-primary/10 text-primary dark:text-primary-accent border-r border-slate-200 dark:border-slate-800">
                                                    Grade
                                                </th>
                                                <th className="p-2.5 text-center bg-primary/10 text-primary dark:text-primary-accent">
                                                    Pos
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {displayedRows.map((st, idx) => (
                                                <tr
                                                    key={st.studentId}
                                                    className="hover:bg-primary/[0.03] dark:hover:bg-slate-800/40"
                                                >
                                                    <td className="p-2.5 text-center sticky left-0 bg-white dark:bg-[#090f24] font-bold tabular-nums border-r border-slate-100 dark:border-slate-800">
                                                        {idx + 1}
                                                    </td>
                                                    <td className="p-2.5 sticky left-10 bg-white dark:bg-[#090f24] border-r border-slate-100 dark:border-slate-800 max-w-[210px]">
                                                        <p className="font-bold text-slate-900 dark:text-slate-100 truncate">
                                                            {st.fullName}
                                                        </p>
                                                        <p className="text-[10px] font-mono text-slate-500">
                                                            {st.admissionNumber}
                                                        </p>
                                                    </td>
                                                    {matrix.subjects.map((sub) => {
                                                        const cell = getBroadsheetCellState(st, sub.id, approvedSet);
                                                        if (cell.kind === "EXCLUDED") {
                                                            return (
                                                                <td
                                                                    key={sub.id}
                                                                    className="p-2.5 text-center text-[11px] font-bold text-slate-400 bg-slate-50/70 dark:bg-slate-900/40 border-r border-slate-100 dark:border-slate-800"
                                                                >
                                                                    N/A
                                                                </td>
                                                            );
                                                        }
                                                        if (cell.kind === "PENDING") {
                                                            return (
                                                                <td
                                                                    key={sub.id}
                                                                    className="p-2.5 text-center text-slate-400 font-semibold border-r border-slate-100 dark:border-slate-800"
                                                                >
                                                                    —
                                                                </td>
                                                            );
                                                        }
                                                        if (cell.kind === "EMPTY") {
                                                            return (
                                                                <td
                                                                    key={sub.id}
                                                                    className="p-2.5 text-center text-slate-400 border-r border-slate-100 dark:border-slate-800"
                                                                >
                                                                    -
                                                                </td>
                                                            );
                                                        }
                                                        return (
                                                            <td
                                                                key={sub.id}
                                                                className={`p-2.5 text-center font-bold tabular-nums border-r border-slate-100 dark:border-slate-800 ${
                                                                    cell.total < 40
                                                                        ? "text-rose-600 bg-rose-50/50 dark:bg-rose-950/30"
                                                                        : cell.total >= 75
                                                                          ? "text-emerald-700 dark:text-emerald-400"
                                                                          : "text-slate-900 dark:text-slate-100"
                                                                }`}
                                                            >
                                                                {Math.round(cell.total)}
                                                            </td>
                                                        );
                                                    })}
                                                    <td className="p-2.5 text-center font-black tabular-nums bg-primary/[0.04] border-r border-slate-100 dark:border-slate-800">
                                                        {st.subjectsTaken > 0 ? st.grandTotal : "-"}
                                                    </td>
                                                    <td
                                                        className={`p-2.5 text-center font-black tabular-nums bg-primary/[0.04] border-r border-slate-100 dark:border-slate-800 ${
                                                            st.subjectsTaken === 0
                                                                ? "text-slate-400"
                                                                : st.average < 40
                                                                  ? "text-rose-600"
                                                                  : st.average >= 75
                                                                    ? "text-emerald-700 dark:text-emerald-400"
                                                                    : ""
                                                        }`}
                                                    >
                                                        {st.subjectsTaken > 0 ? st.average.toFixed(1) : "-"}
                                                    </td>
                                                    <td className="p-2.5 text-center font-black bg-primary/[0.04] border-r border-slate-100 dark:border-slate-800">
                                                        {st.subjectsTaken > 0 ? st.overallGrade || "-" : "-"}
                                                    </td>
                                                    <td className="p-2.5 text-center font-black text-primary dark:text-primary-accent bg-primary/[0.04] tabular-nums">
                                                        {st.position ? formatOrdinal(st.position) : "-"}
                                                    </td>
                                                </tr>
                                            ))}
                                            {displayedRows.length === 0 && (
                                                <tr>
                                                    <td
                                                        colSpan={matrix.subjects.length + 6}
                                                        className="p-8 text-center text-slate-400"
                                                    >
                                                        {matrix.students.length === 0
                                                            ? "No active students enrolled in this class arm."
                                                            : "No students match your search query."}
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                        {matrix.students.length > 0 && (
                                            <tfoot className="bg-primary/[0.05] dark:bg-slate-800/70 border-t-2 border-primary/20 font-bold text-slate-900 dark:text-slate-100">
                                                <tr>
                                                    <td className="p-2.5 text-center sticky left-0 bg-white dark:bg-[#090f24] text-primary border-r border-slate-200 dark:border-slate-800">
                                                        Ø
                                                    </td>
                                                    <td className="p-2.5 sticky left-10 bg-white dark:bg-[#090f24] uppercase tracking-wider text-[11px] text-primary border-r border-slate-200 dark:border-slate-800">
                                                        Subject Mean Average
                                                    </td>
                                                    {matrix.subjects.map((sub) => (
                                                        <td
                                                            key={sub.id}
                                                            className="p-2.5 text-center tabular-nums border-r border-slate-100 dark:border-slate-800"
                                                        >
                                                            {armStats.subjectAverages[sub.id] ?? "—"}
                                                        </td>
                                                    ))}
                                                    <td className="p-2.5 text-center bg-primary/10 text-primary">—</td>
                                                    <td className="p-2.5 text-center tabular-nums bg-primary/10 text-primary font-black">
                                                        {armStats.armMean !== null
                                                            ? armStats.armMean.toFixed(1)
                                                            : "—"}
                                                    </td>
                                                    <td className="p-2.5 text-center bg-primary/10 text-primary">—</td>
                                                    <td className="p-2.5 text-center bg-primary/10 text-primary">—</td>
                                                </tr>
                                            </tfoot>
                                        )}
                                    </table>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
