import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ArrowDown,
    ArrowUp,
    BookOpen,
    CheckCircle2,
    CloudOff,
    Copy,
    Download,
    Edit3,
    Eye,
    FileDown,
    FileSpreadsheet,
    FileText,
    FolderTree,
    Plus,
    RotateCcw,
    Save,
    Send,
    Settings2,
    ShieldCheck,
    Sparkles,
    Trash2,
    X,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { getSharedModuleVaultScope } from "../../lib/backgroundSyncService";
import {
    BLOOM_VERBS,
    clearLocalDraftRecovery,
    createDefaultPresentationRows,
    getStatusBadgeStyle,
    type LessonNoteContentPayload,
    type LessonNoteRecord,
    type LessonNoteSectionDef,
    type PresentationTableRow,
    readLocalDraftRecovery,
    renderSafeLessonNoteHtml,
    saveLocalDraftRecovery,
    sumPresentationDuration,
    validateLessonNoteForSubmit,
} from "../../lib/lessonNoteHelpers";
import { uniportSyncEngine } from "../../lib/offlineSync";
import {
    persistPortalSnapshot,
    portalFetch,
    portalFetchBlob,
    portalFetchWithVault,
} from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import { subscribeVaultKey, subscribeVaultReconcile } from "../../lib/portalQueryStore";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { PortalHeroHeader } from "./PortalHeroHeader";
import { QuestionRichEditor } from "./QuestionRichEditor";
import { OfflineColdNotice, SectionSkeleton } from "./SectionSkeleton";

interface InAppLessonNoteStudioProps {
    session: PortalSessionState;
    mode: "teacher" | "oversight";
    campusId?: string;
    directorCampuses?: Array<{ id: string; campusName?: string | null; name?: string | null }>;
    isOnline?: boolean;
    onOpenDocument: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}

interface WorkspacePayload {
    settings: {
        approvalMode: "DIRECT_TO_ADMIN" | "HOD_THEN_ADMIN" | "HOD_FINAL";
        defaultWeeksPerTerm: number;
        preventDuplicateWeekNote: boolean;
        autoLockAfterApproval: boolean;
        useStructuredPresentationTable: boolean;
    };
    templates: Array<{
        id: string;
        name: string;
        description?: string | null;
        departmentId?: string | null;
        isDefault: boolean;
        sections: LessonNoteSectionDef[];
    }>;
    departments: Array<{
        id: string;
        name: string;
        hodTeacherId?: string | null;
        hodTeacherName?: string | null;
        subjectCount: number;
        subjectIds: string[];
    }>;
    sessions: Array<{
        id: string;
        name: string;
        terms: Array<{ id: string; name: string }>;
    }>;
    activeSessionId: string | null;
    activeTermId: string | null;
    classes: Array<{
        id: string;
        name: string;
        arms?: Array<{ id: string; name: string }>;
    }>;
    subjects: Array<{
        id: string;
        name: string;
        classId: string;
        classArmId?: string | null;
        departmentId?: string | null;
        class?: { id: string; name: string };
    }>;
    assignedSubjects: Array<{
        id: string;
        name: string;
        classId: string;
        classArmId?: string | null;
        departmentId?: string | null;
        class?: { id: string; name: string };
    }>;
    teacherProfile?: {
        teacherId: string;
        name: string;
        email: string;
        isHod: boolean;
        hodDepartments: Array<{ id: string; name: string; subjectIds: string[] }>;
    } | null;
    stats: {
        totalPrepared: number;
        draft: number;
        submittedHod: number;
        submittedAdmin: number;
        returned: number;
        approved: number;
        totalExpected: number;
        outstanding: number;
        hodPendingCount: number;
        adminPendingCount: number;
    };
    notes: LessonNoteRecord[];
    curriculumSchedule?: {
        weekOneVerified?: boolean;
        currentVerifiedWeekNumber?: number | null;
        plannedTeachingWeeks?: number;
        weeks?: Array<{
            weekNumber: number;
            effectiveStartDate?: string | null;
            effectiveEndDate?: string | null;
            dateRangeLabel?: string | null;
        }>;
    } | null;
    approvedSchemes?: Array<{
        id: string;
        classId: string;
        subjectId: string;
        classArmId?: string | null;
        appliesToAllClassArms: boolean;
        currentVersion: number;
        weeks: Array<{
            id: string;
            weekNumber: number;
            topic: string;
            subtopic?: string | null;
            learningObjectives?: string[];
            contentOutline?: string | null;
            suggestedActivities?: string | null;
            teachingResources?: string | null;
            evaluationPrompt?: string | null;
            effectiveStartDate?: string | null;
            effectiveEndDate?: string | null;
        }>;
    }>;
    complianceByTeacher?: Array<{
        teacherId: string;
        teacherName: string;
        email: string;
        assignedSubjectCount: number;
        expected: number;
        prepared: number;
        submitted: number;
        approved: number;
        returned: number;
        outstanding: number;
        compliancePct: number;
        weekStatuses: string[];
    }>;
}

const WEEK_MATRIX_STYLE: Record<string, string> = {
    APPROVED: "bg-emerald-500 text-white",
    SUBMITTED: "bg-indigo-500 text-white",
    RETURNED: "bg-amber-500 text-white",
    DRAFT: "bg-slate-400 text-white",
    MISSING: "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500",
};

export function InAppLessonNoteStudio({
    session,
    mode,
    campusId,
    directorCampuses = [],
    isOnline = true,
    onOpenDocument,
    onToast,
}: InAppLessonNoteStudioProps) {
    const [selectedCampusId, setSelectedCampusId] = useState(
        campusId || directorCampuses[0]?.id || session.activeCampusId || session.user.schoolId || ""
    );
    const effectiveCampusId = selectedCampusId || campusId || session.activeCampusId || session.user.schoolId || "default";
    const vaultScope = useMemo(
        () => getSharedModuleVaultScope(session, effectiveCampusId),
        [session, effectiveCampusId]
    );
    const vaultKey = `lesson_notes:${effectiveCampusId || "default"}`;

    const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [subTab, setSubTab] = useState<
        "my_notes" | "editor" | "hod_queue" | "queue" | "compliance" | "departments" | "templates"
    >(mode === "teacher" ? "my_notes" : "queue");

    // Filters
    const [filterStatus, setFilterStatus] = useState("ALL");
    const [filterClassId, setFilterClassId] = useState("");
    const [filterSubjectId, setFilterSubjectId] = useState("");
    const [filterSearch, setFilterSearch] = useState("");

    // Author Editor State
    const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
    const [noteStatus, setNoteStatus] = useState<string>("DRAFT");
    const [subjectId, setSubjectId] = useState("");
    const [classId, setClassId] = useState("");
    const [targetArmIds, setTargetArmIds] = useState<string[]>([]);
    const [templateId, setTemplateId] = useState("");
    const [sessionId, setSessionId] = useState("");
    const [termId, setTermId] = useState("");
    const [weekNumber, setWeekNumber] = useState(1);
    const [lessonDate, setLessonDate] = useState("");
    const [durationMinutes, setDurationMinutes] = useState(40);
    const [periodLabel, setPeriodLabel] = useState("");
    const [topic, setTopic] = useState("");
    const [subtopic, setSubtopic] = useState("");
    const [schemeWeekId, setSchemeWeekId] = useState("");
    const [deviationReason, setDeviationReason] = useState("");
    const [editingSchemeVersionChanged, setEditingSchemeVersionChanged] = useState(false);
    const [editingLatestSchemeVersion, setEditingLatestSchemeVersion] = useState<number | null>(null);
    const [sectionsMap, setSectionsMap] = useState<Record<string, string>>({});
    const [presentationRows, setPresentationRows] = useState<PresentationTableRow[]>(
        createDefaultPresentationRows
    );
    const [lastReturnFeedback, setLastReturnFeedback] = useState<string | null>(null);
    const [recoveryAvailable, setRecoveryAvailable] = useState<{ savedAt: number; payload: any } | null>(
        null
    );
    const [savingNote, setSavingNote] = useState(false);

    // Inspection / Review modal
    const [previewNote, setPreviewNote] = useState<LessonNoteRecord | null>(null);
    const [reviewComment, setReviewComment] = useState("");
    const [reviewSubmitting, setReviewSubmitting] = useState(false);
    const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);

    // Department & Template management (Oversight mode)
    const [deptModalOpen, setDeptModalOpen] = useState(false);
    const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
    const [deptName, setDeptName] = useState("");
    const [deptHodTeacherId, setDeptHodTeacherId] = useState("");
    const [deptSubjectIds, setDeptSubjectIds] = useState<string[]>([]);

    const [settingsDraft, setSettingsDraft] = useState<WorkspacePayload["settings"] | null>(null);
    const [editingTplId, setEditingTplId] = useState("");
    const [tplName, setTplName] = useState("");
    const [tplSections, setTplSections] = useState<LessonNoteSectionDef[]>([]);
    const [tplIsDefault, setTplIsDefault] = useState(false);

    const hydrateDefaultsFromWorkspace = useCallback((ws: WorkspacePayload) => {
        setSettingsDraft(ws.settings);
        if (!sessionId && ws.activeSessionId) setSessionId(ws.activeSessionId);
        if (!termId && ws.activeTermId) setTermId(ws.activeTermId);
        if (ws.templates?.length > 0 && !templateId) {
            const def = ws.templates.find((t) => t.isDefault) || ws.templates[0]!;
            setTemplateId(def.id);
        }
        if (ws.templates?.length > 0 && !editingTplId) {
            const def = ws.templates.find((t) => t.isDefault) || ws.templates[0]!;
            setEditingTplId(def.id);
            setTplName(def.name);
            setTplIsDefault(def.isDefault);
            setTplSections(def.sections);
        }
        if (ws.assignedSubjects?.length > 0 && !subjectId) {
            const first = ws.assignedSubjects[0]!;
            setSubjectId(first.id);
            setClassId(first.classId);
        }
    }, [editingTplId, sessionId, subjectId, templateId, termId]);

    const loadWorkspace = useCallback(
        async (forceRefresh = false) => {
            try {
                if (!workspace) setLoading(true);
                setError(null);
                const url = PORTAL_ENDPOINTS.LESSON_NOTES({
                    campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
                    scope: "all",
                });
                if (forceRefresh && isOnline) {
                    const fresh = await portalFetch<WorkspacePayload>(url, {
                        token: session.token,
                        campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
                    });
                    if (fresh) {
                        setWorkspace(fresh);
                        hydrateDefaultsFromWorkspace(fresh);
                        await persistPortalSnapshot(vaultScope, vaultKey, fresh);
                    }
                    return;
                }
                const res = await portalFetchWithVault<WorkspacePayload>(
                    vaultScope,
                    vaultKey,
                    url,
                    {
                        token: session.token,
                        campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
                    },
                    (fresh) => {
                        setWorkspace(fresh);
                        hydrateDefaultsFromWorkspace(fresh);
                    }
                );
                if (res.data) {
                    setWorkspace(res.data);
                    hydrateDefaultsFromWorkspace(res.data);
                }
            } catch (err: any) {
                setError(err?.message || "Failed to load Lesson Note Studio");
            } finally {
                setLoading(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [effectiveCampusId, session.token, vaultKey, vaultScope]
    );

    useEffect(() => {
        void loadWorkspace();
    }, [loadWorkspace]);

    useEffect(() => {
        const unsub1 = subscribeVaultKey<WorkspacePayload>(vaultScope, vaultKey, (entry) => {
            if (entry?.data) {
                setWorkspace(entry.data);
                hydrateDefaultsFromWorkspace(entry.data);
            }
        });
        const unsub2 = subscribeVaultReconcile(() => {
            void loadWorkspace(true);
        });
        return () => {
            unsub1();
            unsub2();
        };
    }, [hydrateDefaultsFromWorkspace, loadWorkspace, vaultKey, vaultScope]);

    // Check crash recovery draft on mount
    useEffect(() => {
        const key = editingNoteId || "new";
        const recovered = readLocalDraftRecovery<any>(session.user.id, key);
        if (recovered && recovered.payload?.topic && !topic) {
            setRecoveryAvailable(recovered);
        } else {
            setRecoveryAvailable(null);
        }
    }, [editingNoteId, session.user.id, topic]);

    // Auto-save crash recovery snapshot while composing
    useEffect(() => {
        if (subTab !== "editor") return;
        const key = editingNoteId || "new";
        const hasData =
            Boolean(topic.trim()) ||
            Object.values(sectionsMap).some((v) => v && v.replace(/<[^>]+>/g, "").trim().length > 0);
        if (!hasData) return;
        saveLocalDraftRecovery(session.user.id, key, {
            subjectId,
            classId,
            targetArmIds,
            templateId,
            sessionId,
            termId,
            weekNumber,
            lessonDate,
            durationMinutes,
            periodLabel,
            topic,
            subtopic,
            sectionsMap,
            presentationRows,
        });
    }, [
        subTab,
        editingNoteId,
        session.user.id,
        subjectId,
        classId,
        targetArmIds,
        templateId,
        sessionId,
        termId,
        weekNumber,
        lessonDate,
        durationMinutes,
        periodLabel,
        topic,
        subtopic,
        sectionsMap,
        presentationRows,
    ]);

    const activeTemplateSections = useMemo(() => {
        const tpl =
            workspace?.templates.find((t) => t.id === templateId) ||
            workspace?.templates.find((t) => t.isDefault) ||
            workspace?.templates[0];
        return (tpl?.sections || [])
            .filter((s) => s.enabled)
            .sort((a, b) => a.order - b.order);
    }, [templateId, workspace?.templates]);

    const selectedClassObj = useMemo(
        () => workspace?.classes.find((c) => c.id === classId) || null,
        [classId, workspace?.classes]
    );

    const matchedApprovedScheme = useMemo(() => {
        if (!workspace?.approvedSchemes?.length || !subjectId || !classId) return null;
        return (
            workspace.approvedSchemes.find(
                (sch) => sch.subjectId === subjectId && sch.classId === classId
            ) || null
        );
    }, [workspace?.approvedSchemes, subjectId, classId]);

    const selectedSchemeWeek = useMemo(() => {
        if (!matchedApprovedScheme) return null;
        if (schemeWeekId) {
            const byId = matchedApprovedScheme.weeks.find((w) => w.id === schemeWeekId);
            if (byId) return byId;
        }
        return matchedApprovedScheme.weeks.find((w) => w.weekNumber === weekNumber) || null;
    }, [matchedApprovedScheme, schemeWeekId, weekNumber]);

    const hasTopicDeviation = useMemo(() => {
        if (!selectedSchemeWeek || !topic.trim()) return false;
        const planned = selectedSchemeWeek.topic.trim().toLowerCase();
        const actual = topic.trim().toLowerCase();
        return Boolean(planned && actual && planned !== actual);
    }, [selectedSchemeWeek, topic]);

    function applySchemeWeekToEditor(wkId: string) {
        if (!matchedApprovedScheme) return;
        const wk = matchedApprovedScheme.weeks.find((w) => w.id === wkId);
        if (!wk) return;
        setSchemeWeekId(wk.id);
        setWeekNumber(wk.weekNumber);
        if (wk.effectiveStartDate) {
            setLessonDate(String(wk.effectiveStartDate).slice(0, 10));
        }
        setTopic(wk.topic || "");
        if (wk.subtopic) setSubtopic(wk.subtopic);
        setSectionsMap((prev) => {
            const next = { ...prev };
            if (wk.learningObjectives?.length && !next.instructionalObjectives) {
                next.instructionalObjectives = `<ul>${wk.learningObjectives
                    .map((o) => `<li>${o}</li>`)
                    .join("")}</ul>`;
            }
            if (wk.teachingResources && !next.instructionalMaterials) {
                next.instructionalMaterials = `<p>${wk.teachingResources}</p>`;
            }
            if (wk.contentOutline && !next.lessonContent) {
                next.lessonContent = `<p>${wk.contentOutline}</p>`;
            }
            if (wk.evaluationPrompt && !next.evaluation) {
                next.evaluation = `<p>${wk.evaluationPrompt}</p>`;
            }
            return next;
        });
        onToast?.(`Populated Week ${wk.weekNumber} from Approved Scheme (v${matchedApprovedScheme.currentVersion}).`);
    }

    function openBlankEditor() {
        setEditingNoteId(null);
        setNoteStatus("DRAFT");
        const firstSub = workspace?.assignedSubjects?.[0];
        setSubjectId(firstSub?.id || "");
        setClassId(firstSub?.classId || "");
        setTargetArmIds([]);
        setWeekNumber(workspace?.curriculumSchedule?.currentVerifiedWeekNumber || 1);
        setLessonDate("");
        setDurationMinutes(40);
        setPeriodLabel("");
        setTopic("");
        setSubtopic("");
        setSchemeWeekId("");
        setDeviationReason("");
        setEditingSchemeVersionChanged(false);
        setEditingLatestSchemeVersion(null);
        setSectionsMap({});
        setPresentationRows(createDefaultPresentationRows());
        setLastReturnFeedback(null);
        setSubTab("editor");
    }

    function openExistingInEditor(note: LessonNoteRecord) {
        setEditingNoteId(note.id);
        setNoteStatus(note.status);
        setSubjectId(note.subjectId);
        setClassId(note.classId);
        setTargetArmIds(note.targetArmIds || []);
        setTemplateId(note.templateId || workspace?.templates.find((t) => t.isDefault)?.id || "");
        setSessionId(note.sessionId);
        setTermId(note.termId);
        setWeekNumber(note.weekNumber);
        setLessonDate(note.lessonDate ? note.lessonDate.slice(0, 10) : "");
        setDurationMinutes(note.durationMinutes || 40);
        setPeriodLabel(note.periodLabel || "");
        setTopic(note.topic);
        setSubtopic(note.subtopic || "");
        setSchemeWeekId(note.schemeWeekId || "");
        setDeviationReason(note.deviationReason || "");
        setEditingSchemeVersionChanged(Boolean(note.schemeVersionChanged));
        setEditingLatestSchemeVersion(note.latestSchemeVersion ?? null);
        setSectionsMap(note.content?.sections || {});
        setPresentationRows(
            note.content?.presentationRows?.length
                ? note.content.presentationRows
                : createDefaultPresentationRows()
        );
        const latestRet = (note.reviews || []).find((r) => r.action === "RETURNED");
        setLastReturnFeedback(latestRet?.comment || null);
        setSubTab("editor");
    }

    async function handleUploadDiagram(file: File): Promise<string | null> {
        if (!navigator.onLine) {
            throw new Error("Offline diagram mode");
        }
        const fd = new FormData();
        fd.append("file", file);
        const url = PORTAL_ENDPOINTS.LESSON_NOTE_UPLOAD_DIAGRAM(
            effectiveCampusId === "default" ? undefined : effectiveCampusId
        );
        const res = await portalFetch<{ ok: boolean; fileUrl: string }>(url, {
            method: "POST",
            token: session.token,
            campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
            body: fd,
        });
        return res?.fileUrl || null;
    }

    async function handleSaveOrSubmitNote(submitForReview: boolean) {
        if (!subjectId || !classId || !sessionId || !termId) {
            onToast?.("Select subject, class, session, and term first.");
            return;
        }
        const contentPayload: LessonNoteContentPayload = {
            sections: sectionsMap,
            presentationRows,
        };
        if (submitForReview) {
            const missing = validateLessonNoteForSubmit(
                topic,
                contentPayload,
                activeTemplateSections
            );
            if (missing.length > 0) {
                onToast?.(`Complete required sections first: ${missing.join(", ")}`);
                return;
            }
        } else if (!topic.trim()) {
            onToast?.("Enter a lesson topic before saving.");
            return;
        }

        try {
            setSavingNote(true);
            const isTempNew = !editingNoteId;
            const localId = editingNoteId || `ln_temp_${Date.now()}`;
            const subObj = workspace?.assignedSubjects.find((s) => s.id === subjectId);
            const clsObj = workspace?.classes.find((c) => c.id === classId);
            const sessObj = workspace?.sessions.find((s) => s.id === sessionId);
            const termObj = sessObj?.terms.find((t) => t.id === termId);

            const actionName = submitForReview ? "LESSON_NOTE_SUBMIT" : "LESSON_NOTE_SAVE";
            const mutationPayload = {
                ...(editingNoteId ? { id: editingNoteId } : {}),
                sessionId,
                termId,
                classId,
                targetArmIds,
                subjectId,
                templateId: templateId || undefined,
                weekNumber,
                lessonDate: lessonDate || null,
                durationMinutes,
                periodLabel: periodLabel || null,
                topic: topic.trim(),
                subtopic: subtopic.trim() || null,
                schemeWeekId: selectedSchemeWeek?.id || schemeWeekId || null,
                deviationReason: hasTopicDeviation
                    ? deviationReason.trim() || null
                    : null,
                sectionsContent: contentPayload,
                submitForReview,
            };

            const optimisticRecord: LessonNoteRecord = {
                id: localId,
                schoolId: effectiveCampusId,
                teacherId: workspace?.teacherProfile?.teacherId || "",
                teacherName: workspace?.teacherProfile?.name || session.user.name,
                sessionId,
                sessionName: sessObj?.name || "",
                termId,
                termName: termObj?.name || "",
                classId,
                className: clsObj?.name || subObj?.class?.name || "",
                targetArmIds,
                subjectId,
                subjectName: subObj?.name || "",
                departmentId: subObj?.departmentId || null,
                templateId: templateId || null,
                weekNumber,
                lessonDate: lessonDate || null,
                durationMinutes,
                periodLabel: periodLabel || null,
                topic: topic.trim(),
                subtopic: subtopic.trim() || null,
                content: contentPayload,
                status: submitForReview ? "SUBMITTED_ADMIN" : noteStatus === "RETURNED" ? "RETURNED" : "DRAFT",
                currentVersion: 1,
                updatedAt: new Date().toISOString(),
                _localQueued: !isOnline,
            };

            if (workspace) {
                const withoutCurrent = workspace.notes.filter((n) => n.id !== localId);
                const nextWorkspace: WorkspacePayload = {
                    ...workspace,
                    notes: [optimisticRecord, ...withoutCurrent],
                };
                setWorkspace(nextWorkspace);
                await persistPortalSnapshot(vaultScope, vaultKey, nextWorkspace);
            }

            const enqueueRes = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: effectiveCampusId === "default" ? null : effectiveCampusId,
                activeClassId: session.activeClassId,
                action: actionName,
                label: `${submitForReview ? "Submit" : "Save"} Lesson Note: ${topic.trim()} (Wk ${weekNumber})`,
                payload: mutationPayload,
                token: session.token,
                clientTempId: isTempNew ? localId : undefined,
            });

            clearLocalDraftRecovery(session.user.id, editingNoteId || "new");
            if (enqueueRes.syncedImmediately) {
                onToast?.(
                    submitForReview
                        ? "Lesson note submitted for review!"
                        : "Lesson note draft saved and synced."
                );
                await loadWorkspace(true);
            } else {
                onToast?.(
                    `Saved locally offline! "${topic.trim()}" will auto-sync once internet returns.`
                );
            }
            if (submitForReview) {
                setSubTab("my_notes");
            } else {
                setEditingNoteId(localId);
            }
        } catch (err: any) {
            onToast?.(err?.message || "Failed to save lesson note");
        } finally {
            setSavingNote(false);
        }
    }

    async function handleDuplicateNote(sourceNoteId: string) {
        try {
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: effectiveCampusId === "default" ? null : effectiveCampusId,
                action: "LESSON_NOTE_DUPLICATE",
                label: "Duplicate Lesson Note",
                payload: { sourceNoteId },
                token: session.token,
            });
            onToast?.(
                res.syncedImmediately
                    ? "Lesson note duplicated as a fresh draft!"
                    : "Duplicate request queued for online sync."
            );
            if (res.syncedImmediately) await loadWorkspace(true);
        } catch (err: any) {
            onToast?.(err?.message || "Duplicate failed");
        }
    }

    async function handleReviewDecision(
        noteId: string,
        decision: "APPROVE" | "RETURN" | "REOPEN"
    ) {
        if (decision === "RETURN" && !reviewComment.trim()) {
            onToast?.("Enter review feedback before returning a lesson note.");
            return;
        }
        try {
            setReviewSubmitting(true);
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: effectiveCampusId === "default" ? null : effectiveCampusId,
                action: "LESSON_NOTE_REVIEW",
                label: `Lesson Note ${decision}: ${previewNote?.topic || noteId}`,
                payload: {
                    noteId,
                    decision,
                    comment: reviewComment.trim() || undefined,
                },
                token: session.token,
            });
            setPreviewNote(null);
            setReviewComment("");
            onToast?.(
                res.syncedImmediately
                    ? `Lesson note ${decision.toLowerCase()}ed successfully.`
                    : `Review action queued offline and will sync automatically.`
            );
            if (res.syncedImmediately) await loadWorkspace(true);
        } catch (err: any) {
            onToast?.(err?.message || "Review failed");
        } finally {
            setReviewSubmitting(false);
        }
    }

    async function handleBatchApprove() {
        if (selectedNoteIds.length === 0) return;
        try {
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: effectiveCampusId === "default" ? null : effectiveCampusId,
                action: "LESSON_NOTE_BATCH_APPROVE",
                label: `Approve ${selectedNoteIds.length} Lesson Notes`,
                payload: { noteIds: selectedNoteIds },
                token: session.token,
            });
            setSelectedNoteIds([]);
            onToast?.(
                res.syncedImmediately
                    ? "Selected lesson notes approved."
                    : "Batch approval queued for sync."
            );
            if (res.syncedImmediately) await loadWorkspace(true);
        } catch (err: any) {
            onToast?.(err?.message || "Batch approval failed");
        }
    }

    function openPdfInViewer(note: LessonNoteRecord) {
        const url = PORTAL_ENDPOINTS.EXPORT_LESSON_NOTE_PDF({
            noteId: note.id,
            campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
        });
        onOpenDocument(
            {
                title: `Week ${note.weekNumber}: ${note.topic}`,
                filename: `LessonNote_Wk${note.weekNumber}_${note.subjectName}.pdf`.replace(
                    /[^a-zA-Z0-9._-]/g,
                    "_"
                ),
                mimeType: "application/pdf",
            },
            () =>
                portalFetchBlob(url, {
                    token: session.token,
                    campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
                })
        );
    }

    async function downloadDocxFile(note: LessonNoteRecord) {
        try {
            const url = PORTAL_ENDPOINTS.EXPORT_LESSON_NOTE_DOCX({
                noteId: note.id,
                campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
            });
            const blob = await portalFetchBlob(url, {
                token: session.token,
                campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
            });
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = `LessonNote_Wk${note.weekNumber}_${note.subjectName}.docx`.replace(
                /[^a-zA-Z0-9._-]/g,
                "_"
            );
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
        } catch (err: any) {
            onToast?.(err?.message || "Word (.docx) download requires internet connection.");
        }
    }

    async function downloadComplianceExcel() {
        try {
            const url = PORTAL_ENDPOINTS.EXPORT_LESSON_NOTE_COMPLIANCE({
                campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
            });
            const blob = await portalFetchBlob(url, {
                token: session.token,
                campusId: effectiveCampusId === "default" ? undefined : effectiveCampusId,
            });
            const blobUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = blobUrl;
            a.download = `LessonNote_Compliance_${new Date().toISOString().slice(0, 10)}.xlsx`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(blobUrl), 2500);
        } catch (err: any) {
            onToast?.(err?.message || "Compliance Excel export failed.");
        }
    }

    async function handlePushToENotes(note: LessonNoteRecord) {
        try {
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: effectiveCampusId === "default" ? null : effectiveCampusId,
                action: "LESSON_NOTE_PUSH_ENOTES",
                label: `Publish Lesson Note to E-Notes: ${note.topic}`,
                payload: { noteId: note.id },
                token: session.token,
            });
            onToast?.(
                res.syncedImmediately
                    ? "Published cleanly to Student E-Notes library!"
                    : "Queued E-Note publication for next online sync."
            );
        } catch (err: any) {
            onToast?.(err?.message || "Failed to publish to E-Notes");
        }
    }

    const myNotesList = useMemo(() => {
        if (!workspace) return [];
        const base =
            mode === "teacher" && workspace.teacherProfile
                ? workspace.notes.filter(
                      (n) => n.teacherId === workspace.teacherProfile!.teacherId
                  )
                : workspace.notes;
        return base.filter((n) => {
            if (filterStatus !== "ALL" && n.status !== filterStatus) return false;
            if (filterClassId && n.classId !== filterClassId) return false;
            if (filterSubjectId && n.subjectId !== filterSubjectId) return false;
            if (
                filterSearch.trim() &&
                !n.topic.toLowerCase().includes(filterSearch.trim().toLowerCase()) &&
                !n.subjectName.toLowerCase().includes(filterSearch.trim().toLowerCase())
            ) {
                return false;
            }
            return true;
        });
    }, [filterClassId, filterSearch, filterStatus, filterSubjectId, mode, workspace]);

    const hodQueueNotes = useMemo(() => {
        if (!workspace?.teacherProfile?.isHod) return [];
        const deptSet = new Set(workspace.teacherProfile.hodDepartments.map((d) => d.id));
        return workspace.notes.filter(
            (n) => n.departmentId && deptSet.has(n.departmentId)
        );
    }, [workspace]);

    if (loading && !workspace) {
        return <SectionSkeleton variant="directory" label="Loading Lesson Note Studio" />;
    }

    if (error && !workspace) {
        return (
            <OfflineColdNotice
                title="Lesson Note Studio Not Synced Offline Yet"
                isOnline={isOnline}
                onRetry={() => void loadWorkspace(true)}
            />
        );
    }

    if (!workspace) return null;

    const totalStepMins = sumPresentationDuration(presentationRows);
    const activeTeacherLocked =
        noteStatus === "SUBMITTED_HOD" ||
        noteStatus === "SUBMITTED_ADMIN" ||
        (noteStatus === "APPROVED" && workspace.settings.autoLockAfterApproval);

    return (
        <div className="space-y-5 pb-12">
            <PortalHeroHeader
                badge={
                    mode === "teacher"
                        ? "Offline-First Lesson Preparation"
                        : "Supervision & Curriculum Control"
                }
                badgeIcon={<BookOpen className="w-3.5 h-3.5" />}
                title={mode === "teacher" ? "Lesson Note Studio" : "Lesson Notes Oversight"}
                subtitle={
                    mode === "teacher"
                        ? "Prepare structured Nigerian Education Board lesson notes with 5-column presentation tables, formulas, and automatic offline sync."
                        : "Inspect teacher submissions, assign departmental HODs, customize lesson note structures, and audit weekly compliance."
                }
                topRight={
                    !isOnline && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-3 py-1 text-[11px] font-bold">
                            <CloudOff className="w-3.5 h-3.5" />
                            Offline Mode Active
                        </span>
                    )
                }
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {mode === "oversight" && directorCampuses.length > 1 && (
                            <select
                                value={effectiveCampusId}
                                onChange={(e) => setSelectedCampusId(e.target.value)}
                                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                            >
                                {directorCampuses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.campusName || c.name}
                                    </option>
                                ))}
                            </select>
                        )}
                        {mode === "teacher" && (
                            <button
                                type="button"
                                onClick={openBlankEditor}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95"
                            >
                                <Plus className="w-4 h-4" />
                                New Lesson Note
                            </button>
                        )}
                    </div>
                }
            />

            {/* KPI Summary Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                    { label: "Prepared", val: workspace.stats.totalPrepared, tone: "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224]" },
                    { label: "Drafts", val: workspace.stats.draft, tone: "border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224]" },
                    { label: "With HOD", val: workspace.stats.hodPendingCount, tone: "border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/30" },
                    { label: "With Principal", val: workspace.stats.adminPendingCount, tone: "border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30" },
                    { label: "Returned", val: workspace.stats.returned, tone: "border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/30" },
                    { label: "Approved", val: workspace.stats.approved, tone: "border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30" },
                ].map((stat) => (
                    <div key={stat.label} className={`rounded-2xl border p-3.5 ${stat.tone}`}>
                        <p className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                            {stat.label}
                        </p>
                        <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                            {stat.val}
                        </p>
                    </div>
                ))}
            </div>

            {/* Sub-Navigation Pills */}
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
                {mode === "teacher" ? (
                    <>
                        <button
                            type="button"
                            onClick={() => setSubTab("my_notes")}
                            className={`rounded-xl px-4 py-2 text-xs font-bold ${
                                subTab === "my_notes"
                                    ? "bg-primary text-white"
                                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            }`}
                        >
                            My Lesson Notes ({myNotesList.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setSubTab("editor")}
                            className={`rounded-xl px-4 py-2 text-xs font-bold ${
                                subTab === "editor"
                                    ? "bg-primary text-white"
                                    : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                            }`}
                        >
                            {editingNoteId ? "Edit Lesson Note" : "Create Lesson Note"}
                        </button>
                        {workspace.teacherProfile?.isHod && (
                            <button
                                type="button"
                                onClick={() => setSubTab("hod_queue")}
                                className={`rounded-xl px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${
                                    subTab === "hod_queue"
                                        ? "bg-indigo-600 text-white"
                                        : "bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800"
                                }`}
                            >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                HOD Review Queue (
                                {hodQueueNotes.filter((n) => n.status === "SUBMITTED_HOD").length})
                            </button>
                        )}
                    </>
                ) : (
                    <>
                        {[
                            { id: "queue", label: "Review Queue", icon: CheckCircle2 },
                            { id: "compliance", label: "Compliance Matrix", icon: FileSpreadsheet },
                            { id: "departments", label: "Departments & HODs", icon: FolderTree },
                            { id: "templates", label: "Templates & Policy", icon: Settings2 },
                        ].map((t) => {
                            const Icon = t.icon;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setSubTab(t.id as any)}
                                    className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold ${
                                        subTab === t.id
                                            ? "bg-primary text-white"
                                            : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
                                    }`}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    {t.label}
                                </button>
                            );
                        })}
                    </>
                )}
            </div>

            {/* TEACHER EDITOR VIEW */}
            {mode === "teacher" && subTab === "editor" && (
                <div className="space-y-5">
                    {recoveryAvailable && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <span className="font-semibold text-amber-900 dark:text-amber-200">
                                Local crash-recovery draft found from{" "}
                                {new Date(recoveryAvailable.savedAt).toLocaleTimeString()}.
                            </span>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const p = recoveryAvailable.payload;
                                        if (p.subjectId) setSubjectId(p.subjectId);
                                        if (p.classId) setClassId(p.classId);
                                        if (p.topic) setTopic(p.topic);
                                        if (p.subtopic) setSubtopic(p.subtopic);
                                        if (p.sectionsMap) setSectionsMap(p.sectionsMap);
                                        if (p.presentationRows) setPresentationRows(p.presentationRows);
                                        setRecoveryAvailable(null);
                                        onToast?.("Draft restored cleanly.");
                                    }}
                                    className="rounded-lg bg-amber-600 px-3 py-1 text-white font-bold"
                                >
                                    Restore Draft
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        clearLocalDraftRecovery(
                                            session.user.id,
                                            editingNoteId || "new"
                                        );
                                        setRecoveryAvailable(null);
                                    }}
                                    className="rounded-lg border border-amber-300 px-2.5 py-1 font-bold text-amber-800 dark:text-amber-200"
                                >
                                    Dismiss
                                </button>
                            </div>
                        </div>
                    )}

                    {lastReturnFeedback && noteStatus === "RETURNED" && (
                        <div className="rounded-xl border-l-4 border-rose-500 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs text-rose-800 dark:text-rose-200">
                            <p className="font-extrabold uppercase tracking-wide mb-1">
                                Reviewer Revision Notes
                            </p>
                            <p>{lastReturnFeedback}</p>
                        </div>
                    )}

                    {activeTeacherLocked && (
                        <div className="rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/40 dark:border-indigo-800 p-3.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200">
                            This note is currently locked ({noteStatus.replace(/_/g, " ")}). Duplicate
                            it to prepare a new class or next week&apos;s edition.
                        </div>
                    )}

                    {editingSchemeVersionChanged && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-3.5 text-xs font-semibold text-amber-900 dark:text-amber-200">
                            Approved Scheme Updated (v{editingLatestSchemeVersion || "latest"}): Review weekly alignment or re-apply from the Scheme dropdown below before submitting.
                        </div>
                    )}

                    {matchedApprovedScheme && (
                        <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                            <div>
                                <div className="font-black text-indigo-950 dark:text-indigo-200">
                                    Approved Termly Scheme Available (v
                                    {matchedApprovedScheme.currentVersion})
                                </div>
                                <div className="text-[11px] text-indigo-700 dark:text-indigo-300">
                                    Select a weekly plan to populate Topic, Subtopic, Objectives, Resources, and verified start dates.
                                </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    disabled={activeTeacherLocked}
                                    value={selectedSchemeWeek?.id || schemeWeekId}
                                    onChange={(e) => {
                                        setSchemeWeekId(e.target.value);
                                        if (e.target.value) {
                                            applySchemeWeekToEditor(e.target.value);
                                        }
                                    }}
                                    className="rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold"
                                >
                                    <option value="">Choose Scheme Week to Apply...</option>
                                    {matchedApprovedScheme.weeks.map((wk) => (
                                        <option key={wk.id} value={wk.id}>
                                            Wk {wk.weekNumber}: {wk.topic || "Untitled"}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}

                    {/* Auto-Hydrated Header Card (Sections 1-6) */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                            <div className="text-xs text-slate-600 dark:text-slate-300">
                                <span className="font-bold text-slate-900 dark:text-white">
                                    Teacher:
                                </span>{" "}
                                {workspace.teacherProfile?.name || session.user.name}
                            </div>
                            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                Sections 1–5 Auto-Hydrated
                            </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div>
                                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                                    Assigned Subject &amp; Class
                                </label>
                                <select
                                    disabled={activeTeacherLocked}
                                    value={subjectId}
                                    onChange={(e) => {
                                        const sub = workspace.assignedSubjects.find(
                                            (s) => s.id === e.target.value
                                        );
                                        setSubjectId(e.target.value);
                                        if (sub) setClassId(sub.classId);
                                    }}
                                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
                                >
                                    <option value="">Select assigned subject...</option>
                                    {workspace.assignedSubjects.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} ({s.class?.name || "Class"})
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                                    Session &amp; Term
                                </label>
                                <select
                                    disabled={activeTeacherLocked}
                                    value={termId}
                                    onChange={(e) => setTermId(e.target.value)}
                                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
                                >
                                    {workspace.sessions.flatMap((s) =>
                                        s.terms.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {s.name} — {t.name}
                                            </option>
                                        ))
                                    )}
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                                        Week #
                                    </label>
                                    <input
                                        disabled={activeTeacherLocked}
                                        type="number"
                                        min={1}
                                        max={20}
                                        value={weekNumber}
                                        onChange={(e) => setWeekNumber(Number(e.target.value) || 1)}
                                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
                                    />
                                </div>
                                <div>
                                    <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                                        Mins
                                    </label>
                                    <input
                                        disabled={activeTeacherLocked}
                                        type="number"
                                        min={10}
                                        max={240}
                                        value={durationMinutes}
                                        onChange={(e) =>
                                            setDurationMinutes(Number(e.target.value) || 40)
                                        }
                                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                                    Date &amp; Template
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    <input
                                        disabled={activeTeacherLocked}
                                        type="date"
                                        value={lessonDate}
                                        onChange={(e) => setLessonDate(e.target.value)}
                                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-[11px]"
                                    />
                                    <select
                                        disabled={activeTeacherLocked}
                                        value={templateId}
                                        onChange={(e) => setTemplateId(e.target.value)}
                                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-2 text-[11px] font-semibold"
                                    >
                                        {workspace.templates.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {t.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        </div>

                        {selectedClassObj?.arms && selectedClassObj.arms.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-bold text-slate-600 dark:text-slate-400">
                                    Target Arms:
                                </span>
                                {selectedClassObj.arms.map((arm) => {
                                    const picked = targetArmIds.includes(arm.id);
                                    return (
                                        <button
                                            key={arm.id}
                                            type="button"
                                            disabled={activeTeacherLocked}
                                            onClick={() =>
                                                setTargetArmIds((prev) =>
                                                    picked
                                                        ? prev.filter((id) => id !== arm.id)
                                                        : [...prev, arm.id]
                                                )
                                            }
                                            className={`rounded-full px-2.5 py-0.5 font-bold border ${
                                                picked
                                                    ? "bg-primary text-white border-primary"
                                                    : "bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-300 dark:border-slate-700"
                                            }`}
                                        >
                                            {arm.name}
                                        </button>
                                    );
                                })}
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div>
                                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                                    Lesson Topic *
                                </label>
                                <input
                                    disabled={activeTeacherLocked}
                                    value={topic}
                                    onChange={(e) => setTopic(e.target.value)}
                                    placeholder="e.g., Quadratic Equations by Factorization"
                                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold text-sm"
                                />
                                {hasTopicDeviation && (
                                    <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 p-2.5 space-y-1.5">
                                        <div className="text-[11px] font-bold text-amber-900 dark:text-amber-200">
                                            Topic differs from Scheme Week {selectedSchemeWeek?.weekNumber} plan (&ldquo;{selectedSchemeWeek?.topic}&rdquo;). Reason sent for HOD review:
                                        </div>
                                        <input
                                            disabled={activeTeacherLocked}
                                            value={deviationReason}
                                            onChange={(e) => setDeviationReason(e.target.value)}
                                            placeholder="Optional justification for topic adjustment..."
                                            className="w-full rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                                        />
                                    </div>
                                )}
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                <div>
                                    <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                                        Sub-Topic
                                    </label>
                                    <input
                                        disabled={activeTeacherLocked}
                                        value={subtopic}
                                        onChange={(e) => setSubtopic(e.target.value)}
                                        placeholder="Optional focus area"
                                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                                    />
                                </div>
                                <div>
                                    <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                                        Period Label
                                    </label>
                                    <input
                                        disabled={activeTeacherLocked}
                                        value={periodLabel}
                                        onChange={(e) => setPeriodLabel(e.target.value)}
                                        placeholder="e.g., 2nd & 3rd Period"
                                        className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Dynamic Sections */}
                    {activeTemplateSections.map((sec) => (
                        <div
                            key={sec.key}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                    <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                                        {sec.label}
                                        {sec.required && (
                                            <span className="text-[10px] font-bold uppercase text-rose-600 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded-full">
                                                Required
                                            </span>
                                        )}
                                    </h4>
                                    {sec.helpText && (
                                        <p className="text-[11px] text-slate-500 mt-0.5">{sec.helpText}</p>
                                    )}
                                </div>
                                {sec.kind === "presentation_table" && (
                                    <div className="flex items-center gap-2 text-xs">
                                        <span
                                            className={`font-bold px-2.5 py-1 rounded-full ${
                                                totalStepMins > durationMinutes
                                                    ? "bg-amber-100 text-amber-800"
                                                    : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                                            }`}
                                        >
                                            Steps Total: {totalStepMins} / {durationMinutes} min
                                        </span>
                                        {!activeTeacherLocked && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPresentationRows((prev) => [
                                                        ...prev,
                                                        {
                                                            id: `step-${prev.length + 1}`,
                                                            step: `Step ${prev.length + 1}`,
                                                            durationMinutes: 10,
                                                            teacherActivity: "",
                                                            studentActivity: "",
                                                            learningPoints: "",
                                                        },
                                                    ])
                                                }
                                                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-white font-bold"
                                            >
                                                <Plus className="w-3.5 h-3.5" />
                                                Add Step
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>

                            {sec.key === "instructionalObjectives" && !activeTeacherLocked && (
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="font-bold text-slate-500 flex items-center gap-1">
                                        <Sparkles className="w-3 h-3 text-amber-500" />
                                        Bloom Verbs:
                                    </span>
                                    {BLOOM_VERBS.map((verb) => (
                                        <button
                                            key={verb}
                                            type="button"
                                            onClick={() =>
                                                setSectionsMap((prev) => ({
                                                    ...prev,
                                                    [sec.key]: `${prev[sec.key] || ""}<p><strong>${verb}</strong> </p>`,
                                                }))
                                            }
                                            className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-0.5 font-semibold hover:bg-primary hover:text-white transition-colors"
                                        >
                                            + {verb}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {sec.kind === "presentation_table" ? (
                                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                                    <table className="w-full text-xs border-collapse min-w-[780px]">
                                        <thead>
                                            <tr className="bg-primary text-white text-left">
                                                <th className="p-2.5 w-[17%]">Step / Stage</th>
                                                <th className="p-2.5 w-[9%]">Time (m)</th>
                                                <th className="p-2.5 w-[27%]">Teacher&apos;s Activity</th>
                                                <th className="p-2.5 w-[25%]">Students&apos; Activity</th>
                                                <th className="p-2.5 w-[18%]">Learning Points</th>
                                                {!activeTeacherLocked && <th className="p-2 w-8"></th>}
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                            {presentationRows.map((row, rIdx) => (
                                                <tr key={row.id} className="align-top">
                                                    <td className="p-2">
                                                        <input
                                                            disabled={activeTeacherLocked}
                                                            value={row.step}
                                                            onChange={(e) =>
                                                                setPresentationRows((prev) =>
                                                                    prev.map((item, i) =>
                                                                        i === rIdx
                                                                            ? { ...item, step: e.target.value }
                                                                            : item
                                                                    )
                                                                )
                                                            }
                                                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 font-semibold"
                                                        />
                                                    </td>
                                                    <td className="p-2">
                                                        <input
                                                            disabled={activeTeacherLocked}
                                                            type="number"
                                                            min={0}
                                                            max={180}
                                                            value={row.durationMinutes}
                                                            onChange={(e) =>
                                                                setPresentationRows((prev) =>
                                                                    prev.map((item, i) =>
                                                                        i === rIdx
                                                                            ? {
                                                                                  ...item,
                                                                                  durationMinutes:
                                                                                      Number(e.target.value) || 0,
                                                                              }
                                                                            : item
                                                                    )
                                                                )
                                                            }
                                                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 font-semibold"
                                                        />
                                                    </td>
                                                    <td className="p-2">
                                                        <textarea
                                                            disabled={activeTeacherLocked}
                                                            rows={3}
                                                            value={row.teacherActivity}
                                                            onChange={(e) =>
                                                                setPresentationRows((prev) =>
                                                                    prev.map((item, i) =>
                                                                        i === rIdx
                                                                            ? {
                                                                                  ...item,
                                                                                  teacherActivity: e.target.value,
                                                                              }
                                                                            : item
                                                                    )
                                                                )
                                                            }
                                                            placeholder="What teacher explains or demonstrates..."
                                                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                                                        />
                                                    </td>
                                                    <td className="p-2">
                                                        <textarea
                                                            disabled={activeTeacherLocked}
                                                            rows={3}
                                                            value={row.studentActivity}
                                                            onChange={(e) =>
                                                                setPresentationRows((prev) =>
                                                                    prev.map((item, i) =>
                                                                        i === rIdx
                                                                            ? {
                                                                                  ...item,
                                                                                  studentActivity: e.target.value,
                                                                              }
                                                                            : item
                                                                    )
                                                                )
                                                            }
                                                            placeholder="What students observe, answer, or practice..."
                                                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                                                        />
                                                    </td>
                                                    <td className="p-2">
                                                        <textarea
                                                            disabled={activeTeacherLocked}
                                                            rows={3}
                                                            value={row.learningPoints}
                                                            onChange={(e) =>
                                                                setPresentationRows((prev) =>
                                                                    prev.map((item, i) =>
                                                                        i === rIdx
                                                                            ? {
                                                                                  ...item,
                                                                                  learningPoints: e.target.value,
                                                                              }
                                                                            : item
                                                                    )
                                                                )
                                                            }
                                                            placeholder="Core skill or board point..."
                                                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                                                        />
                                                    </td>
                                                    {!activeTeacherLocked && (
                                                        <td className="p-2 text-center">
                                                            {presentationRows.length > 1 && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setPresentationRows((prev) =>
                                                                            prev.filter((_, i) => i !== rIdx)
                                                                        )
                                                                    }
                                                                    className="p-1 text-rose-500 hover:bg-rose-50 rounded"
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5" />
                                                                </button>
                                                            )}
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <QuestionRichEditor
                                    value={sectionsMap[sec.key] || ""}
                                    onChange={(html) =>
                                        setSectionsMap((prev) => ({ ...prev, [sec.key]: html }))
                                    }
                                    placeholder={sec.placeholder}
                                    compact={sec.key !== "lessonContent"}
                                    onUploadImage={handleUploadDiagram}
                                    onErrorToast={(msg) => onToast?.(msg)}
                                />
                            )}
                        </div>
                    ))}

                    {!activeTeacherLocked && (
                        <div className="sticky bottom-3 z-20 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-5 py-3.5 shadow-lg flex flex-wrap items-center justify-between gap-3">
                            <span className="text-xs text-slate-600 dark:text-slate-300">
                                {isOnline
                                    ? "Connected — saves directly and syncs to vault."
                                    : "Offline — saves immediately and auto-syncs upon reconnect."}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={savingNote}
                                    onClick={() => void handleSaveOrSubmitNote(false)}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-4 py-2 text-xs font-bold text-slate-800 dark:text-white"
                                >
                                    <Save className="w-3.5 h-3.5" />
                                    Save Draft
                                </button>
                                <button
                                    type="button"
                                    disabled={savingNote}
                                    onClick={() => void handleSaveOrSubmitNote(true)}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                                >
                                    <Send className="w-3.5 h-3.5" />
                                    Submit for Review
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* TEACHER NOTES LIST, HOD QUEUE, OR OVERSIGHT REVIEW QUEUE */}
            {(subTab === "my_notes" || subTab === "hod_queue" || subTab === "queue") && (
                <div className="space-y-4">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 flex flex-wrap items-center gap-2.5 text-xs">
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="DRAFT">Draft</option>
                            <option value="SUBMITTED_HOD">With HOD</option>
                            <option value="SUBMITTED_ADMIN">With Principal / Admin</option>
                            <option value="RETURNED">Returned</option>
                            <option value="APPROVED">Approved</option>
                        </select>
                        <select
                            value={filterClassId}
                            onChange={(e) => {
                                setFilterClassId(e.target.value);
                                setFilterSubjectId("");
                            }}
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold"
                        >
                            <option value="">All Classes</option>
                            {workspace.classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <select
                            value={filterSubjectId}
                            onChange={(e) => setFilterSubjectId(e.target.value)}
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-semibold"
                        >
                            <option value="">All Subjects</option>
                            {(mode === "teacher" ? workspace.assignedSubjects : workspace.subjects)
                                .filter((s) => !filterClassId || s.classId === filterClassId)
                                .map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))}
                        </select>
                        <input
                            type="search"
                            value={filterSearch}
                            onChange={(e) => setFilterSearch(e.target.value)}
                            placeholder="Search topic or subject..."
                            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 min-w-[200px]"
                        />

                        {mode === "oversight" && selectedNoteIds.length > 0 && (
                            <button
                                type="button"
                                onClick={() => void handleBatchApprove()}
                                className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-1.5 font-bold text-white"
                            >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Approve Selected ({selectedNoteIds.length})
                            </button>
                        )}
                    </div>

                    {(() => {
                        const rows = subTab === "hod_queue" ? hodQueueNotes : myNotesList;
                        if (rows.length === 0) {
                            return (
                                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-10 text-center text-sm text-slate-500">
                                    {mode === "teacher" && subTab === "my_notes"
                                        ? 'No lesson notes prepared yet. Click "New Lesson Note" above to begin.'
                                        : "No lesson notes match your current filter."}
                                </div>
                            );
                        }
                        return (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                {rows.map((n) => {
                                    const badge = getStatusBadgeStyle(n.status);
                                    return (
                                        <div
                                            key={n.id}
                                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 flex flex-col justify-between gap-3"
                                        >
                                            <div className="space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        {mode === "oversight" && (
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedNoteIds.includes(n.id)}
                                                                onChange={(e) =>
                                                                    setSelectedNoteIds((prev) =>
                                                                        e.target.checked
                                                                            ? [...prev, n.id]
                                                                            : prev.filter((id) => id !== n.id)
                                                                    )
                                                                }
                                                            />
                                                        )}
                                                        <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                                            Wk {n.weekNumber} • v{n.currentVersion}
                                                        </span>
                                                        <span
                                                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                                                        >
                                                            {badge.label}
                                                        </span>
                                                        {n._localQueued && (
                                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                                                                Queued Sync
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <h4 className="font-bold text-slate-900 dark:text-white text-sm line-clamp-1">
                                                    {n.topic}
                                                </h4>
                                                <p className="text-xs text-slate-500">
                                                    {n.subjectName} • {n.className} • {n.teacherName}
                                                </p>
                                            </div>

                                            <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setPreviewNote(n);
                                                        setReviewComment("");
                                                    }}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    Preview
                                                </button>
                                                {mode === "teacher" &&
                                                    subTab === "my_notes" &&
                                                    (n.status === "DRAFT" || n.status === "RETURNED") && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openExistingInEditor(n)}
                                                            className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 font-bold text-white"
                                                        >
                                                            <Edit3 className="w-3.5 h-3.5" />
                                                            Edit
                                                        </button>
                                                    )}
                                                {mode === "teacher" && subTab === "my_notes" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleDuplicateNote(n.id)}
                                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-bold"
                                                    >
                                                        <Copy className="w-3.5 h-3.5" />
                                                        Clone
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => openPdfInViewer(n)}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-bold"
                                                >
                                                    <FileDown className="w-3.5 h-3.5" />
                                                    PDF
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => void downloadDocxFile(n)}
                                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 font-bold"
                                                >
                                                    <FileText className="w-3.5 h-3.5" />
                                                    Word
                                                </button>
                                                {n.status === "APPROVED" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => void handlePushToENotes(n)}
                                                        className="ml-auto inline-flex items-center gap-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 px-2.5 py-1 font-bold"
                                                    >
                                                        <Send className="w-3 h-3" />
                                                        To E-Notes
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })()}
                </div>
            )}

            {/* OVERSIGHT: COMPLIANCE MATRIX */}
            {mode === "oversight" && subTab === "compliance" && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="font-black text-base text-slate-900 dark:text-white">
                                Weekly Compliance Matrix
                            </h3>
                            <p className="text-xs text-slate-500">
                                Real-time teacher preparation vs {workspace.settings.defaultWeeksPerTerm} academic weeks.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => void downloadComplianceExcel()}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                            <Download className="w-3.5 h-3.5" />
                            Export Matrix (.xlsx)
                        </button>
                    </div>
                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                        <table className="w-full text-xs">
                            <thead className="bg-slate-50 dark:bg-slate-900 text-left font-bold uppercase text-slate-500">
                                <tr>
                                    <th className="p-2.5">Teacher</th>
                                    <th className="p-2.5">Prepared / Expected</th>
                                    <th className="p-2.5">Score</th>
                                    {Array.from(
                                        { length: workspace.settings.defaultWeeksPerTerm },
                                        (_, i) => (
                                            <th key={i} className="p-1.5 text-center">
                                                W{i + 1}
                                            </th>
                                        )
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {(workspace.complianceByTeacher || []).map((row) => (
                                    <tr key={row.teacherId}>
                                        <td className="p-2.5 font-bold">{row.teacherName}</td>
                                        <td className="p-2.5">
                                            {row.prepared} / {row.expected}
                                        </td>
                                        <td className="p-2.5 font-black text-primary">
                                            {row.compliancePct}%
                                        </td>
                                        {row.weekStatuses.map((st, idx) => (
                                            <td key={idx} className="p-1 text-center">
                                                <span
                                                    className={`inline-block w-5 h-5 leading-5 rounded text-[10px] font-bold ${
                                                        WEEK_MATRIX_STYLE[st] || WEEK_MATRIX_STYLE.MISSING
                                                    }`}
                                                >
                                                    {st[0]}
                                                </span>
                                            </td>
                                        ))}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* OVERSIGHT: DEPARTMENTS & HODs */}
            {mode === "oversight" && subTab === "departments" && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="font-black text-base text-slate-900 dark:text-white">
                            Academic Departments &amp; HOD Roles
                        </h3>
                        <button
                            type="button"
                            onClick={() => {
                                setEditingDeptId(null);
                                setDeptName("");
                                setDeptHodTeacherId("");
                                setDeptSubjectIds([]);
                                setDeptModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white"
                        >
                            <Plus className="w-3.5 h-3.5" />
                            New Department
                        </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {workspace.departments.map((d) => (
                            <div
                                key={d.id}
                                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
                            >
                                <h4 className="font-bold text-sm">{d.name}</h4>
                                <p className="text-xs text-slate-500">
                                    HOD: {d.hodTeacherName || "Unassigned"} • {d.subjectCount} Subjects
                                </p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingDeptId(d.id);
                                        setDeptName(d.name);
                                        setDeptHodTeacherId(d.hodTeacherId || "");
                                        setDeptSubjectIds(d.subjectIds);
                                        setDeptModalOpen(true);
                                    }}
                                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1 text-xs font-bold"
                                >
                                    Configure HOD &amp; Subjects
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* OVERSIGHT: TEMPLATES & WORKFLOW POLICY */}
            {mode === "oversight" && subTab === "templates" && settingsDraft && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3 text-xs">
                        <h3 className="font-black text-base text-slate-900 dark:text-white">
                            Workflow &amp; Policy
                        </h3>
                        <select
                            value={settingsDraft.approvalMode}
                            onChange={(e) =>
                                setSettingsDraft({
                                    ...settingsDraft,
                                    approvalMode: e.target.value as any,
                                })
                            }
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
                        >
                            <option value="HOD_THEN_ADMIN">HOD Review → Principal/Admin Final Approval</option>
                            <option value="HOD_FINAL">HOD Final Departmental Approval</option>
                            <option value="DIRECT_TO_ADMIN">Direct to Principal / Admin</option>
                        </select>
                        <input
                            type="number"
                            min={4}
                            max={20}
                            value={settingsDraft.defaultWeeksPerTerm}
                            onChange={(e) =>
                                setSettingsDraft({
                                    ...settingsDraft,
                                    defaultWeeksPerTerm: Number(e.target.value) || 12,
                                })
                            }
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
                        />
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={settingsDraft.useStructuredPresentationTable}
                                onChange={(e) =>
                                    setSettingsDraft({
                                        ...settingsDraft,
                                        useStructuredPresentationTable: e.target.checked,
                                    })
                                }
                            />
                            Use 5-Column Nigerian Presentation Table by Default
                        </label>
                        <button
                            type="button"
                            onClick={async () => {
                                await uniportSyncEngine.enqueueAndMaybeSync({
                                    userId: session.user.id,
                                    role: session.user.role,
                                    campusId: effectiveCampusId === "default" ? null : effectiveCampusId,
                                    action: "LESSON_NOTE_SETTINGS_UPDATE",
                                    label: "Save Lesson Note Settings",
                                    payload: settingsDraft,
                                    token: session.token,
                                });
                                onToast?.("Workflow policy saved.");
                                void loadWorkspace(true);
                            }}
                            className="w-full rounded-xl bg-primary px-4 py-2 font-bold text-white"
                        >
                            Save Policy
                        </button>
                    </div>

                    <div className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3 text-xs">
                        <h3 className="font-black text-base text-slate-900 dark:text-white">
                            Template Sections ({tplName})
                        </h3>
                        <div className="space-y-2 max-h-80 overflow-y-auto">
                            {tplSections.map((sec, idx) => (
                                <div
                                    key={sec.key}
                                    className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 p-2"
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (idx === 0) return;
                                            const copy = [...tplSections];
                                            const [item] = copy.splice(idx, 1);
                                            copy.splice(idx - 1, 0, item!);
                                            setTplSections(copy);
                                        }}
                                    >
                                        <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (idx >= tplSections.length - 1) return;
                                            const copy = [...tplSections];
                                            const [item] = copy.splice(idx, 1);
                                            copy.splice(idx + 1, 0, item!);
                                            setTplSections(copy);
                                        }}
                                    >
                                        <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <input
                                        value={sec.label}
                                        onChange={(e) =>
                                            setTplSections((prev) =>
                                                prev.map((s) =>
                                                    s.key === sec.key ? { ...s, label: e.target.value } : s
                                                )
                                            )
                                        }
                                        className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-semibold"
                                    />
                                    <label className="flex items-center gap-1">
                                        <input
                                            type="checkbox"
                                            checked={sec.enabled}
                                            onChange={(e) =>
                                                setTplSections((prev) =>
                                                    prev.map((s) =>
                                                        s.key === sec.key
                                                            ? { ...s, enabled: e.target.checked }
                                                            : s
                                                    )
                                                )
                                            }
                                        />
                                        On
                                    </label>
                                </div>
                            ))}
                        </div>
                        <button
                            type="button"
                            onClick={async () => {
                                await uniportSyncEngine.enqueueAndMaybeSync({
                                    userId: session.user.id,
                                    role: session.user.role,
                                    campusId: effectiveCampusId === "default" ? null : effectiveCampusId,
                                    action: "LESSON_NOTE_TEMPLATE_SAVE",
                                    label: `Save Template: ${tplName}`,
                                    payload: {
                                        id: editingTplId,
                                        name: tplName,
                                        isDefault: tplIsDefault,
                                        sections: tplSections.map((s, idx) => ({ ...s, order: idx + 1 })),
                                    },
                                    token: session.token,
                                });
                                onToast?.("Template structure saved.");
                                void loadWorkspace(true);
                            }}
                            className="rounded-xl bg-primary px-4 py-2 font-bold text-white"
                        >
                            Save Template Layout
                        </button>
                    </div>
                </div>
            )}

            {/* PREVIEW & REVIEW MODAL */}
            {previewNote && (
                <div className="fixed inset-0 z-[120] bg-slate-950/65 flex items-center justify-center p-4">
                    <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0b1224] p-5 sm:p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                            <div>
                                <h3 className="text-base font-black text-slate-900 dark:text-white">
                                    Week {previewNote.weekNumber} — {previewNote.topic}
                                </h3>
                                <p className="text-xs text-slate-500">
                                    {previewNote.subjectName} • {previewNote.className} •{" "}
                                    {previewNote.teacherName}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewNote(null)}
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4 text-xs">
                            {activeTemplateSections.map((sec) => (
                                <div key={sec.key} className="space-y-1.5">
                                    <h4 className="font-black uppercase text-primary border-b border-slate-200 dark:border-slate-800 pb-1">
                                        {sec.label}
                                    </h4>
                                    {sec.kind === "presentation_table" ? (
                                        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-700">
                                            <table className="w-full text-xs">
                                                <thead className="bg-primary text-white text-left">
                                                    <tr>
                                                        <th className="p-2">Step</th>
                                                        <th className="p-2">Time</th>
                                                        <th className="p-2">Teacher&apos;s Activity</th>
                                                        <th className="p-2">Students&apos; Activity</th>
                                                        <th className="p-2">Learning Points</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                                    {(previewNote.content?.presentationRows || []).map((r) => (
                                                        <tr key={r.id}>
                                                            <td className="p-2 font-bold">{r.step}</td>
                                                            <td className="p-2">{r.durationMinutes}m</td>
                                                            <td className="p-2">{r.teacherActivity || "—"}</td>
                                                            <td className="p-2">{r.studentActivity || "—"}</td>
                                                            <td className="p-2">{r.learningPoints || "—"}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div
                                            className="prose prose-xs dark:prose-invert max-w-none"
                                            dangerouslySetInnerHTML={{
                                                __html: renderSafeLessonNoteHtml(
                                                    previewNote.content?.sections?.[sec.key]
                                                ),
                                            }}
                                        />
                                    )}
                                </div>
                            ))}
                        </div>

                        {(mode === "oversight" || subTab === "hod_queue") && (
                            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-4 space-y-3">
                                <textarea
                                    rows={3}
                                    value={reviewComment}
                                    onChange={(e) => setReviewComment(e.target.value)}
                                    placeholder="Review comments (required when returning to teacher)..."
                                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                                />
                                <div className="flex flex-wrap justify-end gap-2">
                                    {previewNote.status === "APPROVED" ? (
                                        mode === "oversight" && (
                                            <button
                                                type="button"
                                                disabled={reviewSubmitting}
                                                onClick={() => void handleReviewDecision(previewNote.id, "REOPEN")}
                                                className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white"
                                            >
                                                <RotateCcw className="w-3.5 h-3.5" />
                                                Reopen Note
                                            </button>
                                        )
                                    ) : (
                                        <>
                                            <button
                                                type="button"
                                                disabled={reviewSubmitting}
                                                onClick={() => void handleReviewDecision(previewNote.id, "RETURN")}
                                                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white"
                                            >
                                                <RotateCcw className="w-3.5 h-3.5" />
                                                Return for Revision
                                            </button>
                                            <button
                                                type="button"
                                                disabled={reviewSubmitting}
                                                onClick={() => void handleReviewDecision(previewNote.id, "APPROVE")}
                                                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                                            >
                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                Approve
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* DEPARTMENT CONFIG MODAL */}
            {deptModalOpen && (
                <div className="fixed inset-0 z-[120] bg-slate-950/65 flex items-center justify-center p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0b1224] p-6 shadow-2xl space-y-4 text-xs">
                        <div className="flex items-center justify-between">
                            <h3 className="text-base font-black">
                                {editingDeptId ? "Edit Department" : "Create Department"}
                            </h3>
                            <button type="button" onClick={() => setDeptModalOpen(false)}>
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <input
                            value={deptName}
                            onChange={(e) => setDeptName(e.target.value)}
                            placeholder="Department Name"
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
                        />
                        <select
                            value={deptHodTeacherId}
                            onChange={(e) => setDeptHodTeacherId(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-semibold"
                        >
                            <option value="">No HOD Assigned</option>
                            {(workspace.complianceByTeacher || []).map((t) => (
                                <option key={t.teacherId} value={t.teacherId}>
                                    {t.teacherName} ({t.email})
                                </option>
                            ))}
                        </select>
                        <div className="max-h-44 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5">
                            {workspace.subjects.map((sub) => (
                                <label key={sub.id} className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={deptSubjectIds.includes(sub.id)}
                                        onChange={(e) =>
                                            setDeptSubjectIds((prev) =>
                                                e.target.checked
                                                    ? [...prev, sub.id]
                                                    : prev.filter((id) => id !== sub.id)
                                            )
                                        }
                                    />
                                    <span className="font-semibold">{sub.name}</span>
                                    <span className="text-slate-400">({sub.class?.name || "Class"})</span>
                                </label>
                            ))}
                        </div>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeptModalOpen(false)}
                                className="rounded-xl border border-slate-300 px-4 py-2 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={async () => {
                                    await uniportSyncEngine.enqueueAndMaybeSync({
                                        userId: session.user.id,
                                        role: session.user.role,
                                        campusId: effectiveCampusId === "default" ? null : effectiveCampusId,
                                        action: "LESSON_NOTE_DEPARTMENT_SAVE",
                                        label: `Save Department: ${deptName}`,
                                        payload: {
                                            id: editingDeptId || undefined,
                                            name: deptName,
                                            hodTeacherId: deptHodTeacherId || null,
                                            subjectIds: deptSubjectIds,
                                        },
                                        token: session.token,
                                    });
                                    setDeptModalOpen(false);
                                    onToast?.("Department saved.");
                                    void loadWorkspace(true);
                                }}
                                className="rounded-xl bg-primary px-4 py-2 font-bold text-white"
                            >
                                Save
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
