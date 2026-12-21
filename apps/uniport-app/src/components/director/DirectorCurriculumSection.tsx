import { useCallback, useEffect, useMemo, useState } from "react";
import {
    ArrowRight,
    BookMarked,
    Building2,
    CalendarCheck2,
    CheckCircle2,
    Clock,
    GitBranch,
    RefreshCw,
    ShieldCheck,
    XCircle,
} from "lucide-react";
import type { PortalSessionState } from "../../lib/auth";
import { getRoleVaultScope } from "../../lib/backgroundSyncService";
import { uniportSyncEngine } from "../../lib/offlineSync";
import {
    persistPortalSnapshot,
    portalFetch,
    portalFetchWithVault,
} from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";
import {
    subscribeVaultKey,
    subscribeVaultReconcile,
} from "../../lib/portalQueryStore";
import type { DocumentViewerItem } from "../InAppDocumentViewer";
import { InAppCurriculumHub } from "../shared/InAppCurriculumHub";
import { PortalHeroHeader } from "../shared/PortalHeroHeader";
import { OfflineColdNotice, SectionSkeleton } from "../shared/SectionSkeleton";

interface DirectorCurriculumSectionProps {
    session: PortalSessionState;
    campuses: Array<{ id: string; name?: string | null; campusName?: string | null }>;
    isOnline?: boolean;
    onOpenDocument?: (doc: DocumentViewerItem, fetchFn: () => Promise<Blob>) => void;
    onToast?: (msg: string) => void;
}

export function DirectorCurriculumSection({
    session,
    campuses,
    isOnline = true,
    onOpenDocument,
    onToast,
}: DirectorCurriculumSectionProps) {
    const roleScope = useMemo(() => getRoleVaultScope(session), [session]);
    const [overview, setOverview] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [drilledCampusId, setDrilledCampusId] = useState<string | null>(null);
    const [busyId, setBusyId] = useState<string | null>(null);

    const loadOverview = useCallback(
        async (forceRefresh = false) => {
            try {
                if (!overview) setLoading(true);
                setError(null);
                const url = PORTAL_ENDPOINTS.CURRICULUM({ view: "director" });
                if (forceRefresh && isOnline) {
                    const fresh = await portalFetch<any>(url, { token: session.token });
                    if (fresh) {
                        setOverview(fresh);
                        await persistPortalSnapshot(roleScope, "curriculum:director", fresh);
                    }
                    return;
                }
                const res = await portalFetchWithVault<any>(
                    roleScope,
                    "curriculum:director",
                    url,
                    { token: session.token },
                    (fresh) => setOverview(fresh)
                );
                if (res.data) setOverview(res.data);
            } catch (err: any) {
                setError(err?.message || "Failed to load Director Curriculum Oversight");
            } finally {
                setLoading(false);
            }
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [isOnline, roleScope, session.token]
    );

    useEffect(() => {
        void loadOverview();
    }, [loadOverview]);

    useEffect(() => {
        const u1 = subscribeVaultKey<any>(roleScope, "curriculum:director", (entry) => {
            if (entry?.data) setOverview(entry.data);
        });
        const u2 = subscribeVaultReconcile(() => {
            void loadOverview(true);
        });
        return () => {
            u1();
            u2();
        };
    }, [loadOverview, roleScope]);

    if (drilledCampusId) {
        return (
            <InAppCurriculumHub
                session={session}
                roleLabel="Director"
                campusId={drilledCampusId}
                directorCampuses={campuses}
                embedded
                isOnline={isOnline}
                onBackToDirector={() => setDrilledCampusId(null)}
                onOpenDocument={onOpenDocument}
                onToast={onToast}
            />
        );
    }

    if (loading && !overview) {
        return <SectionSkeleton variant="overview" label="Loading Multi-Campus Curriculum Oversight" />;
    }

    if (!overview && error) {
        return (
            <OfflineColdNotice
                title="Director Curriculum Oversight Not Cached Yet"
                onRetry={() => void loadOverview(true)}
                isOnline={isOnline}
            />
        );
    }

    const campusList: any[] = overview?.campuses || [];
    const pendingDeviations: any[] = overview?.pendingDeviations || [];
    const totalSchemes = campusList.reduce((s, c) => s + (c.summary?.totalSchemes ?? 0), 0);
    const approvedSchemes = campusList.reduce(
        (s, c) => s + (c.summary?.approvedSchemes ?? 0),
        0
    );
    const overdueCount = campusList.reduce(
        (s, c) => s + (c.summary?.awaitingOver48hCount ?? 0),
        0
    );

    const toggleOverride = async (campusId: string, nextVal: boolean) => {
        setBusyId(campusId);
        try {
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId,
                action: "CURRICULUM_TOGGLE_SINGLE_ADMIN_OVERRIDE",
                label: "Toggle Single-Admin Campus Override",
                payload: { allowSingleAdminSchemeOverride: nextVal },
                token: session.token,
            });
            onToast?.(
                res.syncedImmediately
                    ? "Single-Admin campus rule updated."
                    : "Toggle queued offline."
            );
            if (res.syncedImmediately) void loadOverview(true);
        } catch (err: any) {
            onToast?.(err?.message || "Failed to toggle override");
        } finally {
            setBusyId(null);
        }
    };

    const reviewDeviation = async (
        campusId: string,
        lessonNoteId: string,
        decision: "APPROVED" | "REJECTED"
    ) => {
        setBusyId(lessonNoteId);
        try {
            const res = await uniportSyncEngine.enqueueAndMaybeSync({
                userId: session.user.id,
                role: session.user.role,
                campusId,
                action: "CURRICULUM_REVIEW_DEVIATION",
                label: `Topic Deviation ${decision}`,
                payload: { lessonNoteId, decision },
                token: session.token,
            });
            onToast?.(
                res.syncedImmediately
                    ? decision === "APPROVED"
                        ? "Deviation approved."
                        : "Deviation declined."
                    : "Queued deviation review offline."
            );
            if (res.syncedImmediately) void loadOverview(true);
        } catch (err: any) {
            onToast?.(err?.message || "Failed to review deviation");
        } finally {
            setBusyId(null);
        }
    };

    return (
        <div className="space-y-5 pb-10">
            <PortalHeroHeader
                badge="Director Academic Governance"
                badgeIcon={<BookMarked className="w-3.5 h-3.5" />}
                title="Curriculum & Scheme Compliance Oversight"
                subtitle="Compare scheme approvals, Week 1 commencements, delivery progress, and topic deviations across all school campuses."
                metaPills={
                    <>
                        <span className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                            Campuses: {campusList.length || campuses.length}
                        </span>
                        <span className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold">
                            Approved: {approvedSchemes}/{totalSchemes}
                        </span>
                        {overdueCount > 0 && (
                            <span className="px-3 py-1 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-bold">
                                {overdueCount} Pending &gt;48h
                            </span>
                        )}
                    </>
                }
                actions={
                    <div className="flex flex-wrap gap-2">
                        {campuses[0]?.id && (
                            <button
                                type="button"
                                onClick={() => setDrilledCampusId(campuses[0]!.id)}
                                className="px-3.5 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
                            >
                                Open Primary Campus Hub
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => void loadOverview(true)}
                            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold inline-flex items-center gap-1.5"
                        >
                            <RefreshCw className="w-3.5 h-3.5" /> Refresh
                        </button>
                    </div>
                }
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {campusList.map((c) => (
                    <div
                        key={c.campusId}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1224] p-5 space-y-3 text-xs"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-1.5 font-black text-sm">
                                    <Building2 className="w-4 h-4 text-primary" />
                                    {c.campusName}
                                </div>
                                <div className="flex flex-wrap gap-1.5 mt-1 text-[10px] font-bold">
                                    {c.weekOneVerified ? (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                                            <CalendarCheck2 className="w-3 h-3" /> Week{" "}
                                            {c.currentVerifiedWeekNumber ?? 1} Active
                                        </span>
                                    ) : (
                                        <span className="rounded-full bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                                            Week 1 Pending
                                        </span>
                                    )}
                                    {(c.summary?.missingHodCount ?? 0) > 0 && (
                                        <span className="rounded-full bg-amber-50 dark:bg-amber-950/50 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                                            {c.summary.missingHodCount} Vacant HOD
                                        </span>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDrilledCampusId(c.campusId)}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 font-bold"
                            >
                                Inspect <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 dark:bg-slate-900 p-3 text-center">
                            <div>
                                <div className="text-[10px] font-bold text-slate-400">PREP</div>
                                <div className="text-sm font-black">
                                    {c.summary?.avgPreparationPct ?? 0}%
                                </div>
                            </div>
                            <div>
                                <div className="text-[10px] font-bold text-slate-400">APPROVED</div>
                                <div className="text-sm font-black text-blue-600 dark:text-blue-400">
                                    {c.summary?.avgApprovalPct ?? 0}%
                                </div>
                            </div>
                            <div>
                                <div className="text-[10px] font-bold text-slate-400">DELIVERED</div>
                                <div className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                                    {c.summary?.avgDeliveryPct ?? 0}%
                                </div>
                            </div>
                        </div>

                        {c.pendingSchemes?.length > 0 && (
                            <div className="rounded-xl bg-blue-50/50 dark:bg-blue-950/20 px-3 py-2 flex items-center justify-between">
                                <span className="font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5" /> {c.pendingSchemes.length}{" "}
                                    scheme(s) awaiting approval
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setDrilledCampusId(c.campusId)}
                                    className="font-black text-blue-700 dark:text-blue-300 underline"
                                >
                                    Review in Hub
                                </button>
                            </div>
                        )}

                        <div className="flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-2.5 text-[11px]">
                            <span className="font-semibold text-slate-500 flex items-center gap-1">
                                <ShieldCheck className="w-3.5 h-3.5 text-primary" /> Single-Admin
                                Override
                            </span>
                            <button
                                type="button"
                                disabled={busyId === c.campusId}
                                onClick={() =>
                                    void toggleOverride(
                                        c.campusId,
                                        !c.allowSingleAdminSchemeOverride
                                    )
                                }
                                className={`rounded-lg px-2.5 py-1 font-bold ${
                                    c.allowSingleAdminSchemeOverride
                                        ? "bg-amber-100 text-amber-900"
                                        : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                }`}
                            >
                                {c.allowSingleAdminSchemeOverride ? "Enabled" : "Disabled"}
                            </button>
                        </div>
                    </div>
                ))}
            </div>

            {pendingDeviations.length > 0 && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 p-5 space-y-2.5 text-xs">
                    <div className="font-black flex items-center gap-2 text-amber-900 dark:text-amber-200">
                        <GitBranch className="w-4 h-4" /> Topic Deviation Alerts (
                        {pendingDeviations.length})
                    </div>
                    {pendingDeviations.map((dev) => (
                        <div
                            key={dev.lessonNoteId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-[#0b1224] p-3"
                        >
                            <div>
                                <div className="font-black">
                                    {dev.campusName} • Wk {dev.weekNumber} • {dev.subjectName} (
                                    {dev.className})
                                </div>
                                <div className="text-slate-500">
                                    {dev.teacherName}: &ldquo;{dev.plannedTopicSnapshot || "—"}&rdquo; →
                                    &ldquo;{dev.actualTopic}&rdquo;
                                </div>
                            </div>
                            <div className="flex gap-1.5">
                                <button
                                    type="button"
                                    disabled={busyId === dev.lessonNoteId}
                                    onClick={() =>
                                        void reviewDeviation(
                                            dev.campusId,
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
                                    disabled={busyId === dev.lessonNoteId}
                                    onClick={() =>
                                        void reviewDeviation(
                                            dev.campusId,
                                            dev.lessonNoteId,
                                            "REJECTED"
                                        )
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 font-bold text-rose-600"
                                >
                                    <XCircle className="w-3 h-3" /> Decline
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

