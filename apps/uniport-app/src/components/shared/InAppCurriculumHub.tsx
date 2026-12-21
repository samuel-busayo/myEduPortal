import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ArrowLeft,
    BookMarked,
    CalendarCheck2,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    CloudOff,
    Copy,
    Download,
    Eye,
    FilePlus2,
    GitBranch,
    Globe,
    Layers,
    Plus,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    Trash2,
    Upload,
    UserCheck,
    X,
    XCircle,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import {
    getRoleVaultScope,
    getSharedModuleVaultScope,
} from "../../lib/backgroundSyncService";
import { uniportSyncEngine } from "../../lib/offlineSync";
import {
    persistPortalSnapshot,
    portalFetch,
    portalFetchBlob,
    portalFetchWithVault,
} from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    subscribeVaultKey,
    subscribeVaultReconcile,
} from "../../lib/portalQueryStore";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { PortalHeroHeader } from "./PortalHeroHeader";
import { OfflineColdNotice, SectionSkeleton } from "./SectionSkeleton";

interface InAppCurriculumHubProps {
    session: PortalSessionState;
    roleLabel: string;
    campusId?: string;
    directorCampuses?: Array<{
        id: string;
        name?: string | null;
        campusName?: string | null;
    }>;
    embedded?: boolean;
    isOnline?: boolean;
    onBackToDirector?: () => void;
    onOpenDocument?: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}

const SOURCE_LABELS: Record<string, { label: string; badge: string }> = {
    NATIONAL_OFFICIAL: {
        label: "Official National Curriculum",
        badge: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
    },
    STATE_OFFICIAL: {
        label: "Official State Curriculum",
        badge: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800",
    },
    SCHOOL_ADAPTED: {
        label: "School-Adapted Syllabus",
        badge: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    },
};

const SCHEME_STATUS_STYLES: Record<string, { label: string; badge: string }> = {
    DRAFT: {
        label: "Draft",
        badge: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    },
    SUBMITTED_HOD: {
        label: "Pending HOD Review",
        badge: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
    },
    RETURNED: {
        label: "Returned",
        badge: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
    },
    SUBMITTED_ADMIN: {
        label: "Pending Academic Approval",
        badge: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800",
    },
    APPROVED: {
        label: "Approved Plan",
        badge: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    },
};

const DELIVERY_META: Record<string, { label: string; badge: string }> = {
    NOT_STARTED: {
        label: "Not Started",
        badge: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    },
    IN_PROGRESS: {
        label: "In Progress",
        badge: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800",
    },
    TAUGHT: {
        label: "Taught",
        badge: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    },
    RESCHEDULED: {
        label: "Rescheduled",
        badge: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
    },
    SKIPPED_HOLIDAY: {
        label: "Holiday Skip",
        badge: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800",
    },
};

const PACING_META: Record<string, { label: string; badge: string }> = {
    PENDING_COMMENCEMENT: {
        label: "Pending Commencement",
        badge: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    },
    AHEAD: {
        label: "Ahead",
        badge: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800",
    },
    ON_TRACK: {
        label: "On Track",
        badge: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800",
    },
    SLIGHTLY_BEHIND: {
        label: "1 Week Behind",
        badge: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800",
    },
    CRITICALLY_BEHIND: {
        label: "Critically Behind",
        badge: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800",
    },
};

function parseCsvLinesToWeeks(raw: string): Array<{
    weekNumber: number;
    topic: string;
    subtopic?: string;
    learningObjectives?: string[];
    contentOutline?: string;
}> {
    const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
    const out: Array<{
        weekNumber: number;
        topic: string;
        subtopic?: string;
        learningObjectives?: string[];
        contentOutline?: string;
    }> = [];
    for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx]!;
        if (idx === 0 && /^week\b/i.test(line)) continue;
        const parts = line.includes("\t")
            ? line.split("\t")
            : line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
        const clean = parts.map((p) => p.replace(/^"|"$/g, "").trim());
        const wkNum = Number.parseInt(clean[0] || "", 10);
        const topicIdx = Number.isFinite(wkNum) && wkNum >= 1 ? 1 : 0;
        const resolvedWk = Number.isFinite(wkNum) && wkNum >= 1 ? Math.min(20, wkNum) : out.length + 1;
        const topic = clean[topicIdx] || "";
        if (!topic) continue;
        out.push({
            weekNumber: resolvedWk,
            topic,
            subtopic: clean[topicIdx + 1] || undefined,
            learningObjectives: clean[topicIdx + 2]
                ? clean[topicIdx + 2]!
                      .split(";")
                      .map((x) => x.trim())
                      .filter(Boolean)
                : [],
            contentOutline: clean[topicIdx + 3] || undefined,
        });
    }
    return out;
}

export function InAppCurriculumHub({
    session,
    roleLabel,
    campusId,
    directorCampuses = [],
    embedded = false,
    isOnline = true,
    onBackToDirector,
    onOpenDocument,
    onToast,
}: InAppCurriculumHubProps) {
    const [selectedCampusId, setSelectedCampusId] = useState(
        campusId ||
            directorCampuses[0]?.id ||
            session.activeCampusId ||
            session.user.schoolId ||
            ""
    );
    const effectiveCampusId =
        selectedCampusId ||
        campusId ||
        session.activeCampusId ||
        session.user.schoolId ||
        "default";

    const vaultScope = useMemo(
        () =>
            session.user.role === "DIRECTOR"
                ? getRoleVaultScope(session, effectiveCampusId)
                : getSharedModuleVaultScope(session, effectiveCampusId),
        [session, effectiveCampusId]
    );
    const vaultKey = `curriculum:${effectiveCampusId || "default"}`;

    const [workspace, setWorkspace] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [isStale, setIsStale] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<
        "overview" | "schemes" | "repository" | "delivery" | "governance"
    >("overview");

    // Filters
    const [sessionId, setSessionId] = useState("");
    const [termId, setTermId] = useState("");
    const [filterClassId, setFilterClassId] = useState("");
    const [filterDeptId, setFilterDeptId] = useState("");

    // Calendar edit modal/state
    const [calEditing, setCalEditing] = useState(false);
    const [calResumptionDate, setCalResumptionDate] = useState("");
    const [calWeekOneDate, setCalWeekOneDate] = useState("");
    const [calWeekOneVerified, setCalWeekOneVerified] = useState(false);
    const [calPlannedWeeks, setCalPlannedWeeks] = useState(12);
    const [calReason, setCalReason] = useState("");
    const [calBlocks, setCalBlocks] = useState<
        Array<{ startDate: string; endDate: string; label: string; type: string }>
    >([]);

    // Scheme builder modal
    const [schemeModalOpen, setSchemeModalOpen] = useState(false);
    const [schEditingId, setSchEditingId] = useState<string | null>(null);
    const [schRevisionMode, setSchRevisionMode] = useState(false);
    const [schSubjectId, setSchSubjectId] = useState("");
    const [schClassId, setSchClassId] = useState("");
    const [schArmId, setSchArmId] = useState("");
    const [schFrameworkId, setSchFrameworkId] = useState("");
    const [schTotalWeeks, setSchTotalWeeks] = useState(12);
    const [schWeeks, setSchWeeks] = useState<any[]>([]);
    const [schRevSummary, setSchRevSummary] = useState("");

    // Review / Publish modal
    const [reviewScheme, setReviewScheme] = useState<any>(null);
    const [reviewComments, setReviewComments] = useState("");
    const [approveAndPublish, setApproveAndPublish] = useState(false);

    // Curriculum Framework modal
    const [fwModalOpen, setFwModalOpen] = useState(false);
    const [fwEditingId, setFwEditingId] = useState<string | null>(null);
    const [fwTitle, setFwTitle] = useState("");
    const [fwSourceType, setFwSourceType] = useState<
        "NATIONAL_OFFICIAL" | "STATE_OFFICIAL" | "SCHOOL_ADAPTED"
    >("SCHOOL_ADAPTED");
    const [fwAuthority, setFwAuthority] = useState("NERDC / Nigerian National Curriculum");
    const [fwVersion, setFwVersion] = useState("2026.1");
    const [fwSubjectId, setFwSubjectId] = useState("");
    const [fwClassId, setFwClassId] = useState("");
    const [fwVerifiedSource, setFwVerifiedSource] = useState(false);
    const [fwCsvPaste, setFwCsvPaste] = useState("");
    const [fwTopics, setFwTopics] = useState<any[]>([
        { recommendedWeek: 1, topic: "", subtopic: "", learningObjectives: [] },
    ]);
    const [fwUploadFile, setFwUploadFile] = useState<File | null>(null);

    // Copy Scheme modal
    const [copyTarget, setCopyTarget] = useState<any>(null);
    const [copyClassId, setCopyClassId] = useState("");
    const [copyTermId, setCopyTermId] = useState("");

    // Delivery tracker state
    const [deliverySchemeId, setDeliverySchemeId] = useState("");
    const [deliveryArmId, setDeliveryArmId] = useState("ALL");
    const [deliveryNoteDrafts, setDeliveryNoteDrafts] = useState<Record<string, string>>({});

    // Busy indicator
    const [busyAction, setBusyAction] = useState(false);

    const hydrateCalFromData = useCallback((ws: any) => {
        if (!ws) return;
        if (!sessionId && ws.activeSessionId) setSessionId(ws.activeSessionId);
        if (!termId && ws.activeTermId) setTermId(ws.activeTermId);
        if (ws.schemes?.length > 0 && !deliverySchemeId) {
            setDeliverySchemeId(ws.schemes[0]!.id);
        }
        const tc = ws.termCalendar;
        const activeSess =
            (ws.sessions || []).find((s: any) => s.id === ws.activeSessionId) ||
            ws.sessions?.[0];
        const activeT =
            activeSess?.terms?.find((t: any) => t.id === ws.activeTermId) ||
            activeSess?.terms?.[0];
        setCalResumptionDate(
            tc?.resumptionDate
                ? String(tc.resumptionDate).slice(0, 10)
                : activeT?.startDate
                  ? String(activeT.startDate).slice(0, 10)
                  : ""
        );
        setCalWeekOneDate(
            tc?.officialWeekOneStartDate
                ? String(tc.officialWeekOneStartDate).slice(0, 10)
                : tc?.resumptionDate
                  ? String(tc.resumptionDate).slice(0, 10)
                  : activeT?.startDate
                    ? String(activeT.startDate).slice(0, 10)
                    : ""
        );
        setCalWeekOneVerified(Boolean(tc?.weekOneVerified));
        setCalPlannedWeeks(tc?.plannedTeachingWeeks ?? 12);
        setCalReason(tc?.scheduleAdjustedReason || "");
        setCalBlocks(Array.isArray(tc?.nonTeachingBlocksJson) ? tc.nonTeachingBlocksJson : []);
    }, [deliverySchemeId, sessionId, termId]);

    const loadWorkspace = useCallback(
        async (forceRefresh = false) => {
            try {
                if (!workspace) setLoading(true);
                setError(null);
                const cId =
                    effectiveCampusId === "default" ? undefined : effectiveCampusId;
                const url = PORTAL_ENDPOINTS.CURRICULUM({
                    campusId: cId,
                    sessionId: sessionId || undefined,
                    termId: termId || undefined,
                    classId: filterClassId || undefined,
                    departmentId: filterDeptId || undefined,
                });

                if (forceRefresh && isOnline) {
                    const fresh = await portalFetch<any>(url, {
                        token: session.token,
                        campusId: cId,
                    });
                    if (fresh) {
                        setWorkspace(fresh);
                        hydrateCalFromData(fresh);
                        setIsStale(false);
                        await persistPortalSnapshot(vaultScope, vaultKey, fresh);
                    }
                    return;
                }

                // Use default snapshot when no extra filters applied, otherwise direct query + fallback
                const hasCustomFilters = Boolean(
                    (sessionId && workspace?.activeSessionId && sessionId !== workspace.activeSessionId) ||
                        (termId && workspace?.activeTermId && termId !== workspace.activeTermId) ||
                        filterClassId ||
                        filterDeptId
                );

                if (hasCustomFilters && isOnline) {
                    const fresh = await portalFetch<any>(url, {
                        token: session.token,
                        campusId: cId,
                    });
                    if (fresh) {
                        setWorkspace(fresh);
                        hydrateCalFromData(fresh);
                    }
                    return;
                }

                const res = await portalFetchWithVault<any>(
                    vaultScope,
                    vaultKey,
                    url,
                    { token: session.token, campusId: cId },
                    (fresh) => {
                        setWorkspace(fresh);
                        hydrateCalFromData(fresh);
                        setIsStale(false);
                    }
                );
                if (res.data) {
                    setWorkspace(res.data);
                    hydrateCalFromData(res.data);
                    setIsStale(res.source !== "network");
                }
            } catch (err: any) {
                setError(err?.message || "Failed to load Curriculum Hub");
            } finally {
                setLoading(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [effectiveCampusId, session.token, vaultScope, vaultKey, sessionId, termId, filterClassId, filterDeptId]
    );

    useEffect(() => {
        void loadWorkspace();
    }, [loadWorkspace]);

    useEffect(() => {
        const unsub1 = subscribeVaultKey<any>(vaultScope, vaultKey, (entry) => {
            if (entry?.data) {
                setWorkspace(entry.data);
                hydrateCalFromData(entry.data);
                setIsStale(false);
            }
        });
        const unsub2 = subscribeVaultReconcile(() => {
            void loadWorkspace(true);
        });
        return () => {
            unsub1();
            unsub2();
        };
    }, [hydrateCalFromData, loadWorkspace, vaultKey, vaultScope]);

    const permissions = workspace?.permissions || {
        isAdminOrDirector: false,
        isDirector: false,
        allowSingleAdminSchemeOverride: false,
        hodDepartmentIds: [],
        actingDepartmentIds: [],
        assignedSubjectIds: [],
    };
    const canEditAnyScheme =
        permissions.isAdminOrDirector ||
        (permissions.hodDepartmentIds?.length || 0) > 0 ||
        (permissions.actingDepartmentIds?.length || 0) > 0;

    const sessions: any[] = workspace?.sessions || [];
    const currentSess =
        sessions.find((s) => s.id === (sessionId || workspace?.activeSessionId)) ||
        sessions[0] ||
        null;
    const terms: any[] = currentSess?.terms || [];
    const schemes: any[] = workspace?.schemes || [];
    const frameworks: any[] = workspace?.frameworks || [];

    const runCurriculumAction = async (
        subAction: string,
        label: string,
        payload: Record<string, any>
    ) => {
        const cId = effectiveCampusId === "default" ? null : effectiveCampusId;
        const res = await uniportSyncEngine.enqueueAndMaybeSync({
            userId: session.user.id,
            role: session.user.role,
            campusId: cId,
            activeClassId: session.activeClassId,
            action: `CURRICULUM_${subAction}`,
            label,
            payload,
            token: session.token,
        });
        if (res.syncedImmediately) {
            await loadWorkspace(true);
        }
        return res;
    };

    const handleSaveCalendar = async () => {
        const targetTermId = termId || workspace?.activeTermId;
        if (!targetTermId) return;
        setBusyAction(true);
        try {
            const res = await runCurriculumAction(
                "SAVE_CALENDAR",
                calWeekOneVerified
                    ? "Confirm Week 1 Instructional Start"
                    : "Save Term Academic Calendar",
                {
                    termId: targetTermId,
                    resumptionDate: calResumptionDate || null,
                    officialWeekOneStartDate: calWeekOneDate || null,
                    weekOneVerified: calWeekOneVerified,
                    plannedTeachingWeeks: calPlannedWeeks,
                    scheduleAdjustedReason: calReason || null,
                    nonTeachingBlocks: calBlocks,
                }
            );
            setCalEditing(false);
            onToast?.(
                res.syncedImmediately
                    ? "Academic Term Calendar saved."
                    : "Calendar saved offline and queued for sync."
            );
        } catch (err: any) {
            onToast?.(err?.message || "Failed to save calendar.");
        } finally {
            setBusyAction(false);
        }
    };

    const openNewSchemeModal = () => {
        setSchEditingId(null);
        setSchRevisionMode(false);
        const firstSub = workspace?.subjects?.[0];
        setSchSubjectId(firstSub?.id || "");
        setSchClassId(firstSub?.classId || workspace?.classes?.[0]?.id || "");
        setSchArmId("");
        setSchFrameworkId("");
        const n = workspace?.schedule?.plannedTeachingWeeks ?? 12;
        setSchTotalWeeks(n);
        setSchRevSummary("");
        setSchWeeks(
            Array.from({ length: n }, (_, i) => ({
                weekNumber: i + 1,
                topic: "",
                subtopic: "",
                learningObjectives: [],
                contentOutline: "",
                suggestedActivities: "",
                teachingResources: "",
                evaluationPrompt: "",
            }))
        );
        setSchemeModalOpen(true);
    };

    const openEditSchemeModal = (sch: any, isFormalRevision = false) => {
        setSchEditingId(sch.id);
        setSchRevisionMode(isFormalRevision);
        setSchSubjectId(sch.subjectId);
        setSchClassId(sch.classId);
        setSchArmId(sch.classArmId || "");
        setSchFrameworkId(sch.curriculumFrameworkId || "");
        setSchTotalWeeks(sch.totalWeeks || 12);
        setSchRevSummary("");
        const map = new Map((sch.weeks || []).map((w: any) => [w.weekNumber, w]));
        const count = Math.max(sch.totalWeeks || 12, sch.weeks?.length || 0);
        setSchWeeks(
            Array.from({ length: count }, (_, i) => {
                const wk: any = map.get(i + 1);
                return {
                    weekNumber: i + 1,
                    topic: wk?.topic || "",
                    subtopic: wk?.subtopic || "",
                    learningObjectives: wk?.learningObjectives || [],
                    contentOutline: wk?.contentOutline || "",
                    suggestedActivities: wk?.suggestedActivities || "",
                    teachingResources: wk?.teachingResources || "",
                    evaluationPrompt: wk?.evaluationPrompt || "",
                    curriculumTopicItemId: wk?.curriculumTopicItemId || null,
                };
            })
        );
        setSchemeModalOpen(true);
    };

    const handleDistributeFromFramework = () => {
        const fw = frameworks.find((f) => f.id === schFrameworkId);
        if (!fw || !fw.topics?.length) {
            onToast?.("Select a Curriculum Framework with topics first.");
            return;
        }
        const emptyIndices = schWeeks
            .map((w, idx) => (!String(w.topic || "").trim() ? idx : -1))
            .filter((idx) => idx >= 0);
        const next = [...schWeeks];
        const unplaced: any[] = [];
        for (const topic of fw.topics) {
            const prefIdx = topic.recommendedWeek
                ? next.findIndex((w) => w.weekNumber === topic.recommendedWeek)
                : -1;
            if (prefIdx >= 0 && !String(next[prefIdx]!.topic || "").trim()) {
                next[prefIdx] = {
                    ...next[prefIdx],
                    topic: topic.topic,
                    subtopic: topic.subtopic || "",
                    learningObjectives: topic.learningObjectives || [],
                    contentOutline: topic.contentOutline || "",
                    curriculumTopicItemId: topic.id,
                };
            } else {
                unplaced.push(topic);
            }
        }
        let cursor = 0;
        for (const topic of unplaced) {
            while (
                cursor < next.length &&
                String(next[cursor]!.topic || "").trim()
            ) {
                cursor++;
            }
            if (cursor < next.length) {
                next[cursor] = {
                    ...next[cursor],
                    topic: topic.topic,
                    subtopic: topic.subtopic || "",
                    learningObjectives: topic.learningObjectives || [],
                    contentOutline: topic.contentOutline || "",
                    curriculumTopicItemId: topic.id,
                };
            }
        }
        setSchWeeks(next);
        onToast?.(
            `Populated ${Math.min(fw.topics.length, emptyIndices.length || next.length)} topic(s) from curriculum.`
        );
    };

    const handleSaveOrSubmitScheme = async (submitForReview: boolean) => {
        if (!schSubjectId || !schClassId || !(sessionId || workspace?.activeSessionId) || !(termId || workspace?.activeTermId)) {
            onToast?.("Select subject, class, session, and term first.");
            return;
        }
        const nonEmptyCount = schWeeks.filter((w) => String(w.topic || "").trim()).length;
        if (submitForReview && nonEmptyCount === 0) {
            onToast?.("Add at least one weekly topic before submitting for review.");
            return;
        }
        setBusyAction(true);
        try {
            const actionName = schRevisionMode
                ? "INITIATE_SCHEME_REVISION"
                : submitForReview
                  ? "SUBMIT_SCHEME"
                  : "SAVE_SCHEME";
            const res = await runCurriculumAction(
                actionName,
                `${submitForReview ? "Submit" : "Save"} Scheme of Work`,
                {
                    ...(schEditingId ? { id: schEditingId } : {}),
                    sessionId: sessionId || workspace?.activeSessionId,
                    termId: termId || workspace?.activeTermId,
                    classId: schClassId,
                    subjectId: schSubjectId,
                    appliesToAllClassArms: !schArmId,
                    classArmId: schArmId || null,
                    curriculumFrameworkId: schFrameworkId || null,
                    totalWeeks: schTotalWeeks,
                    weeks: schWeeks.slice(0, schTotalWeeks),
                    submitForReview,
                    initiateRevision: schRevisionMode,
                    revisionSummary: schRevSummary || undefined,
                }
            );
            setSchemeModalOpen(false);
            onToast?.(
                res.syncedImmediately
                    ? submitForReview
                        ? "Scheme submitted for academic review."
                        : "Scheme draft saved."
                    : "Scheme queued offline and will sync automatically."
            );
        } catch (err: any) {
            onToast?.(err?.message || "Failed to save Scheme.");
        } finally {
            setBusyAction(false);
        }
    };

    const handleReviewScheme = async (decision: "APPROVE" | "RETURN") => {
        if (!reviewScheme) return;
        if (decision === "RETURN" && !reviewComments.trim()) {
            onToast?.("Enter reviewer comments before returning this Scheme.");
            return;
        }
        setBusyAction(true);
        try {
            const res = await runCurriculumAction(
                "REVIEW_SCHEME",
                `${decision === "APPROVE" ? "Approve" : "Return"} Scheme: ${reviewScheme.subjectName}`,
                {
                    schemeId: reviewScheme.id,
                    reviewAction: decision,
                    comments: reviewComments.trim() || undefined,
                    approveAndPublish: decision === "APPROVE" && approveAndPublish,
                }
            );
            setReviewScheme(null);
            setReviewComments("");
            setApproveAndPublish(false);
            onToast?.(
                res.syncedImmediately
                    ? decision === "APPROVE"
                        ? "Scheme review recorded."
                        : "Scheme returned with revision feedback."
                    : "Review queued offline for next sync."
            );
        } catch (err: any) {
            onToast?.(err?.message || "Review failed.");
        } finally {
            setBusyAction(false);
        }
    };

    const handleTogglePublication = async (
        sch: any,
        publishedToStudents: boolean,
        publishedToParents: boolean
    ) => {
        setBusyAction(true);
        try {
            const res = await runCurriculumAction(
                "TOGGLE_PUBLICATION",
                `Update Syllabus Publication: ${sch.subjectName}`,
                {
                    schemeId: sch.id,
                    publishedToStudents,
                    publishedToParents,
                }
            );
            if (reviewScheme?.id === sch.id) {
                setReviewScheme({
                    ...reviewScheme,
                    publishedToStudents,
                    publishedToParents,
                });
            }
            onToast?.(
                res.syncedImmediately
                    ? "Publication visibility updated."
                    : "Publication change queued offline."
            );
        } catch (err: any) {
            onToast?.(err?.message || "Failed to update publication toggles.");
        } finally {
            setBusyAction(false);
        }
    };

    const handleSaveFramework = async () => {
        if (!fwTitle.trim()) {
            onToast?.("Enter a Curriculum title.");
            return;
        }
        setBusyAction(true);
        try {
            let uploadedMeta: Record<string, any> = {};
            if (fwUploadFile && isOnline) {
                const fd = new FormData();
                fd.append("file", fwUploadFile);
                const cId = effectiveCampusId === "default" ? undefined : effectiveCampusId;
                const upRes = await portalFetch<any>(
                    PORTAL_ENDPOINTS.CURRICULUM_REFERENCE_UPLOAD({ campusId: cId }),
                    {
                        method: "POST",
                        token: session.token,
                        campusId: cId,
                        body: fd,
                    }
                );
                if (upRes) {
                    uploadedMeta = {
                        referenceDocStoragePath: upRes.storagePath,
                        referenceDocFileName: upRes.fileName,
                        referenceDocMimeType: upRes.mimeType,
                        referenceDocSize: upRes.fileSize,
                    };
                }
            }
            const cleanTopics = fwTopics
                .filter((t) => String(t.topic || "").trim())
                .map((t, idx) => ({
                    recommendedWeek: t.recommendedWeek || idx + 1,
                    topic: String(t.topic).trim(),
                    subtopic: t.subtopic || undefined,
                    learningObjectives: Array.isArray(t.learningObjectives)
                        ? t.learningObjectives
                        : String(t.learningObjectives || "")
                              .split(";")
                              .map((x: string) => x.trim())
                              .filter(Boolean),
                    contentOutline: t.contentOutline || undefined,
                }));

            const res = await runCurriculumAction(
                "SAVE_CURRICULUM",
                `Save Curriculum: ${fwTitle.trim()}`,
                {
                    ...(fwEditingId ? { id: fwEditingId } : {}),
                    title: fwTitle.trim(),
                    sourceType: fwSourceType,
                    sourceAuthorityName: fwAuthority.trim() || undefined,
                    versionLabel: fwVersion.trim() || "2026.1",
                    subjectId: fwSubjectId || undefined,
                    classId: fwClassId || undefined,
                    verifiedSource:
                        fwSourceType === "SCHOOL_ADAPTED" ? false : fwVerifiedSource,
                    ...uploadedMeta,
                    topics: cleanTopics,
                }
            );
            setFwModalOpen(false);
            setFwUploadFile(null);
            onToast?.(
                res.syncedImmediately
                    ? "Curriculum framework saved."
                    : "Curriculum saved offline and queued for sync."
            );
        } catch (err: any) {
            onToast?.(err?.message || "Failed to save curriculum.");
        } finally {
            setBusyAction(false);
        }
    };

    const handleMarkDelivery = async (
        sch: any,
        schemeWeekId: string,
        status: string,
        verifyByHod = false
    ) => {
        try {
            const notesVal = deliveryNoteDrafts[schemeWeekId];
            // Optimistic update cleanly in local state & vault
            if (workspace) {
                const armKey = deliveryArmId || "ALL";
                const updatedSchemes = workspace.schemes.map((item: any) => {
                    if (item.id !== sch.id) return item;
                    const rest = (item.teachingProgress || []).filter(
                        (p: any) => !(p.schemeWeekId === schemeWeekId && p.armScopeKey === armKey)
                    );
                    return {
                        ...item,
                        teachingProgress: [
                            ...rest,
                            {
                                schemeWeekId,
                                classId: sch.classId,
                                classArmId: armKey === "ALL" ? null : armKey,
                                armScopeKey: armKey,
                                status,
                                completionNotes: notesVal || null,
                                verifiedAt: verifyByHod ? new Date().toISOString() : null,
                            },
                        ],
                    };
                });
                const nextWs = { ...workspace, schemes: updatedSchemes };
                setWorkspace(nextWs);
                await persistPortalSnapshot(vaultScope, vaultKey, nextWs);
            }

            const res = await runCurriculumAction(
                "UPSERT_PROGRESS",
                `Mark ${sch.subjectName} Wk ${status}`,
                {
                    schemeWeekId,
                    classId: sch.classId,
                    classArmId: deliveryArmId === "ALL" ? null : deliveryArmId,
                    status,
                    completionNotes: notesVal || undefined,
                    verifyByHod,
                }
            );
            onToast?.(
                res.syncedImmediately
                    ? verifyByHod
                        ? "Delivery verified by HOD."
                        : `Marked ${DELIVERY_META[status]?.label || status}.`
                    : "Delivery update saved offline & queued for sync."
            );
        } catch (err: any) {
            onToast?.(err?.message || "Failed to update delivery status.");
        }
    };

    const handleReviewDeviation = async (
        lessonNoteId: string,
        decision: "APPROVED" | "REJECTED"
    ) => {
        setBusyAction(true);
        try {
            const res = await runCurriculumAction(
                "REVIEW_DEVIATION",
                `Topic Deviation ${decision}`,
                { lessonNoteId, decision }
            );
            onToast?.(
                res.syncedImmediately
                    ? decision === "APPROVED"
                        ? "Topic adjustment approved."
                        : "Topic adjustment declined."
                    : "Deviation review queued offline."
            );
        } catch (err: any) {
            onToast?.(err?.message || "Failed to review deviation.");
        } finally {
            setBusyAction(false);
        }
    };

    const handleExportComplianceCsv = () => {
        const header = [
            "Subject",
            "Class",
            "Department",
            "Status",
            "PrepPct",
            "ApprovalPct",
            "DeliveryPct",
            "TaughtWeeks",
            "ExpectedWeeks",
            "Pacing",
        ];
        const rows = schemes.map((s) => [
            `"${String(s.subjectName || "").replace(/"/g, '""')}"`,
            `"${String(s.className || "").replace(/"/g, '""')}"`,
            `"${String(s.departmentName || "").replace(/"/g, '""')}"`,
            s.status,
            `${s.compliance?.preparationCoveragePct ?? 0}%`,
            `${s.compliance?.approvalReadinessPct ?? 0}%`,
            `${s.compliance?.deliveryCoveragePct ?? 0}%`,
            s.compliance?.taughtCount ?? 0,
            s.compliance?.expectedActiveWeeks ?? 0,
            s.compliance?.pacingStatus || "PENDING_COMMENCEMENT",
        ]);
        const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `curriculum-compliance-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2500);
    };

    const activeDeliveryScheme = useMemo(
        () => schemes.find((s) => s.id === deliverySchemeId) || schemes[0] || null,
        [schemes, deliverySchemeId]
    );
    const activeDeliveryClassArms = useMemo(() => {
        if (!activeDeliveryScheme) return [];
        const cls = (workspace?.classes || []).find(
            (c: any) => c.id === activeDeliveryScheme.classId
        );
        return cls?.arms || [];
    }, [activeDeliveryScheme, workspace?.classes]);

    const pendingReviews = schemes.filter(
        (s) => s.status === "SUBMITTED_HOD" || s.status === "SUBMITTED_ADMIN"
    );
    const pendingDeviations: any[] = workspace?.pendingDeviations || [];

    if (loading && !workspace) {
        return <SectionSkeleton variant="overview" label="Loading Curriculum & Scheme Hub" />;
    }

    if (!workspace && error) {
        return (
            <OfflineColdNotice
                title="Curriculum & Scheme Hub Offline"
                onRetry={() => void loadWorkspace(true)}
                isOnline={isOnline}
            />
        );
    }

    return (
        <div className="space-y-5 pb-10">
            <PortalHeroHeader
                badge={
                    <span className="inline-flex items-center gap-1.5">
                        {embedded && onBackToDirector && (
                            <button
                                type="button"
                                onClick={onBackToDirector}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-200 mr-1"
                            >
                                <ArrowLeft className="h-3 w-3" /> Campuses
                            </button>
                        )}
                        <BookMarked className="w-3.5 h-3.5" /> Curriculum &amp; Scheme Hub
                    </span>
                }
                title="Curriculum & Scheme of Work Hub"
                subtitle={`${roleLabel} Workspace • Author schemes, confirm Week 1 instructional starts, track per-arm teaching progress, and oversee compliance.`}
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                            {currentSess?.name || "Session"} •{" "}
                            {terms.find((t) => t.id === (termId || workspace?.activeTermId))?.name ||
                                "Term"}
                        </span>
                        {workspace?.schedule?.weekOneVerified ? (
                            <span className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold inline-flex items-center gap-1">
                                <CalendarCheck2 className="w-3.5 h-3.5" /> Week{" "}
                                {workspace.schedule.currentVerifiedWeekNumber ?? 1} Verified
                            </span>
                        ) : (
                            <span className="px-3 py-1 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 font-bold">
                                Week 1 Pending Confirmation
                            </span>
                        )}
                        {(!isOnline || isStale) && (
                            <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                                <CloudOff className="w-3.5 h-3.5" /> Offline Cache Active
                            </span>
                        )}
                    </>
                }
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {directorCampuses.length > 1 && (
                            <select
                                value={effectiveCampusId}
                                onChange={(e) => {
                                    setSelectedCampusId(e.target.value);
                                    setSessionId("");
                                    setTermId("");
                                }}
                                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold"
                            >
                                {directorCampuses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.campusName || c.name}
                                    </option>
                                ))}
                            </select>
                        )}
                        {canEditAnyScheme && (
                            <button
                                type="button"
                                onClick={openNewSchemeModal}
                                className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5 shadow-sm"
                            >
                                <FilePlus2 className="w-3.5 h-3.5" /> Prepare Scheme
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => void loadWorkspace(true)}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                            <RefreshCw className="w-3.5 h-3.5" /> Sync Now
                        </button>
                    </div>
                }
            >
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <select
                        value={sessionId || workspace?.activeSessionId || ""}
                        onChange={(e) => {
                            setSessionId(e.target.value);
                            setTermId("");
                        }}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-bold"
                    >
                        {sessions.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={termId || workspace?.activeTermId || ""}
                        onChange={(e) => setTermId(e.target.value)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-bold"
                    >
                        {terms.map((t) => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={filterClassId}
                        onChange={(e) => setFilterClassId(e.target.value)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-bold"
                    >
                        <option value="">All Classes</option>
                        {(workspace?.classes || []).map((c: any) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                    <select
                        value={filterDeptId}
                        onChange={(e) => setFilterDeptId(e.target.value)}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-bold"
                    >
                        <option value="">All Departments</option>
                        {(workspace?.departments || []).map((d: any) => (
                            <option key={d.id} value={d.id}>
                                {d.name}
                            </option>
                        ))}
                    </select>
                </div>
            </PortalHeroHeader>

            {/* Sub-Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-1.5 shadow-sm">
                {[
                    { id: "overview" as const, label: "Overview & Calendar", icon: CalendarCheck2 },
                    { id: "schemes" as const, label: `Schemes (${schemes.length})`, icon: Layers },
                    { id: "repository" as const, label: `Curricula (${frameworks.length})`, icon: BookMarked },
                    { id: "delivery" as const, label: "Delivery & Compliance", icon: ClipboardCheck },
                    ...(permissions.isAdminOrDirector
                        ? [{ id: "governance" as const, label: "Delegation & Rules", icon: ShieldCheck }]
                        : []),
                ].map((t) => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                                active
                                    ? "bg-primary text-primary-foreground shadow-sm"
                                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            }`}
                        >
                            <Icon className="w-3.5 h-3.5" />
                            {t.label}
                        </button>
                    );
                })}
            </div>

            {activeTab === "overview" && (
                <div className="space-y-5">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4">
                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                Termly Schemes
                            </div>
                            <div className="mt-1 text-2xl font-black">
                                {workspace?.summary?.totalSchemes ?? 0}
                            </div>
                            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                {workspace?.summary?.approvedSchemes ?? 0} approved
                            </div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4">
                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                Stakeholder Live
                            </div>
                            <div className="mt-1 text-2xl font-black text-indigo-600 dark:text-indigo-400">
                                {workspace?.summary?.publishedSchemes ?? 0}
                            </div>
                            <div className="text-[11px] text-slate-500">Published plans</div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4">
                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                Lesson Prep Avg
                            </div>
                            <div className="mt-1 text-2xl font-black">
                                {workspace?.summary?.avgPreparationPct ?? 0}%
                            </div>
                            <div className="text-[11px] text-blue-600 dark:text-blue-400">
                                {workspace?.summary?.avgApprovalPct ?? 0}% approved
                            </div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4">
                            <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                Taught Delivery
                            </div>
                            <div className="mt-1 text-2xl font-black text-emerald-600 dark:text-emerald-400">
                                {workspace?.summary?.avgDeliveryPct ?? 0}%
                            </div>
                            <div className="text-[11px] text-slate-500">
                                {workspace?.summary?.awaitingOver48hCount ?? 0} pending &gt;48h
                            </div>
                        </div>
                    </div>

                    {/* Term Academic Calendar Panel */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black flex items-center gap-2">
                                    <CalendarCheck2 className="w-4 h-4 text-primary" />
                                    Academic Calendar &amp; Week 1 Commencement
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Distinguishes official term resumption from actual Week 1 teaching start &amp; skips holiday blocks.
                                </p>
                            </div>
                            {permissions.isAdminOrDirector && (
                                <button
                                    type="button"
                                    onClick={() => setCalEditing((v) => !v)}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold"
                                >
                                    {calEditing ? "Cancel Edit" : "Configure Calendar"}
                                </button>
                            )}
                        </div>

                        {!calEditing ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3">
                                    <div className="text-[10px] font-bold text-slate-400">
                                        RESUMPTION
                                    </div>
                                    <div className="font-black mt-0.5">
                                        {calResumptionDate || "Not set"}
                                    </div>
                                </div>
                                <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3">
                                    <div className="text-[10px] font-bold text-slate-400">
                                        WEEK 1 START
                                    </div>
                                    <div className="font-black mt-0.5">
                                        {calWeekOneDate || "Pending"}
                                    </div>
                                </div>
                                <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3">
                                    <div className="text-[10px] font-bold text-slate-400">
                                        VERIFICATION
                                    </div>
                                    <div className="font-black mt-0.5">
                                        {workspace?.schedule?.weekOneVerified
                                            ? "Verified Active"
                                            : "Awaiting Confirmation"}
                                    </div>
                                </div>
                                <div className="rounded-xl bg-slate-50 dark:bg-slate-900 p-3">
                                    <div className="text-[10px] font-bold text-slate-400">
                                        PLANNED WEEKS
                                    </div>
                                    <div className="font-black mt-0.5">
                                        {workspace?.schedule?.plannedTeachingWeeks ?? calPlannedWeeks} Weeks
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-3 text-xs">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="font-bold block mb-1">Resumption Date</label>
                                        <input
                                            type="date"
                                            value={calResumptionDate}
                                            onChange={(e) => setCalResumptionDate(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold block mb-1">
                                            Official Week 1 Start
                                        </label>
                                        <input
                                            type="date"
                                            value={calWeekOneDate}
                                            onChange={(e) => setCalWeekOneDate(e.target.value)}
                                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                                        />
                                    </div>
                                    <div>
                                        <label className="font-bold block mb-1">
                                            Teaching Weeks
                                        </label>
                                        <input
                                            type="number"
                                            min={4}
                                            max={18}
                                            value={calPlannedWeeks}
                                            onChange={(e) =>
                                                setCalPlannedWeeks(Number(e.target.value) || 12)
                                            }
                                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                                        />
                                    </div>
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                    <label className="inline-flex items-center gap-2 font-bold">
                                        <input
                                            type="checkbox"
                                            checked={calWeekOneVerified}
                                            onChange={(e) =>
                                                setCalWeekOneVerified(e.target.checked)
                                            }
                                        />
                                        Verify Official Teaching Commencement (Week 1 Active)
                                    </label>
                                    <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() => void handleSaveCalendar()}
                                        className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground"
                                    >
                                        Save Calendar
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    {pendingReviews.length > 0 && (
                        <div className="rounded-2xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-2.5">
                            <div className="text-xs font-black text-blue-900 dark:text-blue-200">
                                Pending Approvals ({pendingReviews.length})
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                                {pendingReviews.map((sch) => (
                                    <div
                                        key={sch.id}
                                        className="flex items-center justify-between gap-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-[#0b1224] px-3.5 py-2.5 text-xs"
                                    >
                                        <div>
                                            <div className="font-black">
                                                {sch.subjectName} — {sch.className}
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                v{sch.currentVersion} • {sch.status}
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setReviewScheme(sch);
                                                setReviewComments("");
                                                setApproveAndPublish(false);
                                            }}
                                            className="rounded-lg bg-blue-600 px-3 py-1 font-bold text-white"
                                        >
                                            Review
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {activeTab === "schemes" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {schemes.length === 0 ? (
                        <div className="md:col-span-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0b1224] p-10 text-center space-y-3 text-xs">
                            <Layers className="w-8 h-8 mx-auto text-slate-400" />
                            <div className="font-black text-sm">No Schemes of Work prepared yet</div>
                            {canEditAnyScheme && (
                                <button
                                    type="button"
                                    onClick={openNewSchemeModal}
                                    className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground"
                                >
                                    Create First Scheme
                                </button>
                            )}
                        </div>
                    ) : (
                        schemes.map((sch) => {
                            const st =
                                SCHEME_STATUS_STYLES[sch.status] || SCHEME_STATUS_STYLES.DRAFT;
                            const editable =
                                canEditAnyScheme &&
                                (sch.status === "DRAFT" || sch.status === "RETURNED");
                            return (
                                <div
                                    key={sch.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3 text-xs flex flex-col justify-between"
                                >
                                    <div className="space-y-2">
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <h4 className="text-sm font-black">
                                                    {sch.subjectName} — {sch.className}
                                                </h4>
                                                <div className="text-[11px] text-slate-500">
                                                    v{sch.currentVersion} • {sch.totalWeeks} wks •{" "}
                                                    {sch.classArmName || "All Arms"}
                                                </div>
                                            </div>
                                            <span
                                                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${st.badge}`}
                                            >
                                                {st.label}
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                                            {sch.publishedToStudents && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 text-indigo-700 dark:text-indigo-300">
                                                    <Globe className="w-3 h-3" /> Student Live
                                                </span>
                                            )}
                                            {sch.publishedToParents && (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                                                    <CheckCircle2 className="w-3 h-3" /> Parent Live
                                                </span>
                                            )}
                                            {sch.isActingPlanner && (
                                                <span className="rounded-full bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                                                    Acting Planner
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                        {editable && (
                                            <button
                                                type="button"
                                                onClick={() => openEditSchemeModal(sch, false)}
                                                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold"
                                            >
                                                Edit Scheme
                                            </button>
                                        )}
                                        {canEditAnyScheme && sch.status === "APPROVED" && (
                                            <button
                                                type="button"
                                                onClick={() => openEditSchemeModal(sch, true)}
                                                className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/40 dark:border-amber-800 px-3 py-1.5 font-bold text-amber-900 dark:text-amber-200"
                                            >
                                                <RotateCcw className="w-3 h-3" /> Amend v
                                                {sch.currentVersion + 1}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setReviewScheme(sch);
                                                setReviewComments("");
                                                setApproveAndPublish(false);
                                            }}
                                            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 dark:bg-slate-700 px-3 py-1.5 font-bold text-white"
                                        >
                                            <Eye className="w-3 h-3" />{" "}
                                            {sch.status === "APPROVED"
                                                ? "Publish / History"
                                                : "Review"}
                                        </button>
                                        {canEditAnyScheme && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setCopyTarget(sch);
                                                    setCopyClassId(sch.classId);
                                                    setCopyTermId(sch.termId);
                                                }}
                                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold"
                                            >
                                                <Copy className="w-3 h-3" /> Copy
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            )}

            {activeTab === "repository" && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4 text-xs">
                        <div>
                            <h3 className="font-black text-sm">Curriculum Repository</h3>
                            <p className="text-slate-500">
                                Distinguish Official National/State curricula from School-Adapted syllabi.
                            </p>
                        </div>
                        {canEditAnyScheme && (
                            <button
                                type="button"
                                onClick={() => {
                                    setFwEditingId(null);
                                    setFwTitle("");
                                    setFwSourceType("SCHOOL_ADAPTED");
                                    setFwAuthority("NERDC / Nigerian National Curriculum");
                                    setFwTopics([
                                        {
                                            recommendedWeek: 1,
                                            topic: "",
                                            subtopic: "",
                                            learningObjectives: [],
                                        },
                                    ]);
                                    setFwModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 font-bold text-primary-foreground"
                            >
                                <Plus className="w-3.5 h-3.5" /> Add Curriculum
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {frameworks.map((fw) => {
                            const meta =
                                SOURCE_LABELS[fw.sourceType] || SOURCE_LABELS.SCHOOL_ADAPTED;
                            return (
                                <div
                                    key={fw.id}
                                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3 text-xs"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <span
                                                className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold mb-1.5 ${meta.badge}`}
                                            >
                                                {meta.label}
                                            </span>
                                            <h4 className="text-sm font-black">{fw.title}</h4>
                                            <div className="text-[11px] text-slate-500">
                                                {fw.subjectName || "All Subjects"} •{" "}
                                                {fw.className || "All Classes"} • v
                                                {fw.versionLabel}
                                            </div>
                                        </div>
                                        {fw.verifiedSource && (
                                            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                                        )}
                                    </div>
                                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900 px-3 py-2 text-[11px]">
                                        Topics indexed:{" "}
                                        <span className="font-black">{fw.topics?.length || 0}</span>
                                        {fw.referenceDocFileName &&
                                            ` • Attachment: ${fw.referenceDocFileName}`}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {fw.hasReferenceDoc && onOpenDocument && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    const cId =
                                                        effectiveCampusId === "default"
                                                            ? undefined
                                                            : effectiveCampusId;
                                                    onOpenDocument(
                                                        {
                                                            title: fw.title,
                                                            filename:
                                                                fw.referenceDocFileName ||
                                                                `${fw.title}.pdf`,
                                                            mimeType:
                                                                fw.referenceDocMimeType ||
                                                                "application/pdf",
                                                        },
                                                        () =>
                                                            portalFetchBlob(
                                                                PORTAL_ENDPOINTS.CURRICULUM_DOWNLOAD(
                                                                    fw.id,
                                                                    { campusId: cId }
                                                                ),
                                                                {
                                                                    token: session.token,
                                                                    campusId: cId,
                                                                }
                                                            )
                                                    );
                                                }}
                                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold"
                                            >
                                                <Download className="w-3 h-3" /> Open Reference
                                            </button>
                                        )}
                                        {canEditAnyScheme && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    void runCurriculumAction(
                                                        "COPY_CURRICULUM",
                                                        `Copy Curriculum: ${fw.title}`,
                                                        {
                                                            sourceFrameworkId: fw.id,
                                                            sessionId:
                                                                sessionId ||
                                                                workspace?.activeSessionId,
                                                            termId:
                                                                termId || workspace?.activeTermId,
                                                        }
                                                    ).then(() =>
                                                        onToast?.(
                                                            "Curriculum copied into current term."
                                                        )
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold"
                                            >
                                                <Copy className="w-3 h-3" /> Copy to Term
                                            </button>
                                        )}
                                        {permissions.isAdminOrDirector && (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    void runCurriculumAction(
                                                        "DELETE_CURRICULUM",
                                                        `Delete Curriculum: ${fw.title}`,
                                                        { frameworkId: fw.id }
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-800 px-2.5 py-1.5 font-bold text-rose-600"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {activeTab === "delivery" && (
                <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4">
                            <div className="font-bold text-slate-400 uppercase text-[10px]">
                                1. Preparation Coverage
                            </div>
                            <div className="text-2xl font-black mt-1">
                                {workspace?.summary?.avgPreparationPct ?? 0}%
                            </div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4">
                            <div className="font-bold text-slate-400 uppercase text-[10px]">
                                2. Approval Readiness
                            </div>
                            <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-1">
                                {workspace?.summary?.avgApprovalPct ?? 0}%
                            </div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-4">
                            <div className="font-bold text-slate-400 uppercase text-[10px]">
                                3. Taught Delivery
                            </div>
                            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
                                {workspace?.summary?.avgDeliveryPct ?? 0}%
                            </div>
                        </div>
                    </div>

                    {/* Compliance Matrix Table + Export */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] overflow-hidden text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
                            <div className="font-black text-sm">Pacing &amp; Compliance Matrix</div>
                            {schemes.length > 0 && (
                                <button
                                    type="button"
                                    onClick={handleExportComplianceCsv}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold"
                                >
                                    <Download className="w-3.5 h-3.5" /> Export Matrix (.csv)
                                </button>
                            )}
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead className="bg-slate-50 dark:bg-slate-900 text-[10px] font-black uppercase text-slate-500">
                                    <tr>
                                        <th className="px-4 py-2.5">Subject &amp; Class</th>
                                        <th className="px-4 py-2.5">Prep</th>
                                        <th className="px-4 py-2.5">Approved</th>
                                        <th className="px-4 py-2.5">Taught</th>
                                        <th className="px-4 py-2.5">Pacing</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {schemes.map((s) => {
                                        const pace =
                                            PACING_META[
                                                s.compliance?.pacingStatus || "PENDING_COMMENCEMENT"
                                            ] || PACING_META.PENDING_COMMENCEMENT;
                                        return (
                                            <tr
                                                key={s.id}
                                                onClick={() => {
                                                    setDeliverySchemeId(s.id);
                                                    setDeliveryArmId("ALL");
                                                }}
                                                className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/50"
                                            >
                                                <td className="px-4 py-2.5">
                                                    <div className="font-bold">
                                                        {s.subjectName} ({s.className})
                                                    </div>
                                                    {s.compliance?.awaitingApprovalOver48h && (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600">
                                                            <Clock className="w-3 h-3" /> Pending &gt;48h
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-2.5 font-bold">
                                                    {s.compliance?.preparationCoveragePct ?? 0}%
                                                </td>
                                                <td className="px-4 py-2.5 font-bold text-blue-600">
                                                    {s.compliance?.approvalReadinessPct ?? 0}%
                                                </td>
                                                <td className="px-4 py-2.5 font-bold text-emerald-600">
                                                    {s.compliance?.deliveryCoveragePct ?? 0}%
                                                </td>
                                                <td className="px-4 py-2.5">
                                                    <span
                                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${pace.badge}`}
                                                    >
                                                        {pace.label}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Weekly Delivery Tracker */}
                    {activeDeliveryScheme && (
                        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] overflow-hidden text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
                                <div className="font-black text-sm">
                                    Weekly Classroom Delivery — {activeDeliveryScheme.subjectName} (
                                    {activeDeliveryScheme.className})
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <select
                                        value={activeDeliveryScheme.id}
                                        onChange={(e) => {
                                            setDeliverySchemeId(e.target.value);
                                            setDeliveryArmId("ALL");
                                        }}
                                        className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                                    >
                                        {schemes.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.className} • {s.subjectName}
                                            </option>
                                        ))}
                                    </select>
                                    {activeDeliveryScheme.appliesToAllClassArms &&
                                        activeDeliveryClassArms.length > 0 && (
                                            <select
                                                value={deliveryArmId}
                                                onChange={(e) => setDeliveryArmId(e.target.value)}
                                                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                                            >
                                                <option value="ALL">All Arms Shared</option>
                                                {activeDeliveryClassArms.map((a: any) => (
                                                    <option key={a.id} value={a.id}>
                                                        Arm: {a.name}
                                                    </option>
                                                ))}
                                            </select>
                                        )}
                                </div>
                            </div>

                            <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                {(activeDeliveryScheme.weeks || []).map((wk: any) => {
                                    const match = (
                                        activeDeliveryScheme.teachingProgress || []
                                    ).find(
                                        (p: any) =>
                                            p.schemeWeekId === wk.id &&
                                            p.armScopeKey === deliveryArmId
                                    );
                                    const st = match?.status || "NOT_STARTED";
                                    const meta = DELIVERY_META[st] || DELIVERY_META.NOT_STARTED;
                                    const isHodForDept =
                                        permissions.isAdminOrDirector ||
                                        (activeDeliveryScheme.departmentId &&
                                            permissions.hodDepartmentIds?.includes(
                                                activeDeliveryScheme.departmentId
                                            ));
                                    return (
                                        <div
                                            key={wk.id}
                                            className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 px-5 py-3"
                                        >
                                            <div>
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="rounded-lg bg-slate-900 dark:bg-slate-700 px-2 py-0.5 text-[10px] font-black text-white">
                                                        Week {wk.weekNumber}
                                                    </span>
                                                    <span
                                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badge}`}
                                                    >
                                                        {meta.label}
                                                    </span>
                                                </div>
                                                <div className="font-bold mt-1">
                                                    {wk.topic || "Untitled Topic"}
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <input
                                                    type="text"
                                                    placeholder={
                                                        match?.completionNotes || "Notes..."
                                                    }
                                                    value={deliveryNoteDrafts[wk.id] ?? ""}
                                                    onChange={(e) =>
                                                        setDeliveryNoteDrafts((p) => ({
                                                            ...p,
                                                            [wk.id]: e.target.value,
                                                        }))
                                                    }
                                                    className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
                                                />
                                                {(
                                                    [
                                                        "IN_PROGRESS",
                                                        "TAUGHT",
                                                        "RESCHEDULED",
                                                        "SKIPPED_HOLIDAY",
                                                    ] as const
                                                ).map((opt) => (
                                                    <button
                                                        key={opt}
                                                        type="button"
                                                        onClick={() =>
                                                            void handleMarkDelivery(
                                                                activeDeliveryScheme,
                                                                wk.id,
                                                                opt
                                                            )
                                                        }
                                                        className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                                                            st === opt
                                                                ? "border-slate-900 bg-slate-900 text-white dark:border-sky-400 dark:bg-sky-500"
                                                                : "border-slate-200 dark:border-slate-700"
                                                        }`}
                                                    >
                                                        {DELIVERY_META[opt].label}
                                                    </button>
                                                ))}
                                                {isHodForDept && st === "TAUGHT" && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            void handleMarkDelivery(
                                                                activeDeliveryScheme,
                                                                wk.id,
                                                                "TAUGHT",
                                                                true
                                                            )
                                                        }
                                                        className="rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white"
                                                    >
                                                        Verify HOD
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Topic Deviation Approvals */}
                    {pendingDeviations.length > 0 && (
                        <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-2.5 text-xs">
                            <div className="flex items-center gap-2 font-black text-amber-900 dark:text-amber-200">
                                <GitBranch className="w-4 h-4" /> Topic Deviation Approvals (
                                {pendingDeviations.length})
                            </div>
                            {pendingDeviations.map((dev) => (
                                <div
                                    key={dev.lessonNoteId}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-[#0b1224] p-3"
                                >
                                    <div>
                                        <div className="font-black">
                                            Week {dev.weekNumber} • {dev.subjectName} (
                                            {dev.className}) — {dev.teacherName}
                                        </div>
                                        <div className="text-slate-500">
                                            Planned: {dev.plannedTopicSnapshot || "—"} → Actual:{" "}
                                            {dev.actualTopic}
                                        </div>
                                    </div>
                                    {dev.canReview && (
                                        <div className="flex gap-1.5">
                                            <button
                                                type="button"
                                                disabled={busyAction}
                                                onClick={() =>
                                                    void handleReviewDeviation(
                                                        dev.lessonNoteId,
                                                        "APPROVED"
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 font-bold text-white"
                                            >
                                                <CheckCircle2 className="w-3 h-3" /> Approve
                                            </button>
                                            <button
                                                type="button"
                                                disabled={busyAction}
                                                onClick={() =>
                                                    void handleReviewDeviation(
                                                        dev.lessonNoteId,
                                                        "REJECTED"
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 font-bold text-rose-600"
                                            >
                                                <XCircle className="w-3 h-3" /> Decline
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {activeTab === "governance" && permissions.isAdminOrDirector && (
                <div className="space-y-4 text-xs">
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h3 className="text-sm font-black">
                                Single-Administrator Campus Override
                            </h3>
                            <p className="text-slate-500 max-w-xl mt-0.5">
                                Non-self-approval is enforced by default when acting Admins author Schemes. Directors may toggle this override for solo-admin campuses.
                            </p>
                        </div>
                        {permissions.isDirector ? (
                            <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                    void runCurriculumAction(
                                        "TOGGLE_SINGLE_ADMIN_OVERRIDE",
                                        "Toggle Single-Admin Override",
                                        {
                                            allowSingleAdminSchemeOverride:
                                                !permissions.allowSingleAdminSchemeOverride,
                                        }
                                    )
                                }
                                className={`rounded-xl px-4 py-2 font-bold ${
                                    permissions.allowSingleAdminSchemeOverride
                                        ? "bg-amber-100 text-amber-900"
                                        : "bg-slate-900 text-white"
                                }`}
                            >
                                {permissions.allowSingleAdminSchemeOverride
                                    ? "Override Active — Disable"
                                    : "Enable Campus Override"}
                            </button>
                        ) : (
                            <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 font-bold">
                                {permissions.allowSingleAdminSchemeOverride
                                    ? "Override Enabled by Director"
                                    : "Non-Self-Approval Active"}
                            </span>
                        )}
                    </div>

                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3">
                        <h3 className="text-sm font-black flex items-center gap-2">
                            <UserCheck className="w-4 h-4 text-primary" /> Acting Academic Planner
                            Delegation
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {(workspace?.departments || []).map((dept: any) => (
                                <UniPortDelegationCard
                                    key={dept.id}
                                    dept={dept}
                                    candidates={workspace?.plannerCandidates || []}
                                    busy={busyAction}
                                    onSave={(uId, exp) =>
                                        void runCurriculumAction(
                                            "DELEGATE_ACTING_PLANNER",
                                            `Delegate Acting Planner: ${dept.name}`,
                                            {
                                                departmentId: dept.id,
                                                actingPlannerUserId: uId || null,
                                                actingPlannerExpiresAt: exp || null,
                                            }
                                        ).then(() =>
                                            onToast?.("Acting planner delegation saved.")
                                        )
                                    }
                                />
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Scheme Builder Modal */}
            {schemeModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 text-xs">
                    <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-[#0b1224] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-black">
                                {schRevisionMode
                                    ? "Formal Amendment / New Scheme Version"
                                    : schEditingId
                                      ? "Edit Scheme of Work"
                                      : "Prepare Termly Scheme of Work"}
                            </h3>
                            <button type="button" onClick={() => setSchemeModalOpen(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4">
                            {schRevisionMode && (
                                <input
                                    type="text"
                                    placeholder="Summary of formal amendment..."
                                    value={schRevSummary}
                                    onChange={(e) => setSchRevSummary(e.target.value)}
                                    className="w-full rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 font-bold"
                                />
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                <select
                                    disabled={Boolean(schEditingId)}
                                    value={schSubjectId}
                                    onChange={(e) => {
                                        setSchSubjectId(e.target.value);
                                        const sub = (workspace?.subjects || []).find(
                                            (s: any) => s.id === e.target.value
                                        );
                                        if (sub?.classId) setSchClassId(sub.classId);
                                    }}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                                >
                                    {(workspace?.subjects || []).map((s: any) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} ({s.class?.name || ""})
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={schFrameworkId}
                                    onChange={(e) => setSchFrameworkId(e.target.value)}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                                >
                                    <option value="">Link Curriculum (Optional)</option>
                                    {frameworks.map((f) => (
                                        <option key={f.id} value={f.id}>
                                            {f.title}
                                        </option>
                                    ))}
                                </select>
                                <input
                                    type="number"
                                    min={4}
                                    max={20}
                                    value={schTotalWeeks}
                                    onChange={(e) =>
                                        setSchTotalWeeks(Number(e.target.value) || 12)
                                    }
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                                />
                                {schFrameworkId && (
                                    <button
                                        type="button"
                                        onClick={handleDistributeFromFramework}
                                        className="rounded-xl border border-indigo-200 bg-indigo-50 dark:bg-indigo-950/40 dark:border-indigo-800 px-3 py-2 font-bold text-indigo-700 dark:text-indigo-300"
                                    >
                                        Distribute Curriculum Topics
                                    </button>
                                )}
                            </div>

                            <div className="space-y-2.5">
                                {schWeeks.slice(0, schTotalWeeks).map((wk, idx) => (
                                    <div
                                        key={wk.weekNumber}
                                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2"
                                    >
                                        <div className="flex items-center gap-2 font-black">
                                            <span className="rounded bg-slate-900 dark:bg-slate-700 px-2 py-0.5 text-[10px] text-white">
                                                Week {wk.weekNumber}
                                            </span>
                                            <input
                                                type="text"
                                                placeholder="Weekly Main Topic *"
                                                value={wk.topic}
                                                onChange={(e) => {
                                                    const next = [...schWeeks];
                                                    next[idx] = { ...wk, topic: e.target.value };
                                                    setSchWeeks(next);
                                                }}
                                                className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 font-bold"
                                            />
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <input
                                                type="text"
                                                placeholder="Subtopic / Focus..."
                                                value={wk.subtopic || ""}
                                                onChange={(e) => {
                                                    const next = [...schWeeks];
                                                    next[idx] = {
                                                        ...wk,
                                                        subtopic: e.target.value,
                                                    };
                                                    setSchWeeks(next);
                                                }}
                                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Learning Objectives (semicolon separated)"
                                                value={
                                                    Array.isArray(wk.learningObjectives)
                                                        ? wk.learningObjectives.join("; ")
                                                        : wk.learningObjectives || ""
                                                }
                                                onChange={(e) => {
                                                    const next = [...schWeeks];
                                                    next[idx] = {
                                                        ...wk,
                                                        learningObjectives: e.target.value
                                                            .split(";")
                                                            .map((s) => s.trim())
                                                            .filter(Boolean),
                                                    };
                                                    setSchWeeks(next);
                                                }}
                                                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex flex-wrap justify-end gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setSchemeModalOpen(false)}
                                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleSaveOrSubmitScheme(false)}
                                className="rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-2 font-bold"
                            >
                                Save Draft
                            </button>
                            <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleSaveOrSubmitScheme(true)}
                                className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground"
                            >
                                Submit for Review
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Review & Explicit Publication Modal */}
            {reviewScheme && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 text-xs">
                    <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#0b1224] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                            <div>
                                <h3 className="text-sm font-black">
                                    {reviewScheme.subjectName} — {reviewScheme.className} (v
                                    {reviewScheme.currentVersion})
                                </h3>
                                <p className="text-[11px] text-slate-500">
                                    Review workflow, audit snapshots &amp; Student/Parent publication toggles.
                                </p>
                            </div>
                            <button type="button" onClick={() => setReviewScheme(null)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4">
                            {(reviewScheme.status === "SUBMITTED_HOD" ||
                                reviewScheme.status === "SUBMITTED_ADMIN") &&
                                (permissions.isAdminOrDirector ||
                                    permissions.hodDepartmentIds?.includes(
                                        reviewScheme.departmentId
                                    )) && (
                                    <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-3">
                                        <textarea
                                            rows={2}
                                            value={reviewComments}
                                            onChange={(e) => setReviewComments(e.target.value)}
                                            placeholder="Reviewer notes (mandatory when returning)..."
                                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5"
                                        />
                                        {permissions.isAdminOrDirector && (
                                            <label className="flex items-center gap-2 font-bold">
                                                <input
                                                    type="checkbox"
                                                    checked={approveAndPublish}
                                                    onChange={(e) =>
                                                        setApproveAndPublish(e.target.checked)
                                                    }
                                                />
                                                Approve &amp; Publish immediately to Students &amp; Parents
                                            </label>
                                        )}
                                        <div className="flex justify-end gap-2">
                                            <button
                                                type="button"
                                                disabled={busyAction}
                                                onClick={() => void handleReviewScheme("RETURN")}
                                                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-bold text-rose-700"
                                            >
                                                Return for Revision
                                            </button>
                                            <button
                                                type="button"
                                                disabled={busyAction}
                                                onClick={() => void handleReviewScheme("APPROVE")}
                                                className="rounded-xl bg-emerald-600 px-3.5 py-1.5 font-bold text-white"
                                            >
                                                {approveAndPublish
                                                    ? "Approve & Publish"
                                                    : "Approve Scheme"}
                                            </button>
                                        </div>
                                    </div>
                                )}

                            {reviewScheme.status === "APPROVED" &&
                                permissions.isAdminOrDirector && (
                                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                                        <div className="font-black">
                                            Explicit Stakeholder Publication
                                        </div>
                                        <div className="flex flex-wrap gap-4">
                                            <label className="inline-flex items-center gap-2 font-bold">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(
                                                        reviewScheme.publishedToStudents
                                                    )}
                                                    onChange={(e) =>
                                                        void handleTogglePublication(
                                                            reviewScheme,
                                                            e.target.checked,
                                                            Boolean(reviewScheme.publishedToParents)
                                                        )
                                                    }
                                                />
                                                Publish to Student Portal
                                            </label>
                                            <label className="inline-flex items-center gap-2 font-bold">
                                                <input
                                                    type="checkbox"
                                                    checked={Boolean(
                                                        reviewScheme.publishedToParents
                                                    )}
                                                    onChange={(e) =>
                                                        void handleTogglePublication(
                                                            reviewScheme,
                                                            Boolean(
                                                                reviewScheme.publishedToStudents
                                                            ),
                                                            e.target.checked
                                                        )
                                                    }
                                                />
                                                Publish to Parent Portal
                                            </label>
                                        </div>
                                    </div>
                                )}

                            <div className="space-y-2">
                                <div className="font-black">Weekly Topics</div>
                                {(reviewScheme.weeks || []).map((wk: any) => (
                                    <div
                                        key={wk.id || wk.weekNumber}
                                        className="rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2"
                                    >
                                        <span className="font-black">
                                            Week {wk.weekNumber}:
                                        </span>{" "}
                                        {wk.topic || "—"}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Add Curriculum Framework Modal */}
            {fwModalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 text-xs">
                    <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-[#0b1224] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-black">Add Curriculum Framework</h3>
                            <button type="button" onClick={() => setFwModalOpen(false)}>
                                <X className="w-4 h-4" />
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-3">
                            <input
                                type="text"
                                placeholder="Curriculum Title (e.g., NERDC JSS1 Mathematics) *"
                                value={fwTitle}
                                onChange={(e) => setFwTitle(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                            />
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <select
                                    value={fwSourceType}
                                    onChange={(e) => setFwSourceType(e.target.value as any)}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 font-bold"
                                >
                                    <option value="NATIONAL_OFFICIAL">Official National</option>
                                    <option value="STATE_OFFICIAL">Official State</option>
                                    <option value="SCHOOL_ADAPTED">School-Adapted</option>
                                </select>
                                <select
                                    value={fwSubjectId}
                                    onChange={(e) => setFwSubjectId(e.target.value)}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 font-bold"
                                >
                                    <option value="">All Subjects</option>
                                    {(workspace?.subjects || []).map((s: any) => (
                                        <option key={s.id} value={s.id}>
                                            {s.name} ({s.class?.name || ""})
                                        </option>
                                    ))}
                                </select>
                                <select
                                    value={fwClassId}
                                    onChange={(e) => setFwClassId(e.target.value)}
                                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 font-bold"
                                >
                                    <option value="">All Classes</option>
                                    {(workspace?.classes || []).map((c: any) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                    type="text"
                                    placeholder="Source Authority (e.g., NERDC / Lagos Ministry)"
                                    value={fwAuthority}
                                    onChange={(e) => setFwAuthority(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                                />
                                <input
                                    type="text"
                                    placeholder="Version Label (e.g., 2026.1)"
                                    value={fwVersion}
                                    onChange={(e) => setFwVersion(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2"
                                />
                            </div>
                            {fwSourceType !== "SCHOOL_ADAPTED" && (
                                <label className="flex items-center gap-2 font-bold">
                                    <input
                                        type="checkbox"
                                        checked={fwVerifiedSource}
                                        onChange={(e) =>
                                            setFwVerifiedSource(e.target.checked)
                                        }
                                    />
                                    Verify Official Curriculum Source Authority
                                </label>
                            )}
                            {isOnline && (
                                <label className="flex items-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 cursor-pointer">
                                    <Upload className="w-4 h-4 text-primary" />
                                    <span className="font-bold">
                                        {fwUploadFile
                                            ? fwUploadFile.name
                                            : "Attach Reference Document (PDF/Word/Excel)"}
                                    </span>
                                    <input
                                        type="file"
                                        accept=".pdf,.doc,.docx,.xls,.xlsx,.txt"
                                        className="hidden"
                                        onChange={(e) =>
                                            setFwUploadFile(e.target.files?.[0] || null)
                                        }
                                    />
                                </label>
                            )}
                            <div className="space-y-1.5">
                                <div className="font-bold">
                                    Quick CSV Import (Week, Topic, Subtopic, Objectives;Separated)
                                </div>
                                <div className="flex gap-2">
                                    <textarea
                                        rows={2}
                                        placeholder="1, Fractions, Proper & Improper Fractions, Define fractions;Convert mixed numbers"
                                        value={fwCsvPaste}
                                        onChange={(e) => setFwCsvPaste(e.target.value)}
                                        className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const parsed = parseCsvLinesToWeeks(fwCsvPaste);
                                            if (parsed.length > 0) {
                                                setFwTopics(
                                                    parsed.map((p) => ({
                                                        recommendedWeek: p.weekNumber,
                                                        topic: p.topic,
                                                        subtopic: p.subtopic || "",
                                                        learningObjectives: p.learningObjectives || [],
                                                    }))
                                                );
                                                setFwCsvPaste("");
                                            }
                                        }}
                                        className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 font-bold"
                                    >
                                        Parse CSV
                                    </button>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <div className="flex justify-between font-bold">
                                    <span>Topics ({fwTopics.length})</span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setFwTopics((p) => [
                                                ...p,
                                                {
                                                    recommendedWeek: p.length + 1,
                                                    topic: "",
                                                    subtopic: "",
                                                    learningObjectives: [],
                                                },
                                            ])
                                        }
                                        className="text-primary font-bold"
                                    >
                                        + Add Topic
                                    </button>
                                </div>
                                {fwTopics.map((tp, idx) => (
                                    <div key={idx} className="grid grid-cols-12 gap-2">
                                        <input
                                            type="number"
                                            min={1}
                                            value={tp.recommendedWeek}
                                            onChange={(e) => {
                                                const n = [...fwTopics];
                                                n[idx] = {
                                                    ...tp,
                                                    recommendedWeek: Number(e.target.value) || 1,
                                                };
                                                setFwTopics(n);
                                            }}
                                            className="col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Topic *"
                                            value={tp.topic}
                                            onChange={(e) => {
                                                const n = [...fwTopics];
                                                n[idx] = { ...tp, topic: e.target.value };
                                                setFwTopics(n);
                                            }}
                                            className="col-span-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1"
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setFwModalOpen(false)}
                                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3.5 py-2 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => void handleSaveFramework()}
                                className="rounded-xl bg-primary px-4 py-2 font-bold text-primary-foreground"
                            >
                                Save Curriculum
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Copy Scheme Modal */}
            {copyTarget && (
                <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4 text-xs">
                    <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#0b1224] border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-2xl">
                        <h3 className="text-sm font-black">
                            Copy Scheme — {copyTarget.subjectName}
                        </h3>
                        <select
                            value={copyClassId}
                            onChange={(e) => setCopyClassId(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                        >
                            {(workspace?.classes || []).map((c: any) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                        <select
                            value={copyTermId}
                            onChange={(e) => setCopyTermId(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold"
                        >
                            {terms.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name}
                                </option>
                            ))}
                        </select>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setCopyTarget(null)}
                                className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                    void runCurriculumAction(
                                        "COPY_SCHEME",
                                        `Copy Scheme: ${copyTarget.subjectName}`,
                                        {
                                            sourceSchemeId: copyTarget.id,
                                            sessionId: sessionId || workspace?.activeSessionId,
                                            termId: copyTermId,
                                            classId: copyClassId,
                                            subjectId: copyTarget.subjectId,
                                        }
                                    ).then(() => {
                                        setCopyTarget(null);
                                        onToast?.("Scheme duplicated as Draft.");
                                    })
                                }
                                className="rounded-xl bg-primary px-3.5 py-1.5 font-bold text-primary-foreground"
                            >
                                Create Copy
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

function UniPortDelegationCard({
    dept,
    candidates,
    busy,
    onSave,
}: {
    dept: any;
    candidates: any[];
    busy: boolean;
    onSave: (userId: string, expiresAt: string) => void;
}) {
    const [uId, setUId] = useState(dept.actingPlannerUserId || "");
    const [exp, setExp] = useState(
        dept.actingPlannerExpiresAt ? String(dept.actingPlannerExpiresAt).slice(0, 10) : ""
    );

    return (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
                <div className="font-black">{dept.name}</div>
                <span className="text-[10px] font-bold text-slate-500">
                    {dept.hodTeacherName || "No HOD"}
                </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                    value={uId}
                    onChange={(e) => setUId(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                >
                    <option value="">No Acting Planner</option>
                    {candidates.map((c) => (
                        <option key={c.userId} value={c.userId}>
                            {c.name} ({c.roleTitle})
                        </option>
                    ))}
                </select>
                <input
                    type="date"
                    value={exp}
                    onChange={(e) => setExp(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
                />
            </div>
            <div className="flex justify-end">
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => onSave(uId, exp)}
                    className="rounded-lg border border-slate-300 dark:border-slate-600 px-3 py-1 font-bold"
                >
                    Save
                </button>
            </div>
        </div>
    );
}

