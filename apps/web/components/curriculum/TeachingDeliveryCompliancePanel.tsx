"use client";

import { useMemo, useState } from "react";
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    Download,
    GitBranch,
    ShieldCheck,
    XCircle,
} from "lucide-react";
import * as XLSX from "xlsx";
import {
    DELIVERY_STATUS_META,
    SCHEME_STATUS_META,
    type SchemeWorkflowStatusKey,
    type TeachingDeliveryStatusKey,
} from "@/lib/curriculum/constants";
import type { ComputedTermSchedule } from "@/lib/curriculum/calendar";

interface TeachingDeliveryCompliancePanelProps {
    schemes: any[];
    classes: any[];
    pendingDeviations: any[];
    summary: {
        totalSchemes: number;
        approvedSchemes: number;
        publishedSchemes: number;
        awaitingOver48hCount: number;
        missingHodCount: number;
        avgPreparationPct: number;
        avgApprovalPct: number;
        avgDeliveryPct: number;
    };
    permissions: {
        isAdminOrDirector: boolean;
        hodDepartmentIds: string[];
        assignedSubjectIds: string[];
    };
    schedule: ComputedTermSchedule | null;
    campusId?: string;
    onRefresh: () => void;
    onToast: (msg: string) => void;
}

const PACING_BADGE: Record<string, { label: string; cls: string }> = {
    PENDING_COMMENCEMENT: {
        label: "Pending Commencement",
        cls: "bg-slate-100 text-slate-700 border-slate-200",
    },
    AHEAD: {
        label: "Ahead of Schedule",
        cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
    },
    ON_TRACK: {
        label: "On Track",
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    SLIGHTLY_BEHIND: {
        label: "1 Week Behind",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
    },
    CRITICALLY_BEHIND: {
        label: "Critically Behind (2+ Wks)",
        cls: "bg-rose-50 text-rose-700 border-rose-200",
    },
};

export function TeachingDeliveryCompliancePanel({
    schemes,
    classes,
    pendingDeviations,
    summary,
    permissions,
    schedule,
    campusId,
    onRefresh,
    onToast,
}: TeachingDeliveryCompliancePanelProps) {
    const [selectedSchemeId, setSelectedSchemeId] = useState<string>(
        schemes[0]?.id || ""
    );
    const [selectedArmId, setSelectedArmId] = useState<string>("ALL");
    const [savingWeekId, setSavingWeekId] = useState<string | null>(null);
    const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
    const [reviewingDeviationId, setReviewingDeviationId] = useState<string | null>(null);

    const activeScheme = useMemo(
        () => schemes.find((s) => s.id === selectedSchemeId) || schemes[0] || null,
        [schemes, selectedSchemeId]
    );

    const activeClassArms = useMemo(() => {
        if (!activeScheme) return [];
        const cls = classes.find((c) => c.id === activeScheme.classId);
        return cls?.arms || [];
    }, [activeScheme, classes]);

    const handleExportCompliance = () => {
        const rows = schemes.map((sch) => ({
            Class: sch.className,
            Subject: sch.subjectName,
            Department: sch.departmentName || "Unassigned",
            Status: sch.status,
            PreparationPct: `${sch.compliance?.preparationCoveragePct ?? 0}%`,
            ApprovalReadinessPct: `${sch.compliance?.approvalReadinessPct ?? 0}%`,
            DeliveryCoveragePct: `${sch.compliance?.deliveryCoveragePct ?? 0}%`,
            TaughtWeeks: sch.compliance?.taughtCount ?? 0,
            ExpectedWeeks: sch.compliance?.expectedActiveWeeks ?? 0,
            PacingHealth:
                PACING_BADGE[sch.compliance?.pacingStatus || "PENDING_COMMENCEMENT"]
                    ?.label || "Pending",
            OverdueReview48h: sch.compliance?.awaitingApprovalOver48h ? "YES" : "NO",
        }));
        const ws = XLSX.utils.json_to_sheet(rows);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, "Compliance Matrix");
        XLSX.writeFile(wb, "curriculum-compliance-matrix.xlsx");
    };

    const handleUpdateDelivery = async (
        schemeWeekId: string,
        status: TeachingDeliveryStatusKey,
        verifyByHod = false
    ) => {
        if (!activeScheme) return;
        setSavingWeekId(schemeWeekId);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "UPSERT_PROGRESS",
                    campusId,
                    schemeWeekId,
                    classId: activeScheme.classId,
                    classArmId: selectedArmId === "ALL" ? null : selectedArmId,
                    status,
                    completionNotes: noteDrafts[schemeWeekId] || undefined,
                    verifyByHod,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to update progress");
            onToast(
                verifyByHod
                    ? "Delivery status verified by HOD."
                    : `Week marked ${DELIVERY_STATUS_META[status].label}.`
            );
            onRefresh();
        } catch (err: any) {
            onToast(err?.message || "Failed to update delivery status.");
        } finally {
            setSavingWeekId(null);
        }
    };

    const handleReviewDeviation = async (
        lessonNoteId: string,
        decision: "APPROVED" | "REJECTED"
    ) => {
        setReviewingDeviationId(lessonNoteId);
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
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Failed to review deviation");
            onToast(
                decision === "APPROVED"
                    ? "Topic adjustment approved."
                    : "Topic deviation declined; teacher notified."
            );
            onRefresh();
        } catch (err: any) {
            onToast(err?.message || "Deviation review failed.");
        } finally {
            setReviewingDeviationId(null);
        }
    };

    const isHodOrSupervisor =
        permissions.isAdminOrDirector ||
        (activeScheme?.departmentId &&
            permissions.hodDepartmentIds?.includes(activeScheme.departmentId));

    const canTrackActiveScheme =
        permissions.isAdminOrDirector ||
        isHodOrSupervisor ||
        (activeScheme?.subjectId &&
            permissions.assignedSubjectIds?.includes(activeScheme.subjectId));

    return (
        <div className="space-y-6">
            {/* Three Separated Compliance Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                        1. Lesson Preparation Coverage
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-3xl font-black text-slate-900">
                            {summary.avgPreparationPct}%
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                            Notes drafted vs active weeks
                        </span>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                        2. HOD / Admin Approval Readiness
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-3xl font-black text-blue-700">
                            {summary.avgApprovalPct}%
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                            {summary.awaitingOver48hCount > 0
                                ? `${summary.awaitingOver48hCount} pending >48h`
                                : "Submitted notes cleared"}
                        </span>
                    </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                        3. Classroom Teaching Delivery
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                        <span className="text-3xl font-black text-emerald-700">
                            {summary.avgDeliveryPct}%
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                            {schedule?.weekOneVerified
                                ? `Thru Week ${schedule.currentVerifiedWeekNumber ?? 1}`
                                : "Awaiting Week 1 verification"}
                        </span>
                    </div>
                </div>
            </div>

            {/* Subject Compliance & Pacing Matrix */}
            <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                    <div>
                        <h3 className="text-sm font-black text-slate-900">
                            Subject Scheme & Delivery Compliance Matrix
                        </h3>
                        <p className="text-xs font-medium text-slate-500">
                            Pacing tracks live classroom delivery against verified instructional weeks.
                        </p>
                    </div>
                    {schemes.length > 0 && (
                        <button
                            type="button"
                            onClick={handleExportCompliance}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Export Matrix (.xlsx)
                        </button>
                    )}
                </div>

                {schemes.length === 0 ? (
                    <div className="p-8 text-center text-xs font-semibold text-slate-400">
                        No Schemes of Work match the active term or filter criteria yet.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500 border-b border-slate-200">
                                <tr>
                                    <th className="px-4 py-3">Subject & Class</th>
                                    <th className="px-4 py-3">Scheme Status</th>
                                    <th className="px-4 py-3">Prep %</th>
                                    <th className="px-4 py-3">Approved %</th>
                                    <th className="px-4 py-3">Delivered %</th>
                                    <th className="px-4 py-3">Pacing Health</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {schemes.map((sch) => {
                                    const stMeta =
                                        SCHEME_STATUS_META[
                                            (sch.status as SchemeWorkflowStatusKey) || "DRAFT"
                                        ] || SCHEME_STATUS_META.DRAFT;
                                    const pace =
                                        PACING_BADGE[
                                            sch.compliance?.pacingStatus || "PENDING_COMMENCEMENT"
                                        ] ?? {
                                            label: "Pending Commencement",
                                            cls: "bg-slate-100 text-slate-700 border-slate-200",
                                        };
                                    return (
                                        <tr
                                            key={sch.id}
                                            onClick={() => {
                                                setSelectedSchemeId(sch.id);
                                                setSelectedArmId(
                                                    sch.classArmId ? sch.classArmId : "ALL"
                                                );
                                            }}
                                            className={`cursor-pointer transition-colors hover:bg-slate-50 ${
                                                activeScheme?.id === sch.id
                                                    ? "bg-indigo-50/40"
                                                    : "bg-white"
                                            }`}
                                        >
                                            <td className="px-4 py-3">
                                                <div className="font-black text-slate-900">
                                                    {sch.subjectName}
                                                </div>
                                                <div className="text-[11px] font-semibold text-slate-500">
                                                    {sch.className}
                                                    {sch.classArmName ? ` (${sch.classArmName})` : " (All Arms)"}
                                                    {sch.departmentName ? ` • ${sch.departmentName}` : ""}
                                                    {!sch.hasHod && (
                                                        <span className="ml-1.5 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-black text-amber-800">
                                                            No HOD
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span
                                                        className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-bold ${stMeta.badgeClass}`}
                                                    >
                                                        {stMeta.label}
                                                    </span>
                                                    {sch.compliance?.awaitingApprovalOver48h && (
                                                        <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-black text-rose-700">
                                                            <Clock className="h-3 w-3" /> &gt;48h
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 font-black text-slate-800">
                                                {sch.compliance?.preparationCoveragePct ?? 0}%
                                            </td>
                                            <td className="px-4 py-3 font-black text-blue-700">
                                                {sch.compliance?.approvalReadinessPct ?? 0}%
                                            </td>
                                            <td className="px-4 py-3 font-black text-emerald-700">
                                                {sch.compliance?.deliveryCoveragePct ?? 0}%
                                                <div className="text-[10px] font-semibold text-slate-400">
                                                    {sch.compliance?.taughtCount ?? 0}/
                                                    {sch.compliance?.expectedActiveWeeks || sch.totalWeeks} wks
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${pace.cls}`}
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
                )}
            </div>

            {/* Interactive Per-Arm Classroom Delivery Tracker */}
            {activeScheme && (
                <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                        <div>
                            <h3 className="text-sm font-black text-slate-900">
                                Weekly Classroom Delivery Tracker — {activeScheme.subjectName} ({activeScheme.className})
                            </h3>
                            <p className="text-xs font-medium text-slate-500">
                                Teachers mark progress per arm (`IN_PROGRESS`, `TAUGHT`, `RESCHEDULED`); HODs can verify completion.
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <select
                                value={activeScheme.id}
                                onChange={(e) => {
                                    setSelectedSchemeId(e.target.value);
                                    setSelectedArmId("ALL");
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
                            >
                                {schemes.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.className} • {s.subjectName}
                                    </option>
                                ))}
                            </select>

                            {activeScheme.appliesToAllClassArms && activeClassArms.length > 0 && (
                                <select
                                    value={selectedArmId}
                                    onChange={(e) => setSelectedArmId(e.target.value)}
                                    className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700"
                                >
                                    <option value="ALL">All Arms Shared</option>
                                    {activeClassArms.map((arm: any) => (
                                        <option key={arm.id} value={arm.id}>
                                            Arm: {arm.name}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>
                    </div>

                    <div className="divide-y divide-slate-100">
                        {(activeScheme.weeks || []).map((wk: any) => {
                            const matchedProgress = (activeScheme.teachingProgress || []).find(
                                (p: any) =>
                                    p.schemeWeekId === wk.id &&
                                    (p.armScopeKey === selectedArmId ||
                                        (selectedArmId === "ALL" && p.armScopeKey === "ALL"))
                            );
                            const currentStatus =
                                (matchedProgress?.status as TeachingDeliveryStatusKey) ||
                                "NOT_STARTED";
                            const meta =
                                DELIVERY_STATUS_META[currentStatus] ||
                                DELIVERY_STATUS_META.NOT_STARTED;
                            const calWeek = schedule?.weeks?.find(
                                (cw) => cw.weekNumber === wk.weekNumber
                            );
                            const isBusy = savingWeekId === wk.id;

                            return (
                                <div
                                    key={wk.id}
                                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-3.5"
                                >
                                    <div className="space-y-1 min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-[10px] font-black text-white">
                                                Week {wk.weekNumber}
                                            </span>
                                            {calWeek?.effectiveStartDate && (
                                                <span className="text-[11px] font-semibold text-slate-500">
                                                    {calWeek.effectiveStartDate}
                                                    {calWeek.effectiveEndDate
                                                        ? ` to ${calWeek.effectiveEndDate}`
                                                        : ""}
                                                </span>
                                            )}
                                            <span
                                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                                            >
                                                {meta.label}
                                            </span>
                                            {matchedProgress?.verifiedAt && (
                                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                                    <ShieldCheck className="h-3 w-3" /> HOD Verified
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-xs font-black text-slate-800 truncate">
                                            {wk.topic || "Untitled Weekly Topic"}
                                        </div>
                                        {wk.subtopic && (
                                            <div className="text-[11px] text-slate-500">
                                                {wk.subtopic}
                                            </div>
                                        )}
                                    </div>

                                    {canTrackActiveScheme && (
                                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                            <input
                                                type="text"
                                                placeholder={
                                                    matchedProgress?.completionNotes ||
                                                    "Delivery remark..."
                                                }
                                                value={noteDrafts[wk.id] ?? ""}
                                                onChange={(e) =>
                                                    setNoteDrafts((prev) => ({
                                                        ...prev,
                                                        [wk.id]: e.target.value,
                                                    }))
                                                }
                                                className="w-36 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] text-slate-700"
                                            />
                                            {(
                                                [
                                                    "IN_PROGRESS",
                                                    "TAUGHT",
                                                    "RESCHEDULED",
                                                    "SKIPPED_HOLIDAY",
                                                ] as TeachingDeliveryStatusKey[]
                                            ).map((st) => (
                                                <button
                                                    key={st}
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() => handleUpdateDelivery(wk.id, st)}
                                                    className={`rounded-lg border px-2.5 py-1 text-[10px] font-bold transition-all ${
                                                        currentStatus === st
                                                            ? "border-slate-900 bg-slate-900 text-white"
                                                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                                                    }`}
                                                >
                                                    {st === "SKIPPED_HOLIDAY"
                                                        ? "Holiday Skip"
                                                        : DELIVERY_STATUS_META[st].label}
                                                </button>
                                            ))}
                                            {isHodOrSupervisor && currentStatus === "TAUGHT" && (
                                                <button
                                                    type="button"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        handleUpdateDelivery(wk.id, "TAUGHT", true)
                                                    }
                                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-700"
                                                >
                                                    <CheckCircle2 className="h-3 w-3" /> Verify
                                                </button>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Topic Deviation Alert Queue */}
            {pendingDeviations.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-sm space-y-3">
                    <div className="flex items-center gap-2 text-amber-900">
                        <GitBranch className="h-4 w-4 text-amber-700" />
                        <h3 className="text-sm font-black">
                            Topic Deviation Approvals ({pendingDeviations.length})
                        </h3>
                    </div>
                    <p className="text-xs font-medium text-amber-800">
                        Lesson Notes linked to a Scheme week whose topic differs meaningfully from the approved plan require HOD/Academic Admin clearance.
                    </p>

                    <div className="space-y-2.5">
                        {pendingDeviations.map((dev) => (
                            <div
                                key={dev.lessonNoteId}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-4"
                            >
                                <div className="space-y-1 text-xs">
                                    <div className="font-black text-slate-900">
                                        Week {dev.weekNumber} • {dev.subjectName} ({dev.className}) —{" "}
                                        {dev.teacherName}
                                    </div>
                                    <div className="text-slate-600">
                                        <span className="font-bold">Planned:</span>{" "}
                                        {dev.plannedTopicSnapshot || "—"} &nbsp;→&nbsp;{" "}
                                        <span className="font-bold text-amber-800">Actual:</span>{" "}
                                        {dev.actualTopic}
                                    </div>
                                    {dev.deviationReason && (
                                        <div className="text-[11px] italic text-slate-500">
                                            &ldquo;{dev.deviationReason}&rdquo;
                                        </div>
                                    )}
                                </div>

                                {dev.canReview && (
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            type="button"
                                            disabled={reviewingDeviationId === dev.lessonNoteId}
                                            onClick={() =>
                                                handleReviewDeviation(dev.lessonNoteId, "APPROVED")
                                            }
                                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                                        >
                                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve Shift
                                        </button>
                                        <button
                                            type="button"
                                            disabled={reviewingDeviationId === dev.lessonNoteId}
                                            onClick={() =>
                                                handleReviewDeviation(dev.lessonNoteId, "REJECTED")
                                            }
                                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                                        >
                                            <XCircle className="h-3.5 w-3.5" /> Decline
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {summary.missingHodCount > 0 && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                        {summary.missingHodCount} active Scheme(s) belong to departments without an appointed HOD. Use the Delegation &amp; Governance tab to appoint an Acting Academic Planner if needed.
                    </span>
                </div>
            )}
        </div>
    );
}

