import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    Bell,
    BookOpen,
    Download,
    GraduationCap,
    LayoutDashboard,
    Loader2,
    Save,
    Search,
    Send,
    Upload,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { buildCsvBlob, parseCsvText, prepareBlobDownload } from "../../lib/csvExport";
import { ENDPOINTS } from "../../lib/config";
import { uniportSyncEngine } from "../../lib/offlineSync";
import { clampScoreValue, parseTeacherScoreCsv } from "../../lib/parityHelpers";
import { persistPortalSnapshot, portalFetch, portalFetchWithVault } from "../../lib/portalApi";
import { subscribeVaultKey } from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { InAppDocumentViewer, type DocumentViewerItem } from "../InAppDocumentViewer";
import { UnifiedShellLayout, type ShellNavItem } from "../UnifiedShellLayout";
import { WorkspaceErrorState } from "../WorkspaceErrorState";
import { InAppAssessmentHub } from "../shared/InAppAssessmentHub";
import { InAppCurriculumHub } from "../shared/InAppCurriculumHub";
import { InAppENotesManager } from "../shared/InAppENotesManager";
import { InAppLessonNoteStudio } from "../shared/InAppLessonNoteStudio";
import { InAppNotificationCenter } from "../shared/InAppNotificationCenter";
import { PortalHeroHeader } from "../shared/PortalHeroHeader";
import { SectionSkeleton } from "../shared/SectionSkeleton";
import { KeepAlivePanel, useVisitedTabs } from "../shared/VisitedTabsKeepAlive";
import { subscribeUniPortNotifications } from "../../lib/uniportNotificationService";
import { ClassTeacherWorkspace } from "./ClassTeacherWorkspace";

interface TeacherDashboardProps {
    session: PortalSessionState;
    isOnline: boolean;
    onSwitchActiveClass: (classTeacherId: string) => void;
    onSchoolBrandingUpdated?: (school: any) => void;
    onSwitchAccount: () => void;
    onSignOut: () => void;
}

export function TeacherDashboard({
    session,
    isOnline,
    onSwitchActiveClass,
    onSchoolBrandingUpdated,
    onSwitchAccount,
    onSignOut,
}: TeacherDashboardProps) {
    const [activeTab, setActiveTab] = useState("overview");
    const [data, setData] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toastMsg, setToastMsg] = useState<string | null>(null);
    const [notifUnread, setNotifUnread] = useState<number>(0);

    useEffect(() => {
        return subscribeUniPortNotifications((snap) => {
            if (snap.lastSyncedAt !== null) {
                setNotifUnread(snap.unreadCount);
            }
        });
    }, []);

    // Subject Teacher score entry state
    const [selectedAssignmentId, setSelectedAssignmentId] = useState("");
    const [scoreMode, setScoreMode] = useState<"TERMLY" | "MOCK">("TERMLY");
    const [selectedMockId, setSelectedMockId] = useState("");
    const [scoreSearch, setScoreSearch] = useState("");
    const [savingStudentId, setSavingStudentId] = useState<string | null>(null);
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
            void persistPortalSnapshot(scope, "bootstrap", next);
            return next;
        });
    };

    const brandingCbRef = useRef(onSchoolBrandingUpdated);
    brandingCbRef.current = onSchoolBrandingUpdated;

    const loadBootstrap = useCallback(
        async (forceFresh = false) => {
            if (!data) setLoading(true);
            setError(null);
            try {
                if (forceFresh && (typeof navigator === "undefined" || navigator.onLine !== false)) {
                    const fresh = await portalFetch<any>(ENDPOINTS.TEACHER_BOOTSTRAP(), {
                        token: session.token,
                        activeClassId: session.activeClassId || undefined,
                    });
                    setData(fresh);
                    await persistPortalSnapshot(scope, "bootstrap", fresh);
                    if (fresh?.school && brandingCbRef.current) {
                        brandingCbRef.current(fresh.school);
                    }
                    setSelectedAssignmentId(
                        (prev) => prev || fresh?.subjectAssignments?.[0]?.id || ""
                    );
                    setSelectedMockId((prev) => prev || fresh?.mockExams?.[0]?.id || "");
                } else {
                    const res = await portalFetchWithVault<any>(
                        scope,
                        "bootstrap",
                        ENDPOINTS.TEACHER_BOOTSTRAP(),
                        {
                            token: session.token,
                            activeClassId: session.activeClassId || undefined,
                        },
                        (fresh) => {
                            setData(fresh);
                            if (fresh?.school && brandingCbRef.current) {
                                brandingCbRef.current(fresh.school);
                            }
                        }
                    );
                    setData(res.data);
                    if (res.data?.school && brandingCbRef.current) {
                        brandingCbRef.current(res.data.school);
                    }
                    setSelectedAssignmentId(
                        (prev) => prev || res.data?.subjectAssignments?.[0]?.id || ""
                    );
                    setSelectedMockId((prev) => prev || res.data?.mockExams?.[0]?.id || "");
                }
            } catch (err: any) {
                setError(err?.message || "Failed to load teacher workspace");
            } finally {
                setLoading(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [scope, session.activeClassId, session.token]
    );

    useEffect(() => {
        void loadBootstrap();
    }, [loadBootstrap]);

    useEffect(() => {
        return subscribeVaultKey<any>(scope, "bootstrap", (entry) => {
            if (entry?.data) {
                setData(entry.data);
                if (entry.data?.school && brandingCbRef.current) {
                    brandingCbRef.current(entry.data.school);
                }
            }
        });
    }, [scope]);

    const classTeacherTabs = useMemo(
        () => new Set(["overview", "class_students", "class_subjects", "class_scores", "broadsheet", "reports"]),
        []
    );
    const keepAliveKey = classTeacherTabs.has(activeTab) ? "class_teacher_workspace" : activeTab;
    const { visitedIds } = useVisitedTabs(keepAliveKey, scope);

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
        const mockEntries = subjectStudents.map((st) => ({
            studentId: st.id,
            examScore: Number(scoreDrafts[st.id]?.examScore || 0),
        }));

        await persistUpdatedSnapshot((prev) => {
            const others = (prev.mockScores || []).filter(
                (m: any) => !(m.subjectId === subjectId && m.mockId === selectedMockId)
            );
            const nextRows = mockEntries.map((e) => ({
                studentId: e.studentId,
                subjectId,
                mockId: selectedMockId,
                examScore: e.examScore,
                totalScore: e.examScore,
            }));
            return { ...prev, mockScores: [...others, ...nextRows] };
        });

        let syncedCount = 0;
        for (const st of subjectStudents) {
            const val = Number(scoreDrafts[st.id]?.examScore || 0);
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: session.activeCampusId,
                activeClassId: session.activeClassId,
                action: "MOCK_SCORE_SAVE",
                label: `Mock score: ${st.firstName} ${st.lastName}`,
                payload: { studentId: st.id, subjectId, mockId: selectedMockId, examScore: val },
                token: session.token,
            });
            if (res.syncedImmediately) syncedCount += 1;
        }
        showToast(
            syncedCount === subjectStudents.length
                ? "Mock scores saved & synced."
                : "Mock scores saved offline & queued cleanly."
        );
    };

    const handleSubmitScoreSheet = async () => {
        if (!currentAssignment || !data?.selectedTermId || !data?.selectedSessionId) return;
        const isMock = scoreMode === "MOCK";
        await persistUpdatedSnapshot((prev) => {
            if (isMock) {
                const list: any[] = prev.mockSubmissions || [];
                const idx = list.findIndex(
                    (s: any) =>
                        s.subjectId === currentAssignment.subjectId &&
                        s.classId === currentAssignment.classId &&
                        (s.classArmId || null) === (currentAssignment.classArmId || null) &&
                        s.mockId === selectedMockId
                );
                const nextItem = {
                    ...(idx >= 0 ? list[idx] : {}),
                    subjectId: currentAssignment.subjectId,
                    classId: currentAssignment.classId,
                    classArmId: currentAssignment.classArmId || null,
                    mockId: selectedMockId,
                    termId: data.selectedTermId,
                    sessionId: data.selectedSessionId,
                    status: "PENDING",
                    submittedAt: new Date().toISOString(),
                };
                const updated = idx >= 0 ? list.map((x, i) => (i === idx ? nextItem : x)) : [...list, nextItem];
                return { ...prev, mockSubmissions: updated };
            }
            const list: any[] = prev.scoreSubmissions || [];
            const idx = list.findIndex(
                (s: any) =>
                    s.subjectId === currentAssignment.subjectId &&
                    s.classId === currentAssignment.classId &&
                    (s.classArmId || null) === (currentAssignment.classArmId || null)
            );
            const nextItem = {
                ...(idx >= 0 ? list[idx] : {}),
                subjectId: currentAssignment.subjectId,
                classId: currentAssignment.classId,
                classArmId: currentAssignment.classArmId || null,
                termId: data.selectedTermId,
                sessionId: data.selectedSessionId,
                status: "PENDING",
                submittedAt: new Date().toISOString(),
            };
            const updated = idx >= 0 ? list.map((x, i) => (i === idx ? nextItem : x)) : [...list, nextItem];
            return { ...prev, scoreSubmissions: updated };
        });

        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: session.activeCampusId,
            activeClassId: session.activeClassId,
            action: isMock ? "MOCK_SUBMIT" : "SCORE_SUBMIT",
            label: `Submit ${currentAssignment.subject?.name} sheet`,
            payload:
                isMock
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
        showToast(res.syncedImmediately ? "Score sheet submitted for Admin approval." : "Submission saved offline & queued.");
    };

    const filteredSubjectStudents = useMemo(() => {
        const q = scoreSearch.trim().toLowerCase();
        if (!q) return subjectStudents;
        return subjectStudents.filter(
            (st) =>
                `${st.lastName} ${st.firstName} ${st.middleName || ""}`.toLowerCase().includes(q) ||
                String(st.admissionNumber || "").toLowerCase().includes(q)
        );
    }, [scoreSearch, subjectStudents]);

    const handleSingleStudentScoreSave = async (st: any) => {
        if (!currentAssignment || !data?.selectedTermId || !data?.selectedSessionId) return;
        const subjectId = currentAssignment.subjectId;
        const termId = data.selectedTermId;
        const sessionId = data.selectedSessionId;
        const d = scoreDrafts[st.id] || { caScore: "", examScore: "" };
        setSavingStudentId(st.id);
        try {
            if (scoreMode === "TERMLY") {
                const caVal = d.caScore === "" ? null : Number(d.caScore);
                const examVal = d.examScore === "" ? null : Number(d.examScore);
                const total = caVal === null && examVal === null ? null : (caVal ?? 0) + (examVal ?? 0);
                await persistUpdatedSnapshot((prev) => {
                    const others = (prev.scores || []).filter(
                        (s: any) => !(s.studentId === st.id && s.subjectId === subjectId)
                    );
                    return {
                        ...prev,
                        scores: [
                            ...others,
                            {
                                studentId: st.id,
                                subjectId,
                                termId,
                                sessionId,
                                caScore: caVal,
                                examScore: examVal,
                                totalScore: total,
                            },
                        ],
                    };
                });

                const res = await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: session.activeCampusId,
                    activeClassId: session.activeClassId,
                    action: "SCORE_BULK_SAVE",
                    label: `Save ${st.firstName} ${st.lastName} score`,
                    payload: {
                        subjectId,
                        termId,
                        sessionId,
                        entries: [{ studentId: st.id, caScore: caVal, examScore: examVal }],
                    },
                    token: session.token,
                });
                showToast(
                    res.syncedImmediately
                        ? `Saved score for ${st.firstName} ${st.lastName}.`
                        : `Saved & queued score offline for ${st.firstName}.`
                );
            } else if (selectedMockId) {
                const val = Number(d.examScore || 0);
                await persistUpdatedSnapshot((prev) => {
                    const others = (prev.mockScores || []).filter(
                        (m: any) =>
                            !(
                                m.studentId === st.id &&
                                m.subjectId === subjectId &&
                                m.mockId === selectedMockId
                            )
                    );
                    return {
                        ...prev,
                        mockScores: [
                            ...others,
                            {
                                studentId: st.id,
                                subjectId,
                                mockId: selectedMockId,
                                examScore: val,
                                totalScore: val,
                            },
                        ],
                    };
                });

                const res = await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: session.activeCampusId,
                    activeClassId: session.activeClassId,
                    action: "MOCK_SCORE_SAVE",
                    label: `Mock score: ${st.firstName} ${st.lastName}`,
                    payload: { studentId: st.id, subjectId, mockId: selectedMockId, examScore: val },
                    token: session.token,
                });
                showToast(
                    res.syncedImmediately
                        ? `Saved mock score for ${st.firstName} ${st.lastName}.`
                        : `Saved & queued mock score offline.`
                );
            }
        } finally {
            setSavingStudentId(null);
        }
    };

    const handleDownloadScoreTemplate = () => {
        if (!currentAssignment) return;
        const headers =
            scoreMode === "MOCK"
                ? ["Admission Number", "Last Name", "First Name", "Exam Score (100)"]
                : ["Admission Number", "Last Name", "First Name", "CA Score (40)", "Exam Score (60)"];
        const rows = subjectStudents.map((st) => {
            const d = scoreDrafts[st.id] || { caScore: "", examScore: "" };
            return scoreMode === "MOCK"
                ? [st.admissionNumber, st.lastName, st.firstName, d.examScore]
                : [st.admissionNumber, st.lastName, st.firstName, d.caScore, d.examScore];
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
        const parsedRows = parseTeacherScoreCsv(rows, scoreMode);
        if (parsedRows.length === 0) {
            showToast("CSV appears empty or missing valid student rows.");
            return;
        }
        const applyImportedLocally = async () => {
            const byAdm = new Map<string, any>();
            for (const st of subjectStudents) {
                const adm = String(st.admissionNumber || "").trim().toLowerCase();
                if (adm) byAdm.set(adm, st);
            }
            let imported = 0;
            let unmatched = 0;
            const nextDrafts: Record<string, { caScore: string; examScore: string }> = {
                ...scoreDrafts,
            };
            const matchedEntries: Array<{ studentId: string; caScore: number | null; examScore: number | null }> = [];
            for (const r of parsedRows) {
                const st = byAdm.get(String(r.admissionNumber || "").trim().toLowerCase());
                if (!st) {
                    unmatched += 1;
                    continue;
                }
                imported += 1;
                if (scoreMode === "MOCK") {
                    const exam = r.examScore === "" || r.examScore == null ? null : Number(r.examScore);
                    nextDrafts[st.id] = { caScore: "", examScore: exam === null ? "" : String(exam) };
                    matchedEntries.push({ studentId: st.id, caScore: null, examScore: exam });
                } else {
                    const ca = r.caScore === "" || r.caScore == null ? null : Number(r.caScore);
                    const exam = r.examScore === "" || r.examScore == null ? null : Number(r.examScore);
                    nextDrafts[st.id] = {
                        caScore: ca === null ? "" : String(ca),
                        examScore: exam === null ? "" : String(exam),
                    };
                    matchedEntries.push({ studentId: st.id, caScore: ca, examScore: exam });
                }
            }
            setScoreDrafts(nextDrafts);
            if (matchedEntries.length === 0) {
                showToast(`No matching students found in CSV (${unmatched} unmatched).`);
                return;
            }
            const subjectId = currentAssignment.subjectId;
            const termId = data.selectedTermId;
            const sessionId = data.selectedSessionId;
            if (scoreMode === "TERMLY") {
                await persistUpdatedSnapshot((prev) => {
                    const map = new Map<string, any>();
                    for (const s of prev.scores || []) map.set(`${s.studentId}:${s.subjectId}`, s);
                    for (const e of matchedEntries) {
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
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: session.activeCampusId,
                    activeClassId: session.activeClassId,
                    action: "SCORE_BULK_SAVE",
                    label: `CSV import ${currentAssignment.subject?.name} (${imported})`,
                    payload: { subjectId, termId, sessionId, entries: matchedEntries },
                    token: session.token,
                });
            } else if (selectedMockId) {
                await persistUpdatedSnapshot((prev) => {
                    const map = new Map<string, any>();
                    for (const m of prev.mockScores || []) {
                        map.set(`${m.studentId}:${m.subjectId}:${m.mockId}`, m);
                    }
                    for (const e of matchedEntries) {
                        const val = Number(e.examScore ?? 0);
                        map.set(`${e.studentId}:${subjectId}:${selectedMockId}`, {
                            studentId: e.studentId,
                            subjectId,
                            mockId: selectedMockId,
                            examScore: val,
                            totalScore: val,
                        });
                    }
                    return { ...prev, mockScores: Array.from(map.values()) };
                });
                for (const e of matchedEntries) {
                    await uniportSyncEngine.enqueueAndMaybeSync({
                        userId: session.user.id,
                        role: session.user.role,
                        campusId: session.activeCampusId,
                        activeClassId: session.activeClassId,
                        action: "MOCK_SCORE_SAVE",
                        label: `CSV mock import (${imported})`,
                        payload: {
                            studentId: e.studentId,
                            subjectId,
                            mockId: selectedMockId,
                            examScore: Number(e.examScore ?? 0),
                        },
                        token: session.token,
                    });
                }
            }
            showToast(
                `Imported ${imported} scores offline (${unmatched} unmatched) — queued for sync.`
            );
        };

        if (!isOnline || (typeof navigator !== "undefined" && navigator.onLine === false)) {
            await applyImportedLocally();
            return;
        }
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
            void loadBootstrap(true);
        } catch (err: any) {
            if (typeof navigator !== "undefined" && navigator.onLine === false) {
                await applyImportedLocally();
            } else {
                showToast(err?.message || "CSV score import failed.");
            }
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

    // Identical menu grouping and labels to Web Portal (`apps/web/components/sidebar.tsx`)
    const navItems: ShellNavItem[] = isClassTeacher
        ? [
            { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
            {
                id: "class_room",
                label: "Class Room",
                icon: <GraduationCap className="w-4 h-4" />,
                children: [
                    { id: "class_students", label: "Students", badge: classStudents.length },
                    { id: "class_subjects", label: "Subjects" },
                    { id: "class_scores", label: "Class Scores" },
                    { id: "reports", label: "Report Sheets" },
                ],
            },
            {
                id: "subject_teaching",
                label: "Subject Teaching",
                icon: <BookOpen className="w-4 h-4" />,
                children: [
                    {
                        id: "my_classes",
                        label: "My Classes",
                        badge: subjectAssignments.length || undefined,
                    },
                    { id: "scores", label: "Upload Scores" },
                    { id: "cbt", label: "Assessment Hub" },
                    { id: "curriculum", label: "Curriculum & Schemes" },
                    { id: "lesson_notes", label: "Lesson Note Studio" },
                    { id: "enotes", label: "E-Notes" },
                ],
            },
            {
                id: "notifications",
                label: "Notifications",
                icon: <Bell className="w-4 h-4" />,
                badge: notifUnread || undefined,
            },
        ]
        : [
            { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
            {
                id: "teaching_hub",
                label: "Teaching Hub",
                icon: <BookOpen className="w-4 h-4" />,
                children: [
                    {
                        id: "my_classes",
                        label: "My Classes",
                        badge: subjectAssignments.length || undefined,
                    },
                    { id: "scores", label: "Upload Scores" },
                    { id: "cbt", label: "Assessment Hub" },
                    { id: "curriculum", label: "Curriculum & Schemes" },
                    { id: "lesson_notes", label: "Lesson Note Studio" },
                    { id: "enotes", label: "E-Notes" },
                ],
            },
            {
                id: "notifications",
                label: "Notifications",
                icon: <Bell className="w-4 h-4" />,
                badge: notifUnread || undefined,
            },
        ];

    return (
        <UnifiedShellLayout
            session={session}
            isOnline={isOnline}
            navItems={navItems}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            unreadNotificationsCount={notifUnread || data?.announcements?.length || 0}
            onOpenNotifications={() => setActiveTab("notifications")}
            onSwitchAccount={onSwitchAccount}
            onSignOut={onSignOut}
        >
            {toastMsg && (
                <div
                    role="status"
                    className={`fixed top-4 right-4 z-[140] max-w-md rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-xl ${/fail|error|invalid|cannot|not assigned|required|already exists|warning|denied/i.test(
                        toastMsg
                    )
                            ? "bg-rose-50 dark:bg-rose-950/90 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200"
                            : "bg-emerald-50 dark:bg-emerald-950/90 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200"
                        }`}
                >
                    {toastMsg}
                </div>
            )}

            {loading && !data ? (
                <SectionSkeleton variant="overview" label="Loading Teacher Workspace" />
            ) : error && !data ? (
                <WorkspaceErrorState
                    message={error}
                    onRetry={() => void loadBootstrap()}
                    onSwitchAccount={onSwitchAccount}
                />
            ) : (
                <div className="space-y-6">
                    {isClassTeacher && (
                        <KeepAlivePanel
                            id="class_teacher_workspace"
                            activeTab={keepAliveKey}
                            visitedIds={visitedIds}
                        >
                            <ClassTeacherWorkspace
                                section={
                                    classTeacherTabs.has(activeTab)
                                        ? (activeTab as any)
                                        : "overview"
                                }
                                session={session}
                                data={data}
                                activeCT={activeCT}
                                classStudents={classStudents}
                                classSubjects={classSubjects}
                                onSwitchActiveClass={onSwitchActiveClass}
                                onNavigate={setActiveTab}
                                onPersistSnapshot={persistUpdatedSnapshot}
                                onReloadBootstrap={() => loadBootstrap(true)}
                                onOpenDocument={(doc, fn) => {
                                    setViewerFetchFn(() => fn);
                                    setViewerDoc(doc);
                                }}
                                onToast={showToast}
                            />
                        </KeepAlivePanel>
                    )}

                    {!isClassTeacher && (
                        <KeepAlivePanel id="overview" activeTab={keepAliveKey} visitedIds={visitedIds}>
                            {(() => {
                        const myTeacherId = data?.teacher?.id;
                        const mySubmissions = (data?.scoreSubmissions || []).filter(
                            (s: any) => !myTeacherId || s.teacherId === myTeacherId
                        );
                        const pendingCount = mySubmissions.filter(
                            (s: any) => s.status === "PENDING"
                        ).length;
                        const approvedCount = mySubmissions.filter(
                            (s: any) => s.status === "APPROVED"
                        ).length;

                        const uniqueSubjects = Array.from(
                            new Set(
                                subjectAssignments
                                    .map((a) => a.subject?.name)
                                    .filter(Boolean) as string[]
                            )
                        );
                        const pairMap = new Map<
                            string,
                            { classId: string; classArmId: string | null; label: string }
                        >();
                        for (const a of subjectAssignments) {
                            const key = `${a.classId}:${a.classArmId || "all"}`;
                            if (!pairMap.has(key)) {
                                const armName = a.classArm?.name ? ` (${a.classArm.name})` : "";
                                pairMap.set(key, {
                                    classId: a.classId,
                                    classArmId: a.classArmId || null,
                                    label: `${a.class?.name || "Class"}${armName}`,
                                });
                            }
                        }
                        const uniqueClassArmPairs = Array.from(pairMap.values());
                        const studentsList: any[] = data?.students || [];
                        let studentCountAcrossBoard = 0;
                        const classCountBreakdowns = uniqueClassArmPairs.map((pair) => {
                            const count = studentsList.filter(
                                (st) =>
                                    st.classId === pair.classId &&
                                    (!pair.classArmId || st.classArmId === pair.classArmId)
                            ).length;
                            studentCountAcrossBoard += count;
                            return `${pair.label}: ${count}`;
                        });

                        const termLabel = data?.activeTerm?.name || "";
                        const sessionLabel = data?.activeSession?.name || "";

                        return (
                            <div className="space-y-6 pb-8">
                                {/* Executive Hero Banner matching Web /teacher */}
                                <PortalHeroHeader
                                    badge="Faculty Teaching Hub"
                                    extraBadges={
                                        (termLabel || sessionLabel) ? (
                                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                                {[termLabel, sessionLabel].filter(Boolean).join(" • ")}
                                            </span>
                                        ) : undefined
                                    }
                                    title={`Welcome, ${data?.teacher?.name || session.user.name}`}
                                    subtitle={
                                        <>
                                            Academic overview for{" "}
                                            <span className="text-slate-900 dark:text-white font-bold">
                                                {termLabel || "the current"} term
                                            </span>{" "}
                                            across {subjectAssignments.length} assigned subject allocation
                                            {subjectAssignments.length === 1 ? "" : "s"}.
                                        </>
                                    }
                                    metaPills={
                                        <>
                                            {sessionLabel && (
                                                <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                                    Session: {sessionLabel}
                                                </span>
                                            )}
                                            {termLabel && (
                                                <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                                                    Term: {termLabel}
                                                </span>
                                            )}
                                            <span className="px-3 py-1 rounded-xl bg-primary/5 dark:bg-sky-500/10 border border-primary/20 dark:border-sky-400/30 text-primary dark:text-sky-300">
                                                Subjects Assigned: {subjectAssignments.length}
                                            </span>
                                        </>
                                    }
                                    actions={
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("scores")}
                                                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                                            >
                                                Enter Scores
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("cbt")}
                                                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                                            >
                                                Assessments Hub
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab("my_classes")}
                                                className="h-10 px-5 rounded-xl bg-primary text-primary-foreground hover:opacity-95 text-xs font-bold shadow-sm transition-all"
                                            >
                                                My Subjects
                                            </button>
                                        </>
                                    }
                                />

                                {/* Triple KPI Strip matching Web /teacher */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("my_classes")}
                                        className="text-left bg-white dark:bg-[#0b1224] rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary dark:border-t-sky-400 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-all"
                                    >
                                        <div>
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                                Assigned Subjects
                                            </p>
                                            <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                                                {subjectAssignments.length}
                                            </p>
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                            {uniqueSubjects.length > 0 ? (
                                                uniqueSubjects.map((sub, i) => (
                                                    <span
                                                        key={i}
                                                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 uppercase tracking-tight"
                                                    >
                                                        {sub}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                                    No subjects assigned
                                                </span>
                                            )}
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("my_classes")}
                                        className="text-left bg-white dark:bg-[#0b1224] rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-indigo-600 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-all"
                                    >
                                        <div>
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                                                Class Groups
                                            </p>
                                            <p className="text-2xl sm:text-3xl font-black text-indigo-950 dark:text-white mt-1 tabular-nums">
                                                {uniqueClassArmPairs.length}
                                            </p>
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                            {uniqueClassArmPairs.length > 0 ? (
                                                uniqueClassArmPairs.map((p, i) => (
                                                    <span
                                                        key={i}
                                                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 uppercase tracking-tight"
                                                    >
                                                        {p.label}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                                    No class groups assigned
                                                </span>
                                            )}
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("scores")}
                                        className="text-left bg-white dark:bg-[#0b1224] rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 shadow-sm p-5 sm:col-span-2 lg:col-span-1 flex flex-col justify-between hover:shadow-md transition-all"
                                    >
                                        <div>
                                            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                                Total Students Taught
                                            </p>
                                            <p className="text-2xl sm:text-3xl font-black text-emerald-950 dark:text-white mt-1 tabular-nums">
                                                {studentCountAcrossBoard}
                                            </p>
                                        </div>
                                        <div className="mt-3 flex flex-wrap gap-1.5">
                                            {classCountBreakdowns.length > 0 ? (
                                                classCountBreakdowns.map((bk, i) => (
                                                    <span
                                                        key={i}
                                                        className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 tracking-tight"
                                                    >
                                                        {bk}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                                    No active enrollment
                                                </span>
                                            )}
                                        </div>
                                    </button>
                                </div>

                                {/* Submission Status Summary matching Web /teacher */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("scores")}
                                        className="text-left p-5 bg-white dark:bg-[#0b1224] border border-slate-200 dark:border-slate-800 border-l-4 border-l-amber-500 rounded-2xl shadow-sm hover:border-amber-300 dark:hover:border-amber-500/60 transition-colors flex items-center justify-between gap-4"
                                    >
                                        <div>
                                            <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                                                Awaiting Review
                                            </p>
                                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                                                {pendingCount}{" "}
                                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                                                    Submission{pendingCount === 1 ? "" : "s"}
                                                </span>
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                                                Pending class teacher or administrator sign-off
                                            </p>
                                        </div>
                                        <span className="px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-700 text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase shrink-0">
                                            View Scores
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setActiveTab("scores")}
                                        className="text-left p-5 bg-white dark:bg-[#0b1224] border border-slate-200 dark:border-slate-800 border-l-4 border-l-emerald-600 rounded-2xl shadow-sm hover:border-emerald-300 dark:hover:border-emerald-500/60 transition-colors flex items-center justify-between gap-4"
                                    >
                                        <div>
                                            <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
                                                Finalized &amp; Approved
                                            </p>
                                            <p className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                                                {approvedCount}{" "}
                                                <span className="text-xs font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                                                    Subject{approvedCount === 1 ? "" : "s"}
                                                </span>
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
                                                Verified for broadsheets and student report sheets
                                            </p>
                                        </div>
                                        <span className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 uppercase shrink-0">
                                            Score Portal
                                        </span>
                                    </button>
                                </div>
                            </div>
                        );
                    })()}
                        </KeepAlivePanel>
                    )}

                    <KeepAlivePanel id="my_classes" activeTab={keepAliveKey} visitedIds={visitedIds}>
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
                    </KeepAlivePanel>

                    <KeepAlivePanel id="scores" activeTab={keepAliveKey} visitedIds={visitedIds}>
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
                                            className={`px-3 py-2 rounded-xl font-bold ${scoreMode === "TERMLY"
                                                    ? "bg-primary text-white"
                                                    : "bg-slate-100 dark:bg-slate-800"
                                                }`}
                                        >
                                            Termly CA + Exam
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setScoreMode("MOCK")}
                                            className={`px-3 py-2 rounded-xl font-bold ${scoreMode === "MOCK"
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
                                        {(() => {
                                            const st = currentSubmission?.status || "DRAFT";
                                            const cls =
                                                st === "APPROVED"
                                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                                    : st === "PENDING"
                                                        ? "bg-amber-50 text-amber-800 border-amber-200"
                                                        : st === "REJECTED"
                                                            ? "bg-rose-50 text-rose-800 border-rose-200"
                                                            : "bg-slate-100 text-slate-700 border-slate-200";
                                            const lbl =
                                                st === "APPROVED"
                                                    ? "Approved by Admin"
                                                    : st === "PENDING"
                                                        ? "Awaiting Admin Review"
                                                        : st === "REJECTED"
                                                            ? "Rejected — Please Revise"
                                                            : "Draft Mode";
                                            return (
                                                <span className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] ${cls}`}>
                                                    {lbl}
                                                </span>
                                            );
                                        })()}
                                        <div className="relative">
                                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                            <input
                                                value={scoreSearch}
                                                onChange={(e) => setScoreSearch(e.target.value)}
                                                placeholder="Filter student or ID..."
                                                className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 w-44"
                                            />
                                        </div>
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
                                            <Save className="w-3.5 h-3.5" /> Save All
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
                                            <th className="p-3">#</th>
                                            <th className="p-3">Student</th>
                                            <th className="p-3">Adm No.</th>
                                            {scoreMode === "TERMLY" && <th className="p-3">CA Score (Max 40)</th>}
                                            <th className="p-3">
                                                {scoreMode === "MOCK" ? "Mock Score (Max 100)" : "Exam Score (Max 60)"}
                                            </th>
                                            <th className="p-3">Total</th>
                                            <th className="p-3 text-right">Quick Save</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {filteredSubjectStudents.map((st, idx) => {
                                            const d = scoreDrafts[st.id] || { caScore: "", examScore: "" };
                                            const total =
                                                scoreMode === "MOCK"
                                                    ? Number(d.examScore || 0)
                                                    : Number(d.caScore || 0) + Number(d.examScore || 0);
                                            const isRowSaving = savingStudentId === st.id;
                                            return (
                                                <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                                                    <td className="p-3 text-slate-400 font-bold">{idx + 1}</td>
                                                    <td className="p-3 font-bold">
                                                        {st.lastName}, {st.firstName} {st.middleName || ""}
                                                    </td>
                                                    <td className="p-3 font-mono text-slate-500">
                                                        {st.admissionNumber}
                                                    </td>
                                                    {scoreMode === "TERMLY" && (
                                                        <td className="p-3">
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                max={40}
                                                                step="0.5"
                                                                value={d.caScore}
                                                                onChange={(e) => {
                                                                    const raw = e.target.value;
                                                                    if (raw !== "") {
                                                                        const clamped = clampScoreValue("ca", Number(raw));
                                                                        if (clamped === null) return;
                                                                    }
                                                                    setScoreDrafts((prev) => ({
                                                                        ...prev,
                                                                        [st.id]: { ...d, caScore: raw },
                                                                    }));
                                                                }}
                                                                className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                                            />
                                                        </td>
                                                    )}
                                                    <td className="p-3">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={scoreMode === "MOCK" ? 100 : 60}
                                                            step="0.5"
                                                            value={d.examScore}
                                                            onChange={(e) => {
                                                                const raw = e.target.value;
                                                                if (raw !== "") {
                                                                    const clamped = clampScoreValue(
                                                                        scoreMode === "MOCK" ? "mock" : "exam",
                                                                        Number(raw)
                                                                    );
                                                                    if (clamped === null) return;
                                                                }
                                                                setScoreDrafts((prev) => ({
                                                                    ...prev,
                                                                    [st.id]: { ...d, examScore: raw },
                                                                }));
                                                            }}
                                                            className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                                                        />
                                                    </td>
                                                    <td className="p-3">
                                                        <span
                                                            className={`px-2 py-0.5 rounded-md font-black tabular-nums ${total >= 50
                                                                    ? "bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent"
                                                                    : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                                                                }`}
                                                        >
                                                            {total}
                                                        </span>
                                                    </td>
                                                    <td className="p-3 text-right">
                                                        <button
                                                            type="button"
                                                            disabled={isRowSaving}
                                                            onClick={() => void handleSingleStudentScoreSave(st)}
                                                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-100 dark:hover:bg-slate-800"
                                                        >
                                                            {isRowSaving ? (
                                                                <Loader2 className="w-3 h-3 animate-spin" />
                                                            ) : (
                                                                <Save className="w-3 h-3" />
                                                            )}
                                                            Save
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </KeepAlivePanel>

                    <KeepAlivePanel id="cbt" activeTab={keepAliveKey} visitedIds={visitedIds}>
                        <InAppAssessmentHub
                            session={session}
                            campusId={session.activeCampusId || undefined}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="curriculum" activeTab={keepAliveKey} visitedIds={visitedIds}>
                        <InAppCurriculumHub
                            session={session}
                            roleLabel="Teacher / HOD"
                            campusId={session.activeCampusId || undefined}
                            isOnline={isOnline}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="lesson_notes" activeTab={keepAliveKey} visitedIds={visitedIds}>
                        <InAppLessonNoteStudio
                            session={session}
                            mode="teacher"
                            campusId={session.activeCampusId || undefined}
                            isOnline={isOnline}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onToast={showToast}
                        />
                    </KeepAlivePanel>

                    <KeepAlivePanel id="enotes" activeTab={keepAliveKey} visitedIds={visitedIds}>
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
                    </KeepAlivePanel>

                    <KeepAlivePanel id="notifications" activeTab={keepAliveKey} visitedIds={visitedIds}>
                        <InAppNotificationCenter
                            session={session}
                            campusId={session.activeCampusId || undefined}
                            onOpenDocument={(doc, fn) => {
                                setViewerFetchFn(() => fn);
                                setViewerDoc(doc);
                            }}
                            onNavigateTarget={(tab) => setActiveTab(tab)}
                        />
                    </KeepAlivePanel>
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
