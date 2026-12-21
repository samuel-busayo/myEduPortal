import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    BarChart3,
    CheckCircle2,
    Clock,
    FileText,
    Loader2,
    Plus,
    RotateCcw,
    Search,
} from "lucide-react";
import {
    computeAssessmentStats,
    extractCbeScores,
    filterAssessmentRecords,
    filterAssessmentsByAcademicWindow,
    getAssessmentStatusBadge,
    isManualGradingRequired,
    resolveAssessmentCategory,
    resolveDefaultAcademicWindow,
} from "../../lib/cbtUtils";
import type { PortalSessionState } from "../../lib/auth";
import { getSharedModuleVaultScope } from "../../lib/backgroundSyncService";
import { uniportSyncEngine } from "../../lib/offlineSync";
import {
    persistPortalSnapshot,
    portalFetch,
    portalFetchWithVault,
} from "../../lib/portalApi";
import {
    mutateVaultSnapshot,
    resolveTempId,
    subscribeVaultKey,
    subscribeVaultReconcile,
} from "../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { AssessmentFormModal, ExportExamPaperModal } from "./cbt/AssessmentModals";
import { AdminConfirmRemoveModal } from "../admin/personnel/AdminTeacherBulkModal";
import {
    AssessmentInsightsPanel,
    AssessmentResultsDetailView,
    UnifiedAssessmentResultsView,
} from "./cbt/AssessmentResultsDetailView";
import { ExamBuilderDetailView } from "./cbt/ExamBuilderDetailView";
import { UniPortTargetAudienceCell } from "./cbt/TargetAudienceCell";
import { PortalHeroHeader } from "./PortalHeroHeader";
import { CircularLoadingSpinner, OfflineColdNotice, SectionSkeleton } from "./SectionSkeleton";

interface InAppAssessmentHubProps {
    session: PortalSessionState;
    campusId?: string;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}

export function InAppAssessmentHub({
    session,
    campusId,
    onOpenDocument,
    onToast,
}: InAppAssessmentHubProps) {
    const [hub, setHub] = useState<"TEST_EXAM" | "ASSIGNMENT">("TEST_EXAM");
    const [subTab, setSubTab] = useState<"MANAGE" | "RESULTS">("MANAGE");
    const [viewMode, setViewMode] = useState<"HUB" | "DETAIL" | "EXAM_RESULTS" | "UNIFIED_RESULTS">(
        "HUB"
    );
    const [resultsReturnTo, setResultsReturnTo] = useState<"HUB" | "DETAIL" | "UNIFIED_RESULTS">(
        "HUB"
    );

    const [assignments, setAssignments] = useState<any[]>([]);
    const [testExams, setTestExams] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    // Multi-dimensional filters
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedClassId, setSelectedClassId] = useState("all");
    const [selectedSessionId, setSelectedSessionId] = useState("all");
    const [selectedTermId, setSelectedTermId] = useState("all");
    const [selectedType, setSelectedType] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");

    // Selected exam builder / results state
    const [activeExamId, setActiveExamId] = useState<string | null>(null);
    const [examDetail, setExamDetail] = useState<{
        exam: any;
        questions: any[];
        submissions: any[];
    } | null>(null);
    const [loadingDetail, setLoadingDetail] = useState(false);

    // Create & PDF preview modals
    const [createModalHub, setCreateModalHub] = useState<"TEST_EXAM" | "ASSIGNMENT" | null>(null);
    const [pdfLoadingId, setPdfLoadingId] = useState<string | null>(null);
    const [pdfExam, setPdfExam] = useState<any | null>(null);
    const [bulkResetTarget, setBulkResetTarget] = useState<{
        id: string;
        title: string;
        count: number;
        cat: string;
        kind: string;
    } | null>(null);
    const [bulkResetBusy, setBulkResetBusy] = useState(false);

    const cbtScope = useMemo(
        () => getSharedModuleVaultScope(session, campusId),
        [campusId, session]
    );
    const cbtKey = `cbt:${campusId || session.activeCampusId || session.user.schoolId || "default"}`;
    const tempExamMutationIdsRef = useRef<Record<string, string>>({});
    const initializedWindowScopeRef = useRef<string | null>(null);

    const applyHubPayload = useCallback((res: any) => {
        if (!res) return;
        setAssignments(res?.assignments || []);
        setTestExams(res?.testExams || []);
        if (Array.isArray(res?.classes)) setClasses(res.classes);
        if (Array.isArray(res?.sessions)) {
            setSessions(res.sessions);
            if (initializedWindowScopeRef.current !== cbtKey && res.sessions.length > 0) {
                const win = resolveDefaultAcademicWindow(res.sessions);
                setSelectedSessionId(res.activeSessionId || win.defaultSessionId);
                setSelectedTermId(res.activeTermId || win.defaultTermId);
                initializedWindowScopeRef.current = cbtKey;
            }
        }
    }, [cbtKey]);

    const loadHub = useCallback(async () => {
        const hasLoaded = assignments.length > 0 || testExams.length > 0;
        if (!hasLoaded) setLoading(true);
        setError(null);
        try {
            const res = await portalFetchWithVault<any>(
                cbtScope,
                cbtKey,
                PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId }),
                { token: session.token, campusId },
                (fresh) => applyHubPayload(fresh)
            );
            applyHubPayload(res.data);
        } catch (err: any) {
            if (!hasLoaded) {
                setError(err?.message || "Failed to load assessments.");
            }
        } finally {
            setLoading(false);
        }
    }, [applyHubPayload, assignments.length, campusId, cbtKey, cbtScope, session.token, testExams.length]);

    useEffect(() => {
        void loadHub();
    }, [loadHub]);

    useEffect(() => {
        const unsubKey = subscribeVaultKey<any>(cbtScope, cbtKey, (entry) => {
            if (entry?.data) applyHubPayload(entry.data);
        });
        const unsubRec = subscribeVaultReconcile(() => {
            void loadHub();
        });
        return () => {
            unsubKey();
            unsubRec();
        };
    }, [applyHubPayload, cbtKey, cbtScope, loadHub]);

    const loadExamDetail = useCallback(
        async (
            examId: string,
            nextView: "DETAIL" | "EXAM_RESULTS" = "DETAIL",
            returnTo?: "HUB" | "DETAIL" | "UNIFIED_RESULTS"
        ) => {
            const canonicalExamId = resolveTempId(examId) || examId;
            setLoadingDetail(true);
            try {
                const res = await portalFetchWithVault<any>(
                    cbtScope,
                    `cbt_detail:${canonicalExamId}`,
                    PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId, examId: canonicalExamId }),
                    { token: session.token, campusId },
                    (fresh) => {
                        setExamDetail((prev) =>
                            activeExamId === canonicalExamId || prev?.exam?.id === canonicalExamId
                                ? fresh
                                : prev
                        );
                    }
                );
                setExamDetail(res.data);
                setActiveExamId(canonicalExamId);
                if (nextView === "EXAM_RESULTS" && returnTo) {
                    setResultsReturnTo(returnTo);
                }
                setViewMode(nextView);
            } catch (err: any) {
                onToast?.(err?.message || "Failed to load assessment.");
            } finally {
                setLoadingDetail(false);
            }
        },
        [activeExamId, campusId, cbtScope, onToast, session.token]
    );

    const postCbtAction = useCallback(
        async (payload: Record<string, any>) => {
            const actionName = String(payload.action || "").toUpperCase();
            const onlineNow = typeof navigator === "undefined" || navigator.onLine !== false;

            if (onlineNow && !(String(payload.examId || "").startsWith("offline_exam_"))) {
                const res = await portalFetch<any>(PORTAL_ENDPOINTS.CBT_ACTIONS({ campusId }), {
                    method: "POST",
                    token: session.token,
                    campusId,
                    body: JSON.stringify({ campusId, ...payload }),
                });
                void loadHub();
                return res;
            }

            // Offline optimistic vault updates + idempotent Temp-ID mutation outbox
            const rawExamId = String(payload.examId || activeExamId || "");
            const targetExamId = resolveTempId(rawExamId) || rawExamId;
            const parentMutId = tempExamMutationIdsRef.current[rawExamId] || null;

            const updateHubExamLists = async (
                transform: (list: any[]) => any[],
                bucket?: "TEST_EXAM" | "ASSIGNMENT"
            ) => {
                await mutateVaultSnapshot<any>(cbtScope, cbtKey, (prev) => {
                    const base = prev || { assignments, testExams, classes, sessions };
                    const nextAssignments =
                        !bucket || bucket === "ASSIGNMENT"
                            ? transform(base.assignments || [])
                            : base.assignments || [];
                    const nextExams =
                        !bucket || bucket === "TEST_EXAM"
                            ? transform(base.testExams || [])
                            : base.testExams || [];
                    const next = { ...base, assignments: nextAssignments, testExams: nextExams };
                    setAssignments(nextAssignments);
                    setTestExams(nextExams);
                    return next;
                });
            };

            if (actionName === "CREATE_EXAM") {
                const tempId = `offline_exam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                const isAssign = String(payload.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT");
                const clsObj = classes.find((c) => c.id === payload.classId);
                const subjObj = clsObj?.subjects?.find((s: any) => s.id === payload.subjectId);
                const optimisticExam: any = {
                    id: tempId,
                    title: payload.title || "Untitled Assessment",
                    description: payload.description || null,
                    classId: payload.classId,
                    subjectId: payload.subjectId,
                    targetArmIds: payload.targetArmIds || [],
                    assessmentType: payload.assessmentType || (isAssign ? "ASSIGNMENT_CBT" : "CBT"),
                    duration: Number(payload.duration || 45),
                    passMark: Number(payload.passMark || 50),
                    status: "DRAFT",
                    startTime: payload.startTime || null,
                    endTime: payload.endTime || null,
                    shuffleQuestions: Boolean(payload.shuffleQuestions),
                    shuffleOptions: Boolean(payload.shuffleOptions),
                    pendingSync: true,
                    class: clsObj ? { id: clsObj.id, name: clsObj.name, arms: clsObj.arms || [] } : undefined,
                    subject: subjObj ? { id: subjObj.id, name: subjObj.name } : undefined,
                    _count: { questions: 0, submissions: 0 },
                    submissions: [],
                };

                await updateHubExamLists((l) => [optimisticExam, ...l], isAssign ? "ASSIGNMENT" : "TEST_EXAM");
                await persistPortalSnapshot(cbtScope, `cbt_detail:${tempId}`, {
                    exam: optimisticExam,
                    questions: [],
                    submissions: [],
                });

                const queued = await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || session.activeCampusId || null,
                    action: "CBT_CREATE_EXAM",
                    label: `Create ${optimisticExam.title}`,
                    payload: { ...payload, campusId },
                    token: session.token,
                    clientTempId: tempId,
                    snapshotPatches: [{ scope: cbtScope, key: cbtKey }],
                });
                tempExamMutationIdsRef.current[tempId] = queued.mutation.mutationId;
                return { exam: optimisticExam, queuedOffline: true };
            }

            if (actionName === "UPDATE_EXAM" || actionName === "TOGGLE_EXAM_STATUS") {
                const nextPatch =
                    actionName === "TOGGLE_EXAM_STATUS"
                        ? {
                            status:
                                examDetail?.exam?.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
                        }
                        : { ...payload };
                delete (nextPatch as any).action;
                delete (nextPatch as any).campusId;

                await updateHubExamLists((l) =>
                    l.map((it) => (it.id === targetExamId ? { ...it, ...nextPatch } : it))
                );
                await mutateVaultSnapshot<any>(cbtScope, `cbt_detail:${targetExamId}`, (prev) => {
                    if (!prev) return prev;
                    const updated = { ...prev, exam: { ...prev.exam, ...nextPatch } };
                    if (activeExamId === targetExamId) setExamDetail(updated);
                    return updated;
                });

                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || session.activeCampusId || null,
                    action: `CBT_${actionName}`,
                    label: `${actionName === "TOGGLE_EXAM_STATUS" ? "Toggle status" : "Update"} assessment`,
                    payload: { ...payload, examId: targetExamId, campusId },
                    token: session.token,
                    dependsOnMutationId: parentMutId,
                    snapshotPatches: [
                        { scope: cbtScope, key: cbtKey },
                        { scope: cbtScope, key: `cbt_detail:${targetExamId}` },
                    ],
                });
                return { success: true, queuedOffline: true };
            }

            if (actionName === "DELETE_EXAM") {
                await updateHubExamLists((l) => l.filter((it) => it.id !== targetExamId));
                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || session.activeCampusId || null,
                    action: "CBT_DELETE_EXAM",
                    label: "Delete assessment",
                    payload: { ...payload, examId: targetExamId, campusId },
                    token: session.token,
                    dependsOnMutationId: parentMutId,
                    snapshotPatches: [{ scope: cbtScope, key: cbtKey }],
                });
                return { success: true, queuedOffline: true };
            }

            if (
                actionName === "SAVE_QUESTION" ||
                actionName === "UPDATE_QUESTION" ||
                actionName === "DELETE_QUESTION" ||
                actionName === "BULK_IMPORT_QUESTIONS"
            ) {
                const detailKey = `cbt_detail:${targetExamId}`;
                let questionTempId: string | undefined;
                if (actionName === "SAVE_QUESTION") {
                    questionTempId = `offline_q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                }

                await mutateVaultSnapshot<any>(cbtScope, detailKey, (prev) => {
                    if (!prev) return prev;
                    let nextQuestions = [...(prev.questions || [])];
                    if (actionName === "SAVE_QUESTION") {
                        nextQuestions.push({
                            ...payload,
                            id: questionTempId,
                            pendingSync: true,
                        });
                    } else if (actionName === "UPDATE_QUESTION") {
                        const qId = String(payload.questionId || "");
                        nextQuestions = nextQuestions.map((q) =>
                            q.id === qId ? { ...q, ...payload, id: qId } : q
                        );
                    } else if (actionName === "DELETE_QUESTION") {
                        const qId = String(payload.questionId || "");
                        nextQuestions = nextQuestions.filter((q) => q.id !== qId);
                    } else if (actionName === "BULK_IMPORT_QUESTIONS" && Array.isArray(payload.questions)) {
                        for (const qItem of payload.questions) {
                            nextQuestions.push({
                                ...qItem,
                                id: `offline_q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                pendingSync: true,
                            });
                        }
                    }
                    const next = { ...prev, questions: nextQuestions };
                    if (activeExamId === targetExamId) setExamDetail(next);
                    return next;
                });

                await updateHubExamLists((l) =>
                    l.map((it) => {
                        if (it.id !== targetExamId) return it;
                        const delta =
                            actionName === "SAVE_QUESTION"
                                ? 1
                                : actionName === "DELETE_QUESTION"
                                    ? -1
                                    : actionName === "BULK_IMPORT_QUESTIONS"
                                        ? Array.isArray(payload.questions)
                                            ? payload.questions.length
                                            : 0
                                        : 0;
                        const nextQCount = Math.max(0, Number(it._count?.questions || 0) + delta);
                        return { ...it, _count: { ...(it._count || {}), questions: nextQCount } };
                    })
                );

                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || session.activeCampusId || null,
                    action: `CBT_${actionName}`,
                    label: `${actionName.replace(/_/g, " ").toLowerCase()}`,
                    payload: { ...payload, examId: targetExamId, campusId },
                    token: session.token,
                    clientTempId: questionTempId || null,
                    dependsOnMutationId: parentMutId,
                    snapshotPatches: [
                        { scope: cbtScope, key: cbtKey },
                        { scope: cbtScope, key: detailKey },
                    ],
                });
                return { success: true, queuedOffline: true };
            }

            if (
                actionName === "GRADE_SUBMISSION" ||
                actionName === "REJECT_SUBMISSION" ||
                actionName === "RESET_SUBMISSION" ||
                actionName === "BULK_RESET_SUBMISSIONS"
            ) {
                const detailKey = `cbt_detail:${targetExamId}`;
                await mutateVaultSnapshot<any>(cbtScope, detailKey, (prev) => {
                    if (!prev) return prev;
                    let nextSubs = [...(prev.submissions || [])];
                    if (actionName === "RESET_SUBMISSION") {
                        nextSubs = nextSubs.filter((s) => s.id !== payload.submissionId);
                    } else if (actionName === "BULK_RESET_SUBMISSIONS") {
                        nextSubs = [];
                    } else if (actionName === "GRADE_SUBMISSION") {
                        nextSubs = nextSubs.map((s) =>
                            s.id === payload.submissionId
                                ? { ...s, status: "GRADED", score: payload.score ?? s.score }
                                : s
                        );
                    } else if (actionName === "REJECT_SUBMISSION") {
                        nextSubs = nextSubs.map((s) =>
                            s.id === payload.submissionId
                                ? { ...s, rejectionReason: payload.reason || "Returned for retake" }
                                : s
                        );
                    }
                    const next = { ...prev, submissions: nextSubs };
                    if (activeExamId === targetExamId) setExamDetail(next);
                    return next;
                });

                await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || session.activeCampusId || null,
                    action: `CBT_${actionName}`,
                    label: `${actionName.replace(/_/g, " ").toLowerCase()}`,
                    payload: { ...payload, examId: targetExamId, campusId },
                    token: session.token,
                    snapshotPatches: [
                        { scope: cbtScope, key: cbtKey },
                        { scope: cbtScope, key: detailKey },
                    ],
                });
                return { success: true, queuedOffline: true };
            }

            throw new Error(`Connect to the internet to run ${actionName}.`);
        },
        [
            activeExamId,
            assignments,
            campusId,
            cbtKey,
            cbtScope,
            classes,
            examDetail?.exam?.status,
            loadHub,
            session.activeCampusId,
            session.token,
            session.user.id,
            session.user.role,
            sessions,
            testExams,
        ]
    );

    const handleOpenExamPdf = async (examId: string) => {
        setPdfLoadingId(examId);
        try {
            const res = await portalFetchWithVault<any>(
                cbtScope,
                `cbt_paper:${examId}`,
                PORTAL_ENDPOINTS.CBT_PAPER(examId, campusId),
                { token: session.token, campusId }
            );
            if (res?.data?.exam) {
                setPdfExam(res.data.exam);
                return;
            }
            throw new Error("Missing exam paper payload.");
        } catch (err: any) {
            if (examDetail?.exam?.id === examId) {
                setPdfExam({ ...examDetail.exam, questions: examDetail.questions || [] });
            } else {
                onToast?.(err?.message || "Failed to load examination paper for PDF export.");
            }
        } finally {
            setPdfLoadingId(null);
        }
    };

    const allTerms = useMemo(
        () => sessions.flatMap((s) => (s.terms || []).map((t: any) => ({ ...t, sessionId: s.id }))),
        [sessions]
    );
    const defaultWindow = useMemo(
        () => resolveDefaultAcademicWindow(sessions, allTerms),
        [sessions, allTerms]
    );
    const availableTerms = useMemo(
        () =>
            selectedSessionId === "all"
                ? allTerms
                : allTerms.filter((t) => t.sessionId === selectedSessionId),
        [allTerms, selectedSessionId]
    );

    const termScopedAssignments = useMemo(
        () =>
            filterAssessmentsByAcademicWindow(assignments, {
                sessions,
                terms: allTerms,
                selectedSessionId,
                selectedTermId,
                activeTermId: defaultWindow.activeTermId,
            }),
        [assignments, sessions, allTerms, selectedSessionId, selectedTermId, defaultWindow.activeTermId]
    );
    const termScopedTestExams = useMemo(
        () =>
            filterAssessmentsByAcademicWindow(testExams, {
                sessions,
                terms: allTerms,
                selectedSessionId,
                selectedTermId,
                activeTermId: defaultWindow.activeTermId,
            }),
        [testExams, sessions, allTerms, selectedSessionId, selectedTermId, defaultWindow.activeTermId]
    );

    const assignmentStats = useMemo(
        () => computeAssessmentStats(termScopedAssignments),
        [termScopedAssignments]
    );
    const examStats = useMemo(
        () => computeAssessmentStats(termScopedTestExams),
        [termScopedTestExams]
    );
    const portalTotal = termScopedAssignments.length + termScopedTestExams.length;
    const portalLive = assignmentStats.activeCount + examStats.activeCount;
    const portalScripts = assignmentStats.totalSubmissions + examStats.totalSubmissions;
    const portalPending = assignmentStats.pendingManualGrading + examStats.pendingManualGrading;

    const activeDataset = hub === "ASSIGNMENT" ? assignments : testExams;
    const filteredItems = useMemo(
        () =>
            filterAssessmentRecords(activeDataset, {
                searchQuery,
                selectedClassId,
                selectedSessionId,
                selectedTermId,
                activeTermId: defaultWindow.activeTermId,
                selectedStatus,
                selectedType,
                sessions,
                terms: allTerms,
            }),
        [
            activeDataset,
            searchQuery,
            selectedClassId,
            selectedSessionId,
            selectedTermId,
            defaultWindow.activeTermId,
            selectedStatus,
            selectedType,
            sessions,
            allTerms,
        ]
    );
    const filteredStats = useMemo(() => computeAssessmentStats(filteredItems), [filteredItems]);

    const hasActiveFilters =
        searchQuery !== "" ||
        selectedClassId !== "all" ||
        selectedSessionId !== "all" ||
        selectedTermId !== "all" ||
        selectedStatus !== "all" ||
        selectedType !== "all";

    // Sub-views
    if (viewMode === "DETAIL" && activeExamId && examDetail) {
        return (
            <ExamBuilderDetailView
                session={session}
                campusId={campusId}
                exam={examDetail.exam}
                questions={examDetail.questions || []}
                classes={classes}
                submissionsCount={examDetail.submissions?.length || 0}
                postCbtAction={postCbtAction}
                onReloadExam={() => void loadExamDetail(activeExamId, "DETAIL")}
                onBack={() => {
                    setViewMode("HUB");
                    setActiveExamId(null);
                    setExamDetail(null);
                    void loadHub();
                }}
                onOpenResults={() => void loadExamDetail(activeExamId, "EXAM_RESULTS", "DETAIL")}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (viewMode === "EXAM_RESULTS" && activeExamId && examDetail) {
        return (
            <AssessmentResultsDetailView
                session={session}
                campusId={campusId}
                exam={examDetail.exam}
                questions={examDetail.questions || []}
                submissions={examDetail.submissions || []}
                postCbtAction={postCbtAction}
                onReloadExam={() => void loadExamDetail(activeExamId, "EXAM_RESULTS")}
                onBack={() => {
                    if (resultsReturnTo === "DETAIL") {
                        void loadExamDetail(activeExamId, "DETAIL");
                        return;
                    }
                    setActiveExamId(null);
                    setExamDetail(null);
                    if (resultsReturnTo === "UNIFIED_RESULTS") {
                        setViewMode("UNIFIED_RESULTS");
                        return;
                    }
                    setViewMode("HUB");
                    void loadHub();
                }}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (viewMode === "UNIFIED_RESULTS") {
        return (
            <UnifiedAssessmentResultsView
                assessments={[...testExams, ...assignments]}
                classes={classes}
                sessions={sessions}
                onOpenExamResults={(examId) =>
                    void loadExamDetail(examId, "EXAM_RESULTS", "UNIFIED_RESULTS")
                }
                onBack={() => setViewMode("HUB")}
            />
        );
    }

    return (
        <div className="space-y-5 text-xs">
            {/* Hero Command Header */}
            <PortalHeroHeader
                badge="Academics & Assessment Command"
                title="Assessment Hub & Statistical Analytics"
                subtitle="Author rich assessments with equations & images, bulk-import .txt/.docx papers, manage publishing schedules, and analyze CBT, CBP & CBE results."
                metaPills={
                    <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                        Completed Scripts: {filteredStats.normalSubmitCount + filteredStats.timeoutSubmitCount + filteredStats.appExitSubmitCount}
                    </span>
                }
                actions={
                    <>
                        <button
                            type="button"
                            onClick={() => setViewMode("UNIFIED_RESULTS")}
                            className="px-3.5 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white font-bold inline-flex items-center gap-1.5"
                        >
                            <BarChart3 className="w-3.5 h-3.5" /> Unified Results →
                        </button>
                        <button
                            type="button"
                            onClick={() => setCreateModalHub("ASSIGNMENT")}
                            className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                        >
                            <Plus className="w-3.5 h-3.5" /> New Assignment
                        </button>
                        <button
                            type="button"
                            onClick={() => setCreateModalHub("TEST_EXAM")}
                            className="px-4 py-2.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1"
                        >
                            <Plus className="w-3.5 h-3.5" /> New Test / Exam
                        </button>
                    </>
                }
            />

            {/* 4 Executive Pulse KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                        Total Assessments
                    </span>
                    <p className="text-2xl font-black text-slate-900 dark:text-slate-100">
                        {portalTotal}
                    </p>
                    <p className="text-[11px] text-slate-500">
                        {termScopedAssignments.length} assignments · {termScopedTestExams.length} exams
                    </p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-emerald-600">
                        Live Windows Now
                    </span>
                    <p className="text-2xl font-black text-emerald-700">{portalLive}</p>
                    <p className="text-[11px] text-slate-500">Open for student submissions</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-indigo-600">
                        Total Scripts Recorded
                    </span>
                    <p className="text-2xl font-black text-indigo-700">{portalScripts}</p>
                    <p className="text-[11px] text-slate-500">Across CBT, CBP &amp; CBE engines</p>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-1">
                    <span className="text-[10px] font-bold uppercase text-amber-600">
                        Pending Manual Review
                    </span>
                    <p
                        className={`text-2xl font-black ${portalPending > 0 ? "text-amber-700" : "text-slate-900 dark:text-slate-100"
                            }`}
                    >
                        {portalPending}
                    </p>
                    <p className="text-[11px] text-slate-500">
                        {portalPending > 0 ? "Awaiting teacher score" : "All scripts graded"}
                    </p>
                </div>
            </div>

            {/* Dual Sub-Hub Cards */}
            <div className="grid lg:grid-cols-2 gap-4">
                {(
                    [
                        {
                            id: "ASSIGNMENT" as const,
                            tag: "Section 01 · Coursework",
                            title: "Assignment Hub",
                            desc: "Take-home assignments, essays, lab projects, and coursework drills.",
                            stats: assignmentStats,
                            activeBorder: "border-emerald-600 ring-1 ring-emerald-500/20",
                            btnColor: "bg-emerald-600 text-white",
                        },
                        {
                            id: "TEST_EXAM" as const,
                            tag: "Section 02 · Timed Assessments",
                            title: "Test & Exam Hub",
                            desc: "Timed CBT objective papers, practical lab exams, and CBE finals.",
                            stats: examStats,
                            activeBorder: "border-primary ring-1 ring-primary/20",
                            btnColor: "bg-primary text-white",
                        },
                    ] as const
                ).map((card) => {
                    const selected = hub === card.id;
                    return (
                        <div
                            key={card.id}
                            onClick={() => setHub(card.id)}
                            className={`rounded-2xl border bg-white dark:bg-[#090f24] p-4 space-y-3 cursor-pointer transition ${selected
                                ? card.activeBorder
                                : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                                }`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase text-slate-400">
                                    {card.tag}
                                </span>
                                {selected && (
                                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${card.btnColor}`}>
                                        Selected Hub
                                    </span>
                                )}
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-slate-900 dark:text-slate-100">
                                    {card.title}
                                </h3>
                                <p className="text-slate-500 mt-0.5">{card.desc}</p>
                            </div>
                            <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-center">
                                <div>
                                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                        Total
                                    </span>
                                    <strong className="text-sm">{card.stats.totalCount}</strong>
                                </div>
                                <div>
                                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                        Turnout
                                    </span>
                                    <strong className="text-sm">{card.stats.turnoutRate}%</strong>
                                </div>
                                <div>
                                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                        Mean
                                    </span>
                                    <strong className="text-sm">
                                        {card.stats.scoredCount ? `${card.stats.avgScore}%` : "—"}
                                    </strong>
                                </div>
                                <div>
                                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                                        Unscored
                                    </span>
                                    <strong className="text-sm">{card.stats.pendingManualGrading}</strong>
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setHub(card.id);
                                            setSubTab("MANAGE");
                                        }}
                                        className={`px-3 py-1 rounded-lg font-bold ${selected && subTab === "MANAGE"
                                            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                                            : "text-slate-500"
                                            }`}
                                    >
                                        Manage
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setHub(card.id);
                                            setSubTab("RESULTS");
                                        }}
                                        className={`px-3 py-1 rounded-lg font-bold ${selected && subTab === "RESULTS"
                                            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                                            : "text-slate-500"
                                            }`}
                                    >
                                        Statistical Insights
                                    </button>
                                </div>
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setCreateModalHub(card.id);
                                    }}
                                    className={`px-3 py-1.5 rounded-xl font-bold ${card.btnColor}`}
                                >
                                    + Create {card.id === "ASSIGNMENT" ? "Assignment" : "Exam"}
                                </button>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Multi-Dimensional Filter Bar */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                    <div className="sm:col-span-2 relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search title, subject, or class..."
                            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                        />
                    </div>
                    <select
                        value={selectedSessionId}
                        onChange={(e) => {
                            setSelectedSessionId(e.target.value);
                            setSelectedTermId("all");
                        }}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        <option value="all">All Sessions</option>
                        {sessions.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}{s.isActive ? " (Active)" : ""}
                            </option>
                        ))}
                    </select>
                    <select
                        value={selectedTermId}
                        onChange={(e) => setSelectedTermId(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        <option value="all">All Terms</option>
                        {availableTerms.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name}{t.isActive ? " (Active)" : ""}
                            </option>
                        ))}
                    </select>
                    <select
                        value={selectedClassId}
                        onChange={(e) => setSelectedClassId(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                    >
                        <option value="all">All Classes</option>
                        {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                    <div className="grid grid-cols-2 gap-1.5">
                        <select
                            value={selectedType}
                            onChange={(e) => setSelectedType(e.target.value)}
                            className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            <option value="all">Format</option>
                            <option value="CBT">CBT</option>
                            <option value="CBP">CBP</option>
                            <option value="CBE">CBE</option>
                        </select>
                        <select
                            value={selectedStatus}
                            onChange={(e) => setSelectedStatus(e.target.value)}
                            className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            <option value="all">Status</option>
                            <option value="ACTIVE">Live</option>
                            <option value="PUBLISHED">Published</option>
                            <option value="DRAFT">Draft</option>
                            <option value="CLOSED">Closed</option>
                        </select>
                    </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <span>
                        Showing {filteredItems.length} of {activeDataset.length} record(s) ·{" "}
                        {filteredStats.activeCount} live · {filteredStats.draftCount} draft(s)
                    </span>
                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={() => {
                                setSearchQuery("");
                                setSelectedClassId("all");
                                setSelectedSessionId("all");
                                setSelectedTermId("all");
                                setSelectedType("all");
                                setSelectedStatus("all");
                            }}
                            className="font-bold text-rose-600 inline-flex items-center gap-1"
                        >
                            <RotateCcw className="w-3 h-3" /> Reset all filters
                        </button>
                    )}
                </div>
            </div>

            {error && assignments.length === 0 && testExams.length === 0 && (
                typeof navigator !== "undefined" && !navigator.onLine ? (
                    <OfflineColdNotice
                        title="Assessments Not Cached Offline Yet"
                        onRetry={() => void loadHub()}
                        isOnline={false}
                    />
                ) : (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-rose-700 font-bold">
                        {error}
                    </div>
                )
            )}

            {loading && assignments.length === 0 && testExams.length === 0 ? (
                <SectionSkeleton variant="cards" label="Loading Assessment Hub" />
            ) : loadingDetail ? (
                <CircularLoadingSpinner label="Opening assessment workspace..." />
            ) : subTab === "RESULTS" ? (
                <AssessmentInsightsPanel
                    items={filteredItems}
                    hubLabel={hub === "ASSIGNMENT" ? "Assignment Hub" : "Test & Exam Hub"}
                    onOpenResults={(examId) => void loadExamDetail(examId, "EXAM_RESULTS", "HUB")}
                />
            ) : filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] p-10 text-center space-y-2 text-slate-500">
                    <p className="font-bold text-slate-700 dark:text-slate-200">
                        No {hub === "ASSIGNMENT" ? "assignments" : "tests or exams"} match this filter.
                    </p>
                </div>
            ) : (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090f24] overflow-x-auto shadow-sm">
                    <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/70 uppercase text-[10px] font-extrabold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                            <tr>
                                <th className="p-3.5">Assessment &amp; Format</th>
                                <th className="p-3.5">Class &amp; Subject</th>
                                <th className="p-3.5">Configuration</th>
                                <th className="p-3.5">Submissions</th>
                                <th className="p-3.5">Status</th>
                                <th className="p-3.5 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                            {filteredItems.map((item) => {
                                const cat = resolveAssessmentCategory(item);
                                const cbe = cat === "CBE" ? extractCbeScores(item) : null;
                                const stBadge = getAssessmentStatusBadge(item);
                                const enrolled = item.class?._count?.students || 0;
                                const subs = item._count?.submissions || 0;
                                const pct = enrolled > 0 ? Math.min(100, Math.round((subs / enrolled) * 100)) : 0;
                                const manual = isManualGradingRequired(item);
                                const pendingManual = manual
                                    ? (item.submissions || []).filter((s: any) => s.status === "SUBMITTED").length
                                    : 0;

                                return (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                                        <td className="p-3.5">
                                            <button
                                                type="button"
                                                onClick={() => void loadExamDetail(item.id, "DETAIL")}
                                                className="font-black text-slate-900 dark:text-slate-100 hover:text-primary text-left"
                                            >
                                                {item.title}
                                            </button>
                                            <div className="flex items-center gap-1.5 mt-1">
                                                <span
                                                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${cat === "CBP"
                                                        ? "bg-purple-100 text-purple-700"
                                                        : cat === "CBE"
                                                            ? "bg-indigo-100 text-indigo-700"
                                                            : "bg-blue-100 text-blue-700"
                                                        }`}
                                                >
                                                    {cat}
                                                </span>
                                                <span className="text-[10px] text-slate-400">
                                                    Closes{" "}
                                                    {new Date(item.endAt).toLocaleDateString("en-GB", {
                                                        day: "2-digit",
                                                        month: "short",
                                                    })}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-3.5">
                                            <UniPortTargetAudienceCell
                                                assessmentTitle={item.title}
                                                subjectName={item.subject?.name || "General Subject"}
                                                category={cat}
                                                classNameLabel={item.class?.name || "All Classes"}
                                                arms={item.class?.arms}
                                                targetArmIds={item.targetArmIds}
                                                singleArmName={item.classArm?.name}
                                                enrolledCount={enrolled}
                                                submissionsCount={subs}
                                                onViewResults={() =>
                                                    void loadExamDetail(item.id, "EXAM_RESULTS", "HUB")
                                                }
                                                onManage={() => void loadExamDetail(item.id, "DETAIL")}
                                            />
                                        </td>
                                        <td className="p-3.5">
                                            <p className="font-bold">
                                                {item._count?.questions || 0}{" "}
                                                {cat === "CBP" ? "tasks" : "questions"} · {item.totalScore} pts
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {cbe
                                                    ? `MCQ ${cbe.cbtScore} / Prac ${cbe.practicalScore}`
                                                    : `${item.duration} mins`}
                                            </p>
                                        </td>
                                        <td className="p-3.5 min-w-[130px]">
                                            <div className="flex justify-between text-[11px] font-bold">
                                                <span>
                                                    {subs}
                                                    {enrolled > 0 ? ` / ${enrolled}` : " scripts"}
                                                </span>
                                                {enrolled > 0 && <span>{pct}%</span>}
                                            </div>
                                            {enrolled > 0 && (
                                                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mt-1">
                                                    <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
                                                </div>
                                            )}
                                            {pendingManual > 0 && (
                                                <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                                                    {pendingManual} ungraded
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-3.5">
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 ${stBadge.tone === "live"
                                                    ? "bg-emerald-100 text-emerald-700"
                                                    : stBadge.tone === "published"
                                                        ? "bg-blue-100 text-blue-700"
                                                        : stBadge.tone === "closed"
                                                            ? "bg-rose-100 text-rose-700"
                                                            : "bg-slate-100 text-slate-600"
                                                    }`}
                                            >
                                                {stBadge.tone === "live" ? (
                                                    <CheckCircle2 className="w-3 h-3" />
                                                ) : (
                                                    <Clock className="w-3 h-3" />
                                                )}
                                                {stBadge.label}
                                            </span>
                                        </td>
                                        <td className="p-3.5 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    disabled={
                                                        pdfLoadingId === item.id ||
                                                        (item._count?.questions || 0) === 0
                                                    }
                                                    onClick={() => void handleOpenExamPdf(item.id)}
                                                    className="px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 text-indigo-700 font-bold disabled:opacity-40 inline-flex items-center gap-1"
                                                >
                                                    {pdfLoadingId === item.id ? (
                                                        <Loader2 className="w-3 h-3 animate-spin" />
                                                    ) : (
                                                        <FileText className="w-3 h-3" />
                                                    )}
                                                    PDF
                                                </button>
                                                {subs > 0 && (
                                                    <button
                                                        type="button"
                                                        disabled={bulkResetBusy}
                                                        onClick={() =>
                                                            setBulkResetTarget({
                                                                id: item.id,
                                                                title: item.title,
                                                                count: subs,
                                                                cat,
                                                                kind: hub === "ASSIGNMENT" ? "Assignment" : "Exam",
                                                            })
                                                        }
                                                        title={`Reset all ${subs} attempt(s)`}
                                                        className="px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100 font-bold inline-flex items-center gap-1"
                                                    >
                                                        <RotateCcw className="w-3 h-3" />
                                                        Reset All
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => void loadExamDetail(item.id, "EXAM_RESULTS", "HUB")}
                                                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold"
                                                >
                                                    Results
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => void loadExamDetail(item.id, "DETAIL")}
                                                    className="px-3 py-1.5 rounded-lg bg-primary text-white font-bold"
                                                >
                                                    Manage
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            <AssessmentFormModal
                open={Boolean(createModalHub)}
                mode="create"
                hubMode={createModalHub || "TEST_EXAM"}
                classes={classes}
                onClose={() => setCreateModalHub(null)}
                onToast={onToast}
                onSave={async (payload) => {
                    const res = await postCbtAction({ action: "CREATE_EXAM", ...payload });
                    onToast?.("Assessment created in Draft mode.");
                    await loadHub();
                    if (res?.exam?.id) void loadExamDetail(res.exam.id, "DETAIL");
                }}
            />

            <ExportExamPaperModal
                open={Boolean(pdfExam)}
                exam={pdfExam}
                onClose={() => setPdfExam(null)}
                onToast={onToast}
            />

            <AdminConfirmRemoveModal
                open={Boolean(bulkResetTarget)}
                title="Reset All Student Attempts"
                description={
                    bulkResetTarget
                        ? `Permanently erase all ${bulkResetTarget.count} student attempt(s) for "${bulkResetTarget.title}" (${bulkResetTarget.cat} ${bulkResetTarget.kind})? Candidates will have to retake from scratch.`
                        : ""
                }
                confirmLabel={bulkResetTarget ? `Reset All (${bulkResetTarget.count})` : "Reset All"}
                loading={bulkResetBusy}
                onCancel={() => setBulkResetTarget(null)}
                onConfirm={async () => {
                    if (!bulkResetTarget) return;
                    const target = bulkResetTarget;
                    setBulkResetBusy(true);
                    try {
                        const res = await postCbtAction({
                            action: "BULK_RESET_SUBMISSIONS",
                            examId: target.id,
                            mode: "ALL",
                        });
                        setBulkResetTarget(null);
                        onToast?.(
                            `${res?.resetCount ?? target.count} student attempt(s) reset for "${target.title}".`
                        );
                        await loadHub();
                    } catch (e: any) {
                        onToast?.(e?.message || "Failed to reset student attempts.");
                    } finally {
                        setBulkResetBusy(false);
                    }
                }}
            />
        </div>
    );
}
