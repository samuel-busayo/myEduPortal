import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Bell,
    BookOpen,
    Download,
    FileSpreadsheet,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    Monitor,
    Save,
    Send,
    Upload,
    Users,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { buildCsvBlob, parseCsvText, prepareBlobDownload } from "../../lib/csvExport";
import { ENDPOINTS } from "../../lib/config";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetch, portalFetchWithVault } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { unifiedDb } from "../../lib/unifiedDb";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";
import { InAppAssessmentHub } from "../shared/InAppAssessmentHub";
import { InAppENotesManager } from "../shared/InAppENotesManager";
import { InAppNotificationCenter } from "../shared/InAppNotificationCenter";
import { ClassTeacherWorkspace } from "./ClassTeacherWorkspace";

interface TeacherDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    onSwitchActiveClass: (classTeacherId: string) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function TeacherDashboard({
    session,
    isOnline,
    onSwitchActiveClass,
    onSwitchAccount,
    onSignOut,
}: TeacherDashboardProps) {
    const [activeTab, setActiveTab] = useState("overview");
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);

    // Subject Teacher score entry state
    const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
    const [scoreMode, setScoreMode] = useState<"TERMLY" | "MOCK">("TERMLY");
    const [selectedMockId, setSelectedMockId] = useState("");
    const [scoreDrafts, setScoreDrafts] = useState<
        Record<string, { caScore: string; examScore: string }>
    >({});

    const [viewerDoc, setViewerDoc] = useState<DocumentViewerItem | null>(null);
    const [viewerFetchFn, setViewerFetchFn] = useState<(() => Promise<Blob>) | undefined>(
        undefined
    );

    const scope = `teacher:${session.user.id}:${session.activeClassId || "default"}`;

    const showToast = (msg: string) => {
        setToastMsg(msg);
        setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4000);
    };

    const persistUpdatedSnapshot = async (updater: (prev: any) => any) => {
        setData((prev: any) => {
            if (!prev) return prev;
            const next = updater(prev);
            void unifiedDb.saveSnapshot(`${scope}:bootstrap`, next);
            return next;
        });
    };

    const loadBootstrap = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await portalFetchWithVault<any>(
                scope,
                "bootstrap",
                ENDPOINTS.TEACHER_BOOTSTRAP(),
                {
                    token: session.token,
                    activeClassId: session.activeClassId || undefined,
                },
                (fresh) => setData(fresh)
            );
            setData(res.data);
            setSelectedAssignmentId(
                (prev) => prev || res.data?.subjectAssignments?.[0]?.id || ""
            );
            setSelectedMockId((prev) => prev || res.data?.mockExams?.[0]?.id || "");
        } catch (err: any) {
            setError(err?.message || "Failed to load teacher workspace");
        } finally {
            setLoading(false);
        }
    }, [scope, session.activeClassId, session.token]);

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    const activeCT = useMemo(() => {
        const list: any[] = data?.classTeacherAssignments || [];
        return (
            list.find((a) => a.id === session.activeClassId) ||
            data?.activeClassTeacher ||
            list[0] ||
            null
        );
    }, [data?.activeClassTeacher, data?.classTeacherAssignments, session.activeClassId]);

    const isClassTeacher = Boolean(data?.teacher?.isClassTeacher && activeCT);

    const subjectAssignments: any[] = data?.subjectAssignments || [];
    const currentAssignment =
        subjectAssignments.find((a) => a.id === selectedAssignmentId) ||
        subjectAssignments[0] ||
        null;

    const subjectStudents = useMemo(() => {
        if (!currentAssignment || !data?.students) return [];
        return (data.students as any[]).filter((st) => {
            if (st.classId !== currentAssignment.classId) return false;
            if (currentAssignment.classArmId && st.classArmId !== currentAssignment.classArmId) {
                return false;
            }
            return !(st.subjectExclusions || []).some(
                (ex: any) => ex.subjectId === currentAssignment.subjectId
            );
        });
    }, [currentAssignment, data?.students]);

    useEffect(() => {
        if (!currentAssignment || !data) return;
        const next: Record<string, { caScore: string; examScore: string }> = {};
        for (const st of subjectStudents) {
            if (scoreMode === "TERMLY") {
                const existing = (data.scores || []).find(
                    (s: any) =>
                        s.studentId === st.id && s.subjectId === currentAssignment.subjectId
                );
                next[st.id] = {
                    caScore: existing?.caScore !== null && existing?.caScore !== undefined ? String(existing.caScore) : "",
                    examScore: existing?.examScore !== null && existing?.examScore !== undefined ? String(existing.examScore) : "",
                };
            } else {
                const existing = (data.mockScores || []).find(
                    (s: any) =>
                        s.studentId === st.id &&
                        s.subjectId === currentAssignment.subjectId &&
                        s.mockId === selectedMockId
                );
                next[st.id] = {
                    caScore: "0",
                    examScore: existing?.examScore !== undefined ? String(existing.examScore) : "",
                };
            }
        }
        setScoreDrafts(next);
    }, [currentAssignment, data, scoreMode, selectedMockId, subjectStudents]);

    const classStudents = useMemo(() => {
        if (!activeCT || !data?.students) return [];
        return (data.students as any[]).filter((st) => {
            if (st.classId !== activeCT.classId) return false;
            if (activeCT.classArmId && st.classArmId !== activeCT.classArmId) return false;
            return true;
        });
    }, [activeCT, data?.students]);

    const classSubjects = useMemo(() => {
        if (!activeCT || !data?.subjects) return [];
        return (data.subjects as any[]).filter((s) => {
            if (s.classId !== activeCT.classId) return false;
            if (activeCT.classArmId && s.classArmId && s.classArmId !== activeCT.classArmId) {
                return false;
            }
            return true;
        });
    }, [activeCT, data?.subjects]);

    const handleSaveAllScores = async () => {
        if (!currentAssignment || !data?.selectedTermId || !data?.selectedSessionId) return;
        const subjectId = currentAssignment.subjectId;
        const termId = data.selectedTermId;
        const sessionId = data.selectedSessionId;

        if (scoreMode === "TERMLY") {
            const entries = subjectStudents.map((st) => {
                const d = scoreDrafts[st.id] || { caScore: "", examScore: "" };
                return {
                    studentId: st.id,
                    caScore: d.caScore === "" ? null : Number(d.caScore),
                    examScore: d.examScore === "" ? null : Number(d.examScore),
                };
            });

            await persistUpdatedSnapshot((prev) => {
                const map = new Map<string, any>();
                for (const s of prev.scores || []) map.set(`${s.studentId}:${s.subjectId}`, s);
                for (const e of entries) {
                    const total =
                        e.caScore === null && e.examScore === null
                            ? null
                            : (e.caScore ?? 0) + (e.examScore ?? 0);
                    map.set(`${e.studentId}:${subjectId}`, {
                        studentId: e.studentId,
                        subjectId,
                        termId,
                        sessionId,
                        caScore: e.caScore,
                        examScore: e.examScore,
                        totalScore: total,
                    });
                }
                return { ...prev, scores: Array.from(map.values()) };
            });

            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: session.activeCampusId,
                activeClassId: session.activeClassId,
                action: "SCORE_BULK_SAVE",
                label: `Save ${currentAssignment.subject?.name} scores (${entries.length})`,
                payload: { subjectId, termId, sessionId, entries },
                token: session.token,
            });
            showToast(res.syncedImmediately ? "Scores saved & synced." : "Scores saved offline & queued.");
            return;
        }

        if (!selectedMockId) return;
        for (const st of subjectStudents) {
            const val = Number(scoreDrafts[st.id]?.examScore || 0);
            await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: session.activeCampusId,
                activeClassId: session.activeClassId,
                action: "MOCK_SCORE_SAVE",
                label: `Mock score: ${st.firstName} ${st.lastName}`,
                payload: { studentId: st.id, subjectId, mockId: selectedMockId, examScore: val },
                token: session.token,
            });
        }
        showToast("Mock scores saved & queued cleanly.");
    };

    const handleSubmitScoreSheet = async () => {
        if (!currentAssignment || !data?.selectedTermId || !data?.selectedSessionId) return;
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: session.activeClassId,
            action: scoreMode === "MOCK" ? "MOCK_SUBMIT" : "SCORE_SUBMIT",
            label: `Submit ${currentAssignment.subject?.name} sheet`,
            payload:
                scoreMode === "MOCK"
                    ? {
                          mockId: selectedMockId,
                          subjectId: currentAssignment.subjectId,
                          classId: currentAssignment.classId,
                          classArmId: currentAssignment.classArmId || null,
                          termId: data.selectedTermId,
                          sessionId: data.selectedSessionId,
                      }
                    : {
                          subjectId: currentAssignment.subjectId,
                          classId: currentAssignment.classId,
                          classArmId: currentAssignment.classArmId || null,
                          termId: data.selectedTermId,
                          sessionId: data.selectedSessionId,
                      },
            token: session.token,
        });
        showToast(res.syncedImmediately ? "Score sheet submitted for Admin approval." : "Submission queued offline.");
    };

    const handleDownloadScoreTemplate = () => {
        if (!currentAssignment) return;
        const headers =
            scoreMode === "MOCK"
                ? ["AdmissionNumber", "StudentName", "MockScore"]
                : ["AdmissionNumber", "StudentName", "CAScore", "ExamScore"];
        const rows = subjectStudents.map((st) => {
            const d = scoreDrafts[st.id] || { caScore: "", examScore: "" };
            return scoreMode === "MOCK"
                ? [st.admissionNumber, `${st.lastName} ${st.firstName}`, d.examScore]
                : [st.admissionNumber, `${st.lastName} ${st.firstName}`, d.caScore, d.examScore];
        });
        const { doc, fetchFn } = prepareBlobDownload({
            blob: buildCsvBlob(headers, rows),
            title: `${currentAssignment.subject?.name} CSV Template`,
            filename: `${currentAssignment.subject?.name}_Scores_Template.csv`.replace(/\s+/g, "_"),
            mimeType: "text/csv",
        });
        setViewerFetchFn(() => fetchFn);
        setViewerDoc(doc);
    };

    const handleImportCsvFile = async (file: File) => {
        if (!currentAssignment || !data?.selectedTermId || !data?.selectedSessionId) return;
        const text = await file.text();
        const rows = parseCsvText(text);
        if (rows.length < 2) {
            showToast("CSV appears empty.");
            return;
        }
        const parsedRows = rows.slice(1).map((cols) => ({
            admissionNumber: cols[0] || "",
            ...(scoreMode === "MOCK"
                ? { examScore: cols[2] ?? cols[1] }
                : { caScore: cols[2] ?? "", examScore: cols[3] ?? "" }),
        }));
        try {
            const res = await portalFetch<any>(PORTAL_ENDPOINTS.TEACHER_ACTIONS(), {
                method: "POST",
                token: session.token,
                body: JSON.stringify({
                    action: "IMPORT_SCORES_CSV",
                    subjectId: currentAssignment.subjectId,
                    termId: data.selectedTermId,
                    sessionId: data.selectedSessionId,
                    isMock: scoreMode === "MOCK",
                    mockId: scoreMode === "MOCK" ? selectedMockId : undefined,
                    rows: parsedRows,
                }),
            });
            showToast(`Imported ${res?.imported ?? 0} scores (${res?.unmatched?.length || 0} unmatched).`);
            void loadBootstrap();
        } catch (err: any) {
            showToast(err?.message || "CSV score import failed.");
        }
    };

    const currentSubmission = useMemo(() => {
        if (!currentAssignment || !data) return null;
        if (scoreMode === "TERMLY") {
            return (data.scoreSubmissions || []).find(
                (s: any) =>
                    s.subjectId === currentAssignment.subjectId &&
                    s.classId === currentAssignment.classId &&
                    (s.classArmId || null) === (currentAssignment.classArmId || null)
            );
        }
        return (data.mockSubmissions || []).find(
            (s: any) =>
                s.subjectId === currentAssignment.subjectId &&
                s.classId === currentAssignment.classId &&
                (s.classArmId || null) === (currentAssignment.classArmId || null) &&
                s.mockId === selectedMockId
        );
    }, [currentAssignment, data, scoreMode, selectedMockId]);

    const navItems: ShellNavItem[] = isClassTeacher
        ? [
              { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
              {
                  id: "my_class",
                  label: "My Class",
                  icon: <Users className="w-4 h-4" />,
                  children: [
                      { id: "class_students", label: "Class Students", badge: classStudents.length },
                      { id: "class_subjects", label: "Subjects & Exclusions" },
                      { id: "class_scores", label: "Class Scores" },
                      { id: "broadsheet", label: "Broadsheet" },
                      { id: "reports", label: "Report Sheets" },
                  ],
              },
              {
                  id: "subject_teaching",
                  label: "Subject Teaching",
                  icon: <GraduationCap className="w-4 h-4" />,
                  children: [
                      { id: "scores", label: "Upload Scores" },
                      { id: "cbt", label: "CBT Assessments" },
                      { id: "enotes", label: "E-Notes Library" },
                  ],
              },
              {
                  id: "notifications",
                  label: "Notifications",
                  icon: <Bell className="w-4 h-4" />,
                  badge: data?.announcements?.length || 0,
              },
          ]
        : [
              { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
              {
                  id: "my_classes",
                  label: "My Classes",
                  icon: <Users className="w-4 h-4" />,
                  badge: subjectAssignments.length,
              },
              { id: "scores", label: "Upload Scores", icon: <FileSpreadsheet className="w-4 h-4" /> },
              { id: "cbt", label: "Assessment Hub", icon: <Monitor className="w-4 h-4" /> },
              {
                  id: "enotes",
                  label: "E-Notes",
                  icon: <BookOpen className="w-4 h-4" />,
                  badge: data?.eNotes?.length || 0,
              },
              {
                  id: "notifications",
                  label: "Notifications",
                  icon: <Bell className="w-4 h-4" />,
                  badge: data?.announcements?.length || 0,
              },
          ];

    return (
        <UnifiedShellLayout
            session={session}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            unreadNotificationsCount={data?.announcements?.length || 0}
            onOpenNotifications={() => setActiveTab("notifications")}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                    {toastMsg}
                </div>
            )}

            {loading && !data ? (
                <div className="flex items-center justify-center py-20 gap-3 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading Teacher Workspace...</span>
                </div>
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap()}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {isClassTeacher &&
                        (["overview", "class_students", "class_subjects", "class_scores", "broadsheet", "reports"].includes(
                            activeTab
                        ) ? (
                            <ClassTeacherWorkspace
                                section={activeTab as any}
                                session={session}
                                data={data}
                                activeCT={activeCT}
                                classStudents={classStudents}
                                classSubjects={classSubjects}
                                onSwitchActiveClass={onSwitchActiveClass}
                                onNavigate={setActiveTab}
                                onPersistSnapshot={persistUpdatedSnapshot}
                                onReloadBootstrap={() => void loadBootstrap()}
                                onOpenDocument={(doc, fn) => {
                                    setViewerFetchFn(() => fn);
                                    setViewerDoc(doc);
                                }}
                                onToast={showToast}
                            />
                        ) : null)}

                    {!isClassTeacher && activeTab === "overview" && (
                        <div className="space-y-5">
                            <div className="rounded-3xl border-2 border-primary/25 bg-white dark:bg-[#090f24] p-5 sm:p-6">
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-primary/10 text-primary dark:bg-cyan-950/60 dark:text-cyan-300">
                                    Subject Teacher Portal
                                </span>
                                <h2 className="text-xl font-black mt-1">
                                    Welcome, {data?.teacher?.name || session.user.name}
                                </h2>
                                <p className="text-xs text-slate-500">
                                    {data?.activeTerm?.name || "Current Term"} • {data?.activeSession?.name || ""}{" "}
                                    • {subjectAssignments.length} subject allocations
                                </p>
                            </div>

                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("my_classes")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4"
                                >
                                    <Users className="w-4 h-4 text-primary" />
                                    <p className="text-xs text-slate-500 mt-2">Assigned Subjects</p>
                                    <p className="text-2xl font-black">{subjectAssignments.length}</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("scores")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4"
                                >
                                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                                    <p className="text-xs text-slate-500 mt-2">Scores Sheet</p>
                                    <p className="text-base font-black mt-0.5">Enter Marks →</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("cbt")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4"
                                >
                                    <Monitor className="w-4 h-4 text-indigo-600" />
                                    <p className="text-xs text-slate-500 mt-2">Assessment Hub</p>
                                    <p className="text-base font-black mt-0.5">Create / Grade →</p>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("enotes")}
                                    className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4"
                                >
                                    <BookOpen className="w-4 h-4 text-amber-600" />
                                    <p className="text-xs text-slate-500 mt-2">Uploaded E-Notes</p>
                                    <p className="text-2xl font-black">{data?.eNotes?.length ?? 0}</p>
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === "my_classes" && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {subjectAssignments.map((sa) => (
                                <div
                                    key={sa.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-2"
                                >
                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-secondary/20 text-slate-900 dark:text-amber-200">
                                        {sa.class?.name} {sa.classArm?.name || "(All Arms)"}
                                    </span>
                                    <h4 className="text-sm font-black">{sa.subject?.name}</h4>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSelectedAssignmentId(sa.id);
                                            setActiveTab("scores");
                                        }}
                                        className="px-3 py-1.5 rounded-xl bg-primary text-white text-xs font-bold"
                                    >
                                        Open Score Sheet →
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    {activeTab === "scores" && (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <select
                                            value={currentAssignment?.id || ""}
                                            onChange={(e) => setSelectedAssignmentId(e.target.value)}
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                        >
                                            {subjectAssignments.map((sa) => (
                                                <option key={sa.id} value={sa.id}>
                                                    {sa.subject?.name} — {sa.class?.name}{" "}
                                                    {sa.classArm?.name || ""}
                                                </option>
                                            ))}
                                        </select>

                                        <button
                                            type="button"
                                            onClick={() => setScoreMode("TERMLY")}
                                            className={`px-3 py-2 rounded-xl font-bold ${
                                                scoreMode === "TERMLY"
                                                    ? "bg-primary text-white"
                                                    : "bg-slate-100 dark:bg-slate-800"
                                            }`}
                                        >
                                            Termly CA + Exam
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setScoreMode("MOCK")}
                                            className={`px-3 py-2 rounded-xl font-bold ${
                                                scoreMode === "MOCK"
                                                    ? "bg-primary text-white"
                                                    : "bg-slate-100 dark:bg-slate-800"
                                            }`}
                                        >
                                            Mock Exams
                                        </button>

                                        {scoreMode === "MOCK" && (
                                            <select
                                                value={selectedMockId}
                                                onChange={(e) => setSelectedMockId(e.target.value)}
                                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                                            >
                                                {(data?.mockExams || []).map((m: any) => (
                                                    <option key={m.id} value={m.id}>
                                                        {m.name}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                    </div>

                                    <div className="flex items-center gap-2 flex-wrap">
                                        {currentSubmission && (
                                            <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-bold uppercase text-[10px]">
                                                Sheet Status: {currentSubmission.status}
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={handleDownloadScoreTemplate}
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1"
                                        >
                                            <Download className="w-3.5 h-3.5" /> CSV Template
                                        </button>
                                        <label className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer">
                                            <Upload className="w-3.5 h-3.5" /> Upload CSV
                                            <input
                                                type="file"
                                                accept=".csv,text/csv"
                                                className="hidden"
                                                onChange={(e) => {
                                                    const f = e.target.files?.[0];
                                                    if (f) void handleImportCsvFile(f);
                                                    e.currentTarget.value = "";
                                                }}
                                            />
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => void handleSaveAllScores()}
                                            className="px-3.5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                                        >
                                            <Save className="w-3.5 h-3.5" /> Save Scores
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void handleSubmitScoreSheet()}
                                            className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center gap-1.5"
                                        >
                                            <Send className="w-3.5 h-3.5" /> Submit Sheet
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-slate-500">
                                        <tr>
                                            <th className="p-3">Student</th>
                                            <th className="p-3">Adm No.</th>
                                            {scoreMode === "TERMLY" && <th className="p-3">CA Score</th>}
                                            <th className="p-3">{scoreMode === "MOCK" ? "Mock Score" : "Exam Score"}</th>
                                            <th className="p-3">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {subjectStudents.map((st) => {
                                            const d = scoreDrafts[st.id] || { caScore: "", examScore: "" };
                                            const total =
                                                scoreMode === "MOCK"
                                                    ? Number(d.examScore || 0)
                                                    : Number(d.caScore || 0) + Number(d.examScore || 0);
                                            return (
                                                <tr key={st.id}>
                                                    <td className="p-3 font-bold">
                                                        {st.lastName}, {st.firstName}
                                                    </td>
                                                    <td className="p-3 font-mono text-slate-500">
                                                        {st.admissionNumber}
                                                    </td>
                                                    {scoreMode === "TERMLY" && (
                                                        <td className="p-3">
                                                            <input
                                                                type="number"
                                                                value={d.caScore}
                                                                onChange={(e) =>
                                                                    setScoreDrafts((prev) => ({
                                                                        ...prev,
                                                                        [st.id]: { ...d, caScore: e.target.value },
                                                                    }))
                                                                }
                                                                className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                                            />
                                                        </td>
                                                    )}
                                                    <td className="p-3">
                                                        <input
                                                            type="number"
                                                            value={d.examScore}
                                                            onChange={(e) =>
                                                                setScoreDrafts((prev) => ({
                                                                    ...prev,
                                                                    [st.id]: { ...d, examScore: e.target.value },
                                                                }))
                                                            }
                                                            className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                                        />
                                                    </td>
                                                    <td className="p-3 font-black">{total}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === "cbt" && (
                        <InAppAssessmentHub
                            session={session}
                            campusId={session.activeCampusId || undefined}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "enotes" && (
                        <InAppENotesManager
                            session={session}
                            mode="manage"
                            campusId={session.activeCampusId || undefined}
                            classes={data?.classes || []}
                            teacherAssignments={subjectAssignments}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "notifications" && (
                        <InAppNotificationCenter
                            session={session}
                            campusId={session.activeCampusId || undefined}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                        />
                    )}
                </div>
            )}

            <InAppDocumentViewer
                document={viewerDoc}
                onFetchBlob={viewerFetchFn}
                onClose={() => {
                    setViewerDoc(null);
                    setViewerFetchFn(undefined);
                }}
            />
        </UnifiedShellLayout>
    );
}
