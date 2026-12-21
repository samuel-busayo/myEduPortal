"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
    AlertTriangle,
    CheckCircle2,
    Clock,
    KeyRound,
    Loader2,
    LogOut,
    RotateCcw,
    ShieldAlert,
    Trash2,
    UserMinus,
} from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    getPersonnelImpactAction,
    performPersonnelLifecycleAction,
} from "@/app/actions/personnel";
import type { PersonnelLifecycleMode } from "@/lib/personnel-lifecycle";
import { cn } from "@/lib/utils";

export interface PersonnelAccessTarget {
    userId: string;
    name: string;
    email: string;
    role: "TEACHER" | "ADMIN";
    accessStatus?: string | null;
    revokedReason?: string | null;
    suspendedUntil?: string | null;
}

const TERMINATION_CATEGORIES = [
    { value: "RESIGNED", label: "Resigned / Voluntary Departure" },
    { value: "CONTRACT_ENDED", label: "Contract / Term Completed" },
    { value: "TRANSFERRED", label: "Transferred / Reassigned Campus" },
    { value: "DISMISSED", label: "Dismissed / Disciplinary Removal" },
    { value: "ADMINISTRATIVE_HOLD", label: "Administrative Hold" },
] as const;

export function PersonnelAccessBadge({
    accessStatus,
    suspendedUntil,
}: {
    accessStatus?: string | null;
    suspendedUntil?: string | null;
}) {
    const st = String(accessStatus || "ACTIVE").toUpperCase();
    if (st === "TERMINATED") {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase border bg-rose-50 text-rose-700 border-rose-200">
                Terminated · Access Revoked
            </span>
        );
    }
    if (st === "SUSPENDED") {
        const untilTxt = suspendedUntil
            ? ` · Until ${new Date(suspendedUntil).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
            : "";
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase border bg-amber-50 text-amber-800 border-amber-200">
                Suspended{untilTxt}
            </span>
        );
    }
    return null;
}

export function PersonnelAccessModal({
    target,
    onClose,
    onCompleted,
}: {
    target: PersonnelAccessTarget | null;
    onClose: () => void;
    onCompleted?: (res: { mode: PersonnelLifecycleMode; accessStatus: string }) => void;
}) {
    const router = useRouter();
    const [loadingImpact, setLoadingImpact] = useState(false);
    const [impact, setImpact] = useState<any | null>(null);
    const [impactError, setImpactError] = useState<string | null>(null);

    const currentStatus = String(target?.accessStatus || "ACTIVE").toUpperCase();
    const [mode, setMode] = useState<PersonnelLifecycleMode>("TERMINATE");
    const [category, setCategory] = useState("RESIGNED");
    const [reason, setReason] = useState("");
    const [suspendedUntilDate, setSuspendedUntilDate] = useState("");
    const [repSubjectId, setRepSubjectId] = useState("");
    const [repClassId, setRepClassId] = useState("");
    const [repHodId, setRepHodId] = useState("");
    const [handoverNotes, setHandoverNotes] = useState("");
    const [confirmText, setConfirmText] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!target) {
            setImpact(null);
            setImpactError(null);
            return;
        }
        const st = String(target.accessStatus || "ACTIVE").toUpperCase();
        setMode(st === "ACTIVE" ? "TERMINATE" : "REINSTATE");
        setCategory("RESIGNED");
        setReason(target.revokedReason || "");
        setSuspendedUntilDate("");
        setRepSubjectId("");
        setRepClassId("");
        setRepHodId("");
        setHandoverNotes("");
        setConfirmText("");

        let cancelled = false;
        setLoadingImpact(true);
        setImpactError(null);
        getPersonnelImpactAction(target.userId)
            .then((res) => {
                if (cancelled) return;
                if (!res.success) {
                    setImpactError(res.error);
                    setImpact(null);
                } else {
                    setImpact(res.impact);
                }
            })
            .catch((err: any) => {
                if (!cancelled) {
                    setImpactError(err?.message || "Failed to load impact details.");
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingImpact(false);
            });
        return () => {
            cancelled = true;
        };
    }, [target]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!target) return;
        if (mode === "TERMINATE" && confirmText.trim().toUpperCase() !== "TERMINATE") {
            toast.error("Type TERMINATE in the confirmation field to proceed.");
            return;
        }

        setSubmitting(true);
        try {
            const res = await performPersonnelLifecycleAction({
                targetUserId: target.userId,
                mode,
                category,
                reason: reason.trim() || null,
                suspendedUntilIso: suspendedUntilDate ? new Date(`${suspendedUntilDate}T23:59:59Z`).toISOString() : null,
                replacementSubjectTeacherId: repSubjectId || null,
                replacementClassTeacherId: repClassId || null,
                replacementHodTeacherId: repHodId || null,
                handoverNotes: handoverNotes.trim() || null,
            });
            if (!res.success) {
                toast.error(res.error);
                return;
            }
            toast.success(res.message);
            onCompleted?.({ mode: res.mode, accessStatus: res.accessStatus });
            onClose();
            router.refresh();
        } finally {
            setSubmitting(false);
        }
    };

    const availableModes: Array<{
        id: PersonnelLifecycleMode;
        label: string;
        icon: any;
        tone: string;
    }> =
        currentStatus === "ACTIVE"
            ? [
                  { id: "TERMINATE", label: "Terminate & Handover", icon: UserMinus, tone: "rose" },
                  { id: "SUSPEND", label: "Suspend Access", icon: Clock, tone: "amber" },
                  { id: "FORCE_SIGNOUT", label: "Force Sign Out", icon: LogOut, tone: "slate" },
                  ...(impact?.records?.canHardDelete
                      ? [{ id: "HARD_DELETE" as const, label: "Delete Unused Entry", icon: Trash2, tone: "rose" }]
                      : []),
              ]
            : currentStatus === "SUSPENDED"
              ? [
                    { id: "REINSTATE", label: "Reinstate Access", icon: RotateCcw, tone: "emerald" },
                    { id: "TERMINATE", label: "Escalate to Termination", icon: UserMinus, tone: "rose" },
                    ...(impact?.records?.canHardDelete
                        ? [{ id: "HARD_DELETE" as const, label: "Delete Unused Entry", icon: Trash2, tone: "rose" }]
                        : []),
                ]
              : [
                    { id: "REINSTATE", label: "Reinstate / Rehire", icon: RotateCcw, tone: "emerald" },
                    ...(impact?.records?.canHardDelete
                        ? [{ id: "HARD_DELETE" as const, label: "Delete Unused Entry", icon: Trash2, tone: "rose" }]
                        : []),
                ];

    return (
        <Dialog open={Boolean(target)} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-[640px] max-h-[90vh] overflow-y-auto rounded-2xl">
                <DialogHeader>
                    <DialogTitle className="font-black text-slate-900 flex flex-wrap items-center gap-2">
                        <ShieldAlert className="h-5 w-5 text-rose-600" />
                        <span>Manage Staff Access · {target?.name}</span>
                        <PersonnelAccessBadge
                            accessStatus={target?.accessStatus}
                            suspendedUntil={target?.suspendedUntil}
                        />
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        {target?.email} ({target?.role === "ADMIN" ? "Campus Administrator" : "Academic Faculty"}) ·
                        Revokes Web &amp; UniPort sessions cleanly without deleting student exams, lesson notes, or scorebooks.
                    </DialogDescription>
                </DialogHeader>

                {loadingImpact ? (
                    <div className="py-10 flex items-center justify-center gap-2 text-sm font-semibold text-slate-500">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                        Auditing assigned classes, subjects, HOD roles, and academic history...
                    </div>
                ) : impactError ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
                        {impactError}
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                        {/* Mode Switcher */}
                        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 p-1">
                            {availableModes.map((m) => {
                                const Icon = m.icon;
                                const active = mode === m.id;
                                return (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setMode(m.id)}
                                        className={cn(
                                            "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors",
                                            active
                                                ? m.tone === "rose"
                                                    ? "bg-rose-600 text-white shadow-xs"
                                                    : m.tone === "amber"
                                                      ? "bg-amber-600 text-white shadow-xs"
                                                      : m.tone === "emerald"
                                                        ? "bg-emerald-600 text-white shadow-xs"
                                                        : "bg-slate-900 text-white shadow-xs"
                                                : "text-slate-600 hover:bg-white hover:text-slate-900"
                                        )}
                                    >
                                        <Icon className="h-3.5 w-3.5" />
                                        {m.label}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Preserved Institutional Records Banner */}
                        {impact?.records && (
                            <div
                                className={cn(
                                    "rounded-xl border p-3.5 space-y-1.5",
                                    impact.records.totalPreservedRecords > 0
                                        ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                                        : "bg-slate-50 border-slate-200 text-slate-700"
                                )}
                            >
                                <div className="flex items-center gap-1.5 font-bold">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                                    {impact.records.totalPreservedRecords > 0 ? (
                                        <span>
                                            {impact.records.totalPreservedRecords} Institutional Record(s) Strictly Preserved
                                        </span>
                                    ) : (
                                        <span>Unused Onboarding Account (0 academic records created)</span>
                                    )}
                                </div>
                                <p className="text-[11px] opacity-90 leading-relaxed">
                                    Exams ({impact.records.examsCreated}) · E-Notes ({impact.records.eNotesUploaded}) ·
                                    Lesson Notes ({impact.records.lessonNotesAuthored + impact.records.lessonNotesReviewed}) ·
                                    Schemes ({impact.records.schemesAuthored}) ·
                                    Score Sheets ({impact.records.scoreSubmissions + impact.records.mockSubmissions})
                                </p>
                                {impact.records.totalPreservedRecords > 0 && (
                                    <p className="text-[11px] font-medium text-emerald-800">
                                        Permanent cascade deletion is disabled to protect school history. Termination immediately blocks logins and wipes offline device caches.
                                    </p>
                                )}
                            </div>
                        )}

                        {mode === "TERMINATE" && impact && (
                            <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50/40 p-4">
                                <div className="grid sm:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">Departure Category</Label>
                                        <select
                                            value={category}
                                            onChange={(e) => setCategory(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
                                        >
                                            {TERMINATION_CATEGORIES.map((c) => (
                                                <option key={c.value} value={c.value}>
                                                    {c.label}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">
                                            Reason / HR Reference
                                        </Label>
                                        <Input
                                            value={reason}
                                            onChange={(e) => setReason(e.target.value)}
                                            placeholder="e.g. End of contract effective Dec 2026"
                                            className="h-9 rounded-xl bg-white text-xs"
                                        />
                                    </div>
                                </div>

                                {/* Handover selectors for Teachers */}
                                {impact.subjectAssignments?.length > 0 && (
                                    <div className="space-y-1 rounded-xl bg-white border border-slate-200 p-3">
                                        <Label className="text-xs font-bold text-slate-800">
                                            Subject Handover ({impact.subjectAssignments.length} active subject slot(s))
                                        </Label>
                                        <select
                                            value={repSubjectId}
                                            onChange={(e) => setRepSubjectId(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
                                        >
                                            <option value="">Leave unassigned (clear subject links)</option>
                                            {(impact.replacementCandidates || []).map((rc: any) => (
                                                <option key={rc.teacherProfileId} value={rc.teacherProfileId}>
                                                    Transfer all to: {rc.name} ({rc.email})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {impact.classTeacherRoles?.length > 0 && (
                                    <div className="space-y-1 rounded-xl bg-white border border-slate-200 p-3">
                                        <Label className="text-xs font-bold text-slate-800">
                                            Class Form Master Handover ({impact.classTeacherRoles.map((r: any) => `${r.className}${r.classArmName ? ` ${r.classArmName}` : ""}`).join(", ")})
                                        </Label>
                                        <select
                                            value={repClassId}
                                            onChange={(e) => setRepClassId(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
                                        >
                                            <option value="">Leave class form teacher vacant</option>
                                            {(impact.replacementCandidates || []).map((rc: any) => (
                                                <option key={rc.teacherProfileId} value={rc.teacherProfileId}>
                                                    Assign Class Teacher to: {rc.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {impact.hodDepartments?.length > 0 && (
                                    <div className="space-y-1 rounded-xl bg-white border border-slate-200 p-3">
                                        <Label className="text-xs font-bold text-slate-800">
                                            HOD Department Handover ({impact.hodDepartments.map((d: any) => d.name).join(", ")})
                                        </Label>
                                        <select
                                            value={repHodId}
                                            onChange={(e) => setRepHodId(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
                                        >
                                            <option value="">Clear HOD designation (review falls back to Academic Admin)</option>
                                            {(impact.replacementCandidates || []).map((rc: any) => (
                                                <option key={rc.teacherProfileId} value={rc.teacherProfileId}>
                                                    Promote to HOD: {rc.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {impact.actingPlannerDepartments?.length > 0 && (
                                    <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-900">
                                        Active Acting Planner delegation on{" "}
                                        <strong>
                                            {impact.actingPlannerDepartments.map((d: any) => d.name).join(", ")}
                                        </strong>{" "}
                                        will be cleared automatically.
                                    </div>
                                )}

                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-slate-700">Handover Notes (Optional)</Label>
                                    <Textarea
                                        rows={2}
                                        value={handoverNotes}
                                        onChange={(e) => setHandoverNotes(e.target.value)}
                                        placeholder="Notes for incoming replacement teacher or principal..."
                                        className="rounded-xl bg-white text-xs"
                                    />
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-rose-800">
                                        Type <span className="font-mono">TERMINATE</span> to revoke access &amp; wipe device caches *
                                    </Label>
                                    <Input
                                        required
                                        value={confirmText}
                                        onChange={(e) => setConfirmText(e.target.value)}
                                        placeholder="TERMINATE"
                                        className="h-9 rounded-xl bg-white font-mono text-xs border-rose-300"
                                    />
                                </div>
                            </div>
                        )}

                        {mode === "SUSPEND" && (
                            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                                <p className="text-[11px] text-amber-900 font-medium">
                                    Suspending immediately signs out all active sessions and blocks logins while keeping subject, class, and HOD assignments intact for quick reinstatement.
                                </p>
                                <div className="grid sm:grid-cols-2 gap-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">
                                            Auto-Lift Date (Optional)
                                        </Label>
                                        <Input
                                            type="date"
                                            value={suspendedUntilDate}
                                            onChange={(e) => setSuspendedUntilDate(e.target.value)}
                                            className="h-9 rounded-xl bg-white text-xs"
                                        />
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs font-bold text-slate-700">Suspension Reason *</Label>
                                        <Input
                                            required
                                            value={reason}
                                            onChange={(e) => setReason(e.target.value)}
                                            placeholder="e.g. Pending administrative review"
                                            className="h-9 rounded-xl bg-white text-xs"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {mode === "FORCE_SIGNOUT" && (
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1.5">
                                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                    <KeyRound className="h-4 w-4 text-primary" />
                                    Invalidate Active Web &amp; UniPort Sessions Only
                                </div>
                                <p className="text-[11px] text-slate-600">
                                    Use this if a staff device was lost, stolen, or left logged in on a shared lab PC. Their account stays active, and all existing session tokens expire immediately on next request.
                                </p>
                            </div>
                        )}

                        {mode === "REINSTATE" && (
                            <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                                <p className="text-[11px] text-emerald-900 font-medium">
                                    Restores portal login eligibility cleanly. Issue or reset a password if the staff member was previously terminated (previous vault secrets were scrubbed for safety).
                                </p>
                                <div className="space-y-1">
                                    <Label className="text-xs font-bold text-slate-700">Reinstatement Note (Optional)</Label>
                                    <Input
                                        value={reason}
                                        onChange={(e) => setReason(e.target.value)}
                                        placeholder="e.g. Cleared to resume Term 2 duties"
                                        className="h-9 rounded-xl bg-white text-xs"
                                    />
                                </div>
                            </div>
                        )}

                        {mode === "HARD_DELETE" && (
                            <div className="rounded-xl border border-rose-300 bg-rose-50 p-4 space-y-1.5">
                                <div className="font-bold text-rose-900 flex items-center gap-1.5">
                                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                                    Permanently Delete Unused Account
                                </div>
                                <p className="text-[11px] text-rose-800">
                                    Because this account has zero authored exams, E-Notes, lesson notes, schemes, or score submissions, you may permanently remove it.
                                </p>
                            </div>
                        )}

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" onClick={onClose} className="rounded-xl text-xs">
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={submitting}
                                className={cn(
                                    "rounded-xl text-xs font-bold text-white gap-1.5",
                                    mode === "REINSTATE"
                                        ? "bg-emerald-600 hover:bg-emerald-700"
                                        : mode === "SUSPEND"
                                          ? "bg-amber-600 hover:bg-amber-700"
                                          : mode === "FORCE_SIGNOUT"
                                            ? "bg-slate-900 hover:bg-slate-800"
                                            : "bg-rose-600 hover:bg-rose-700"
                                )}
                            >
                                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                                {mode === "TERMINATE"
                                    ? "Confirm Termination & Revoke Access"
                                    : mode === "SUSPEND"
                                      ? "Suspend Staff Access"
                                      : mode === "FORCE_SIGNOUT"
                                        ? "Revoke All Active Sessions"
                                        : mode === "REINSTATE"
                                          ? "Reinstate Staff Access"
                                          : "Permanently Delete"}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}

