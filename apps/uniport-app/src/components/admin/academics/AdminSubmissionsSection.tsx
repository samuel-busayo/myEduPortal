import { useMemo, useState } from "react";
import {
    CheckCircle2,
    Loader2,
    RefreshCw,
    RotateCcw,
    Search,
} from "lucide-react";
import {
    filterAdminSubmissions,
    type SubmissionFilterParams,
} from "../../../lib/academicsUtils";
import type { PortalSessionState } from "../../../lib/auth";
import { uniportSyncEngine } from "../../../lib/offlineSync";
import { portalFetch } from "../../../lib/portalApi";
import { useVaultQuery } from "../../../lib/portalQueryStore";
import { PORTAL_ENDPOINTS } from "../../../lib/portalEndpoints";
import { formatDateDdMmmYyyy, getInitials } from "../../../lib/staffUtils";
import { AdminConfirmRemoveModal } from "../personnel/AdminTeacherBulkModal";
import { PortalHeroHeader } from "../../shared/PortalHeroHeader";
import { OfflineColdNotice, SectionSkeleton } from "../../shared/SectionSkeleton";

interface AdminSubmissionsSectionProps {
    session: PortalSessionState;
    data: any;
    campusId?: string;
    postAdmin: (payload: Record<string, any>) => Promise<any>;
    onNavigateSection?: (tabId: string) => void;
    onToast: (msg: string) => void;
}

export function AdminSubmissionsSection({
    session,
    data,
    campusId,
    postAdmin,
    onNavigateSection,
    onToast,
}: AdminSubmissionsSectionProps) {
    const adminScope = `admin:${session.user.id}:${campusId || session.activeCampusId || "default"}`;
    const isOnline = typeof navigator === "undefined" ? true : navigator.onLine !== false;

    const {
        data: subsData,
        isInitialLoading: loading,
        isBackgroundSyncing: backgroundSyncing,
        isOfflineUnavailable,
        refresh: refreshSubmissions,
        setOptimistic: setOptimisticSubs,
    } = useVaultQuery<{ pending: any[]; approved: any[] }>({
        scope: adminScope,
        key: "submissions",
        isOnline,
        fetcher: () =>
            portalFetch<{ pending: any[]; approved: any[] }>(
                PORTAL_ENDPOINTS.ADMIN_ACTIONS({ view: "submissions", campusId }),
                { token: session.token, campusId }
            ),
    });

    const [subsTab, setSubsTab] = useState<"PENDING" | "APPROVED">("PENDING");

    // Filters
    const [filters, setFilters] = useState<SubmissionFilterParams>({
        searchQuery: "",
        categoryFilter: "ALL",
        periodFilter: "all",
        classFilter: "all",
        armFilter: "all",
        subjectFilter: "all",
    });

    // Multi-select + processing state
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [processingId, setProcessingId] = useState<string | null>(null);
    const [bulkApproving, setBulkApproving] = useState(false);
    const [confirmBulkMode, setConfirmBulkMode] = useState<"SELECTED" | "ALL_FILTERED" | null>(
        null
    );
    const [reopenTarget, setReopenTarget] = useState<any | null>(null);
    const [reopening, setReopening] = useState(false);

    const loadSubmissions = () => {
        void refreshSubmissions(true);
    };

    const pendingList: any[] = subsData?.pending || [];
    const approvedList: any[] = subsData?.approved || [];

    const termPendingCount = pendingList.filter((s) => !s.isMock).length;
    const mockPendingCount = pendingList.filter((s) => s.isMock).length;
    const termApprovedCount = approvedList.filter((s) => !s.isMock).length;
    const mockApprovedCount = approvedList.filter((s) => s.isMock).length;
    const totalTermCount = termPendingCount + termApprovedCount;
    const totalMockCount = mockPendingCount + mockApprovedCount;
    const totalAll = pendingList.length + approvedList.length;
    const approvalRate = totalAll > 0 ? Math.round((approvedList.length / totalAll) * 100) : 100;

    const currentQueue = subsTab === "PENDING" ? pendingList : approvedList;

    // Derive dropdown options from active queue matching Web SubmissionList
    const classOptions = useMemo(() => {
        const map = new Map<string, string>();
        for (const s of currentQueue) {
            if (s.class?.id && s.class?.name) map.set(s.class.id, s.class.name);
        }
        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [currentQueue]);

    const armOptions = useMemo(() => {
        const src =
            filters.classFilter === "all"
                ? currentQueue
                : currentQueue.filter((s) => s.class?.id === filters.classFilter);
        const map = new Map<string, string>();
        for (const s of src) {
            if (s.classArm?.id && s.classArm?.name) map.set(s.classArm.id, s.classArm.name);
        }
        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [currentQueue, filters.classFilter]);

    const subjectOptions = useMemo(() => {
        const map = new Map<string, string>();
        for (const s of currentQueue) {
            if (s.subject?.id && s.subject?.name) map.set(s.subject.id, s.subject.name);
        }
        return Array.from(map.entries())
            .map(([id, name]) => ({ id, name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [currentQueue]);

    const periodOptions = useMemo(() => {
        const map = new Map<string, string>();
        for (const s of currentQueue) {
            if (s.session?.id && s.term?.id) {
                map.set(
                    `${s.session.id}::${s.term.id}`,
                    `${s.session.name} · ${s.term.name}`
                );
            }
        }
        return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
    }, [currentQueue]);

    const filteredSubmissions = useMemo(
        () => filterAdminSubmissions(currentQueue, filters),
        [currentQueue, filters]
    );

    const hasActiveFilters =
        filters.searchQuery.trim() !== "" ||
        filters.categoryFilter !== "ALL" ||
        filters.periodFilter !== "all" ||
        filters.classFilter !== "all" ||
        filters.armFilter !== "all" ||
        filters.subjectFilter !== "all";

    const resetFilters = () =>
        setFilters({
            searchQuery: "",
            categoryFilter: "ALL",
            periodFilter: "all",
            classFilter: "all",
            armFilter: "all",
            subjectFilter: "all",
        });

    const visibleSelectedIds = selectedIds.filter((id) =>
        filteredSubmissions.some((s) => s.id === id)
    );
    const allVisibleSelected =
        filteredSubmissions.length > 0 &&
        visibleSelectedIds.length === filteredSubmissions.length;

    const handleApproveSingle = async (sub: any) => {
        setProcessingId(sub.id);
        try {
            await setOptimisticSubs((prev) => {
                const pending = (prev?.pending || []).filter((s) => s.id !== sub.id);
                const approvedItem = { ...sub, status: "APPROVED" };
                const approved = [
                    approvedItem,
                    ...(prev?.approved || []).filter((s) => s.id !== sub.id),
                ];
                return { pending, approved };
            });
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: campusId || null,
                action: "SCORE_SUBMISSION_STATUS",
                label: `Approve ${sub.subject?.name || "score sheet"}`,
                payload: { submissionId: sub.id, status: "APPROVED", isMock: sub.isMock },
                token: session.token,
                snapshotPatches: [{ scope: adminScope, key: "submissions" }],
            });
            setSelectedIds((prev) => prev.filter((x) => x !== sub.id));
            onToast(
                res.syncedImmediately
                    ? `Approved ${sub.subject?.name || "scores"} (${sub.class?.name || ""}${sub.classArm?.name ? ` ${sub.classArm.name}` : ""}).`
                    : `Approved ${sub.subject?.name || "scores"} offline & queued for sync.`
            );
            if (res.syncedImmediately) {
                void refreshSubmissions(false);
            }
        } catch (err: any) {
            onToast(err?.message || "Failed to approve submission.");
        } finally {
            setProcessingId(null);
        }
    };

    const handleConfirmBulkApprove = async () => {
        if (!confirmBulkMode) return;
        const targets =
            confirmBulkMode === "SELECTED"
                ? filteredSubmissions.filter((s) => visibleSelectedIds.includes(s.id))
                : filteredSubmissions;
        setConfirmBulkMode(null);
        if (targets.length === 0) return;

        setBulkApproving(true);
        try {
            const targetIds = new Set(targets.map((s) => s.id));
            const items = targets.map((s) => ({ id: s.id, isMock: Boolean(s.isMock) }));
            await setOptimisticSubs((prev) => {
                const pending = (prev?.pending || []).filter((s) => !targetIds.has(s.id));
                const approvedTargets = targets.map((s) => ({ ...s, status: "APPROVED" }));
                const existingApproved = (prev?.approved || []).filter((s) => !targetIds.has(s.id));
                return { pending, approved: [...approvedTargets, ...existingApproved] };
            });
            setSelectedIds([]);

            if (isOnline) {
                await postAdmin({ action: "BULK_APPROVE_SUBMISSIONS", items });
                onToast(`Approved ${items.length} score submission${items.length === 1 ? "" : "s"}.`);
                void refreshSubmissions(false);
            } else {
                const res = await uniportSyncEngine.enqueueAndMaybeSync({
                    userId: session.user.id,
                    role: session.user.role,
                    campusId: campusId || null,
                    action: "SCORE_SUBMISSION_BULK_STATUS",
                    label: `Bulk approve ${items.length} score sheet(s)`,
                    payload: { items, status: "APPROVED" },
                    token: session.token,
                    snapshotPatches: [{ scope: adminScope, key: "submissions" }],
                });
                onToast(
                    res.syncedImmediately
                        ? `Approved ${items.length} score submission${items.length === 1 ? "" : "s"}.`
                        : `Approved ${items.length} submission(s) offline & queued for sync.`
                );
            }
        } catch (err: any) {
            onToast(err?.message || "Bulk approval failed.");
            void refreshSubmissions(true);
        } finally {
            setBulkApproving(false);
        }
    };

    const handleConfirmReopen = async () => {
        if (!reopenTarget) return;
        const target = reopenTarget;
        setReopening(true);
        try {
            await setOptimisticSubs((prev) => ({
                pending: (prev?.pending || []).filter((s) => s.id !== target.id),
                approved: (prev?.approved || []).filter((s) => s.id !== target.id),
            }));
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId: campusId || null,
                action: "SCORE_SUBMISSION_STATUS",
                label: `Return ${target.subject?.name || "sheet"} to Draft`,
                payload: {
                    submissionId: target.id,
                    status: "DRAFT",
                    isMock: target.isMock,
                },
                token: session.token,
                snapshotPatches: [{ scope: adminScope, key: "submissions" }],
            });
            onToast(
                res.syncedImmediately
                    ? `Returned ${target.subject?.name || "sheet"} (${target.class?.name || ""}) to Draft for teacher editing.`
                    : `Returned ${target.subject?.name || "sheet"} to Draft offline & queued for sync.`
            );
            setReopenTarget(null);
            if (res.syncedImmediately) {
                void refreshSubmissions(false);
            }
        } catch (err: any) {
            onToast(err?.message || "Failed to return sheet to Draft.");
        } finally {
            setReopening(false);
        }
    };

    const activeSession = data?.activeSession || null;
    const activeTerm = data?.activeTerm || null;

    return (
        <div className="space-y-6">
            {/* Hero Banner matching Web /admin/submissions */}
            <PortalHeroHeader
                badge="Results Governance"
                title="Score Submissions & Approvals"
                subtitle="Review, verify, and approve subject score sheets submitted by teaching staff before publishing to class broadsheets and student report cards."
                metaPills={
                    <>
                        {activeSession && (
                            <span className="px-3 py-1 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800">
                                Session: {activeSession.name}
                            </span>
                        )}
                        {activeTerm && (
                            <span className="px-3 py-1 rounded-xl text-xs font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800">
                                Active Term: {activeTerm.name}
                            </span>
                        )}
                    </>
                }
                actions={
                    onNavigateSection ? (
                        <div className="flex flex-wrap items-center gap-2.5 text-xs">
                            <button
                                type="button"
                                onClick={() => onNavigateSection("broadsheet")}
                                className="px-3.5 py-2.5 rounded-xl border border-primary/25 bg-white dark:bg-slate-950 text-primary dark:text-primary-accent font-bold hover:border-primary/50"
                            >
                                Master Broadsheet →
                            </button>
                            <button
                                type="button"
                                onClick={() => onNavigateSection("report_sheets")}
                                className="px-4 py-2.5 rounded-xl bg-primary text-primary-foreground font-bold shadow-sm hover:opacity-95"
                            >
                                Report Cards →
                            </button>
                        </div>
                    ) : undefined
                }
            />

            {/* 4-Card KPI Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 shadow-sm p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                            Pending Review
                        </p>
                        <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                                pendingList.length > 0
                                    ? "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800"
                                    : "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800"
                            }`}
                        >
                            {pendingList.length > 0 ? "Action Required" : "All Clear"}
                        </span>
                    </div>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                        {pendingList.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        {termPendingCount} termly · {mockPendingCount} mock sheets
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-600 shadow-sm p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                            Approved &amp; Locked
                        </p>
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800">
                            {approvalRate}% Cleared
                        </span>
                    </div>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                        {approvedList.length}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        {termApprovedCount} termly · {mockApprovedCount} mock sheets
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-primary shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                        Termly Result Sheets
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                        {totalTermCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Feeds directly into Master Broadsheet
                    </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-violet-600 shadow-sm p-4 sm:p-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-violet-700 dark:text-violet-300">
                        Mock Exam Sheets
                    </p>
                    <p className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-slate-100 mt-2 tabular-nums">
                        {totalMockCount}
                    </p>
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1">
                        Dedicated mock assessment registers
                    </p>
                </div>
            </div>

            {/* Queue Switcher + Draft Explainer */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="inline-flex items-center p-1 rounded-xl bg-primary/[0.06] border border-primary/15 gap-1 self-start">
                    <button
                        type="button"
                        onClick={() => {
                            setSubsTab("PENDING");
                            setSelectedIds([]);
                        }}
                        className={`px-3.5 py-2 rounded-lg font-bold inline-flex items-center gap-2 transition ${
                            subsTab === "PENDING"
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800"
                        }`}
                    >
                        Pending Review Queue
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[11px] font-black">
                            {pendingList.length}
                        </span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setSubsTab("APPROVED");
                            setSelectedIds([]);
                        }}
                        className={`px-3.5 py-2 rounded-lg font-bold inline-flex items-center gap-2 transition ${
                            subsTab === "APPROVED"
                                ? "bg-primary text-primary-foreground shadow-sm"
                                : "text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-800"
                        }`}
                    >
                        Approved Register
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[11px] font-black">
                            {approvedList.length}
                        </span>
                    </button>
                </div>

                <p className="text-slate-600 dark:text-slate-400">
                    Reopening an approved or pending sheet returns it to{" "}
                    <strong className="text-slate-900 dark:text-slate-100">Draft</strong> so the subject teacher can revise scores.
                </p>
            </div>

            {/* Filter & Bulk Action Toolbar */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4 shadow-sm text-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2.5 flex-1">
                        <div className="relative flex-1 min-w-[210px] max-w-xs">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                                value={filters.searchQuery}
                                onChange={(e) =>
                                    setFilters({ ...filters, searchQuery: e.target.value })
                                }
                                placeholder="Search subject, teacher, or class..."
                                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </div>

                        <div className="inline-flex items-center p-1 rounded-xl bg-primary/[0.06] border border-primary/15 gap-1">
                            {(
                                [
                                    { id: "ALL", label: "All Sheets" },
                                    { id: "TERM", label: "Term Results" },
                                    { id: "MOCK", label: "Mock Exams" },
                                ] as const
                            ).map((cat) => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() =>
                                        setFilters({ ...filters, categoryFilter: cat.id })
                                    }
                                    className={`px-3 py-1.5 rounded-lg font-bold ${
                                        filters.categoryFilter === cat.id
                                            ? "bg-primary text-primary-foreground shadow-sm"
                                            : "text-slate-700 dark:text-slate-300"
                                    }`}
                                >
                                    {cat.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {subsTab === "PENDING" && filteredSubmissions.length > 0 && (
                            <>
                                {visibleSelectedIds.length > 0 && (
                                    <button
                                        type="button"
                                        disabled={bulkApproving}
                                        onClick={() => setConfirmBulkMode("SELECTED")}
                                        className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                                    >
                                        {bulkApproving && (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        )}
                                        Approve Selected ({visibleSelectedIds.length})
                                    </button>
                                )}
                                <button
                                    type="button"
                                    disabled={bulkApproving}
                                    onClick={() => setConfirmBulkMode("ALL_FILTERED")}
                                    className={`px-4 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 ${
                                        visibleSelectedIds.length === 0
                                            ? "bg-primary text-primary-foreground"
                                            : "border border-primary/25 bg-white dark:bg-slate-950 text-primary dark:text-primary-accent"
                                    }`}
                                >
                                    {bulkApproving && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    )}
                                    Approve All Shown ({filteredSubmissions.length})
                                </button>
                            </>
                        )}

                        <button
                            type="button"
                            onClick={() => void loadSubmissions()}
                            className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                            title="Refresh Queue"
                        >
                            <RefreshCw className={`w-4 h-4 ${loading || backgroundSyncing ? "animate-spin" : ""}`} />
                        </button>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <select
                        value={filters.periodFilter}
                        onChange={(e) => setFilters({ ...filters, periodFilter: e.target.value })}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                    >
                        <option value="all">All Academic Periods</option>
                        {periodOptions.map((p) => (
                            <option key={p.key} value={p.key}>
                                {p.label}
                            </option>
                        ))}
                    </select>

                    <select
                        value={filters.classFilter}
                        onChange={(e) =>
                            setFilters({ ...filters, classFilter: e.target.value, armFilter: "all" })
                        }
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                    >
                        <option value="all">All Classes ({classOptions.length})</option>
                        {classOptions.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={filters.armFilter}
                        disabled={armOptions.length === 0}
                        onChange={(e) => setFilters({ ...filters, armFilter: e.target.value })}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold disabled:opacity-50"
                    >
                        <option value="all">All Class Arms</option>
                        {armOptions.map((a) => (
                            <option key={a.id} value={a.id}>
                                Arm {a.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={filters.subjectFilter}
                        onChange={(e) => setFilters({ ...filters, subjectFilter: e.target.value })}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-semibold"
                    >
                        <option value="all">All Subjects ({subjectOptions.length})</option>
                        {subjectOptions.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                            </option>
                        ))}
                    </select>

                    <div className="flex items-center justify-between sm:justify-end gap-2 px-1">
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                            Showing <strong>{filteredSubmissions.length}</strong> of{" "}
                            {currentQueue.length}
                        </span>
                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="font-bold text-primary dark:text-primary-accent hover:underline"
                            >
                                Reset
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Submissions Register Table */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
                {loading && !subsData ? (
                    <div className="p-4 sm:p-6">
                        <SectionSkeleton variant="directory" label="Loading Score Submissions" />
                    </div>
                ) : isOfflineUnavailable && !subsData ? (
                    <OfflineColdNotice
                        title="Score Submissions Not Synced Offline Yet"
                        onRetry={() => void refreshSubmissions(true)}
                        isOnline={isOnline}
                    />
                ) : currentQueue.length === 0 ? (
                    <div className="p-12 text-center space-y-1.5 text-xs">
                        <p className="text-base font-black text-slate-800 dark:text-slate-100">
                            {subsTab === "APPROVED"
                                ? "No Approved Score Sheets Yet"
                                : "No Pending Score Submissions"}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                            {subsTab === "APPROVED"
                                ? "Approved termly and mock result sheets will appear in this register once verified."
                                : "All submitted score sheets have been reviewed. New teacher submissions will appear here automatically."}
                        </p>
                    </div>
                ) : filteredSubmissions.length === 0 ? (
                    <div className="p-12 text-center text-xs text-slate-400">
                        No score sheets match your current filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-primary/[0.05] border-b border-primary/15 text-[11px] font-bold uppercase tracking-wider text-primary dark:text-primary-accent">
                                <tr>
                                    {subsTab === "PENDING" && (
                                        <th className="py-3.5 pl-4 pr-2 w-10">
                                            <input
                                                type="checkbox"
                                                checked={allVisibleSelected}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setSelectedIds(
                                                            filteredSubmissions.map((s) => s.id)
                                                        );
                                                    } else {
                                                        const vis = new Set(
                                                            filteredSubmissions.map((s) => s.id)
                                                        );
                                                        setSelectedIds((prev) =>
                                                            prev.filter((id) => !vis.has(id))
                                                        );
                                                    }
                                                }}
                                                className="accent-primary"
                                            />
                                        </th>
                                    )}
                                    <th className="py-3.5 px-4">Subject &amp; Class Cohort</th>
                                    <th className="py-3.5 px-4">Category</th>
                                    <th className="py-3.5 px-4">Academic Period</th>
                                    <th className="py-3.5 px-4">Submitted By</th>
                                    <th className="py-3.5 px-4">
                                        {subsTab === "APPROVED" ? "Approved" : "Submitted"}
                                    </th>
                                    <th className="py-3.5 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredSubmissions.map((sub) => {
                                    const checked = visibleSelectedIds.includes(sub.id);
                                    const busy = processingId === sub.id || bulkApproving;

                                    return (
                                        <tr
                                            key={sub.id}
                                            className={`hover:bg-primary/[0.03] transition-colors ${
                                                checked ? "bg-primary/[0.05]" : ""
                                            }`}
                                        >
                                            {subsTab === "PENDING" && (
                                                <td className="py-3.5 pl-4 pr-2">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={(e) =>
                                                            setSelectedIds((prev) =>
                                                                e.target.checked
                                                                    ? [...prev, sub.id]
                                                                    : prev.filter(
                                                                          (id) => id !== sub.id
                                                                      )
                                                            )
                                                        }
                                                        className="accent-primary"
                                                    />
                                                </td>
                                            )}

                                            <td className="py-3.5 px-4">
                                                <p className="font-bold text-slate-900 dark:text-slate-100">
                                                    {sub.subject?.name}
                                                </p>
                                                <div className="flex flex-wrap gap-1 mt-1">
                                                    <span className="px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 font-bold text-[10px]">
                                                        {sub.class?.name}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-800 font-bold text-[10px]">
                                                        {sub.classArm?.name
                                                            ? `Arm ${sub.classArm.name}`
                                                            : "All Arms"}
                                                    </span>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-4">
                                                <span
                                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold uppercase border ${
                                                        sub.isMock
                                                            ? "bg-violet-50 dark:bg-violet-950/60 text-violet-800 dark:text-violet-200 border-violet-200 dark:border-violet-800"
                                                            : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700"
                                                    }`}
                                                >
                                                    {sub.typeLabel}
                                                </span>
                                            </td>

                                            <td className="py-3.5 px-4 font-medium text-slate-600 dark:text-slate-300">
                                                {sub.session?.name || "—"} ·{" "}
                                                {sub.term?.name || "—"}
                                            </td>

                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-2">
                                                    <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary dark:bg-primary/20 dark:text-primary-accent flex items-center justify-center font-black text-[11px] shrink-0">
                                                        {getInitials(sub.teacherName, "ST")}
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-slate-800 dark:text-slate-200">
                                                            {sub.teacherName}
                                                        </p>
                                                        {sub.teacherEmail && (
                                                            <p className="text-[10px] text-slate-400">
                                                                {sub.teacherEmail}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                                                {formatDateDdMmmYyyy(
                                                    subsTab === "APPROVED"
                                                        ? sub.updatedAt
                                                        : sub.submittedAt
                                                )}
                                            </td>

                                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                                <div className="inline-flex items-center gap-1.5">
                                                    {subsTab === "PENDING" && (
                                                        <button
                                                            type="button"
                                                            disabled={busy}
                                                            onClick={() =>
                                                                void handleApproveSingle(sub)
                                                            }
                                                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                                        >
                                                            {processingId === sub.id ? (
                                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                            ) : (
                                                                <CheckCircle2 className="w-3.5 h-3.5" />
                                                            )}
                                                            Approve
                                                        </button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        disabled={busy}
                                                        onClick={() => setReopenTarget(sub)}
                                                        className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-bold inline-flex items-center gap-1 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                                                    >
                                                        <RotateCcw className="w-3.5 h-3.5" />{" "}
                                                        Return to Draft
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
            </div>

            {/* Bulk Approve Confirmation */}
            {confirmBulkMode && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="max-w-md w-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 text-xs shadow-2xl">
                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                            Approve{" "}
                            {confirmBulkMode === "SELECTED"
                                ? visibleSelectedIds.length
                                : filteredSubmissions.length}{" "}
                            Score Sheet(s)?
                        </h4>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                            Approved scores immediately lock from further teacher edits and feed directly into Master Broadsheets and compiled Student Report Cards.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setConfirmBulkMode(null)}
                                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={() => void handleConfirmBulkApprove()}
                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                            >
                                Confirm Approval
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reopen to Draft Confirmation */}
            <AdminConfirmRemoveModal
                open={Boolean(reopenTarget)}
                title="Return Score Sheet to Draft?"
                description={
                    reopenTarget
                        ? `Return ${reopenTarget.subject?.name} (${reopenTarget.class?.name}${
                              reopenTarget.classArm?.name ? ` ${reopenTarget.classArm.name}` : ""
                          }) to Draft status so ${reopenTarget.teacherName} can revise and resubmit scores?`
                        : ""
                }
                confirmLabel="Return to Draft"
                loading={reopening}
                onCancel={() => setReopenTarget(null)}
                onConfirm={() => void handleConfirmReopen()}
            />
        </div>
    );
}

