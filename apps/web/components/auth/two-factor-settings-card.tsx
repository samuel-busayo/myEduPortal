"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
    CheckCircle2,
    Copy,
    KeyRound,
    Loader2,
    Lock,
    QrCode,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
} from "lucide-react";
import {
    beginTwoFactorSetupAction,
    disableTwoFactorAction,
    enableTwoFactorAction,
    getTwoFactorStatusAction,
    regenerateBackupCodesAction,
} from "@/app/actions/two-factor";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";

export function TwoFactorSettingsCard() {
    const [loading, setLoading] = useState(true);
    const [eligible, setEligible] = useState(false);
    const [enabled, setEnabled] = useState(false);
    const [verifiedAt, setVerifiedAt] = useState<string | null>(null);
    const [backupCount, setBackupCount] = useState(0);
    const [policyRequired, setPolicyRequired] = useState(false);

    // Enrollment state
    const [setupState, setSetupState] = useState<{
        qrDataUrl: string;
        manualSecret: string;
        setupToken: string;
    } | null>(null);
    const [verifyCode, setVerifyCode] = useState("");
    const [newBackupCodes, setNewBackupCodes] = useState<string[] | null>(null);

    // Disable / Regenerate modals inline
    const [showDisable, setShowDisable] = useState(false);
    const [disablePwd, setDisablePwd] = useState("");
    const [disableCode, setDisableCode] = useState("");
    const [regenCode, setRegenCode] = useState("");
    const [showRegen, setShowRegen] = useState(false);

    const [busy, setBusy] = useState(false);

    const loadStatus = async () => {
        setLoading(true);
        const res = await getTwoFactorStatusAction();
        if (res.success) {
            setEligible(true);
            setEnabled(res.totpEnabled);
            setVerifiedAt(res.totpVerifiedAt);
            setBackupCount(res.backupCodesRemaining);
            setPolicyRequired(res.policyRequired);
        } else {
            setEligible(false);
        }
        setLoading(false);
    };

    useEffect(() => {
        void loadStatus();
    }, []);

    if (loading || !eligible) {
        return null;
    }

    const handleBeginSetup = async () => {
        setBusy(true);
        const res = await beginTwoFactorSetupAction();
        setBusy(false);
        if (!res.success) {
            toast.error(res.error);
            return;
        }
        setSetupState({
            qrDataUrl: res.qrDataUrl,
            manualSecret: res.manualSecret,
            setupToken: res.setupToken,
        });
        setVerifyCode("");
    };

    const handleConfirmEnable = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!setupState) return;
        setBusy(true);
        const res = await enableTwoFactorAction({
            code: verifyCode,
            setupToken: setupState.setupToken,
        });
        setBusy(false);
        if (!res.success) {
            toast.error(res.error);
            return;
        }
        setEnabled(true);
        setVerifiedAt(res.totpVerifiedAt);
        setBackupCount(res.backupCodes.length);
        setNewBackupCodes(res.backupCodes);
        setSetupState(null);
        setVerifyCode("");
        toast.success("Two-factor authentication is now enabled on your account.");
    };

    const handleRegen = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        const res = await regenerateBackupCodesAction(regenCode);
        setBusy(false);
        if (!res.success) {
            toast.error(res.error);
            return;
        }
        setNewBackupCodes(res.backupCodes);
        setBackupCount(res.backupCodes.length);
        setShowRegen(false);
        setRegenCode("");
        toast.success("Generated 8 new one-time backup recovery codes.");
    };

    const handleDisable = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        const res = await disableTwoFactorAction({
            password: disablePwd,
            code: disableCode,
        });
        setBusy(false);
        if (!res.success) {
            toast.error(res.error);
            return;
        }
        setEnabled(false);
        setVerifiedAt(null);
        setBackupCount(0);
        setShowDisable(false);
        setDisablePwd("");
        setDisableCode("");
        setNewBackupCodes(null);
        toast.success("Two-factor authentication disabled.");
    };

    return (
        <div
            id="two-factor"
            className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-8 space-y-5"
        >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center shrink-0">
                        <KeyRound className="h-5 w-5" />
                    </div>
                    <div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900">
                            Two-Factor Authentication (TOTP Authenticator)
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                            Protect administrative logins with RFC 6238 authenticator codes (Google Authenticator, Microsoft Authenticator, or 1Password).
                        </p>
                    </div>
                </div>

                {enabled ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
                        <ShieldCheck className="h-3.5 w-3.5" /> Enabled
                    </span>
                ) : policyRequired ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-800">
                        <ShieldAlert className="h-3.5 w-3.5" /> Required by School Policy
                    </span>
                ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-200 px-3 py-1 text-xs font-bold text-slate-600">
                        Optional (Not Configured)
                    </span>
                )}
            </div>

            {newBackupCodes && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-black uppercase tracking-wider text-amber-900">
                            Save Your One-Time Backup Recovery Codes Now
                        </p>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                void navigator.clipboard.writeText(newBackupCodes.join("\n"));
                                toast.success("Backup codes copied to clipboard.");
                            }}
                            className="h-7 text-[11px] bg-white"
                        >
                            <Copy className="h-3 w-3 mr-1" /> Copy All
                        </Button>
                    </div>
                    <p className="text-xs text-amber-800">
                        Each recovery code can be used once if you lose access to your authenticator phone. We do not store plaintext copies.
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {newBackupCodes.map((c) => (
                            <code
                                key={c}
                                className="rounded-lg bg-white border border-amber-200 px-2.5 py-1.5 text-center text-xs font-mono font-bold text-slate-900"
                            >
                                {c}
                            </code>
                        ))}
                    </div>
                </div>
            )}

            {!enabled && !setupState && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4">
                    <div className="text-xs text-slate-600 max-w-xl leading-relaxed">
                        {policyRequired
                            ? "Your School Director requires all Administrators to enroll an authenticator app for NDPA security compliance."
                            : "Add an extra cryptographic step to sign-ins across Web Portal and SchMgt UniPort."}
                    </div>
                    <Button
                        type="button"
                        onClick={() => void handleBeginSetup()}
                        disabled={busy}
                        className="rounded-xl font-bold"
                    >
                        {busy ? (
                            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        ) : (
                            <QrCode className="h-4 w-4 mr-2" />
                        )}
                        Set Up Authenticator App
                    </Button>
                </div>
            )}

            {setupState && (
                <form
                    onSubmit={handleConfirmEnable}
                    className="rounded-2xl border border-slate-200 bg-slate-50/50 p-5 space-y-4"
                >
                    <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
                        <img
                            src={setupState.qrDataUrl}
                            alt="2FA Authenticator QR Code"
                            className="h-44 w-44 rounded-2xl border border-slate-200 bg-white p-2 shrink-0"
                        />
                        <div className="space-y-3 text-xs flex-1">
                            <p className="font-bold text-slate-900 text-sm">
                                1. Scan this QR code in Google / Microsoft Authenticator
                            </p>
                            <p className="text-slate-600">
                                Or enter this setup key manually:
                            </p>
                            <div className="flex items-center gap-2 flex-wrap">
                                <code className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 font-mono font-bold text-slate-900 select-all">
                                    {setupState.manualSecret}
                                </code>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        void navigator.clipboard.writeText(setupState.manualSecret);
                                        toast.success("Secret key copied.");
                                    }}
                                    className="h-8 text-xs"
                                >
                                    <Copy className="h-3 w-3 mr-1" /> Copy Key
                                </Button>
                            </div>
                            <div className="pt-2 space-y-1.5 max-w-xs">
                                <Label htmlFor="totp-verify" className="text-xs font-bold text-slate-700">
                                    2. Enter the 6-digit code shown in your app
                                </Label>
                                <div className="flex gap-2">
                                    <Input
                                        id="totp-verify"
                                        value={verifyCode}
                                        onChange={(e) => setVerifyCode(e.target.value)}
                                        placeholder="123456"
                                        maxLength={8}
                                        required
                                        className="font-mono font-bold tracking-widest bg-white"
                                    />
                                    <Button type="submit" disabled={busy} className="font-bold shrink-0">
                                        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Verify & Enable"}
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        onClick={() => setSetupState(null)}
                                    >
                                        Cancel
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </form>
            )}

            {enabled && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 text-xs">
                        <div className="flex items-center gap-2.5 text-emerald-900">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                            <span>
                                Verified{" "}
                                {verifiedAt
                                    ? new Date(verifiedAt).toLocaleDateString("en-GB", {
                                          day: "2-digit",
                                          month: "short",
                                          year: "numeric",
                                      })
                                    : "Active"}{" "}
                                · <strong>{backupCount}</strong> recovery code(s) remaining
                            </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setShowRegen((v) => !v);
                                    setShowDisable(false);
                                }}
                                className="h-8 text-xs font-semibold bg-white"
                            >
                                <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                                Regenerate Backup Codes
                            </Button>
                            {!policyRequired ? (
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setShowDisable((v) => !v);
                                        setShowRegen(false);
                                    }}
                                    className="h-8 text-xs font-semibold text-rose-700 border-rose-200 hover:bg-rose-50 bg-white"
                                >
                                    <Lock className="h-3.5 w-3.5 mr-1.5" />
                                    Disable 2FA
                                </Button>
                            ) : (
                                <span className="text-[11px] font-semibold text-slate-500 self-center">
                                    Enforced by institutional policy
                                </span>
                            )}
                        </div>
                    </div>

                    {showRegen && (
                        <form
                            onSubmit={handleRegen}
                            className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-wrap items-end gap-3"
                        >
                            <div className="space-y-1 flex-1 min-w-[200px]">
                                <Label className="text-xs font-bold">
                                    Current 6-digit Authenticator Code
                                </Label>
                                <Input
                                    value={regenCode}
                                    onChange={(e) => setRegenCode(e.target.value)}
                                    placeholder="123456"
                                    required
                                    className="bg-white font-mono"
                                />
                            </div>
                            <Button type="submit" disabled={busy} size="sm" className="font-bold h-10">
                                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Generate New Codes"}
                            </Button>
                        </form>
                    )}

                    {showDisable && !policyRequired && (
                        <form
                            onSubmit={handleDisable}
                            className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 space-y-3"
                        >
                            <p className="text-xs font-bold text-rose-900">
                                Confirm account password and a valid authenticator or backup code to disable 2FA.
                            </p>
                            <div className="grid sm:grid-cols-2 gap-3">
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">Current Password</Label>
                                    <PasswordInput
                                        value={disablePwd}
                                        onChange={(e) => setDisablePwd(e.target.value)}
                                        required
                                        className="bg-white"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold">
                                        Authenticator or Backup Code
                                    </Label>
                                    <Input
                                        value={disableCode}
                                        onChange={(e) => setDisableCode(e.target.value)}
                                        placeholder="123456 or A1B2C-D3E4F"
                                        required
                                        className="bg-white font-mono"
                                    />
                                </div>
                            </div>
                            <div className="flex justify-end gap-2">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setShowDisable(false)}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={busy}
                                    className="bg-rose-600 hover:bg-rose-700 text-white font-bold"
                                >
                                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm Disable 2FA"}
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            )}
        </div>
    );
}

