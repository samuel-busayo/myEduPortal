import { useEffect, useState } from "react";
import {
    ArrowLeft,
    Building2,
    Eye,
    EyeOff,
    Loader2,
    Lock,
    LogIn,
    Trash2,
    User,
    UserPlus,
} from "lucide-react";
import {
    getRememberedCredentials,
    loginUnifiedPortal,
    type PortalSessionState,
    type SavedPortalAccount,
    type SchoolConfig,
} from "../lib/auth";
import { resolvePortalAssetUrl } from "../lib/config";
import {
    applySchoolThemeCssVars,
    DEFAULT_SCHOOL_PRIMARY,
} from "../lib/themeColors";
import { ForgotPasswordModal } from "./onboarding/ForgotPasswordModal";
import { ThemeModeSelector } from "./ThemeModeSelector";

interface LoginProps {
    school: SchoolConfig;
    savedAccounts: SavedPortalAccount[];
    initialIdentifier?: string;
    onSuccess: (session: PortalSessionState) => void;
    onChangeSchool: () => void;
    onOpenParentRegister: () => void;
    onRemoveSavedAccount: (userId: string) => Promise<void>;
}

export function Login({
    school,
    savedAccounts,
    initialIdentifier,
    onSuccess,
    onChangeSchool,
    onOpenParentRegister,
    onRemoveSavedAccount,
}: LoginProps) {
    const [identifier, setIdentifier] = useState(initialIdentifier || "");
    const [password, setPassword] = useState("");
    const [campusId, setCampusId] = useState(
        school.campuses?.[0]?.id || school.schoolId || ""
    );
    const [rememberMe, setRememberMe] = useState(true);
    const [showPassword, setShowPassword] = useState(false);
    const [useNewAccountForm, setUseNewAccountForm] = useState(
        Boolean(initialIdentifier) || savedAccounts.length === 0
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [showForgotModal, setShowForgotModal] = useState(false);

    useEffect(() => {
        const selectedCampus = school.campuses?.find((c) => c.id === campusId);
        applySchoolThemeCssVars(
            selectedCampus?.themePrimary || school.themePrimary,
            selectedCampus?.themeSecondary || school.themeSecondary
        );
    }, [campusId, school]);

    useEffect(() => {
        if (initialIdentifier) {
            setIdentifier(initialIdentifier);
            setUseNewAccountForm(true);
            return;
        }
        void getRememberedCredentials(school.subdomain).then((creds) => {
            if (creds) {
                setIdentifier(creds.identifier);
                if (creds.password) setPassword(creds.password);
            }
        });
    }, [initialIdentifier, school.subdomain]);

    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            const session = await loginUnifiedPortal({
                subdomain: school.subdomain,
                identifier,
                password,
                campusId: school.isMultiCampus ? campusId || undefined : undefined,
                rememberMe,
            });
            onSuccess(session);
        } catch (err: any) {
            setError(err?.message || "Invalid login credentials");
        } finally {
            setLoading(false);
        }
    };

    const handleSavedAccountClick = async (acc: SavedPortalAccount) => {
        setError(null);
        if (acc.rememberedPassword) {
            setLoading(true);
            try {
                const session = await loginUnifiedPortal({
                    subdomain: acc.subdomain,
                    identifier: acc.identifier,
                    password: acc.rememberedPassword,
                    campusId: acc.lastSession?.activeCampusId || undefined,
                    rememberMe: true,
                });
                onSuccess(session);
                return;
            } catch (err: any) {
                if (acc.lastSession && !navigator.onLine) {
                    onSuccess(acc.lastSession);
                    return;
                }
                setError(err?.message || "Saved credentials changed — please re-enter password.");
            } finally {
                setLoading(false);
            }
        }
        // Offline cached session fallback if saved without password
        if (acc.lastSession && !navigator.onLine) {
            onSuccess(acc.lastSession);
            return;
        }
        setIdentifier(acc.identifier);
        setPassword("");
        setUseNewAccountForm(true);
    };

    const activePrimaryColor =
        school.campuses?.find((c) => c.id === campusId)?.themePrimary ||
        school.themePrimary ||
        DEFAULT_SCHOOL_PRIMARY;

    const logoSrc =
        school.cachedLogoDataUrl || resolvePortalAssetUrl(school.logoUrl) || "/schmgt_logo.png";

    return (
        <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white flex items-center justify-center p-4 sm:p-6 transition-colors">
            <div
                className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
                style={{
                    borderTopWidth: "4px",
                    borderTopColor: activePrimaryColor,
                }}
            >
                <div className="p-6 text-center space-y-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between gap-2">
                        <button
                            type="button"
                            onClick={onChangeSchool}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-cyan-300"
                        >
                            <ArrowLeft className="w-3.5 h-3.5" />
                            Switch School
                        </button>
                        <div className="flex items-center gap-2">
                            <ThemeModeSelector compact />
                            <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-primary-accent">
                                {school.subdomain}
                            </span>
                        </div>
                    </div>

                    <img
                        src={logoSrc}
                        alt={school.schoolName}
                        className="w-16 h-16 mx-auto rounded-2xl bg-white p-1.5 object-contain shadow-sm border border-slate-200 dark:border-slate-700"
                        onError={(e) => {
                            (e.currentTarget as HTMLImageElement).src = "/schmgt_logo.png";
                        }}
                    />

                    <div>
                        <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                            {school.schoolName}
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                            Director • Admin • Teacher • Parent • Student
                        </p>
                    </div>
                </div>

                <div className="p-6 space-y-5">
                    {savedAccounts.length > 0 && !useNewAccountForm && (
                        <div className="space-y-3">
                            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Saved Profiles
                            </p>
                            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                                {savedAccounts.map((acc) => (
                                    <div
                                        key={acc.userId}
                                        className="flex items-center gap-2 rounded-2xl bg-slate-50 dark:bg-slate-950/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 p-2.5 transition"
                                    >
                                        <button
                                            type="button"
                                            disabled={loading}
                                            onClick={() => handleSavedAccountClick(acc)}
                                            className="flex items-center gap-3 flex-1 min-w-0 text-left"
                                        >
                                            <div
                                                className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold text-white shrink-0"
                                                style={{
                                                    backgroundColor:
                                                        acc.themePrimary || school.themePrimary,
                                                }}
                                            >
                                                {acc.name.slice(0, 2).toUpperCase()}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                                    {acc.name}
                                                </p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                    {acc.roleLabel} • {acc.subdomain}
                                                </p>
                                            </div>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => void onRemoveSavedAccount(acc.userId)}
                                            className="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                                            title="Remove saved profile"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>

                            <button
                                type="button"
                                onClick={() => setUseNewAccountForm(true)}
                                className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2"
                            >
                                <UserPlus className="w-4 h-4" />
                                Sign in with another account
                            </button>
                        </div>
                    )}

                    {useNewAccountForm && (
                        <form onSubmit={handleFormSubmit} className="space-y-4">
                            {school.isMultiCampus && school.campuses && school.campuses.length > 0 && (
                                <label className="space-y-1 block">
                                    <span className="text-xs text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                        <Building2 className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300" />
                                        Campus Selection (ignored for Director logins)
                                    </span>
                                    <select
                                        value={campusId}
                                        onChange={(e) => setCampusId(e.target.value)}
                                        className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"
                                    >
                                        {school.campuses.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.campusName || c.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            )}

                            <label className="space-y-1 block">
                                <span className="text-xs text-slate-700 dark:text-slate-300">
                                    Email or Student Admission Number
                                </span>
                                <div className="relative">
                                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        required
                                        value={identifier}
                                        onChange={(e) => setIdentifier(e.target.value)}
                                        placeholder="email@school.com or STD/26/0001"
                                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:border-primary dark:focus:border-primary-accent focus:outline-none"
                                    />
                                </div>
                            </label>

                            <label className="space-y-1 block">
                                <span className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300">
                                    <span>Password / PIN</span>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setError(null);
                                            setNotice(null);
                                            setShowForgotModal(true);
                                        }}
                                        className="font-semibold text-primary dark:text-primary-accent hover:underline"
                                    >
                                        Forgot password?
                                    </button>
                                </span>
                                <div className="relative">
                                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                    <input
                                        required
                                        type={showPassword ? "text" : "password"}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Enter password"
                                        className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:border-primary dark:focus:border-primary-accent focus:outline-none"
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

                            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                    className="rounded border-slate-300 dark:border-slate-700"
                                />
                                Remember account for quick switching &amp; offline entry
                            </label>

                            {notice && (
                                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
                                    {notice}
                                </div>
                            )}

                            {error && (
                                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200">
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full py-3 rounded-xl font-semibold text-sm text-white inline-flex items-center justify-center gap-2 shadow-md transition hover:opacity-95"
                                style={{ backgroundColor: activePrimaryColor }}
                            >
                                {loading ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <>
                                        <LogIn className="w-4 h-4" />
                                        Sign In to SchMgt UniPort
                                    </>
                                )}
                            </button>

                            {savedAccounts.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => setUseNewAccountForm(false)}
                                    className="w-full text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-1"
                                >
                                    ← View saved profiles ({savedAccounts.length})
                                </button>
                            )}
                        </form>
                    )}

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <button
                            type="button"
                            onClick={onOpenParentRegister}
                            className="text-emerald-700 dark:text-emerald-300 hover:underline font-semibold"
                        >
                            New Parent? Link child →
                        </button>
                        {!useNewAccountForm && (
                            <button
                                type="button"
                                onClick={() => {
                                    setError(null);
                                    setNotice(null);
                                    setShowForgotModal(true);
                                }}
                                className="text-primary dark:text-primary-accent hover:underline font-semibold"
                            >
                                Forgot password?
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {showForgotModal && (
                <ForgotPasswordModal
                    school={school}
                    initialEmail={identifier}
                    onClose={() => setShowForgotModal(false)}
                    onResetCompleted={(resetEmail) => {
                        setShowForgotModal(false);
                        if (resetEmail) setIdentifier(resetEmail);
                        setPassword("");
                        setUseNewAccountForm(true);
                        setError(null);
                        setNotice("Password updated! Sign in with your new password.");
                    }}
                />
            )}
        </div>
    );
}

