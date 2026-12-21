"use client";

import { useCallback, useEffect, useState } from "react";
import {
    ArrowLeft,
    BookMarked,
    CalendarCheck2,
    CheckCircle2,
    ClipboardCheck,
    Copy,
    Eye,
    FilePlus2,
    Globe,
    Layers,
    Loader2,
    RefreshCw,
    RotateCcw,
    ShieldCheck,
    UserCheck,
} from "lucide-react";
import { SCHEME_STATUS_META, type SchemeWorkflowStatusKey } from "@/lib/curriculum/constants";
import { TermCalendarPanel } from "./TermCalendarPanel";
import { CurriculumRepositoryPanel } from "./CurriculumRepositoryPanel";
import { SchemeBuilderModal } from "./SchemeBuilderModal";
import { SchemeReviewAndPublishModal } from "./SchemeReviewAndPublishModal";
import { TeachingDeliveryCompliancePanel } from "./TeachingDeliveryCompliancePanel";

interface CampusOption {
    id: string;
    name: string;
    campusName?: string | null;
}

interface CurriculumHubWorkspaceProps {
    roleLabel: string;
    initialCampusId?: string;
    campuses?: CampusOption[];
    embedded?: boolean;
    onBackToDirector?: () => void;
}

type HubTab = "overview" | "schemes" | "repository" | "delivery" | "governance";

export function CurriculumHubWorkspace({
    roleLabel,
    initialCampusId,
    campuses = [],
    embedded = false,
    onBackToDirector,
}: CurriculumHubWorkspaceProps) {
    const [campusId, setCampusId] = useState<string | undefined>(
        initialCampusId || campuses[0]?.id
    );
    const [sessionId, setSessionId] = useState<string>("");
    const [termId, setTermId] = useState<string>("");
    const [classId, setClassId] = useState<string>("");
    const [departmentId, setDepartmentId] = useState<string>("");

    const [activeTab, setActiveTab] = useState<HubTab>("overview");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [toast, setToast] = useState<string | null>(null);
    const [data, setData] = useState<any>(null);

    const [builderOpen, setBuilderOpen] = useState(false);
    const [editingScheme, setEditingScheme] = useState<any | null>(null);
    const [reviewScheme, setReviewScheme] = useState<any | null>(null);
    const [copyTargetScheme, setCopyTargetScheme] = useState<any | null>(null);
    const [copyClassId, setCopyClassId] = useState("");
    const [copyTermId, setCopyTermId] = useState("");
    const [busyAction, setBusyAction] = useState(false);

    const showToast = useCallback((msg: string) => {
        setToast(msg);
        setTimeout(() => {
            setToast((curr) => (curr === msg ? null : curr));
        }, 4500);
    }, []);

    const fetchWorkspace = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const qs = new URLSearchParams();
            if (campusId) qs.set("campusId", campusId);
            if (sessionId) qs.set("sessionId", sessionId);
            if (termId) qs.set("termId", termId);
            if (classId) qs.set("classId", classId);
            if (departmentId) qs.set("departmentId", departmentId);

            const res = await fetch(`/api/portal/curriculum?${qs.toString()}`, {
                cache: "no-store",
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Failed to load curriculum hub");
            setData(json);
            if (!sessionId && json.activeSessionId) setSessionId(json.activeSessionId);
            if (!termId && json.activeTermId) setTermId(json.activeTermId);
        } catch (err: any) {
            setError(err?.message || "Failed to load curriculum workspace");
        } finally {
            setLoading(false);
        }
    }, [campusId, sessionId, termId, classId, departmentId]);

    useEffect(() => {
        fetchWorkspace();
    }, [fetchWorkspace]);

    const handleCopyScheme = async () => {
        if (!copyTargetScheme) return;
        setBusyAction(true);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "COPY_SCHEME",
                    campusId,
                    sourceSchemeId: copyTargetScheme.id,
                    sessionId: sessionId || copyTargetScheme.sessionId,
                    termId: copyTermId || termId || copyTargetScheme.termId,
                    classId: copyClassId || copyTargetScheme.classId,
                    subjectId: copyTargetScheme.subjectId,
                    appliesToAllClassArms: true,
                }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Copy scheme failed");
            showToast("Scheme duplicated as Draft. Review weekly topics before submitting.");
            setCopyTargetScheme(null);
            fetchWorkspace();
        } catch (err: any) {
            showToast(err?.message || "Failed to copy scheme.");
        } finally {
            setBusyAction(false);
        }
    };

    const handleDelegationSave = async (
        deptId: string,
        actingPlannerUserId: string,
        actingPlannerExpiresAt: string
    ) => {
        setBusyAction(true);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "DELEGATE_ACTING_PLANNER",
                    campusId,
                    departmentId: deptId,
                    actingPlannerUserId: actingPlannerUserId || null,
                    actingPlannerExpiresAt: actingPlannerExpiresAt || null,
                }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Delegation update failed");
            showToast("Acting Academic Planner updated.");
            fetchWorkspace();
        } catch (err: any) {
            showToast(err?.message || "Failed to update acting planner.");
        } finally {
            setBusyAction(false);
        }
    };

    const handleToggleSingleAdminOverride = async (nextVal: boolean) => {
        setBusyAction(true);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "TOGGLE_SINGLE_ADMIN_OVERRIDE",
                    campusId,
                    allowSingleAdminSchemeOverride: nextVal,
                }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || "Toggle failed");
            showToast(
                nextVal
                    ? "Single-Administrator Scheme Override enabled for this campus."
                    : "Strict non-self-approval restored for Schemes of Work."
            );
            fetchWorkspace();
        } catch (err: any) {
            showToast(err?.message || "Failed to toggle campus override.");
        } finally {
            setBusyAction(false);
        }
    };

    const sessions = data?.sessions || [];
    const currentSession =
        sessions.find((s: any) => s.id === (sessionId || data?.activeSessionId)) ||
        sessions[0] ||
        null;
    const terms = currentSession?.terms || [];
    const activeTermObj =
        terms.find((t: any) => t.id === (termId || data?.activeTermId)) || terms[0] || null;

    const permissions = data?.permissions || {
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

    const schemes: any[] = data?.schemes || [];
    const pendingReviewSchemes = schemes.filter(
        (s) => s.status === "SUBMITTED_HOD" || s.status === "SUBMITTED_ADMIN"
    );

    const canReviewScheme = (sch: any) => {
        if (permissions.isAdminOrDirector) return true;
        return Boolean(
            sch.departmentId && permissions.hodDepartmentIds?.includes(sch.departmentId)
        );
    };

    return (
        <div className="space-y-6 pb-12">
            {/* Floating Toast Notification */}
            {toast && (
                <div className="fixed bottom-5 right-5 z-50 rounded-2xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-bold text-white shadow-xl">
                    {toast}
                </div>
            )}

            {/* Left-to-Right Header Placement */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            {embedded && onBackToDirector && (
                                <button
                                    type="button"
                                    onClick={onBackToDirector}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                                >
                                    <ArrowLeft className="h-3.5 w-3.5" /> Multi-Campus
                                </button>
                            )}
                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-indigo-700">
                                <BookMarked className="h-3 w-3" /> Curriculum &amp; Scheme Hub
                            </span>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                                {roleLabel} Workspace
                            </span>
                            {data?.schedule?.weekOneVerified ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                                    <CalendarCheck2 className="h-3 w-3" /> Week{" "}
                                    {data.schedule.currentVerifiedWeekNumber ?? 1} Active
                                </span>
                            ) : (
                                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                                    Week 1 Pending Confirmation
                                </span>
                            )}
                        </div>
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                            Curriculum &amp; Scheme of Work Hub
                        </h1>
                        <p className="text-xs font-medium text-slate-500 max-w-2xl">
                            Establish subject curricula, prepare weekly Schemes of Work, manage HOD/Academic approvals, verify Week 1 commencement, and track teaching progress.
                        </p>
                    </div>

                    {/* Left-to-Right Quick Controls */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {campuses.length > 1 && (
                            <select
                                value={campusId || ""}
                                onChange={(e) => {
                                    setCampusId(e.target.value);
                                    setSessionId("");
                                    setTermId("");
                                    setClassId("");
                                    setDepartmentId("");
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800"
                            >
                                {campuses.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.campusName ? `${c.name} — ${c.campusName}` : c.name}
                                    </option>
                                ))}
                            </select>
                        )}
                        {canEditAnyScheme && (
                            <button
                                type="button"
                                onClick={() => {
                                    setEditingScheme(null);
                                    setBuilderOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700"
                            >
                                <FilePlus2 className="h-3.5 w-3.5" /> Prepare Scheme
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={fetchWorkspace}
                            disabled={loading}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                            Refresh
                        </button>
                    </div>
                </div>

                {/* Filter Strip */}
                <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    <select
                        value={sessionId || ""}
                        onChange={(e) => {
                            setSessionId(e.target.value);
                            setTermId("");
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                        {sessions.map((s: any) => (
                            <option key={s.id} value={s.id}>
                                {s.name}
                                {s.isActive ? " (Active)" : ""}
                            </option>
                        ))}
                    </select>

                    <select
                        value={termId || ""}
                        onChange={(e) => setTermId(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                        {terms.map((t: any) => (
                            <option key={t.id} value={t.id}>
                                {t.name}
                                {t.isActive ? " (Current)" : ""}
                            </option>
                        ))}
                    </select>

                    <select
                        value={classId}
                        onChange={(e) => setClassId(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                        <option value="">All Classes</option>
                        {(data?.classes || []).map((c: any) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>

                    <select
                        value={departmentId}
                        onChange={(e) => setDepartmentId(e.target.value)}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700"
                    >
                        <option value="">All Departments</option>
                        {(data?.departments || []).map((d: any) => (
                            <option key={d.id} value={d.id}>
                                {d.name}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
                {[
                    { id: "overview" as HubTab, label: "Overview & Calendar", icon: CalendarCheck2 },
                    {
                        id: "schemes" as HubTab,
                        label: `Schemes of Work (${schemes.length})`,
                        icon: Layers,
                    },
                    {
                        id: "repository" as HubTab,
                        label: `Curriculum Repository (${(data?.frameworks || []).length})`,
                        icon: BookMarked,
                    },
                    {
                        id: "delivery" as HubTab,
                        label: "Teaching Delivery & Compliance",
                        icon: ClipboardCheck,
                    },
                    ...(permissions.isAdminOrDirector
                        ? [
                              {
                                  id: "governance" as HubTab,
                                  label: "Delegation & Governance",
                                  icon: ShieldCheck,
                              },
                          ]
                        : []),
                ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                                active
                                    ? "bg-slate-900 text-white shadow-sm"
                                    : "text-slate-600 hover:bg-slate-50"
                            }`}
                        >
                            <Icon className="h-3.5 w-3.5" />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {error && (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-xs font-bold text-rose-700">
                    {error}
                </div>
            )}

            {loading && !data ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 shadow-sm gap-3">
                    <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
                    <p className="text-xs font-bold text-slate-500">
                        Loading Curriculum &amp; Scheme of Work Hub...
                    </p>
                </div>
            ) : data ? (
                <>
                    {activeTab === "overview" && (
                        <div className="space-y-6">
                            {/* Executive Strip */}
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                        Termly Schemes
                                    </div>
                                    <div className="mt-1 text-2xl font-black text-slate-900">
                                        {data.summary?.totalSchemes ?? 0}
                                    </div>
                                    <div className="text-[11px] font-semibold text-emerald-700">
                                        {data.summary?.approvedSchemes ?? 0} approved
                                    </div>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                        Published Visibility
                                    </div>
                                    <div className="mt-1 text-2xl font-black text-indigo-700">
                                        {data.summary?.publishedSchemes ?? 0}
                                    </div>
                                    <div className="text-[11px] font-semibold text-slate-500">
                                        Shared with students/parents
                                    </div>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                        Pending Approvals
                                    </div>
                                    <div className="mt-1 text-2xl font-black text-amber-700">
                                        {pendingReviewSchemes.length}
                                    </div>
                                    <div className="text-[11px] font-semibold text-slate-500">
                                        {data.summary?.awaitingOver48hCount ?? 0} overdue &gt;48h
                                    </div>
                                </div>
                                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                                    <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                                        Delivery Progress
                                    </div>
                                    <div className="mt-1 text-2xl font-black text-emerald-700">
                                        {data.summary?.avgDeliveryPct ?? 0}%
                                    </div>
                                    <div className="text-[11px] font-semibold text-slate-500">
                                        Prep {data.summary?.avgPreparationPct ?? 0}% • Approved{" "}
                                        {data.summary?.avgApprovalPct ?? 0}%
                                    </div>
                                </div>
                            </div>

                            <TermCalendarPanel
                                termName={activeTermObj?.name || "Active Term"}
                                termId={activeTermObj?.id || null}
                                termStartDate={activeTermObj?.startDate || null}
                                existingCalendar={data.termCalendar}
                                schedule={data.schedule}
                                canEditCalendar={permissions.isAdminOrDirector}
                                campusId={campusId}
                                onSaved={fetchWorkspace}
                                onToast={showToast}
                            />

                            {/* Pending Approval Callout */}
                            {pendingReviewSchemes.length > 0 && (
                                <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-5 shadow-sm space-y-3">
                                    <h3 className="text-sm font-black text-blue-950">
                                        Schemes Awaiting Academic Review ({pendingReviewSchemes.length})
                                    </h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {pendingReviewSchemes.map((sch) => (
                                            <div
                                                key={sch.id}
                                                className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-white p-3.5"
                                            >
                                                <div className="min-w-0">
                                                    <div className="text-xs font-black text-slate-900 truncate">
                                                        {sch.subjectName} — {sch.className}
                                                    </div>
                                                    <div className="text-[11px] font-semibold text-slate-500">
                                                        v{sch.currentVersion} •{" "}
                                                        {sch.authoredByTeacherName ||
                                                            (sch.isActingPlanner
                                                                ? "Acting Planner"
                                                                : "Academic Admin")}
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setReviewScheme(sch)}
                                                    className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700"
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
                        <div className="space-y-4">
                            {schemes.length === 0 ? (
                                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
                                    <Layers className="mx-auto h-9 w-9 text-slate-300" />
                                    <div className="text-sm font-black text-slate-800">
                                        No Schemes of Work prepared for this term yet
                                    </div>
                                    <p className="text-xs font-medium text-slate-500 max-w-md mx-auto">
                                        HODs or Academic Admins can prepare a weekly Scheme of Work directly, import from Excel, or distribute topics from an uploaded Curriculum.
                                    </p>
                                    {canEditAnyScheme && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingScheme(null);
                                                setBuilderOpen(true);
                                            }}
                                            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                                        >
                                            <FilePlus2 className="h-3.5 w-3.5" /> Create Scheme of Work
                                        </button>
                                    )}
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {schemes.map((sch) => {
                                        const stMeta =
                                            SCHEME_STATUS_META[
                                                (sch.status as SchemeWorkflowStatusKey) || "DRAFT"
                                            ] || SCHEME_STATUS_META.DRAFT;
                                        const editable =
                                            canEditAnyScheme &&
                                            (sch.status === "DRAFT" || sch.status === "RETURNED");
                                        return (
                                            <div
                                                key={sch.id}
                                                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
                                            >
                                                <div className="space-y-2">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div>
                                                            <h4 className="text-sm font-black text-slate-900">
                                                                {sch.subjectName} — {sch.className}
                                                            </h4>
                                                            <div className="text-[11px] font-semibold text-slate-500">
                                                                v{sch.currentVersion} • {sch.totalWeeks} weeks
                                                                {sch.classArmName
                                                                    ? ` • Arm: ${sch.classArmName}`
                                                                    : " • All Arms"}
                                                                {sch.departmentName
                                                                    ? ` • ${sch.departmentName}`
                                                                    : ""}
                                                            </div>
                                                        </div>
                                                        <span
                                                            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${stMeta.badgeClass}`}
                                                        >
                                                            {stMeta.label}
                                                        </span>
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                                                        {sch.publishedToStudents && (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">
                                                                <Globe className="h-3 w-3" /> Student Portal Live
                                                            </span>
                                                        )}
                                                        {sch.publishedToParents && (
                                                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">
                                                                <CheckCircle2 className="h-3 w-3" /> Parent Portal Live
                                                            </span>
                                                        )}
                                                        {sch.isActingPlanner && (
                                                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
                                                                Acting Academic Planner
                                                            </span>
                                                        )}
                                                        {sch.diagnostics?.warnings?.length > 0 && (
                                                            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-amber-800">
                                                                {sch.diagnostics.warnings.length} pacing alert(s)
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                                                        Filled weeks:{" "}
                                                        <span className="font-black text-slate-900">
                                                            {
                                                                (sch.weeks || []).filter((w: any) =>
                                                                    String(w.topic || "").trim()
                                                                ).length
                                                            }
                                                            /{sch.totalWeeks}
                                                        </span>{" "}
                                                        • Delivery:{" "}
                                                        <span className="font-black text-emerald-700">
                                                            {sch.compliance?.deliveryCoveragePct ?? 0}%
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                                                    {editable && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingScheme(sch);
                                                                setBuilderOpen(true);
                                                            }}
                                                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                                                        >
                                                            Edit Scheme
                                                        </button>
                                                    )}
                                                    {canEditAnyScheme && sch.status === "APPROVED" && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingScheme({
                                                                    ...sch,
                                                                    __isFormalRevision: true,
                                                                });
                                                                setBuilderOpen(true);
                                                            }}
                                                            className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
                                                        >
                                                            <RotateCcw className="h-3 w-3" /> Amend v
                                                            {sch.currentVersion + 1}
                                                        </button>
                                                    )}
                                                    {canReviewScheme(sch) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setReviewScheme(sch)}
                                                            className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                                                        >
                                                            <Eye className="h-3 w-3" />
                                                            {sch.status === "APPROVED"
                                                                ? "Publish & History"
                                                                : "Review / Approve"}
                                                        </button>
                                                    )}
                                                    {!canReviewScheme(sch) && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setReviewScheme(sch)}
                                                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                                        >
                                                            <Eye className="h-3 w-3" /> View History
                                                        </button>
                                                    )}
                                                    {canEditAnyScheme && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setCopyTargetScheme(sch);
                                                                setCopyClassId(sch.classId);
                                                                setCopyTermId(sch.termId);
                                                            }}
                                                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                                                        >
                                                            <Copy className="h-3 w-3" /> Copy
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}

                    {activeTab === "repository" && (
                        <CurriculumRepositoryPanel
                            frameworks={data.frameworks || []}
                            sessions={sessions}
                            activeSessionId={sessionId || data.activeSessionId}
                            activeTermId={termId || data.activeTermId}
                            classes={data.classes || []}
                            subjects={data.subjects || []}
                            departments={data.departments || []}
                            canManage={canEditAnyScheme}
                            isAdminOrDirector={permissions.isAdminOrDirector}
                            campusId={campusId}
                            onRefresh={fetchWorkspace}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "delivery" && (
                        <TeachingDeliveryCompliancePanel
                            schemes={schemes}
                            classes={data.classes || []}
                            pendingDeviations={data.pendingDeviations || []}
                            summary={data.summary}
                            permissions={permissions}
                            schedule={data.schedule}
                            campusId={campusId}
                            onRefresh={fetchWorkspace}
                            onToast={showToast}
                        />
                    )}

                    {activeTab === "governance" && permissions.isAdminOrDirector && (
                        <div className="space-y-6">
                            {/* Single-Admin Campus Override Toggle (Director only) */}
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="space-y-1">
                                    <h3 className="text-sm font-black text-slate-900">
                                        Single-Administrator Campus Override
                                    </h3>
                                    <p className="text-xs font-medium text-slate-500 max-w-2xl">
                                        By default, Schemes authored by an acting Academic Admin require Director or second-Admin approval. Enable only if this campus has one Academic Admin and temporary self-approval is required (every override is audit-logged).
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    <span
                                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                            permissions.allowSingleAdminSchemeOverride
                                                ? "bg-amber-100 text-amber-900"
                                                : "bg-emerald-50 text-emerald-700"
                                        }`}
                                    >
                                        {permissions.allowSingleAdminSchemeOverride
                                            ? "Override Enabled"
                                            : "Non-Self-Approval Active"}
                                    </span>
                                    {permissions.isDirector && (
                                        <button
                                            type="button"
                                            disabled={busyAction}
                                            onClick={() =>
                                                handleToggleSingleAdminOverride(
                                                    !permissions.allowSingleAdminSchemeOverride
                                                )
                                            }
                                            className="rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                                        >
                                            {permissions.allowSingleAdminSchemeOverride
                                                ? "Disable Override"
                                                : "Enable Override"}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Department Acting Academic Planner Delegation */}
                            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                                <div>
                                    <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                                        <UserCheck className="h-4 w-4 text-indigo-600" />
                                        Department HOD &amp; Acting Academic Planner Delegation
                                    </h3>
                                    <p className="text-xs font-medium text-slate-500 mt-0.5">
                                        When a department has no HOD, appoint an Acting Academic Planner with an optional expiry date rather than granting permanent HOD rights.
                                    </p>
                                </div>

                                {(data.departments || []).length === 0 ? (
                                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs font-semibold text-slate-500">
                                        No Academic Departments configured yet. Configure departments inside Lesson Notes Governance or Academic Setup.
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {(data.departments || []).map((dept: any) => (
                                            <DepartmentDelegationCard
                                                key={dept.id}
                                                dept={dept}
                                                plannerCandidates={data.plannerCandidates || []}
                                                busy={busyAction}
                                                onSave={handleDelegationSave}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </>
            ) : null}

            {/* Copy Scheme Modal */}
            {copyTargetScheme && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4">
                        <h3 className="text-base font-black text-slate-900">
                            Copy Scheme of Work — {copyTargetScheme.subjectName}
                        </h3>
                        <p className="text-xs font-medium text-slate-500">
                            Duplicate weekly topics cleanly into another Class or Term as an editable Draft.
                        </p>
                        <div className="space-y-3">
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Target Class
                                </label>
                                <select
                                    value={copyClassId}
                                    onChange={(e) => setCopyClassId(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                                >
                                    {(data?.classes || []).map((c: any) => (
                                        <option key={c.id} value={c.id}>
                                            {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                    Target Term
                                </label>
                                <select
                                    value={copyTermId}
                                    onChange={(e) => setCopyTermId(e.target.value)}
                                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold"
                                >
                                    {terms.map((t: any) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setCopyTargetScheme(null)}
                                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={busyAction}
                                onClick={handleCopyScheme}
                                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                            >
                                {busyAction ? "Copying..." : "Create Draft Copy"}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <SchemeBuilderModal
                open={builderOpen}
                initialScheme={editingScheme}
                sessions={sessions}
                activeSessionId={sessionId || data?.activeSessionId || null}
                activeTermId={termId || data?.activeTermId || null}
                classes={data?.classes || []}
                subjects={data?.subjects || []}
                frameworks={data?.frameworks || []}
                existingSchemes={schemes}
                schedule={data?.schedule || null}
                campusId={campusId}
                onClose={() => {
                    setBuilderOpen(false);
                    setEditingScheme(null);
                }}
                onSaved={fetchWorkspace}
                onToast={showToast}
            />

            <SchemeReviewAndPublishModal
                scheme={reviewScheme}
                canReview={Boolean(reviewScheme && canReviewScheme(reviewScheme))}
                canPublish={permissions.isAdminOrDirector}
                campusId={campusId}
                onClose={() => setReviewScheme(null)}
                onSuccess={fetchWorkspace}
                onToast={showToast}
            />
        </div>
    );
}

function DepartmentDelegationCard({
    dept,
    plannerCandidates,
    busy,
    onSave,
}: {
    dept: any;
    plannerCandidates: Array<{ userId: string; name: string; email: string; roleTitle: string }>;
    busy: boolean;
    onSave: (deptId: string, actingUserId: string, expiresAt: string) => void;
}) {
    const [actingId, setActingId] = useState<string>(dept.actingPlannerUserId || "");
    const [expiresAt, setExpiresAt] = useState<string>(
        dept.actingPlannerExpiresAt ? String(dept.actingPlannerExpiresAt).slice(0, 10) : ""
    );

    return (
        <div className="rounded-xl border border-slate-200 p-4 space-y-3 bg-slate-50/40">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <div className="text-xs font-black text-slate-900">{dept.name}</div>
                    <div className="text-[11px] font-semibold text-slate-500">
                        HOD:{" "}
                        {dept.hodTeacherName ? (
                            <span className="text-emerald-700 font-bold">{dept.hodTeacherName}</span>
                        ) : (
                            <span className="text-amber-700 font-bold">Vacant (No HOD)</span>
                        )}
                    </div>
                </div>
                <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    {dept.subjectCount} subjects
                </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                    value={actingId}
                    onChange={(e) => setActingId(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
                >
                    <option value="">No Acting Planner</option>
                    {plannerCandidates.map((cand) => (
                        <option key={cand.userId} value={cand.userId}>
                            {cand.name} ({cand.roleTitle})
                        </option>
                    ))}
                </select>
                <input
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                />
            </div>

            <div className="flex justify-end">
                <button
                    type="button"
                    disabled={busy}
                    onClick={() => onSave(dept.id, actingId, expiresAt)}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-[11px] font-bold text-slate-800 hover:bg-slate-100"
                >
                    Save Delegation
                </button>
            </div>
        </div>
    );
}

