import { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, Loader2, RefreshCw } from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { buildCsvBlob, prepareBlobDownload } from "../../lib/csvExport";
import { portalFetch, portalFetchBlob } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";

interface InAppBroadsheetViewProps {
    session: PortalSessionState;
    classes: Array<{ id: string; name: string; arms?: Array<{ id: string; name: string }> }>;
    sessions: Array<{ id: string; name: string; isActive?: boolean; terms?: Array<{ id: string; name: string; isActive?: boolean }> }>;
    campusId?: string;
    directorCampuses?: Array<{ id: string; campusName: string }>;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    lockedClassId?: string;
    lockedArmId?: string | null;
}

export function InAppBroadsheetView({
    session,
    classes: initialClasses,
    sessions: initialSessions,
    campusId: initialCampusId,
    directorCampuses,
    onOpenDocument,
    lockedClassId,
    lockedArmId,
}: InAppBroadsheetViewProps) {
    const [selectedCampusId, setSelectedCampusId] = useState(
        initialCampusId || directorCampuses?.[0]?.id || ""
    );
    const [classes, setClasses] = useState(initialClasses);
    const [sessions, setSessions] = useState(initialSessions);

    const activeSes = sessions.find((s) => s.isActive) || sessions[0];
    const [classId, setClassId] = useState(lockedClassId || classes[0]?.id || "");
    const [armId, setArmId] = useState<string>(lockedArmId || "all");
    const [sessionId, setSessionId] = useState(activeSes?.id || "");
    const [termId, setTermId] = useState(
        activeSes?.terms?.find((t) => t.isActive)?.id || activeSes?.terms?.[0]?.id || ""
    );

    const [broadsheet, setBroadsheet] = useState<any>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isDirectorMode = Boolean(directorCampuses && directorCampuses.length > 0);

    const loadBroadsheet = useCallback(async () => {
        if (!classId && !isDirectorMode) return;
        setLoading(true);
        setError(null);
        try {
            if (isDirectorMode) {
                const res = await portalFetch<any>(
                    PORTAL_ENDPOINTS.DIRECTOR_ACTIONS({
                        view: "broadsheet",
                        campusId: selectedCampusId,
                        classId: classId || undefined,
                        armId: armId !== "all" ? armId : undefined,
                        sessionId: sessionId || undefined,
                        termId: termId || undefined,
                    }),
                    { token: session.token }
                );
                if (res?.classes) {
                    setClasses(res.classes);
                    if (!classId && res.classes[0]?.id) setClassId(res.classes[0].id);
                }
                if (res?.sessions) {
                    setSessions(res.sessions);
                    if (!sessionId && res.sessions[0]?.id) {
                        const ds = res.sessions.find((s: any) => s.isActive) || res.sessions[0];
                        setSessionId(ds.id);
                        setTermId(ds.terms?.find((t: any) => t.isActive)?.id || ds.terms?.[0]?.id || "");
                    }
                }
                setBroadsheet(res?.broadsheet || null);
            } else {
                const res = await portalFetch<any>(
                    PORTAL_ENDPOINTS.ADMIN_ACTIONS({
                        view: "broadsheet",
                        campusId: selectedCampusId || undefined,
                        classId,
                        armId: armId !== "all" ? armId : undefined,
                        sessionId: sessionId || undefined,
                        termId: termId || undefined,
                    }),
                    { token: session.token, campusId: selectedCampusId || undefined }
                );
                setBroadsheet(res);
            }
        } catch (err: any) {
            setError(err?.message || "Failed to compile class broadsheet.");
        } finally {
            setLoading(false);
        }
    }, [armId, classId, isDirectorMode, selectedCampusId, session.token, sessionId, termId]);

    useEffect(() => {
        void loadBroadsheet();
    }, [loadBroadsheet]);

    const currentClass = classes.find((c) => c.id === classId);
    const currentSession = sessions.find((s) => s.id === sessionId);

    const handleExportPdf = () => {
        if (!classId) return;
        onOpenDocument(
            {
                title: `Broadsheet — ${currentClass?.name || "Class"}`,
                subtitle: broadsheet?.termTitle || "Master Result Broadsheet",
                filename: `Broadsheet_${(currentClass?.name || "Class").replace(/\s+/g, "_")}.pdf`,
                mimeType: "application/pdf",
            },
            () =>
                portalFetchBlob(PORTAL_ENDPOINTS.EXPORT_BROADSHEET_PDF(), {
                    method: "POST",
                    token: session.token,
                    campusId: selectedCampusId || undefined,
                    body: JSON.stringify({
                        campusId: selectedCampusId || undefined,
                        classId,
                        armId: armId !== "all" ? armId : undefined,
                        sessionId: sessionId || undefined,
                        termId: termId || undefined,
                    }),
                })
        );
    };

    const handleExportCsv = (matrix: any) => {
        const headers = [
            "Rank",
            "Admission No.",
            "Student Name",
            ...matrix.subjects.map((s: any) => s.name),
            "Grand Total",
            "Average %",
            "Overall Grade",
        ];
        const rows = matrix.students.map((st: any) => [
            st.position || "-",
            st.admissionNumber,
            st.fullName,
            ...matrix.subjects.map((sub: any) => st.scores[sub.id]?.total ?? ""),
            st.grandTotal,
            st.average,
            st.overallGrade,
        ]);
        const blob = buildCsvBlob(headers, rows);
        const { doc, fetchFn } = prepareBlobDownload({
            blob,
            title: `Broadsheet CSV — ${broadsheet?.className} (${matrix.armName})`,
            filename: `Broadsheet_${broadsheet?.className}_${matrix.armName}.csv`.replace(/\s+/g, "_"),
            mimeType: "text/csv",
        });
        onOpenDocument(doc, fetchFn);
    };

    return (
        <div className="space-y-4">
            {/* Filters & Export Toolbar */}
            <div className="rounded-2xl border border-slate-200 dark:border-cyan-900/40 bg-white dark:bg-[#090f24] p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
                    {isDirectorMode && (
                        <label className="space-y-1">
                            <span className="font-bold text-slate-600 dark:text-slate-300">Campus</span>
                            <select
                                value={selectedCampusId}
                                onChange={(e) => {
                                    setSelectedCampusId(e.target.value);
                                    setClassId("");
                                    setArmId("all");
                                }}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            >
                                {directorCampuses!.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.campusName}
                                    </option>
                                ))}
                            </select>
                        </label>
                    )}

                    <label className="space-y-1">
                        <span className="font-bold text-slate-600 dark:text-slate-300">Class</span>
                        <select
                            disabled={Boolean(lockedClassId)}
                            value={classId}
                            onChange={(e) => {
                                setClassId(e.target.value);
                                setArmId("all");
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        >
                            {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="space-y-1">
                        <span className="font-bold text-slate-600 dark:text-slate-300">Class Arm</span>
                        <select
                            disabled={Boolean(lockedArmId)}
                            value={armId}
                            onChange={(e) => setArmId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        >
                            <option value="all">All Arms (Separate Tables)</option>
                            {(currentClass?.arms || []).map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="space-y-1">
                        <span className="font-bold text-slate-600 dark:text-slate-300">Session</span>
                        <select
                            value={sessionId}
                            onChange={(e) => {
                                const nextSes = sessions.find((s) => s.id === e.target.value);
                                setSessionId(e.target.value);
                                setTermId(nextSes?.terms?.[0]?.id || "");
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        >
                            {sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="space-y-1">
                        <span className="font-bold text-slate-600 dark:text-slate-300">Term</span>
                        <select
                            value={termId}
                            onChange={(e) => setTermId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                        >
                            {(currentSession?.terms || []).map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {broadsheet
                            ? `${broadsheet.schoolName} • ${broadsheet.className} • ${broadsheet.termTitle}`
                            : "Select a class & term to compile scores"}
                    </span>
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => void loadBroadsheet()}
                            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                            Compile
                        </button>
                        <button
                            type="button"
                            disabled={!broadsheet || loading}
                            onClick={handleExportPdf}
                            className="px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Export PDF
                        </button>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
                    <Loader2 className="w-4 h-4 animate-spin" /> Compiling Master Broadsheet...
                </div>
            ) : error ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-4 text-xs text-rose-700 dark:text-rose-200">
                    {error}
                </div>
            ) : !broadsheet || !broadsheet.matrices?.length ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center text-xs text-slate-400">
                    No broadsheet matrices found for the selected period.
                </div>
            ) : (
                <div className="space-y-6">
                    {broadsheet.matrices.map((matrix: any, idx: number) => (
                        <div
                            key={matrix.armId || idx}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-hidden"
                        >
                            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/60">
                                <div>
                                    <h4 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                        {broadsheet.className} — {matrix.armName}
                                    </h4>
                                    <p className="text-[11px] text-slate-500">
                                        {matrix.students.length} students • {matrix.subjects.length} subjects
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => handleExportCsv(matrix)}
                                    className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                                    CSV
                                </button>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase">
                                        <tr>
                                            <th className="p-2.5">Pos</th>
                                            <th className="p-2.5">Adm No.</th>
                                            <th className="p-2.5 sticky left-0 bg-slate-50 dark:bg-slate-800">Student</th>
                                            {matrix.subjects.map((sub: any) => (
                                                <th key={sub.id} className="p-2.5 text-center whitespace-nowrap">
                                                    {sub.name}
                                                </th>
                                            ))}
                                            <th className="p-2.5 text-center">Total</th>
                                            <th className="p-2.5 text-center">Avg %</th>
                                            <th className="p-2.5 text-center">Grade</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {matrix.students.map((st: any) => (
                                            <tr key={st.studentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                                <td className="p-2.5 font-black text-primary dark:text-cyan-400">
                                                    {st.position ? `#${st.position}` : "-"}
                                                </td>
                                                <td className="p-2.5 font-mono text-[11px] text-slate-500">
                                                    {st.admissionNumber}
                                                </td>
                                                <td className="p-2.5 font-bold whitespace-nowrap sticky left-0 bg-white dark:bg-[#090f24]">
                                                    {st.fullName}
                                                </td>
                                                {matrix.subjects.map((sub: any) => {
                                                    const sc = st.scores[sub.id];
                                                    return (
                                                        <td key={sub.id} className="p-2.5 text-center">
                                                            {sc ? (
                                                                <span className="font-semibold">
                                                                    {Math.round(sc.total)}{" "}
                                                                    <span className="text-[10px] text-slate-400">
                                                                        {sc.grade}
                                                                    </span>
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-300 dark:text-slate-700">-</span>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                                <td className="p-2.5 text-center font-black">{st.grandTotal}</td>
                                                <td className="p-2.5 text-center font-bold">{st.average}%</td>
                                                <td className="p-2.5 text-center font-black">{st.overallGrade}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
