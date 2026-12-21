import { useEffect, useState, type FormEvent } from "react";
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
    WifiOff,
    X,
} from "lucide-react";
import { portalFetch } from "../../lib/portalApi";
import { PORTAL_ENDPOINTS } from "../../lib/portalEndpoints";

export interface UniPortPersonnelAccessTarget {
    userId: string;
    name: string;
    email: string;
    role: "TEACHER" | "ADMIN";
    accessStatus?: string | null;
    revokedReason?: string | null;
    suspendedUntil?: string | null;
}

export type UniPortLifecycleMode =
    | "TERMINATE"
    | "SUSPEND"
    | "FORCE_SIGNOUT"
    | "REINSTATE"
    | "HARD_DELETE";

const TERMINATION_CATEGORIES = [
    { value: "RESIGNED", label: "Resigned / Voluntary Departure" },
    { value: "CONTRACT_ENDED", label: "Contract / Term Completed" },
    { value: "TRANSFERRED", label: "Transferred / Reassigned Campus" },
    { value: "DISMISSED", label: "Dismissed / Disciplinary Removal" },
    { value: "ADMINISTRATIVE_HOLD", label: "Administrative Hold" },
] as const;

export function UniPortPersonnelAccessBadge({
    accessStatus,
    suspendedUntil,
}: {
    accessStatus?: string | null;
    suspendedUntil?: string | null;
}) {
    const st = String(accessStatus || "ACTIVE").toUpperCase();
    if (st === "TERMINATED") {
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase border bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800">
                Terminated · Access Revoked
            </span>
        );
    }
    if (st === "SUSPENDED") {
        const untilTxt = suspendedUntil
            ? ` · Until ${new Date(suspendedUntil).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
              })}`
            : "";
        return (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase border bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800">
                Suspended{untilTxt}
            </span>
        );
    }
    return null;
}

interface InAppPersonnelAccessModalProps {
    target: UniPortPersonnelAccessTarget | null;
    portalMode: "ADMIN" | "DIRECTOR";
    token: string;
    campusId?: string;
    isOnline?: boolean;
    onClose: () => void;
    onCompleted?: (res: {
        userId: string;
        mode: UniPortLifecycleMode;
        accessStatus: string;
        message: string;
    }) => void;
    onToast: (msg: string) => void;
}

export function InAppPersonnelAccessModal({
    target,
    portalMode,
    token,
    campusId,
    isOnline = true,
    onClose,
    onCompleted,
    onToast,
}: InAppPersonnelAccessModalProps) {
    const [loadingImpact, setLoadingImpact] = useState(false);
    const [impact, setImpact] = useState<any | null>(null);
    const [impactError, setImpactError] = useState<string | null>(null);

    const currentStatus = String(target?.accessStatus || "ACTIVE").toUpperCase();
    const [mode, setMode] = useState<UniPortLifecycleMode>("TERMINATE");
    const [category, setCategory] = useState("RESIGNED");
    const [reason, setReason] = useState("");
    const [suspendedUntilDate, setSuspendedUntilDate] = useState("");
    const [repSubjectId, setRepSubjectId] = useState("");
    const [repClassId, setRepClassId] = useState("");
    const [repHodId, setRepHodId] = useState("");
    const [handoverNotes, setHandoverNotes] = useState("");
    const [confirmText, setConfirmText] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const onlineNow =
        isOnline && (typeof navigator === "undefined" || navigator.onLine !== false);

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

        if (!onlineNow) {
            setImpactError(
                "Managing staff termination, suspension, handover, or session revocation requires an active internet connection so cloud sessions and audits sync immediately."
            );
            setImpact(null);
            return;
        }

        let cancelled = false;
        setLoadingImpact(true);
        setImpactError(null);
        const url =
            portalMode === "DIRECTOR"
                ? PORTAL_ENDPOINTS.DIRECTOR_PERSONNEL_IMPACT(target.userId)
                : PORTAL_ENDPOINTS.ADMIN_PERSONNEL_IMPACT(target.userId, campusId);

        portalFetch<{ impact: any }>(url, {
            token,
            campusId: portalMode === "ADMIN" ? campusId : undefined,
        })
            .then((res) => {
                if (cancelled) return;
                setImpact(res?.impact || null);
            })
            .catch((err: any) => {
                if (!cancelled) {
                    setImpactError(err?.message || "Failed to load personnel impact summary.");
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingImpact(false);
            });

        return () => {
            cancelled = true;
        };
    }, [campusId, onlineNow, portalMode, target, token]);

    if (!target) return null;

    const resolveApiAction = (m: UniPortLifecycleMode): string => {
        if (portalMode === "DIRECTOR") {
            if (m === "TERMINATE") return "TERMINATE_STAFF";
            if (m === "SUSPEND") return "SUSPEND_STAFF";
            if (m === "REINSTATE") return "REINSTATE_STAFF";
            if (m === "FORCE_SIGNOUT") return "FORCE_SIGNOUT_STAFF";
            return "DELETE_STAFF";
        }
        const suffix = target.role === "ADMIN" ? "ADMIN" : "TEACHER";
        if (m === "TERMINATE") return `TERMINATE_${suffix}`;
        if (m === "SUSPEND") return `SUSPEND_${suffix}`;
        if (m === "REINSTATE") return `REINSTATE_${suffix}`;
        if (m === "FORCE_SIGNOUT") return `FORCE_SIGNOUT_${suffix}`;
        return `DELETE_${suffix}`;
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!onlineNow) {
            onToast("Internet connection required for personnel revocation or handover.");
            return;
        }
        if (mode === "TERMINATE" && confirmText.trim().toUpperCase() !== "TERMINATE") {
            onToast("Type TERMINATE in the confirmation field to proceed.");
            return;
        }

        setSubmitting(true);
        try {
            const url =
                portalMode === "DIRECTOR"
                    ? PORTAL_ENDPOINTS.DIRECTOR_ACTIONS()
                    : PORTAL_ENDPOINTS.ADMIN_ACTIONS({ campusId });
            const res = await portalFetch<{
                success: boolean;
                mode: UniPortLifecycleMode;
                accessStatus: string;
                message: string;
            }>(url, {
                method: "POST",
                token,
                campusId: portalMode === "ADMIN" ? campusId : undefined,
                body: JSON.stringify({
                    ...(portalMode === "ADMIN" && campusId ? { campusId } : {}),
                    action: resolveApiAction(mode),
                    userId: target.userId,
                    category,
                    reason: reason.trim() || null,
                    suspendedUntilIso: suspendedUntilDate
                        ? new Date(`${suspendedUntilDate}T23:59:59Z`).toISOString()
                        : null,
                    replacementSubjectTeacherId: repSubjectId || null,
                    replacementClassTeacherId: repClassId || null,
                    replacementHodTeacherId: repHodId || null,
                    handoverNotes: handoverNotes.trim() || null,
                }),
            });

            const msg = res?.message || "Personnel access updated.";
            onToast(msg);
            onCompleted?.({
                userId: target.userId,
                mode: res?.mode || mode,
                accessStatus: res?.accessStatus || (mode === "TERMINATE" ? "TERMINATED" : mode === "SUSPEND" ? "SUSPENDED" : "ACTIVE"),
                message: msg,
            });
            onClose();
        } catch (err: any) {
            onToast(err?.message || "Failed to update staff portal access.");
        } finally {
            setSubmitting(false);
        }
    };

    const availableModes: Array<{
        id: UniPortLifecycleMode;
        label: string;
        icon: any;
        tone: string;
    }> =
        currentStatus === "ACTIVE"
            ? [
                  {
                      id: "TERMINATE",
                      label: "Terminate & Handover",
                      icon: UserMinus,
                      tone: "rose",
                  },
                  { id: "SUSPEND", label: "Suspend Access", icon: Clock, tone: "amber" },
                  { id: "FORCE_SIGNOUT", label: "Force Sign Out", icon: LogOut, tone: "slate" },
                  ...(impact?.records?.canHardDelete
                      ? [
                            {
                                id: "HARD_DELETE" as const,
                                label: "Delete Unused Entry",
                                icon: Trash2,
                                tone: "rose",
                            },
                        ]
                      : []),
              ]
            : currentStatus === "SUSPENDED"
              ? [
                    {
                        id: "REINSTATE",
                        label: "Reinstate Access",
                        icon: RotateCcw,
                        tone: "emerald",
                    },
                    {
                        id: "TERMINATE",
                        label: "Escalate to Termination",
                        icon: UserMinus,
                        tone: "rose",
                    },
                    ...(impact?.records?.canHardDelete
                        ? [
                              {
                                  id: "HARD_DELETE" as const,
                                  label: "Delete Unused Entry",
                                  icon: Trash2,
                                  tone: "rose",
                              },
                          ]
                        : []),
                ]
              : [
                    {
                        id: "REINSTATE",
                        label: "Reinstate / Rehire",
                        icon: RotateCcw,
                        tone: "emerald",
                    },
                    ...(impact?.records?.canHardDelete
                        ? [
                              {
                                  id: "HARD_DELETE" as const,
                                  label: "Delete Unused Entry",
                                  icon: Trash2,
                                  tone: "rose",
                              },
                          ]
                        : []),
                ];

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#090f24] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 shadow-2xl space-y-4 text-xs">
                <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                            <h3 className="text-base font-black text-slate-900 dark:text-slate-100">
                                Manage Staff Access · {target.name}
                            </h3>
                            <UniPortPersonnelAccessBadge
                                accessStatus={target.accessStatus}
                                suspendedUntil={target.suspendedUntil}
                            />
                        </div>
                        <p className="text-slate-500 dark:text-slate-400">
                            {target.email} (
                            {target.role === "ADMIN" ? "Campus Administrator" : "Academic Faculty"}) ·
                            Revokes Web &amp; UniPort sessions cleanly without deleting student
                            exams, lesson notes, or scorebooks.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {!onlineNow ? (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
                        <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                        <p className="font-semibold leading-relaxed">
                            {impactError ||
                                "Connect to the internet to review record history, transfer subjects, or revoke portal access."}
                        </p>
                    </div>
                ) : loadingImpact ? (
                    <div className="py-10 flex items-center justify-center gap-2 font-semibold text-slate-500 dark:text-slate-400">
                        <Loader2 className="w-4 h-4 animate-spin text-primary" />
                        Auditing assigned classes, subjects, HOD roles, and academic history...
                    </div>
                ) : impactError ? (
                    <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 font-semibold text-rose-700 dark:text-rose-200">
                        {impactError}
                    </div>
                ) : (
                    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 p-1 border border-slate-200/70 dark:border-slate-800">
                            {availableModes.map((m) => {
                                const Icon = m.icon;
                                const active = mode === m.id;
                                return (
                                    <button
                                        key={m.id}
                                        type="button"
                                        onClick={() => setMode(m.id)}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition-colors ${
                                            active
                                                ? m.tone === "rose"
                                                    ? "bg-rose-600 text-white shadow-xs"
                                                    : m.tone === "amber"
                                                      ? "bg-amber-600 text-white shadow-xs"
                                                      : m.tone === "emerald"
                                                        ? "bg-emerald-600 text-white shadow-xs"
                                                        : "bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs"
                                                : "text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-800"
                                        }`}
                                    >
                                        <Icon className="w-3.5 h-3.5" />
                                        {m.label}
                                    </button>
                                );
                            })}
                        </div>

                        {impact?.records && (
                            <div
                                className={`rounded-xl border p-3.5 space-y-1.5 ${
                                    impact.records.totalPreservedRecords > 0
                                        ? "bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                                        : "bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300"
                                }`}
                            >
                                <div className="flex items-center gap-1.5 font-bold">
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    {impact.records.totalPreservedRecords > 0 ? (
                                        <span>
                                            {impact.records.totalPreservedRecords} Institutional
                                            Record(s) Strictly Preserved
                                        </span>
                                    ) : (
                                        <span>
                                            Unused Onboarding Account (0 academic records created)
                                        </span>
                                    )}
                                </div>
                                <p className="text-[11px] opacity-90 leading-relaxed">
                                    Exams ({impact.records.examsCreated}) · E-Notes (
                                    {impact.records.eNotesUploaded}) · Lesson Notes (
                                    {impact.records.lessonNotesAuthored +
                                        impact.records.lessonNotesReviewed}
                                    ) · Schemes ({impact.records.schemesAuthored}) · Score Sheets (
                                    {impact.records.scoreSubmissions + impact.records.mockSubmissions})
                                </p>
                                {impact.records.totalPreservedRecords > 0 && (
                                    <p className="text-[11px] font-medium opacity-90">
                                        Permanent cascade deletion is disabled to protect school
                                        history. Termination immediately blocks logins and wipes
                                        offline device caches.
                                    </p>
                                )}
                            </div>
                        )}

                        {mode === "TERMINATE" && impact && (
                            <div className="space-y-3 rounded-xl border border-rose-200 dark:border-rose-800/80 bg-rose-50/40 dark:bg-rose-950/20 p-4">
                                <div className="grid sm:grid-cols-2 gap-3">
                                    <label className="space-y-1 block">
                                        <span className="font-bold text-slate-700 dark:text-slate-200">
                                            Departure Category
                                        </span>
                                        <select
                                            value={category}
                                            onChange={(e) => setCategory(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 font-semibold"
                                        >
                                            {TERMINATION_CATEGORIES.map((c) => (
                                                <option key={c.value} value={c.value}>
                                                    {c.label}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="space-y-1 block">
                                        <span className="font-bold text-slate-700 dark:text-slate-200">
                                            Reason / HR Reference
                                        </span>
                                        <input
                                            value={reason}
                                            onChange={(e) => setReason(e.target.value)}
                                            placeholder="e.g. End of contract effective Dec 2026"
                                            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3"
                                        />
                                    </label>
                                </div>

                                {impact.subjectAssignments?.length > 0 && (
                                    <label className="space-y-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 block">
                                        <span className="font-bold text-slate-800 dark:text-slate-100">
                                            Subject Handover ({impact.subjectAssignments.length}{" "}
                                            active subject slot(s))
                                        </span>
                                        <select
                                            value={repSubjectId}
                                            onChange={(e) => setRepSubjectId(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 font-semibold mt-1"
                                        >
                                            <option value="">
                                                Leave unassigned (clear subject links)
                                            </option>
                                            {(impact.replacementCandidates || []).map((rc: any) => (
                                                <option
                                                    key={rc.teacherProfileId}
                                                    value={rc.teacherProfileId}
                                                >
                                                    Transfer all to: {rc.name} ({rc.email})
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                )}

                                {impact.classTeacherRoles?.length > 0 && (
                                    <label className="space-y-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 block">
                                        <span className="font-bold text-slate-800 dark:text-slate-100">
                                            Class Form Master Handover (
                                            {impact.classTeacherRoles
                                                .map(
                                                    (r: any) =>
                                                        `${r.className}${
                                                            r.classArmName
                                                                ? ` ${r.classArmName}`
                                                                : ""
                                                        }`
                                                )
                                                .join(", ")}
                                            )
                                        </span>
                                        <select
                                            value={repClassId}
                                            onChange={(e) => setRepClassId(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 font-semibold mt-1"
                                        >
                                            <option value="">Leave class form teacher vacant</option>
                                            {(impact.replacementCandidates || []).map((rc: any) => (
                                                <option
                                                    key={rc.teacherProfileId}
                                                    value={rc.teacherProfileId}
                                                >
                                                    Assign Class Teacher to: {rc.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                )}

                                {impact.hodDepartments?.length > 0 && (
                                    <label className="space-y-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 block">
                                        <span className="font-bold text-slate-800 dark:text-slate-100">
                                            HOD Department Handover (
                                            {impact.hodDepartments
                                                .map((d: any) => d.name)
                                                .join(", ")}
                                            )
                                        </span>
                                        <select
                                            value={repHodId}
                                            onChange={(e) => setRepHodId(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 font-semibold mt-1"
                                        >
                                            <option value="">
                                                Clear HOD designation (review falls back to
                                                Academic Admin)
                                            </option>
                                            {(impact.replacementCandidates || []).map((rc: any) => (
                                                <option
                                                    key={rc.teacherProfileId}
                                                    value={rc.teacherProfileId}
                                                >
                                                    Promote to HOD: {rc.name}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                )}

                                {impact.actingPlannerDepartments?.length > 0 && (
                                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-2.5 text-[11px] text-amber-900 dark:text-amber-200">
                                        Active Acting Planner delegation on{" "}
                                        <strong>
                                            {impact.actingPlannerDepartments
                                                .map((d: any) => d.name)
                                                .join(", ")}
                                        </strong>{" "}
                                        will be cleared automatically.
                                    </div>
                                )}

                                <label className="space-y-1 block">
                                    <span className="font-bold text-slate-700 dark:text-slate-200">
                                        Handover Notes (Optional)
                                    </span>
                                    <textarea
                                        rows={2}
                                        value={handoverNotes}
                                        onChange={(e) => setHandoverNotes(e.target.value)}
                                        placeholder="Notes for incoming replacement teacher or principal..."
                                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5"
                                    />
                                </label>

                                <label className="space-y-1 block">
                                    <span className="font-bold text-rose-800 dark:text-rose-300">
                                        Type <span className="font-mono">TERMINATE</span> to revoke
                                        access &amp; wipe device caches *
                                    </span>
                                    <input
                                        required
                                        value={confirmText}
                                        onChange={(e) => setConfirmText(e.target.value)}
                                        placeholder="TERMINATE"
                                        className="w-full h-9 rounded-xl border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 px-3 font-mono"
                                    />
                                </label>
                            </div>
                        )}

                        {mode === "SUSPEND" && (
                            <div className="space-y-3 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 p-4">
                                <p className="text-[11px] text-amber-900 dark:text-amber-200 font-medium">
                                    Suspending immediately signs out all active sessions and blocks
                                    logins while keeping subject, class, and HOD assignments intact
                                    for quick reinstatement.
                                </p>
                                <div className="grid sm:grid-cols-2 gap-3">
                                    <label className="space-y-1 block">
                                        <span className="font-bold text-slate-700 dark:text-slate-200">
                                            Auto-Lift Date (Optional)
                                        </span>
                                        <input
                                            type="date"
                                            value={suspendedUntilDate}
                                            onChange={(e) => setSuspendedUntilDate(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3"
                                        />
                                    </label>
                                    <label className="space-y-1 block">
                                        <span className="font-bold text-slate-700 dark:text-slate-200">
                                            Suspension Reason *
                                        </span>
                                        <input
                                            required
                                            value={reason}
                                            onChange={(e) => setReason(e.target.value)}
                                            placeholder="e.g. Pending administrative review"
                                            className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3"
                                        />
                                    </label>
                                </div>
                            </div>
                        )}

                        {mode === "FORCE_SIGNOUT" && (
                            <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-4 space-y-1.5">
                                <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                    <KeyRound className="w-4 h-4 text-primary" />
                                    Invalidate Active Web &amp; UniPort Sessions Only
                                </div>
                                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                                    Use this if a staff device was lost, stolen, or left logged in
                                    on a shared lab PC. Their account stays active, and all
                                    existing session tokens expire immediately on next request.
                                </p>
                            </div>
                        )}

                        {mode === "REINSTATE" && (
                            <div className="space-y-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 p-4">
                                <p className="text-[11px] text-emerald-900 dark:text-emerald-200 font-medium">
                                    Restores portal login eligibility cleanly. Issue or reset a
                                    password if the staff member was previously terminated (previous
                                    vault secrets were scrubbed for safety).
                                </p>
                                <label className="space-y-1 block">
                                    <span className="font-bold text-slate-700 dark:text-slate-200">
                                        Reinstatement Note (Optional)
                                    </span>
                                    <input
                                        value={reason}
                                        onChange={(e) => setReason(e.target.value)}
                                        placeholder="e.g. Cleared to resume Term 2 duties"
                                        className="w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3"
                                    />
                                </label>
                            </div>
                        )}

                        {mode === "HARD_DELETE" && (
                            <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 space-y-1.5">
                                <div className="font-bold text-rose-900 dark:text-rose-200 flex items-center gap-1.5">
                                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                                    Permanently Delete Unused Account
                                </div>
                                <p className="text-[11px] text-rose-800 dark:text-rose-300">
                                    Because this account has zero authored exams, E-Notes, lesson
                                    notes, schemes, or score submissions, you may permanently remove
                                    it.
                                </p>
                            </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                disabled={submitting}
                                onClick={onClose}
                                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className={`px-4 py-2 rounded-xl font-bold text-white inline-flex items-center gap-1.5 disabled:opacity-60 ${
                                    mode === "REINSTATE"
                                        ? "bg-emerald-600 hover:bg-emerald-700"
                                        : mode === "SUSPEND"
                                          ? "bg-amber-600 hover:bg-amber-700"
                                          : mode === "FORCE_SIGNOUT"
                                            ? "bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
                                            : "bg-rose-600 hover:bg-rose-700"
                                }`}
                            >
                                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                                {mode === "TERMINATE"
                                    ? "Confirm Termination & Revoke Access"
                                    : mode === "SUSPEND"
                                      ? "Suspend Staff Access"
                                      : mode === "FORCE_SIGNOUT"
                                        ? "Revoke All Active Sessions"
                                        : mode === "REINSTATE"
                                          ? "Reinstate Staff Access"
                                          : "Permanently Delete"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

