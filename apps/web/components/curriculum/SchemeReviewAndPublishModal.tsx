"use client";

import { useState } from "react";
import { CheckCircle2, Globe, History, RotateCcw, ShieldAlert, X } from "lucide-react";
import { SCHEME_STATUS_META, type SchemeWorkflowStatusKey } from "@/lib/curriculum/constants";

interface SchemeReviewAndPublishModalProps {
    scheme: any | null;
    canReview: boolean;
    canPublish: boolean;
    campusId?: string;
    onClose: () => void;
    onSuccess: () => void;
    onToast: (msg: string) => void;
}

export function SchemeReviewAndPublishModal({
    scheme,
    canReview,
    canPublish,
    campusId,
    onClose,
    onSuccess,
    onToast,
}: SchemeReviewAndPublishModalProps) {
    const [comments, setComments] = useState("");
    const [approveAndPublish, setApproveAndPublish] = useState(false);
    const [busy, setBusy] = useState(false);

    if (!scheme) return null;

    const statusMeta =
        SCHEME_STATUS_META[(scheme.status as SchemeWorkflowStatusKey) || "DRAFT"] ||
        SCHEME_STATUS_META.DRAFT;
    const isAwaitingReview =
        scheme.status === "SUBMITTED_HOD" || scheme.status === "SUBMITTED_ADMIN";

    const handleReview = async (reviewAction: "APPROVE" | "RETURN") => {
        if (reviewAction === "RETURN" && !comments.trim()) {
            onToast("Please provide reviewer feedback before returning this Scheme.");
            return;
        }
        setBusy(true);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "REVIEW_SCHEME",
                    campusId,
                    schemeId: scheme.id,
                    reviewAction,
                    comments,
                    approveAndPublish: reviewAction === "APPROVE" && approveAndPublish,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Review failed.");
            onToast(
                reviewAction === "RETURN"
                    ? "Scheme returned with reviewer comments."
                    : approveAndPublish
                      ? "Scheme approved and published to Students & Parents."
                      : "Scheme review decision recorded."
            );
            onSuccess();
            onClose();
        } catch (err: any) {
            onToast(err?.message || "Failed to submit review.");
        } finally {
            setBusy(false);
        }
    };

    const handlePublishToggle = async (nextStudents: boolean, nextParents: boolean) => {
        setBusy(true);
        try {
            const res = await fetch("/api/portal/curriculum", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "TOGGLE_PUBLICATION",
                    campusId,
                    schemeId: scheme.id,
                    publishedToStudents: nextStudents,
                    publishedToParents: nextParents,
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data?.error || "Publication update failed.");
            onToast("Student & Parent Curriculum publication updated.");
            onSuccess();
        } catch (err: any) {
            onToast(err?.message || "Failed to toggle publication.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-black text-slate-900">{scheme.title}</h3>
                            <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${statusMeta.badgeClass}`}>
                                {statusMeta.label} · v{scheme.currentVersion}
                            </span>
                            {scheme.isActingPlanner && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                                    <ShieldAlert className="w-3 h-3" /> Acting Planner Author
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500">
                            {scheme.sessionName} · {scheme.termName} · Author: {scheme.authoredByTeacherName || "Academic Administration"}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-5 overflow-y-auto space-y-5 text-xs">
                    {/* Explicit Publish Switches for Approved Schemes (Decision #4) */}
                    {scheme.status === "APPROVED" && canPublish && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <p className="font-black text-emerald-950 flex items-center gap-1.5">
                                    <Globe className="w-4 h-4 text-emerald-700" /> Stakeholder Curriculum Visibility
                                </p>
                                <p className="text-[11px] text-emerald-800">
                                    Control explicitly whether Students and Parents can view this approved termly syllabus (internal notes &amp; reviews remain hidden).
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                        void handlePublishToggle(!scheme.publishedToStudents, scheme.publishedToParents)
                                    }
                                    className={`px-3 py-1.5 rounded-xl border font-bold ${
                                        scheme.publishedToStudents
                                            ? "bg-emerald-600 text-white border-emerald-600"
                                            : "bg-white text-slate-700 border-slate-200"
                                    }`}
                                >
                                    {scheme.publishedToStudents ? "Students: Visible" : "Publish to Students"}
                                </button>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                        void handlePublishToggle(scheme.publishedToStudents, !scheme.publishedToParents)
                                    }
                                    className={`px-3 py-1.5 rounded-xl border font-bold ${
                                        scheme.publishedToParents
                                            ? "bg-emerald-600 text-white border-emerald-600"
                                            : "bg-white text-slate-700 border-slate-200"
                                    }`}
                                >
                                    {scheme.publishedToParents ? "Parents: Visible" : "Publish to Parents"}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Weekly Breakdown */}
                    <div className="rounded-xl border border-slate-200 overflow-hidden">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                                <tr>
                                    <th className="p-3 w-20">Week</th>
                                    <th className="p-3">Topic &amp; Subtopic</th>
                                    <th className="p-3">Learning Objectives</th>
                                    <th className="p-3">Resources &amp; Activities</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {(scheme.weeks || []).map((wk: any) => (
                                    <tr key={wk.weekNumber} className="align-top">
                                        <td className="p-3 font-black text-slate-800">
                                            Week {wk.weekNumber}
                                            {wk.isMilestoneWeek && (
                                                <span className="block text-[9px] font-bold text-amber-700">Milestone</span>
                                            )}
                                        </td>
                                        <td className="p-3">
                                            <div className="font-bold text-slate-900">{wk.topic || "—"}</div>
                                            {wk.subtopic && <div className="text-[11px] text-slate-500">{wk.subtopic}</div>}
                                        </td>
                                        <td className="p-3 text-[11px] text-slate-600">
                                            {Array.isArray(wk.learningObjectives) && wk.learningObjectives.length > 0 ? (
                                                <ul className="list-disc pl-4 space-y-0.5">
                                                    {wk.learningObjectives.map((o: string, i: number) => (
                                                        <li key={i}>{o}</li>
                                                    ))}
                                                </ul>
                                            ) : (
                                                "—"
                                            )}
                                        </td>
                                        <td className="p-3 text-[11px] text-slate-600 space-y-1">
                                            {wk.suggestedActivities && <div><span className="font-semibold">Activities:</span> {wk.suggestedActivities}</div>}
                                            {wk.teachingResources && <div><span className="font-semibold">Resources:</span> {wk.teachingResources}</div>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Immutable Approval History & Snapshots */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                            <p className="font-bold text-slate-800 flex items-center gap-1.5">
                                <History className="w-3.5 h-3.5 text-slate-500" /> Audit Review Trail
                            </p>
                            {(scheme.reviews || []).length === 0 ? (
                                <p className="text-slate-400 text-[11px]">No review decisions logged yet.</p>
                            ) : (
                                <div className="space-y-2 max-h-40 overflow-y-auto">
                                    {scheme.reviews.map((r: any) => (
                                        <div key={r.id} className="rounded-lg bg-slate-50 border border-slate-100 p-2 text-[11px]">
                                            <div className="flex justify-between font-bold text-slate-800">
                                                <span>{r.reviewerName} ({r.reviewerRole})</span>
                                                <span className="text-primary">{r.action} · v{r.versionNumber}</span>
                                            </div>
                                            {r.comments && <p className="text-slate-600 mt-0.5">{r.comments}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                            <p className="font-bold text-slate-800">Frozen Version Snapshots</p>
                            {(scheme.versions || []).length === 0 ? (
                                <p className="text-slate-400 text-[11px]">Snapshot will freeze once approved.</p>
                            ) : (
                                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                                    {scheme.versions.map((v: any) => (
                                        <div key={v.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]">
                                            <span className="font-bold text-slate-800">Version {v.versionNumber}</span>
                                            <span className="text-slate-500 truncate max-w-[200px]">{v.changeSummary || v.createdByName}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Review Controls */}
                    {canReview && isAwaitingReview && (
                        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                            <textarea
                                value={comments}
                                onChange={(e) => setComments(e.target.value)}
                                rows={2}
                                placeholder="Reviewer comments (required if returning for revision)..."
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                {scheme.status === "SUBMITTED_ADMIN" ? (
                                    <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={approveAndPublish}
                                            onChange={(e) => setApproveAndPublish(e.target.checked)}
                                            className="h-4 w-4 rounded"
                                        />
                                        Approve &amp; Publish to Students/Parents immediately
                                    </label>
                                ) : (
                                    <span className="text-[11px] font-semibold text-blue-800">
                                        HOD Approval routes next to Principal / Academic Admin for sign-off.
                                    </span>
                                )}
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleReview("RETURN")}
                                        className="px-4 py-2 rounded-xl border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 font-bold inline-flex items-center gap-1.5"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" /> Return for Correction
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => void handleReview("APPROVE")}
                                        className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5"
                                    >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        {scheme.status === "SUBMITTED_HOD" ? "Approve & Forward" : "Grant Final Approval"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

