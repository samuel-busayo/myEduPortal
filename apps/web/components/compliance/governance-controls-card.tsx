"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
    AlertTriangle,
    Download,
    Loader2,
    ShieldCheck,
    Trash2,
    XCircle,
} from "lucide-react";
import {
    cancelSchoolOffboardingAction,
    requestSchoolOffboardingAction,
    toggleRequireAdmin2FAAction,
} from "@/app/actions/compliance-offboarding";
import { updateOfflineAuthPolicyAction } from "@/app/actions/personnel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export function GovernanceControlsCard({
    subdomain,
    initialRequireAdmin2FA,
    initialOfflineAuthMaxDays = 0,
    initialDeletionScheduledFor,
    initialDeletionReason,
    scopeLabel = "Institution",
    campusId,
}: {
    subdomain: string;
    initialRequireAdmin2FA: boolean;
    initialOfflineAuthMaxDays?: number;
    initialDeletionScheduledFor: string | null;
    initialDeletionReason?: string | null;
    scopeLabel?: "Institution" | "School";
    campusId?: string;
}) {
    const [requireAdmin2FA, setRequireAdmin2FA] = useState(initialRequireAdmin2FA);
    const [toggling2FA, setToggling2FA] = useState(false);
    const [offlineAuthDays, setOfflineAuthDays] = useState<number>(initialOfflineAuthMaxDays);
    const [savingOfflinePolicy, setSavingOfflinePolicy] = useState(false);

    const [exporting, setExporting] = useState(false);

    const [scheduledFor, setScheduledFor] = useState<string | null>(
        initialDeletionScheduledFor
    );
    const [scheduledReason, setScheduledReason] = useState<string | null>(
        initialDeletionReason || null
    );
    const [showDeleteForm, setShowDeleteForm] = useState(false);
    const [confirmSub, setConfirmSub] = useState("");
    const [password, setPassword] = useState("");
    const [reason, setReason] = useState("");
    const [offboardingBusy, setOffboardingBusy] = useState(false);

    const handleToggle2FA = async (next: boolean) => {
        setToggling2FA(true);
        const res = await toggleRequireAdmin2FAAction(next);
        setToggling2FA(false);
        if (!res.success) {
            toast.error(res.error);
            return;
        }
        setRequireAdmin2FA(res.requireAdmin2FA);
        toast.success(
            res.requireAdmin2FA
                ? `Mandatory 2FA enabled for all ${scopeLabel} Administrators.`
                : `2FA policy switched to optional per Administrator.`
        );
    };

    const handleOfflinePolicyChange = async (days: number) => {
        setSavingOfflinePolicy(true);
        const res = await updateOfflineAuthPolicyAction(days);
        setSavingOfflinePolicy(false);
        if (!res.success) {
            toast.error(res.error);
            return;
        }
        setOfflineAuthDays(res.offlineAuthMaxDays);
        toast.success(
            res.offlineAuthMaxDays === 0
                ? "UniPort offline auth policy set to Unlimited (instant remote wipe on connect)."
                : `UniPort devices will require online re-verification every ${res.offlineAuthMaxDays} day(s).`
        );
    };

    const handleExportArchive = async () => {
        setExporting(true);
        try {
            const q = campusId ? `?campusId=${encodeURIComponent(campusId)}` : "";
            const url = `/api/portal/compliance/export-archive${q}`;
            const res = await fetch(url, { cache: "no-store" });
            if (!res.ok) {
                const j = await res.json().catch(() => ({}));
                throw new Error(j?.error || "Failed to generate archive.");
            }
            const blob = await res.blob();
            const dlUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = dlUrl;
            a.download = `${subdomain}-ndpa-portability-archive.zip`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(dlUrl);
            toast.success("Full NDPA portability archive downloaded.");
        } catch (err: any) {
            toast.error(err?.message || "Export failed.");
        } finally {
            setExporting(false);
        }
    };

    const handleRequestOffboarding = async (e: React.FormEvent) => {
        e.preventDefault();
        setOffboardingBusy(true);
        const res = await requestSchoolOffboardingAction({
            password,
            confirmationSubdomain: confirmSub,
            reason,
        });
        setOffboardingBusy(false);
        if (!res.success) {
            toast.error(res.error);
            return;
        }
        setScheduledFor(res.scheduledFor);
        setScheduledReason(reason.trim() || null);
        setShowDeleteForm(false);
        setPassword("");
        setConfirmSub("");
        setReason("");
        toast.success("Deletion request scheduled with a 14-day cooling-off period.");
    };

    const handleCancelOffboarding = async () => {
        setOffboardingBusy(true);
        const res = await cancelSchoolOffboardingAction();
        setOffboardingBusy(false);
        if (!res.success) {
            toast.error(res.error);
            return;
        }
        setScheduledFor(null);
        setScheduledReason(null);
        toast.success("Scheduled offboarding request cancelled.");
    };

    return (
        <div className="space-y-6">
            {/* 1. Admin 2FA Enforcement + Portability Export */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
                <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
                    <div className="h-10 w-10 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
                        <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-black text-slate-900">
                            NDPA Security Policy &amp; Data Portability
                        </h3>
                        <p className="text-xs text-slate-500">
                            Configure institutional 2FA requirements and download a complete machine-readable JSON + CSV compliance archive.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <div className="max-w-xl">
                        <p className="text-sm font-black text-slate-900">
                            Enforce 2FA for All {scopeLabel} Administrators
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                            When enabled, Campus Administrators must enroll an authenticator app and cannot disable 2FA on their profile.
                        </p>
                    </div>
                    <label className="inline-flex items-center gap-2.5 cursor-pointer shrink-0">
                        {toggling2FA && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
                        <input
                            type="checkbox"
                            checked={requireAdmin2FA}
                            disabled={toggling2FA}
                            onChange={(e) => void handleToggle2FA(e.target.checked)}
                            className="sr-only peer"
                        />
                        <div className="relative w-11 h-6 bg-slate-300 rounded-full peer peer-checked:bg-primary after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
                    </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <div className="max-w-xl">
                        <p className="text-sm font-black text-slate-900">
                            UniPort Offline Auth Heartbeat Limit
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Terminated accounts wipe immediately on any network contact. Optionally require offline devices to check in periodically to stay signed in.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                        {savingOfflinePolicy && <Loader2 className="h-4 w-4 animate-spin text-slate-500" />}
                        <select
                            value={String(offlineAuthDays)}
                            disabled={savingOfflinePolicy}
                            onChange={(e) => void handleOfflinePolicyChange(Number(e.target.value))}
                            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-800"
                        >
                            <option value="0">Unlimited (Instant wipe on connect · Recommended)</option>
                            <option value="7">7 Days Offline Max</option>
                            <option value="14">14 Days Offline Max</option>
                            <option value="30">30 Days Offline Max</option>
                        </select>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <div className="max-w-xl">
                        <p className="text-sm font-black text-slate-900">
                            Export Complete {scopeLabel} Archive (JSON + CSV ZIP)
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Includes rosters, scores, broadsheets, bills, CBT archives, parental consents, audit logs, and welfare exports (passwords stripped).
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        disabled={exporting}
                        onClick={() => void handleExportArchive()}
                        className="rounded-xl font-bold bg-white shrink-0"
                    >
                        {exporting ? (
                            <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Building ZIP...
                            </>
                        ) : (
                            <>
                                <Download className="h-4 w-4 mr-2" />
                                Download Archive (ZIP)
                            </>
                        )}
                    </Button>
                </div>
            </div>

            {/* 2. Institutional Offboarding & Cooling-Off Purge Request */}
            <div className="rounded-3xl border border-rose-200/80 bg-rose-50/30 p-6 shadow-xs space-y-4">
                <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                        <AlertTriangle className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-base font-black text-rose-950">
                            {scopeLabel} Offboarding &amp; Permanent Data Purge
                        </h3>
                        <p className="text-xs text-rose-800/80 mt-0.5">
                            Request complete erasure of all student, staff, CBT, financial, and file storage assets after a 14-day cooling-off window. Always download your Portability ZIP above first.
                        </p>
                    </div>
                </div>

                {scheduledFor ? (
                    <div className="rounded-2xl border border-amber-300 bg-white p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <p className="text-xs font-black uppercase tracking-wider text-amber-800">
                                    Offboarding Scheduled (14-Day Cooling-Off Active)
                                </p>
                                <p className="text-sm font-bold text-slate-900 mt-0.5">
                                    Eligible for hard purge on{" "}
                                    {new Date(scheduledFor).toLocaleDateString("en-GB", {
                                        day: "2-digit",
                                        month: "short",
                                        year: "numeric",
                                    })}
                                </p>
                                {scheduledReason && (
                                    <p className="text-xs text-slate-500 mt-1">
                                        Reason: {scheduledReason}
                                    </p>
                                )}
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={offboardingBusy}
                                onClick={() => void handleCancelOffboarding()}
                                className="rounded-xl font-bold border-slate-300"
                            >
                                {offboardingBusy ? (
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                    <XCircle className="h-4 w-4 mr-2" />
                                )}
                                Cancel Deletion Request
                            </Button>
                        </div>
                    </div>
                ) : !showDeleteForm ? (
                    <div className="flex justify-end">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowDeleteForm(true)}
                            className="rounded-xl font-bold text-rose-700 border-rose-300 bg-white hover:bg-rose-50"
                        >
                            <Trash2 className="h-4 w-4 mr-2" />
                            Request Permanent {scopeLabel} Purge
                        </Button>
                    </div>
                ) : (
                    <form
                        onSubmit={handleRequestOffboarding}
                        className="rounded-2xl border border-rose-200 bg-white p-5 space-y-4"
                    >
                        <div className="grid sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold">
                                    Confirm Subdomain (<code>{subdomain}</code>)
                                </Label>
                                <Input
                                    value={confirmSub}
                                    onChange={(e) => setConfirmSub(e.target.value)}
                                    placeholder={subdomain}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold">Verify Your Password</Label>
                                <PasswordInput
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold">
                                Offboarding Reason (Optional)
                            </Label>
                            <Input
                                value={reason}
                                onChange={(e) => setReason(e.target.value)}
                                placeholder="e.g., End of subscription / migrating records locally"
                            />
                        </div>
                        <div className="flex justify-end gap-2">
                            <Button
                                type="button"
                                variant="ghost"
                                onClick={() => setShowDeleteForm(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={offboardingBusy}
                                className="bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl"
                            >
                                {offboardingBusy ? (
                                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                    <Trash2 className="h-4 w-4 mr-2" />
                                )}
                                Schedule 14-Day Offboarding Purge
                            </Button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}

