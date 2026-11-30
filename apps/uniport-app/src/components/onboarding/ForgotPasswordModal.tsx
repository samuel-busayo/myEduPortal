import { useMemo, useState } from "react";
import {
    AlertCircle,
    ArrowLeft,
    Check,
    CheckCircle2,
    Eye,
    EyeOff,
    KeyRound,
    Loader2,
    Lock,
    Mail,
    X,
} from "lucide-react";
import {
    completePortalPasswordReset,
    requestPortalPasswordReset,
    type SchoolConfig,
} from "../../lib/auth";

interface ForgotPasswordModalProps {
    school: SchoolConfig;
    initialEmail?: string;
    onClose: () => void;
    onResetCompleted: (email?: string) => void;
}

export function ForgotPasswordModal({
    school,
    initialEmail = "",
    onClose,
    onResetCompleted,
}: ForgotPasswordModalProps) {
    const [mode, setMode] = useState<"request" | "complete">("request");
    const [email, setEmail] = useState(
        initialEmail.includes("@") ? initialEmail.trim() : ""
    );
    const [sending, setSending] = useState(false);
    const [sentMessage, setSentMessage] = useState<string | null>(null);
    const [requestError, setRequestError] = useState<string | null>(null);

    const [tokenInput, setTokenInput] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [resetting, setResetting] = useState(false);
    const [resetError, setResetError] = useState<string | null>(null);
    const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);

    const passwordChecks = useMemo(
        () => [
            { label: "8+ chars", met: newPassword.length >= 8 },
            { label: "Uppercase", met: /[A-Z]/.test(newPassword) },
            { label: "Lowercase", met: /[a-z]/.test(newPassword) },
            { label: "Number", met: /\d/.test(newPassword) },
            { label: "Special char", met: /[^A-Za-z0-9\s]/.test(newPassword) },
        ],
        [newPassword]
    );

    const handleRequestReset = async (e: React.FormEvent) => {
        e.preventDefault();
        setRequestError(null);
        setSentMessage(null);
        setSending(true);
        try {
            const res = await requestPortalPasswordReset(email, school.subdomain);
            setSentMessage(
                res?.message ||
                    "If an eligible account with that email exists, a 1-hour reset link has been sent."
            );
        } catch (err: any) {
            setRequestError(
                err?.message || "Unable to send password reset link right now."
            );
        } finally {
            setSending(false);
        }
    };

    const handleCompleteReset = async (e: React.FormEvent) => {
        e.preventDefault();
        setResetError(null);
        if (newPassword !== confirmPassword) {
            setResetError("Passwords do not match.");
            return;
        }
        if (passwordChecks.some((c) => !c.met)) {
            setResetError(
                "Password must be at least 8 characters with uppercase, lowercase, a number, and a special character."
            );
            return;
        }
        setResetting(true);
        try {
            const res = await completePortalPasswordReset(tokenInput, newPassword);
            setResetSuccessMsg(
                res?.message || "Your password has been updated successfully."
            );
            setTimeout(() => {
                onResetCompleted(res?.email || email || undefined);
            }, 900);
        } catch (err: any) {
            setResetError(err?.message || "Invalid or expired reset link/token.");
        } finally {
            setResetting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
            <div
                className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xl overflow-hidden"
                style={{
                    borderTopWidth: "4px",
                    borderTopColor: school.themePrimary || "#1e3a5f",
                }}
            >
                <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/70">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-cyan-300 shrink-0">
                            <KeyRound className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-sm font-bold truncate">
                                {mode === "request" ? "Forgot Password" : "Set New Password"}
                            </h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                {school.schoolName} • {school.subdomain}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800"
                        aria-label="Close"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="p-6 space-y-4">
                    {mode === "request" ? (
                        sentMessage ? (
                            <div className="space-y-4">
                                <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 flex items-start gap-3">
                                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                    <div className="space-y-1">
                                        <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                                            Reset Link Dispatched
                                        </p>
                                        <p className="text-xs text-emerald-800 dark:text-emerald-300 leading-relaxed">
                                            {sentMessage}
                                        </p>
                                    </div>
                                </div>

                                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                                    You can click the link in your email to reset in your browser, or copy the link/token from your email and finish resetting right here in UniPort.
                                </p>

                                <div className="space-y-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => setMode("complete")}
                                        className="w-full py-2.5 rounded-xl font-semibold text-xs text-white transition"
                                        style={{
                                            backgroundColor: school.themePrimary || "#1e3a5f",
                                        }}
                                    >
                                        Paste Reset Link / Token to Reset In-App →
                                    </button>
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                    >
                                        Back to Sign In
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <form onSubmit={handleRequestReset} className="space-y-4">
                                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                    Directors, Administrators, Teachers &amp; Parents receive a 1-hour password reset email. Students should request a PIN/password reset from their School Administrator.
                                </div>

                                <label className="block space-y-1.5">
                                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                        Registered Account Email
                                    </span>
                                    <div className="relative">
                                        <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="email"
                                            required
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="name@school.com"
                                            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:border-indigo-500 dark:focus:border-cyan-400 focus:outline-none"
                                        />
                                    </div>
                                </label>

                                {requestError && (
                                    <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2">
                                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                        <span>{requestError}</span>
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    disabled={sending}
                                    className="w-full py-2.5 rounded-xl font-semibold text-sm text-white inline-flex items-center justify-center gap-2 transition hover:opacity-95 disabled:opacity-60"
                                    style={{
                                        backgroundColor: school.themePrimary || "#1e3a5f",
                                    }}
                                >
                                    {sending ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        "Send Reset Link"
                                    )}
                                </button>

                                <div className="flex items-center justify-between pt-1 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setResetError(null);
                                            setMode("complete");
                                        }}
                                        className="font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                                    >
                                        Already have a reset link or token?
                                    </button>
                                    <button
                                        type="button"
                                        onClick={onClose}
                                        className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        )
                    ) : resetSuccessMsg ? (
                        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-5 text-center space-y-2">
                            <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400 mx-auto" />
                            <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                                Password Updated
                            </p>
                            <p className="text-xs text-emerald-800 dark:text-emerald-300">
                                {resetSuccessMsg}
                            </p>
                        </div>
                    ) : (
                        <form onSubmit={handleCompleteReset} className="space-y-4">
                            <button
                                type="button"
                                onClick={() => setMode("request")}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-cyan-300"
                            >
                                <ArrowLeft className="w-3.5 h-3.5" />
                                Back to email request
                            </button>

                            <label className="block space-y-1">
                                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    Reset Link or Token from Email
                                </span>
                                <input
                                    required
                                    value={tokenInput}
                                    onChange={(e) => setTokenInput(e.target.value)}
                                    placeholder="Paste full reset URL or hex token"
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:border-indigo-500 dark:focus:border-cyan-400 focus:outline-none"
                                />
                            </label>

                            <label className="block space-y-1">
                                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    New Password
                                </span>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        required
                                        type={showPassword ? "text" : "password"}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        placeholder="Enter new strong password"
                                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:border-indigo-500 dark:focus:border-cyan-400 focus:outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((v) => !v)}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                    >
                                        {showPassword ? (
                                            <EyeOff className="w-4 h-4" />
                                        ) : (
                                            <Eye className="w-4 h-4" />
                                        )}
                                    </button>
                                </div>
                            </label>

                            <div className="flex flex-wrap gap-1.5">
                                {passwordChecks.map((rule) => (
                                    <span
                                        key={rule.label}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                                            rule.met
                                                ? "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                                : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                                        }`}
                                    >
                                        {rule.met && <Check className="w-3 h-3" />}
                                        {rule.label}
                                    </span>
                                ))}
                            </div>

                            <label className="block space-y-1">
                                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    Confirm New Password
                                </span>
                                <input
                                    required
                                    type={showPassword ? "text" : "password"}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Repeat new password"
                                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:border-indigo-500 dark:focus:border-cyan-400 focus:outline-none"
                                />
                            </label>

                            {resetError && (
                                <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                    <span>{resetError}</span>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={resetting}
                                className="w-full py-2.5 rounded-xl font-semibold text-sm text-white inline-flex items-center justify-center gap-2 transition hover:opacity-95 disabled:opacity-60"
                                style={{
                                    backgroundColor: school.themePrimary || "#1e3a5f",
                                }}
                            >
                                {resetting ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    "Update Password"
                                )}
                            </button>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
}

