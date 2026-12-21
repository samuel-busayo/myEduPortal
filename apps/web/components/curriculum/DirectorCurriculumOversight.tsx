"use client";

import { useCallback, useEffect, useState } from "react";
import {
    AlertTriangle,
    ArrowRight,
    BookMarked,
    Building2,
    CalendarCheck2,
    CheckCircle2,
    Clock,
    GitBranch,
    Loader2,
    RefreshCw,
    ShieldCheck,
    XCircle,
} from "lucide-react";
import { SCHEME_STATUS_META, type SchemeWorkflowStatusKey } from "@/lib/curriculum/constants";
import { CurriculumHubWorkspace } from "./CurriculumHubWorkspace";
import { SchemeReviewAndPublishModal } from "./SchemeReviewAndPublishModal";

interface CampusOption {
    id: string;
    name: string;
    campusName?: string | null;
}

export function DirectorCurriculumOversight({
    campuses,
    initialCampusId,
}: {
    campuses: CampusOption[];
    initialCampusId: string;
}) {
    const [overview, setOverview] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const [drilledCampusId, setDrilledCampusId] = useState<string | null>(null);
    const [reviewTarget, setReviewTarget] = useState<{
        scheme: any;
        campusId: string;
    } | null>(null);
    const [busyCampusId, setBusyCampusId] = useState<string | null>(null);

    const showToast = useCallback((msg: string) => {
        setToast(msg);
        setTimeout(() => setToast((c) => (c === msg ? null : c)), 4500);
    }, []);

    const loadOverview = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await fetch("/api/portal/curriculum?view=director", {
                cache: "no-store",
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Failed to load director curriculum oversight");
            setOverview(json);
        } catch (err: any) {
            setError(err?.message || "Unable to fetch multi-campus curriculum overview.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!drilledCampusId) {
            loadOverview();
        }
    }, [drilledCampusId, loadOverview]);

    if (drilledCampusId) {
        return (
            <CurriculumHubWorkspace
                roleLabel="Director"
                initialCampusId={drilledCampusId}
                campuses={campuses}
                embedded
                onBackToDirector={() => setDrilledCampusId(null)}
            />
        );
    }

    const campusList: any[] = overview?.campuses || [];
    const pendingDeviations: any[] = overview?.pendingDeviations || [];

    const totalSchemes = campusList.reduce((s, c) => s + (c.summary?.totalSchemes ?? 0), 0);
    const approvedSchemes = campusList.reduce((s, c) => s + (c.summary?.approvedSchemes ?? 0), 0);
    const publishedSchemes = campusList.reduce((s, c) => s + (c.summary?.publishedSchemes ?? 0), 0);
    const overdueCount = campusList.reduce(
        (s, c) => s + (c.summary?.awaitingOver48hCount ?? 0),
        0
    );

    const toggleSingleAdminOverride = async (campusId: string, nextValue: boolean) => {
        setBusyCampusId(campusId);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "TOGGLE_SINGLE_ADMIN_OVERRIDE",
                    campusId,
                    allowSingleAdminSchemeOverride: nextValue,
                }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Failed to update override");
            showToast(
                nextValue
                    ? "Single-Admin Override enabled for campus."
                    : "Single-Admin Override disabled; non-self-approval enforced."
            );
            loadOverview();
        } catch (err: any) {
            showToast(err?.message || "Failed to toggle Single-Admin Override.");
        } finally {
            setBusyCampusId(null);
        }
    };

    const handleDeviationAction = async (
        campusId: string,
        lessonNoteId: string,
        decision: "APPROVED" | "REJECTED"
    ) => {
        setBusyCampusId(lessonNoteId);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "REVIEW_DEVIATION",
                    campusId,
                    lessonNoteId,
                    decision,
                }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Failed to review deviation");
            showToast(
                decision === "APPROVED" ? "Deviation approved." : "Deviation declined."
            );
            loadOverview();
        } catch (err: any) {
            showToast(err?.message || "Failed to review deviation.");
        } finally {
            setBusyCampusId(null);
        }
    };

    return (
        <div className="space-y-6 pb-12">
            {toast && (
                <div className="fixed bottom-5 right-5 z-50 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-xl">
                    {toast}
                </div>
            )}

            {/* Header */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-indigo-700">
                        <BookMarked className="h-3 w-3" /> Director Academic Governance
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                        Curriculum &amp; Scheme Compliance Oversight
                    </h1>
                    <p className="text-xs font-medium text-slate-500">
                        Compare scheme approvals, Week 1 instructional commencements, delivery progress, and deviation alerts across all campuses.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                        type="button"
                        onClick={() => setDrilledCampusId(campuses[0]?.id || initialCampusId)}
                        className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                    >
                        Open Primary Campus Hub
                    </button>
                    <button
                        type="button"
                        onClick={loadOverview}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Executive Summary KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Group Campuses
                    </div>
                    <div className="mt-1 text-2xl font-black text-slate-900">
                        {campusList.length || campuses.length}
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Schemes Approved
                    </div>
                    <div className="mt-1 text-2xl font-black text-emerald-700">
                        {approvedSchemes}/{totalSchemes}
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Published Live
                    </div>
                    <div className="mt-1 text-2xl font-black text-indigo-700">
                        {publishedSchemes}
                    </div>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                        Review SLA Alerts (&gt;48h)
                    </div>
                    <div className="mt-1 text-2xl font-black text-rose-700">
                        {overdueCount}
                    </div>
                </div>
            </div>

            {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs font-bold text-rose-700">
                    {error}
                </div>
            )}

            {loading && !overview ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 gap-3 shadow-sm">
                    <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
                    <span className="text-xs font-bold text-slate-500">
                        Aggregating multi-campus curriculum telemetry...
                    </span>
                </div>
            ) : (
                <>
                    {/* Campus Comparison Cards */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                        {campusList.map((c) => (
                            <div
                                key={c.campusId}
                                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <Building2 className="h-4 w-4 text-indigo-600" />
                                            <h3 className="text-sm font-black text-slate-900">
                                                {c.campusName}
                                            </h3>
                                        </div>
                                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                            {c.weekOneVerified ? (
                                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                                                    <CalendarCheck2 className="h-3 w-3" /> Week{" "}
                                                    {c.currentVerifiedWeekNumber ?? 1} Verified
                                                </span>
                                            ) : (
                                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
                                                    Week 1 Unconfirmed
                                                </span>
                                            )}
                                            {c.actingSchemesCount > 0 && (
                                                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-blue-700">
                                                    {c.actingSchemesCount} Acting-Planner Schemes
                                                </span>
                                            )}
                                            {(c.summary?.missingHodCount ?? 0) > 0 && (
                                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
                                                    {c.summary.missingHodCount} Missing HOD
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setDrilledCampusId(c.campusId)}
                                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                                    >
                                        Inspect <ArrowRight className="h-3.5 w-3.5" />
                                    </button>
                                </div>

                                <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-slate-50 p-3">
                                    <div>
                                        <div className="text-[10px] font-bold text-slate-500">Prep</div>
                                        <div className="text-sm font-black text-slate-900">
                                            {c.summary?.avgPreparationPct ?? 0}%
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold text-slate-500">
                                            Approved
                                        </div>
                                        <div className="text-sm font-black text-blue-700">
                                            {c.summary?.avgApprovalPct ?? 0}%
                                        </div>
                                    </div>
                                    <div>
                                        <div className="text-[10px] font-bold text-slate-500">
                                            Delivered
                                        </div>
                                        <div className="text-sm font-black text-emerald-700">
                                            {c.summary?.avgDeliveryPct ?? 0}%
                                        </div>
                                    </div>
                                </div>

                                {/* Pending Campus Schemes */}
                                {(c.pendingSchemes || []).length > 0 && (
                                    <div className="space-y-2 border-t border-slate-100 pt-3">
                                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                                            Pending Approval ({c.pendingSchemes.length})
                                        </div>
                                        {c.pendingSchemes.slice(0, 4).map((sch: any) => {
                                            const stMeta =
                                                SCHEME_STATUS_META[
                                                    (sch.status as SchemeWorkflowStatusKey) || "DRAFT"
                                                ] || SCHEME_STATUS_META.DRAFT;
                                            return (
                                                <div
                                                    key={sch.id}
                                                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                                                >
                                                    <div className="min-w-0">
                                                        <div className="font-bold text-slate-900 truncate">
                                                            {sch.subjectName} ({sch.className})
                                                        </div>
                                                        <div className="text-[10px] text-slate-500 flex items-center gap-1.5">
                                                            <span>{stMeta.label}</span>
                                                            {sch.compliance?.awaitingApprovalOver48h && (
                                                                <span className="inline-flex items-center gap-0.5 text-rose-700 font-bold">
                                                                    <Clock className="h-3 w-3" /> &gt;48h
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setReviewTarget({
                                                                scheme: sch,
                                                                campusId: c.campusId,
                                                            })
                                                        }
                                                        className="rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-800"
                                                    >
                                                        Review
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}

                                {/* Director Single-Admin Override Control */}
                                <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px]">
                                    <span className="font-semibold text-slate-600 flex items-center gap-1.5">
                                        <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                                        Single-Admin Override
                                    </span>
                                    <button
                                        type="button"
                                        disabled={busyCampusId === c.campusId}
                                        onClick={() =>
                                            toggleSingleAdminOverride(
                                                c.campusId,
                                                !c.allowSingleAdminSchemeOverride
                                            )
                                        }
                                        className={`rounded-lg px-2.5 py-1 font-bold ${
                                            c.allowSingleAdminSchemeOverride
                                                ? "bg-amber-100 text-amber-900 hover:bg-amber-200"
                                                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                                        }`}
                                    >
                                        {c.allowSingleAdminSchemeOverride ? "Enabled" : "Disabled"}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Cross-Campus Topic Deviation Queue */}
                    {pendingDeviations.length > 0 && (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-sm space-y-3">
                            <div className="flex items-center gap-2 text-amber-900">
                                <GitBranch className="h-4 w-4 text-amber-700" />
                                <h3 className="text-sm font-black">
                                    Cross-Campus Topic Deviation Alerts ({pendingDeviations.length})
                                </h3>
                            </div>
                            <div className="space-y-2">
                                {pendingDeviations.map((dev) => (
                                    <div
                                        key={dev.lessonNoteId}
                                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3.5 text-xs"
                                    >
                                        <div>
                                            <div className="font-black text-slate-900">
                                                {dev.campusName} • Week {dev.weekNumber} •{" "}
                                                {dev.subjectName} ({dev.className})
                                            </div>
                                            <div className="text-slate-600 mt-0.5">
                                                Teacher: <span className="font-bold">{dev.teacherName}</span> •
                                                Planned: &ldquo;{dev.plannedTopicSnapshot || "—"}&rdquo; → Actual: &ldquo;
                                                {dev.actualTopic}&rdquo;
                                            </div>
                                            {dev.deviationReason && (
                                                <div className="text-[11px] italic text-slate-500 mt-0.5">
                                                    Reason: {dev.deviationReason}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                            <button
                                                type="button"
                                                disabled={busyCampusId === dev.lessonNoteId}
                                                onClick={() =>
                                                    handleDeviationAction(
                                                        dev.campusId,
                                                        dev.lessonNoteId,
                                                        "APPROVED"
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                                            >
                                                <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                                            </button>
                                            <button
                                                type="button"
                                                disabled={busyCampusId === dev.lessonNoteId}
                                                onClick={() =>
                                                    handleDeviationAction(
                                                        dev.campusId,
                                                        dev.lessonNoteId,
                                                        "REJECTED"
                                                    )
                                                }
                                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100"
                                            >
                                                <XCircle className="h-3.5 w-3.5" /> Decline
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {campusList.some((c) => !c.weekOneVerified) && (
                        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
                            <span>
                                One or more campuses have not verified Week 1 Instructional Commencement yet. Delivery pacing pauses cleanly until Week 1 is confirmed.
                            </span>
                        </div>
                    )}
                </>
            )}

            <SchemeReviewAndPublishModal
                scheme={reviewTarget?.scheme || null}
                canReview
                canPublish
                campusId={reviewTarget?.campusId}
                onClose={() => setReviewTarget(null)}
                onSuccess={loadOverview}
                onToast={showToast}
            />
        </div>
    );
}

