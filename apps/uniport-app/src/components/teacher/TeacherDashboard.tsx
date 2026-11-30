import { useCallback, useEffect, useMemo, useState } from "react";
import {
    Award,
    Bell,
    BookOpen,
    CheckCircle2,
    ClipboardCheck,
    ExternalLink,
    FileSpreadsheet,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    Plus,
    Save,
    Send,
    Users,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import { openPortalHandoffUrl } from "../../lib/inAppBrowser";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { portalFetchBlob, portalFetchWithVault } from "../../lib/portalApi";
import { unifiedDb } from "../../lib/unifiedDb";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";

interface TeacherDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    onSwitchActiveClass: (classTeacherId: string) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

const RATING_LABELS: Record<number, string> = {
    5: "5 - Excellent",
    4: "4 - Very Good",
    3: "3 - Good",
    2: "2 - Fair",
    1: "1 - Needs Help",
};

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

    // Score entry filters & local drafts
    const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
    const [scoreMode, setScoreMode] = useState<"TERMLY" | "MOCK">("TERMLY");
    const [selectedMockId, setSelectedMockId] = useState("");
    const [scoreDrafts, setScoreDrafts] = useState<
        Record<string, { caScore: string; examScore: string }>
    >({});

    // Class teacher tools
    const [selectedStudentId, setSelectedStudentId] = useState("");
    const [reportStage, setReportStage] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
    const [daysOpenedDraft, setDaysOpenedDraft] = useState<string>("60");
    const [customLookupText, setCustomLookupText] = useState("");
    const [reportDraft, setReportDraft] = useState<Record<string, any>>({});
    const [biodataDraft, setBiodataDraft] = useState<Record<string, any> | null>(null);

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
            if (!selectedAssignmentId && res.data?.subjectAssignments?.[0]?.id) {
                setSelectedAssignmentId(res.data.subjectAssignments[0].id);
            }
            if (!selectedMockId && res.data?.mockExams?.[0]?.id) {
                setSelectedMockId(res.data.mockExams[0].id);
            }
        } catch (err: any) {
            setError(err?.message || "Failed to load teacher workspace");
        } finally {
            setLoading(false);
        }
    }, [scope, selectedAssignmentId, selectedMockId, session.activeClassId, session.token]);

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

    const subjectAssignments: any[] = data?.subjectAssignments || [];
    const currentAssignment =
        subjectAssignments.find((a) => a.id === selectedAssignmentId) ||
        subjectAssignments[0] ||
        null;

    // Filter students matching the current subject assignment (excluding opted-out students)
    const subjectStudents = useMemo(() => {
        if (!currentAssignment || !data?.students) return [];
        return (data.students as any[]).filter((st) => {
            if (st.classId !== currentAssignment.classId) return false;
            if (
                currentAssignment.classArmId &&
                st.classArmId !== currentAssignment.classArmId
            ) {
                return false;
            }
            const excluded = (st.subjectExclusions || []).some(
                (ex: any) => ex.subjectId === currentAssignment.subjectId
            );
            return !excluded;
        });
    }, [currentAssignment, data?.students]);

    // Sync score drafts whenever assignment/mode/snapshot changes
    useEffect(() => {
        if (!currentAssignment || !data) return;
        const next: Record<string, { caScore: string; examScore: string }> = {};
        for (const st of subjectStudents) {
            if (scoreMode === "TERMLY") {
                const existing = (data.scores || []).find(
                    (s: any) =>
                        s.studentId === st.id &&
                        s.subjectId === currentAssignment.subjectId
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

    // Class teacher students scoped to active ClassTeacher role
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

    const currentClassStudent =
        classStudents.find((s) => s.id === selectedStudentId) || classStudents[0] || null;

    useEffect(() => {
        if (!selectedStudentId && classStudents[0]?.id) {
            setSelectedStudentId(classStudents[0].id);
        }
    }, [classStudents, selectedStudentId]);

    // Hydrate Report Sheet Days Opened + Selected Student Report Data
    useEffect(() => {
        if (!activeCT || !data) return;
        const sessionRec = (data.reportSheetSessions || []).find(
            (rs: any) =>
                rs.classId === activeCT.classId &&
                (rs.classArmId || null) === (activeCT.classArmId || null)
        );
        setDaysOpenedDraft(String(sessionRec?.daysOpened ?? 60));
    }, [activeCT, data]);

    useEffect(() => {
        if (!currentClassStudent || !data) return;
        const existing = (data.studentReportData || []).find(
            (r: any) => r.studentId === currentClassStudent.id
        );
        setReportDraft({
            daysPresent: existing?.daysPresent ?? "",
            psyNeatness: existing?.psyNeatness ?? 3,
            psyPoliteness: existing?.psyPoliteness ?? 3,
            psyPunctuality: existing?.psyPunctuality ?? 3,
            psyCreativity: existing?.psyCreativity ?? 3,
            psySports: existing?.psySports ?? 3,
            psyHandwriting: existing?.psyHandwriting ?? 3,
            psyVerbalFluency: existing?.psyVerbalFluency ?? 3,
            affAttentiveness: existing?.affAttentiveness ?? 3,
            affHonesty: existing?.affHonesty ?? 3,
            affCooperation: existing?.affCooperation ?? 3,
            affPerseverance: existing?.affPerseverance ?? 3,
            clubs: Array.isArray(existing?.clubs) ? existing.clubs : [],
            prefectRoles: Array.isArray(existing?.prefectRoles) ? existing.prefectRoles : [],
            classPosition: existing?.classPosition ?? "",
            teacherComment: existing?.teacherComment ?? "",
        });
    }, [currentClassStudent, data]);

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
                for (const s of prev.scores || []) {
                    map.set(`${s.studentId}:${s.subjectId}`, s);
                }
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
                label: `Save ${currentAssignment.subject?.name} scores (${entries.length} students)`,
                payload: { subjectId, termId, sessionId, entries },
                token: session.token,
            });
            showToast(
                res.syncedImmediately
                    ? "Scores saved & synced to cloud."
                    : "Scores saved locally offline — queued for auto-sync."
            );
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
        const action = scoreMode === "MOCK" ? "MOCK_SUBMIT" : "SCORE_SUBMIT";
        const payload =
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
                };

        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: session.activeClassId,
            action,
            label: `Submit ${currentAssignment.subject?.name} sheet for Admin approval`,
            payload,
            token: session.token,
        });
        showToast(
            res.syncedImmediately
                ? "Score sheet submitted to Admin."
                : "Submission queued offline — will submit on reconnect."
        );
    };

    const handleSaveDaysOpened = async () => {
        if (!activeCT || !data?.selectedTermId || !data?.selectedSessionId) return;
        const daysOpened = Math.max(0, Number(daysOpenedDraft || 0));
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT.id,
            action: "REPORT_DAYS_OPENED",
            label: `Set days opened (${daysOpened}) for ${activeCT.class?.name}`,
            payload: {
                classId: activeCT.classId,
                classArmId: activeCT.classArmId ?? null,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                daysOpened,
            },
            token: session.token,
        });
        showToast(
            res.syncedImmediately
                ? "Class days opened saved."
                : "Days opened queued offline."
        );
    };

    const handleSaveStudentReport = async () => {
        if (!currentClassStudent || !data?.selectedTermId || !data?.selectedSessionId) return;
        const cleanData = {
            ...reportDraft,
            daysPresent:
                reportDraft.daysPresent === "" || reportDraft.daysPresent === null
                    ? null
                    : Number(reportDraft.daysPresent),
        };

        await persistUpdatedSnapshot((prev) => {
            const list = [...(prev.studentReportData || [])];
            const idx = list.findIndex((r) => r.studentId === currentClassStudent.id);
            const record = {
                studentId: currentClassStudent.id,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                ...cleanData,
            };
            if (idx >= 0) list[idx] = { ...list[idx], ...record };
            else list.push(record);
            return { ...prev, studentReportData: list };
        });

        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT?.id || session.activeClassId,
            action: "STUDENT_REPORT_DATA_UPSERT",
            label: `Save report sheet: ${currentClassStudent.firstName} ${currentClassStudent.lastName}`,
            payload: {
                studentId: currentClassStudent.id,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                data: cleanData,
            },
            token: session.token,
        });
        showToast(
            res.syncedImmediately
                ? "Student report sheet saved to server."
                : "Student report saved offline — queued for auto-sync."
        );
    };

    const handleAddCustomLookup = async (kind: "CLUB" | "PREFECT" | "CLASS_POSITION") => {
        const name = customLookupText.trim();
        if (!name) return;
        setCustomLookupText("");

        await persistUpdatedSnapshot((prev) => {
            const nextLookups = { ...(prev.lookups || {}) };
            const key =
                kind === "CLUB"
                    ? "clubs"
                    : kind === "PREFECT"
                        ? "prefectPositions"
                        : "classPositionTitles";
            nextLookups[key] = [
                ...(nextLookups[key] || []),
                { id: `local_${Date.now()}`, name, isDefault: false },
            ];
            return { ...prev, lookups: nextLookups };
        });

        await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT?.id || session.activeClassId,
            action: "CUSTOM_LOOKUP_ADD",
            label: `Add custom ${kind.toLowerCase()}: ${name}`,
            payload: { kind, name },
            token: session.token,
        });
        showToast(`Added "${name}".`);
    };

    const handleSubmitTermlyClassReports = async () => {
        if (!activeCT || !data?.selectedTermId || !data?.selectedSessionId) return;
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT.id,
            action: "TERMLY_REPORT_SUBMIT",
            label: `Submit Termly Reports: ${activeCT.class?.name} ${activeCT.classArm?.name || "(All Arms)"}`,
            payload: {
                classId: activeCT.classId,
                classArmId: activeCT.classArmId ?? null,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                action: "SUBMIT",
            },
            token: session.token,
        });
        showToast(
            res.syncedImmediately
                ? "Termly class report batch submitted to Admin."
                : "Termly report submission queued offline."
        );
    };

    const handleToggleExclusion = async (studentId: string, subjectId: string, excluded: boolean) => {
        await persistUpdatedSnapshot((prev) => ({
            ...prev,
            students: (prev.students || []).map((st: any) => {
                if (st.id !== studentId) return st;
                const current: any[] = st.subjectExclusions || [];
                const next = excluded
                    ? [...current.filter((x) => x.subjectId !== subjectId), { subjectId }]
                    : current.filter((x) => x.subjectId !== subjectId);
                return { ...st, subjectExclusions: next };
            }),
        }));

        await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT?.id || session.activeClassId,
            action: "SUBJECT_EXCLUSION_TOGGLE",
            label: `${excluded ? "Exclude" : "Enroll"} subject`,
            payload: { studentId, subjectId, excluded },
            token: session.token,
        });
    };

    const handleSaveBiodata = async () => {
        if (!biodataDraft) return;
        await persistUpdatedSnapshot((prev) => ({
            ...prev,
            students: (prev.students || []).map((st: any) =>
                st.id === biodataDraft.id ? { ...st, ...biodataDraft } : st
            ),
        }));
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: activeCT?.id || session.activeClassId,
            action: "STUDENT_BIODATA_UPDATE",
            label: `Update biodata: ${biodataDraft.firstName} ${biodataDraft.lastName}`,
            payload: {
                studentId: biodataDraft.id,
                firstName: biodataDraft.firstName,
                lastName: biodataDraft.lastName,
                middleName: biodataDraft.middleName,
                gender: biodataDraft.gender,
                parentName: biodataDraft.parentName,
                parentPhone: biodataDraft.parentPhone,
                parentEmail: biodataDraft.parentEmail,
                address: biodataDraft.address,
            },
            token: session.token,
        });
        setBiodataDraft(null);
        showToast(
            res.syncedImmediately ? "Student biodata updated." : "Biodata queued offline."
        );
    };

    // Broadsheet rows computed locally from cached + unsynced local snapshot scores
    const broadsheetRows = useMemo(() => {
        const scoresList: any[] = data?.scores || [];
        return classStudents
            .map((st) => {
                let sum = 0;
                let count = 0;
                const bySub: Record<string, number | null> = {};
                for (const sub of classSubjects) {
                    const rec = scoresList.find(
                        (s) => s.studentId === st.id && s.subjectId === sub.id
                    );
                    const total = rec?.totalScore ?? null;
                    bySub[sub.id] = total;
                    if (typeof total === "number") {
                        sum += total;
                        count += 1;
                    }
                }
                const avg = count > 0 ? Math.round((sum / count) * 10) / 10 : 0;
                return { student: st, bySub, total: sum, average: avg };
            })
            .sort((a, b) => b.total - a.total);
    }, [classStudents, classSubjects, data?.scores]);

    const isClassTeacher = Boolean(data?.teacher?.isClassTeacher && activeCT);

    const navItems: ShellNavItem[] = [
        { id: "overview", label: "Overview", icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: "scores", label: "Score Entry", icon: <FileSpreadsheet className="w-4 h-4" /> },
        { id: "enotes", label: "E-Notes", icon: <BookOpen className="w-4 h-4" /> },
        ...(isClassTeacher
            ? [
                { id: "class", label: "Class & Exclusions", icon: <Users className="w-4 h-4" /> },
                { id: "reports", label: "Report Builder", icon: <Award className="w-4 h-4" /> },
                {
                    id: "broadsheet",
                    label: "Broadsheet",
                    icon: <ClipboardCheck className="w-4 h-4" />,
                },
            ]
            : []),
        {
            id: "notices",
            label: "Notices",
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
            onSwitchActiveClass={onSwitchActiveClass}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div className="mb-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{toastMsg}</span>
                </div>
            )}

            {loading && !data ? (
                <div className="flex items-center justify-center py-20 gap-3 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Loading Teacher Workspace...</span>
                </div>
            ) : error && !data ? (
                <div className="rounded-2xl border border-rose-200 p-6 text-sm text-rose-700">
                    {error}
                </div>
            ) : (
                <div className="space-y-6">
                    {activeTab === "overview" && (
                        <div className="space-y-5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Assigned Subjects</p>
                                    <p className="text-2xl font-bold mt-1">
                                        {subjectAssignments.length}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Enrolled Students</p>
                                    <p className="text-2xl font-bold mt-1">
                                        {data?.students?.length ?? 0}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Active Class Role</p>
                                    <p className="text-sm font-bold mt-1 truncate">
                                        {activeCT
                                            ? `${activeCT.class?.name} ${activeCT.classArm?.name || "(All Arms)"
                                            }`
                                            : "Subject Teacher"}
                                    </p>
                                </div>
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                                    <p className="text-xs text-slate-500">Session / Term</p>
                                    <p className="text-sm font-bold mt-1 truncate">
                                        {data?.activeTerm?.name || "-"} • {data?.activeSession?.name || "-"}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab("scores")}
                                    className="p-4 rounded-2xl bg-indigo-600 text-white text-left space-y-1 hover:bg-indigo-500 transition"
                                >
                                    <FileSpreadsheet className="w-5 h-5" />
                                    <p className="text-sm font-bold pt-1">Offline Score Grid</p>
                                    <p className="text-xs text-indigo-100">
                                        Record CA & Exam scores offline; auto-syncs online.
                                    </p>
                                </button>

                                {isClassTeacher && (
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("reports")}
                                        className="p-4 rounded-2xl bg-emerald-600 text-white text-left space-y-1 hover:bg-emerald-500 transition"
                                    >
                                        <Award className="w-5 h-5" />
                                        <p className="text-sm font-bold pt-1">
                                            6-Stage Report Builder
                                        </p>
                                        <p className="text-xs text-emerald-100">
                                            Attendance, Psychomotor, Affective & Comments offline.
                                        </p>
                                    </button>
                                )}

                                <button
                                    type="button"
                                    onClick={() =>
                                        void openPortalHandoffUrl({
                                            path: "/teacher/cbt",
                                            token: session.token,
                                            activeClassId: session.activeClassId,
                                            title: "CBT Exam Manager",
                                        })
                                    }
                                    className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-left space-y-1 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                                >
                                    <div className="flex items-center justify-between">
                                        <GraduationCap className="w-5 h-5 text-blue-500" />
                                        <ExternalLink className="w-4 h-4 text-slate-400" />
                                    </div>
                                    <p className="text-sm font-bold pt-1">CBT Question Bank</p>
                                    <p className="text-xs text-slate-500">
                                        Open Web CBT & Practical creator in authenticated WebView.
                                    </p>
                                </button>
                            </div>
                        </div>
                    )}

                    {activeTab === "scores" && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <select
                                        value={currentAssignment?.id || ""}
                                        onChange={(e) => setSelectedAssignmentId(e.target.value)}
                                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold"
                                    >
                                        {subjectAssignments.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.subject?.name} — {a.class?.name}{" "}
                                                {a.classArm?.name || "(All Arms)"}
                                            </option>
                                        ))}
                                    </select>

                                    <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
                                        <button
                                            type="button"
                                            onClick={() => setScoreMode("TERMLY")}
                                            className={`px-3 py-2 font-semibold ${scoreMode === "TERMLY"
                                                ? "bg-indigo-600 text-white"
                                                : "bg-white dark:bg-slate-900"
                                                }`}
                                        >
                                            Termly CA + Exam
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setScoreMode("MOCK")}
                                            className={`px-3 py-2 font-semibold ${scoreMode === "MOCK"
                                                ? "bg-indigo-600 text-white"
                                                : "bg-white dark:bg-slate-900"
                                                }`}
                                        >
                                            Mock Exams
                                        </button>
                                    </div>

                                    {scoreMode === "MOCK" && (
                                        <select
                                            value={selectedMockId}
                                            onChange={(e) => setSelectedMockId(e.target.value)}
                                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs"
                                        >
                                            {(data?.mockExams || []).map((m: any) => (
                                                <option key={m.id} value={m.id}>
                                                    {m.name}
                                                </option>
                                            ))}
                                        </select>
                                    )}
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => void handleSaveAllScores()}
                                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                                    >
                                        <Save className="w-3.5 h-3.5" />
                                        Save All Scores
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleSubmitScoreSheet()}
                                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                                    >
                                        <Send className="w-3.5 h-3.5" />
                                        Submit Sheet
                                    </button>
                                </div>
                            </div>

                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                                        <tr>
                                            <th className="p-3">Student</th>
                                            <th className="p-3">Admission No</th>
                                            {scoreMode === "TERMLY" && <th className="p-3">CA Score</th>}
                                            <th className="p-3">Exam Score</th>
                                            <th className="p-3">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {subjectStudents.map((st) => {
                                            const d = scoreDrafts[st.id] || {
                                                caScore: "",
                                                examScore: "",
                                            };
                                            const total =
                                                (scoreMode === "TERMLY" ? Number(d.caScore || 0) : 0) +
                                                Number(d.examScore || 0);
                                            return (
                                                <tr key={st.id}>
                                                    <td className="p-3 font-semibold">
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
                                                                        [st.id]: {
                                                                            ...d,
                                                                            caScore: e.target.value,
                                                                        },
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
                                                                    [st.id]: {
                                                                        ...d,
                                                                        examScore: e.target.value,
                                                                    },
                                                                }))
                                                            }
                                                            className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                                        />
                                                    </td>
                                                    <td className="p-3 font-bold">{total}</td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === "enotes" && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-sm font-bold">E-Notes Library</h3>
                                <button
                                    type="button"
                                    onClick={() =>
                                        void openPortalHandoffUrl({
                                            path: "/teacher/enotes",
                                            token: session.token,
                                            title: "Upload E-Note",
                                        })
                                    }
                                    className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                                >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    Upload E-Note (WebView)
                                </button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {(data?.eNotes || []).map((note: any) => (
                                    <div
                                        key={note.id}
                                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-indigo-600">
                                                {note.subject?.name}
                                            </p>
                                            <p className="text-sm font-bold truncate">{note.title}</p>
                                            <p className="text-xs text-slate-500 truncate">
                                                {note.fileName}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setViewerFetchFn(() => () =>
                                                    portalFetchBlob(ENDPOINTS.ENOTE_DOWNLOAD(note.id), {
                                                        token: session.token,
                                                    })
                                                );
                                                setViewerDoc({
                                                    title: note.title,
                                                    filename: note.fileName,
                                                    mimeType: note.mimeType || "application/pdf",
                                                });
                                            }}
                                            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
                                        >
                                            Open
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {activeTab === "class" && isClassTeacher && (
                        <div className="space-y-4">
                            {biodataDraft && (
                                <div className="rounded-2xl border border-indigo-300 dark:border-indigo-800 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-3">
                                    <div className="flex items-center justify-between">
                                        <h4 className="text-sm font-bold">
                                            Edit Student Biodata — {biodataDraft.admissionNumber}
                                        </h4>
                                        <button
                                            type="button"
                                            onClick={() => setBiodataDraft(null)}
                                            className="text-xs text-slate-500"
                                        >
                                            Cancel
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                        <input
                                            value={biodataDraft.firstName || ""}
                                            onChange={(e) =>
                                                setBiodataDraft({
                                                    ...biodataDraft,
                                                    firstName: e.target.value,
                                                })
                                            }
                                            placeholder="First Name"
                                            className="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"
                                        />
                                        <input
                                            value={biodataDraft.lastName || ""}
                                            onChange={(e) =>
                                                setBiodataDraft({
                                                    ...biodataDraft,
                                                    lastName: e.target.value,
                                                })
                                            }
                                            placeholder="Last Name"
                                            className="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"
                                        />
                                        <input
                                            value={biodataDraft.parentPhone || ""}
                                            onChange={(e) =>
                                                setBiodataDraft({
                                                    ...biodataDraft,
                                                    parentPhone: e.target.value,
                                                })
                                            }
                                            placeholder="Parent Phone"
                                            className="px-3 py-2 rounded-xl border bg-white dark:bg-slate-900"
                                        />
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => void handleSaveBiodata()}
                                        className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                                    >
                                        Save Biodata
                                    </button>
                                </div>
                            )}

                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                                <table className="w-full text-xs text-left">
                                    <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                                        <tr>
                                            <th className="p-3">Student</th>
                                            <th className="p-3">Parent / Phone</th>
                                            <th className="p-3">Subject Exclusions (checked = enrolled)</th>
                                            <th className="p-3 text-right">Action</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {classStudents.map((st) => {
                                            const excludedSet = new Set(
                                                (st.subjectExclusions || []).map(
                                                    (e: any) => e.subjectId
                                                )
                                            );
                                            return (
                                                <tr key={st.id}>
                                                    <td className="p-3">
                                                        <p className="font-bold">
                                                            {st.lastName}, {st.firstName}
                                                        </p>
                                                        <p className="font-mono text-[11px] text-slate-500">
                                                            {st.admissionNumber}
                                                        </p>
                                                    </td>
                                                    <td className="p-3">
                                                        <p>{st.parentName}</p>
                                                        <p className="text-slate-500">
                                                            {st.parentPhone}
                                                        </p>
                                                    </td>
                                                    <td className="p-3">
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {classSubjects.map((sub: any) => {
                                                                const enrolled = !excludedSet.has(
                                                                    sub.id
                                                                );
                                                                return (
                                                                    <button
                                                                        key={sub.id}
                                                                        type="button"
                                                                        onClick={() =>
                                                                            void handleToggleExclusion(
                                                                                st.id,
                                                                                sub.id,
                                                                                enrolled
                                                                            )
                                                                        }
                                                                        className={`px-2 py-0.5 rounded-lg border text-[11px] ${enrolled
                                                                            ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                                                            : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 line-through"
                                                                            }`}
                                                                    >
                                                                        {sub.name}
                                                                    </button>
                                                                );
                                                            })}
                                                        </div>
                                                    </td>
                                                    <td className="p-3 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => setBiodataDraft({ ...st })}
                                                            className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold"
                                                        >
                                                            Edit
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {activeTab === "reports" && isClassTeacher && (
                        <div className="space-y-4">
                            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-3">
                                    <label className="flex items-center gap-2 text-xs">
                                        <span className="font-semibold">Days School Opened:</span>
                                        <input
                                            type="number"
                                            value={daysOpenedDraft}
                                            onChange={(e) => setDaysOpenedDraft(e.target.value)}
                                            className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                        />
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => void handleSaveDaysOpened()}
                                        className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold"
                                    >
                                        Save Days
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => void handleSubmitTermlyClassReports()}
                                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    Submit Class Reports to Admin
                                </button>
                            </div>

                            {currentClassStudent && (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
                                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                                        <div>
                                            <select
                                                value={currentClassStudent.id}
                                                onChange={(e) =>
                                                    setSelectedStudentId(e.target.value)
                                                }
                                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-bold"
                                            >
                                                {classStudents.map((st, idx) => (
                                                    <option key={st.id} value={st.id}>
                                                        {idx + 1}/{classStudents.length} —{" "}
                                                        {st.lastName}, {st.firstName} (
                                                        {st.admissionNumber})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const i = classStudents.findIndex(
                                                        (s) => s.id === currentClassStudent.id
                                                    );
                                                    if (i > 0)
                                                        setSelectedStudentId(classStudents[i - 1].id);
                                                }}
                                                className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                                            >
                                                ← Prev
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const i = classStudents.findIndex(
                                                        (s) => s.id === currentClassStudent.id
                                                    );
                                                    if (i < classStudents.length - 1)
                                                        setSelectedStudentId(classStudents[i + 1].id);
                                                }}
                                                className="px-3 py-1.5 rounded-lg border text-xs font-semibold"
                                            >
                                                Next →
                                            </button>
                                        </div>
                                    </div>

                                    {/* 6 Stage Switcher */}
                                    <div className="flex flex-wrap gap-1.5">
                                        {(
                                            [
                                                [1, "1. Attendance"],
                                                [2, "2. Psychomotor"],
                                                [3, "3. Affective"],
                                                [4, "4. Clubs"],
                                                [5, "5. Positions"],
                                                [6, "6. Comment"],
                                            ] as const
                                        ).map(([num, label]) => (
                                            <button
                                                key={num}
                                                type="button"
                                                onClick={() => setReportStage(num)}
                                                className={`px-3 py-1.5 rounded-xl text-xs font-bold ${reportStage === num
                                                    ? "bg-indigo-600 text-white"
                                                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                                    }`}
                                            >
                                                {label}
                                            </button>
                                        ))}
                                    </div>

                                    {reportStage === 1 && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                            <label className="space-y-1 block">
                                                <span className="font-semibold">Days Present</span>
                                                <input
                                                    type="number"
                                                    value={reportDraft.daysPresent ?? ""}
                                                    onChange={(e) =>
                                                        setReportDraft({
                                                            ...reportDraft,
                                                            daysPresent: e.target.value,
                                                        })
                                                    }
                                                    className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                                />
                                            </label>
                                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
                                                <span>Computed Days Absent:</span>
                                                <strong className="text-base">
                                                    {Math.max(
                                                        0,
                                                        Number(daysOpenedDraft || 0) -
                                                        Number(reportDraft.daysPresent || 0)
                                                    )}
                                                </strong>
                                            </div>
                                        </div>
                                    )}

                                    {reportStage === 2 && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                            {(
                                                [
                                                    ["psyNeatness", "Neatness"],
                                                    ["psyPoliteness", "Politeness"],
                                                    ["psyPunctuality", "Punctuality"],
                                                    ["psyCreativity", "Creativity"],
                                                    ["psySports", "Sports & Games"],
                                                    ["psyHandwriting", "Handwriting"],
                                                    ["psyVerbalFluency", "Verbal Fluency"],
                                                ] as const
                                            ).map(([key, label]) => (
                                                <label
                                                    key={key}
                                                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800"
                                                >
                                                    <span className="font-semibold">{label}</span>
                                                    <select
                                                        value={reportDraft[key] ?? 3}
                                                        onChange={(e) =>
                                                            setReportDraft({
                                                                ...reportDraft,
                                                                [key]: Number(e.target.value),
                                                            })
                                                        }
                                                        className="px-2 py-1 rounded-lg border bg-white dark:bg-slate-950"
                                                    >
                                                        {[5, 4, 3, 2, 1].map((n) => (
                                                            <option key={n} value={n}>
                                                                {RATING_LABELS[n]}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>
                                            ))}
                                        </div>
                                    )}

                                    {reportStage === 3 && (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                                            {(
                                                [
                                                    ["affAttentiveness", "Attentiveness"],
                                                    ["affHonesty", "Honesty"],
                                                    ["affCooperation", "Cooperation"],
                                                    ["affPerseverance", "Perseverance"],
                                                ] as const
                                            ).map(([key, label]) => (
                                                <label
                                                    key={key}
                                                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800"
                                                >
                                                    <span className="font-semibold">{label}</span>
                                                    <select
                                                        value={reportDraft[key] ?? 3}
                                                        onChange={(e) =>
                                                            setReportDraft({
                                                                ...reportDraft,
                                                                [key]: Number(e.target.value),
                                                            })
                                                        }
                                                        className="px-2 py-1 rounded-lg border bg-white dark:bg-slate-950"
                                                    >
                                                        {[5, 4, 3, 2, 1].map((n) => (
                                                            <option key={n} value={n}>
                                                                {RATING_LABELS[n]}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>
                                            ))}
                                        </div>
                                    )}

                                    {reportStage === 4 && (
                                        <div className="space-y-3 text-xs">
                                            <div className="flex flex-wrap gap-2">
                                                {(data?.lookups?.clubs || []).map((club: any) => {
                                                    const selected = (
                                                        reportDraft.clubs || []
                                                    ).includes(club.name);
                                                    return (
                                                        <button
                                                            key={club.id}
                                                            type="button"
                                                            onClick={() => {
                                                                const cur: string[] =
                                                                    reportDraft.clubs || [];
                                                                setReportDraft({
                                                                    ...reportDraft,
                                                                    clubs: selected
                                                                        ? cur.filter(
                                                                            (c) => c !== club.name
                                                                        )
                                                                        : [...cur, club.name],
                                                                });
                                                            }}
                                                            className={`px-3 py-1.5 rounded-xl border font-semibold ${selected
                                                                ? "bg-indigo-600 text-white border-indigo-600"
                                                                : "bg-slate-50 dark:bg-slate-950"
                                                                }`}
                                                        >
                                                            {club.name}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <div className="flex gap-2">
                                                <input
                                                    value={customLookupText}
                                                    onChange={(e) =>
                                                        setCustomLookupText(e.target.value)
                                                    }
                                                    placeholder="Add custom club..."
                                                    className="px-3 py-1.5 rounded-xl border bg-slate-50 dark:bg-slate-950 flex-1"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => void handleAddCustomLookup("CLUB")}
                                                    className="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-semibold inline-flex items-center gap-1"
                                                >
                                                    <Plus className="w-3.5 h-3.5" /> Add
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {reportStage === 5 && (
                                        <div className="space-y-4 text-xs">
                                            <div>
                                                <p className="font-semibold mb-2">Prefect Roles</p>
                                                <div className="flex flex-wrap gap-2">
                                                    {(
                                                        data?.lookups?.prefectPositions || []
                                                    ).map((pos: any) => {
                                                        const selected = (
                                                            reportDraft.prefectRoles || []
                                                        ).includes(pos.name);
                                                        return (
                                                            <button
                                                                key={pos.id}
                                                                type="button"
                                                                onClick={() => {
                                                                    const cur: string[] =
                                                                        reportDraft.prefectRoles ||
                                                                        [];
                                                                    setReportDraft({
                                                                        ...reportDraft,
                                                                        prefectRoles: selected
                                                                            ? cur.filter(
                                                                                (p) =>
                                                                                    p !== pos.name
                                                                            )
                                                                            : [...cur, pos.name],
                                                                    });
                                                                }}
                                                                className={`px-3 py-1.5 rounded-xl border font-semibold ${selected
                                                                    ? "bg-indigo-600 text-white border-indigo-600"
                                                                    : "bg-slate-50 dark:bg-slate-950"
                                                                    }`}
                                                            >
                                                                {pos.name}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>

                                            <label className="block space-y-1">
                                                <span className="font-semibold">
                                                    Class Position / Leadership Title
                                                </span>
                                                <select
                                                    value={reportDraft.classPosition || ""}
                                                    onChange={(e) =>
                                                        setReportDraft({
                                                            ...reportDraft,
                                                            classPosition: e.target.value,
                                                        })
                                                    }
                                                    className="w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-950"
                                                >
                                                    <option value="">None</option>
                                                    {(
                                                        data?.lookups?.classPositionTitles || []
                                                    ).map((t: any) => (
                                                        <option key={t.id} value={t.name}>
                                                            {t.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        </div>
                                    )}

                                    {reportStage === 6 && (
                                        <div className="space-y-3 text-xs">
                                            <textarea
                                                rows={4}
                                                value={reportDraft.teacherComment || ""}
                                                onChange={(e) =>
                                                    setReportDraft({
                                                        ...reportDraft,
                                                        teacherComment: e.target.value,
                                                    })
                                                }
                                                placeholder="Enter Class Teacher remark for this student..."
                                                className="w-full p-3 rounded-xl border bg-slate-50 dark:bg-slate-950 text-sm"
                                            />
                                        </div>
                                    )}

                                    <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        <button
                                            type="button"
                                            onClick={() => void handleSaveStudentReport()}
                                            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-2"
                                        >
                                            <Save className="w-4 h-4" />
                                            Save Student Report Sheet
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === "broadsheet" && isClassTeacher && (
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
                            <table className="w-full text-xs text-left">
                                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 uppercase">
                                    <tr>
                                        <th className="p-3">Rank</th>
                                        <th className="p-3">Student</th>
                                        {classSubjects.map((sub: any) => (
                                            <th key={sub.id} className="p-3">
                                                {sub.name}
                                            </th>
                                        ))}
                                        <th className="p-3">Total</th>
                                        <th className="p-3">Avg</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {broadsheetRows.map((row, idx) => (
                                        <tr key={row.student.id}>
                                            <td className="p-3 font-bold">#{idx + 1}</td>
                                            <td className="p-3 font-semibold whitespace-nowrap">
                                                {row.student.lastName}, {row.student.firstName}
                                            </td>
                                            {classSubjects.map((sub: any) => (
                                                <td key={sub.id} className="p-3">
                                                    {row.bySub[sub.id] ?? "-"}
                                                </td>
                                            ))}
                                            <td className="p-3 font-bold">{row.total}</td>
                                            <td className="p-3 font-bold">{row.average}%</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {activeTab === "notices" && (
                        <div className="space-y-3">
                            {(data?.announcements || []).map((a: any) => (
                                <div
                                    key={a.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1.5"
                                >
                                    <div className="flex justify-between">
                                        <h4 className="text-sm font-bold">{a.title}</h4>
                                        <span className="text-[11px] text-slate-400">
                                            {new Date(a.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <p className="text-xs text-slate-600 dark:text-slate-300">
                                        {a.body}
                                    </p>
                                </div>
                            ))}
                        </div>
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
