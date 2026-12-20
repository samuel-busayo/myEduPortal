import { useEffect, useState } from "react";
import {
    ArrowLeft,
    Building2,
    Eye,
    EyeOff,
    Loader2,
    Lock,
    LogIn,
    Sparkles,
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
import { applySchoolThemeCssVars } from "../lib/themeColors";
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
    const hasMultiCampus = Boolean(
        school.isMultiCampus && school.campuses && school.campuses.length > 0
    );

    const [identifier, setIdentifier] = useState(initialIdentifier || "");
    const [password, setPassword] = useState("");
    // Multi-campus defaults to "" ("School Director" / auto-inferred campus by email)
    // so Directors can log in immediately just like Web /login.
    const [campusId, setCampusId] = useState(
        hasMultiCampus ? "" : school.schoolId || school.campuses?.[0]?.id || ""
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
    const [requires2FA, setRequires2FA] = useState(false);
    const [totpCode, setTotpCode] = useState("");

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
                campusId: hasMultiCampus ? campusId || undefined : undefined,
                rememberMe,
                totpCode: requires2FA ? totpCode : undefined,
            });
            onSuccess(session);
        } catch (err: any) {
            if (err?.code === "TWO_FACTOR_REQUIRED" || err?.data?.code === "TWO_FACTOR_REQUIRED") {
                setRequires2FA(true);
                setError(null);
                setNotice(
                    err?.message ||
                        "Two-factor authentication is enabled. Enter your 6-digit authenticator or backup code."
                );
            } else {
                setError(err?.message || "Invalid login credentials");
            }
        } finally {
            setLoading(false);
        }
    };

    const handleSavedAccountClick = async (acc: SavedPortalAccount) => {
        setError(null);
        const savedCampusId =
            acc.role === "DIRECTOR"
                ? undefined
                : acc.lastSession?.activeCampusId || undefined;
        if (acc.rememberedPassword) {
            setLoading(true);
            try {
                const session = await loginUnifiedPortal({
                    subdomain: acc.subdomain,
                    identifier: acc.identifier,
                    password: acc.rememberedPassword,
                    campusId: savedCampusId,
                    rememberMe: true,
                });
                onSuccess(session);
                return;
            } catch (err: any) {
                if (acc.lastSession && !navigator.onLine) {
                    onSuccess(acc.lastSession);
                    return;
                }
                if (err?.code === "TWO_FACTOR_REQUIRED" || err?.data?.code === "TWO_FACTOR_REQUIRED") {
                    setIdentifier(acc.identifier);
                    setPassword(acc.rememberedPassword);
                    if (acc.role === "DIRECTOR" && hasMultiCampus) {
                        setCampusId("");
                    } else if (savedCampusId) {
                        setCampusId(savedCampusId);
                    }
                    setRequires2FA(true);
                    setUseNewAccountForm(true);
                    setNotice(
                        "Enter the 6-digit authenticator or backup code to sign in to this account."
                    );
                    return;
                }
                setError(
                    err?.message || "Saved credentials changed — please re-enter password."
                );
            } finally {
                setLoading(false);
            }
        }
        if (acc.lastSession && !navigator.onLine) {
            onSuccess(acc.lastSession);
            return;
        }
        setIdentifier(acc.identifier);
        setPassword("");
        if (acc.role === "DIRECTOR" && hasMultiCampus) {
            setCampusId("");
        } else if (savedCampusId) {
            setCampusId(savedCampusId);
        }
        setUseNewAccountForm(true);
    };

    const logoSrc =
        school.cachedLogoDataUrl ||
        resolvePortalAssetUrl(school.logoUrl) ||
        "/schmgt_logo.png";

    return (
        <div className="min-h-screen lg:h-screen w-full bg-white dark:bg-[#030712] text-slate-900 dark:text-slate-100 flex overflow-x-hidden lg:overflow-hidden transition-colors">
            {/* Left Side: Portal Sign-In Column mirroring Web /login */}
            <div className="flex w-full min-h-screen lg:min-h-0 flex-col justify-between px-5 sm:px-10 py-5 lg:py-6 lg:flex-none lg:w-[460px] xl:w-[500px] lg:px-12 xl:px-16 bg-white dark:bg-[#060b1d] z-20 relative shadow-2xl lg:shadow-[20px_0_60px_-15px_rgba(0,0,0,0.06)] dark:border-r dark:border-slate-800 overflow-y-auto">
                {/* Top Strip: Switch School + Subdomain + Theme Switcher */}
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800/80 shrink-0">
                    <button
                        type="button"
                        onClick={onChangeSchool}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-sky-300 transition-colors"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Switch School
                    </button>
                    <div className="flex items-center gap-2">
                        <ThemeModeSelector compact />
                        <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-sky-300">
                            {school.subdomain}
                        </span>
                    </div>
                </div>

                {/* Centered Identity & Form Block */}
                <div className="mx-auto w-full max-w-sm flex-1 flex flex-col justify-center py-5">
                    <div className="flex flex-col items-center text-center">
                        <div className="transition-transform duration-300 hover:scale-105">
                            <img
                                src={logoSrc}
                                alt={school.schoolName}
                                className="w-16 h-16 sm:w-20 sm:h-20 mx-auto rounded-2xl bg-white p-1.5 object-contain shadow-sm border border-slate-200 dark:border-slate-700"
                                onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src = "/schmgt_logo.png";
                                }}
                            />
                        </div>

                        <div className="mt-5">
                            <h1 className="text-[19px] sm:text-[22px] font-bold text-primary dark:text-sky-300 tracking-tight leading-tight">
                                Welcome to {school.schoolName}
                            </h1>
                            <p className="mt-1 text-[11px] sm:text-[12px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                                {hasMultiCampus
                                    ? "Institutional Gateway — sign in to your campus or directorate."
                                    : "Everything you need for school, just a sign-in away."}
                            </p>
                        </div>
                    </div>

                    <div className="mt-6 w-full text-left space-y-5">
                        {savedAccounts.length > 0 && !useNewAccountForm && (
                            <div className="space-y-3">
                                <p className="text-[11px] font-bold uppercase tracking-widest text-primary dark:text-sky-300">
                                    Saved Profiles
                                </p>
                                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                                    {savedAccounts.map((acc) => (
                                        <div
                                            key={acc.userId}
                                            className="flex items-center gap-2 rounded-2xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800/90 border border-slate-200 dark:border-slate-800 p-2.5 transition"
                                        >
                                            <button
                                                type="button"
                                                disabled={loading}
                                                onClick={() => void handleSavedAccountClick(acc)}
                                                className="flex items-center gap-3 flex-1 min-w-0 text-left"
                                            >
                                                <div className="w-10 h-10 rounded-xl bg-primary text-primary-foreground dark:bg-indigo-600 dark:text-white flex items-center justify-center text-xs font-bold shrink-0">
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
                                    className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 transition"
                                >
                                    <UserPlus className="w-4 h-4" />
                                    Sign in with another account
                                </button>
                            </div>
                        )}

                        {useNewAccountForm && (
                            <form onSubmit={handleFormSubmit} className="space-y-4">
                                {hasMultiCampus && (
                                    <div className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <label
                                                htmlFor="uniport-campus-select"
                                                className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary dark:text-sky-300 flex items-center gap-1.5"
                                            >
                                                <Building2 className="w-3.5 h-3.5" />
                                                Select Campus
                                            </label>
                                            <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                                                Directors may skip
                                            </span>
                                        </div>
                                        <select
                                            id="uniport-campus-select"
                                            value={campusId}
                                            onChange={(e) => setCampusId(e.target.value)}
                                            disabled={loading}
                                            className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-950 focus:border-primary dark:focus:border-sky-400 focus:outline-none cursor-pointer transition"
                                        >
                                            <option value="">School Director</option>
                                            {school.campuses?.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    {c.campusName || c.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                <label className="space-y-1.5 block">
                                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary dark:text-sky-300 block">
                                        Email or Admission Number
                                    </span>
                                    <div className="relative">
                                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            required
                                            value={identifier}
                                            onChange={(e) => setIdentifier(e.target.value)}
                                            placeholder="name@school.com or STD/26/0001"
                                            disabled={loading}
                                            className="w-full h-11 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-950 focus:border-primary dark:focus:border-sky-400 focus:outline-none transition"
                                        />
                                    </div>
                                </label>

                                <label className="space-y-1.5 block">
                                    <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary dark:text-sky-300 block">
                                        Password
                                    </span>
                                    <div className="relative">
                                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            required
                                            type={showPassword ? "text" : "password"}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Enter password"
                                            disabled={loading}
                                            className="w-full h-11 pl-10 pr-10 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-950 focus:border-primary dark:focus:border-sky-400 focus:outline-none transition"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((v) => !v)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                        >
                                            {showPassword ? (
                                                <EyeOff className="w-4 h-4" />
                                            ) : (
                                                <Eye className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>
                                </label>

                                <div className="flex items-center justify-between gap-2 pt-0.5">
                                    <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                                        <input
                                            type="checkbox"
                                            checked={rememberMe}
                                            onChange={(e) => setRememberMe(e.target.checked)}
                                            disabled={loading}
                                            className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-700 text-primary dark:text-sky-400 cursor-pointer accent-primary"
                                        />
                                        <span>Remember me</span>
                                    </label>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setError(null);
                                            setNotice(null);
                                            setShowForgotModal(true);
                                        }}
                                        className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary dark:text-sky-300 hover:underline transition-colors"
                                    >
                                        Forgot Password?
                                    </button>
                                </div>

                                {requires2FA && (
                                    <label className="space-y-1.5 block">
                                        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-primary dark:text-sky-300 block">
                                            Authenticator / Backup Code
                                        </span>
                                        <input
                                            required
                                            value={totpCode}
                                            onChange={(e) => setTotpCode(e.target.value)}
                                            placeholder="123456 or A1B2C-D3E4F"
                                            autoFocus
                                            disabled={loading}
                                            className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-primary/40 dark:border-sky-500/50 text-sm font-mono font-bold tracking-widest text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-950 focus:outline-none"
                                        />
                                    </label>
                                )}

                                {notice && (
                                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-200">
                                        {notice}
                                    </div>
                                )}

                                {error && (
                                    <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-200 flex items-center gap-2">
                                        <span className="h-1.5 w-1.5 rounded-full bg-rose-600 dark:bg-rose-400 animate-pulse shrink-0" />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full h-11 rounded-xl font-bold uppercase tracking-widest text-xs bg-primary hover:bg-primary/90 text-primary-foreground inline-flex items-center justify-center gap-2 shadow-lg transition active:scale-[0.98] disabled:opacity-60"
                                >
                                    {loading ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                    ) : (
                                        <>
                                            <LogIn className="w-4 h-4" />
                                            Sign In
                                        </>
                                    )}
                                </button>

                                {savedAccounts.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setUseNewAccountForm(false)}
                                        className="w-full text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-1"
                                    >
                                        ← View saved profiles ({savedAccounts.length})
                                    </button>
                                )}
                            </form>
                        )}
                    </div>
                </div>

                {/* Bottom Actions & Brand Engine Strip mirroring Web /login */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 shrink-0">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <button
                            type="button"
                            onClick={onOpenParentRegister}
                            className="text-emerald-700 dark:text-emerald-400 hover:underline font-semibold"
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
                                className="text-primary dark:text-sky-300 hover:underline font-semibold"
                            >
                                Forgot password?
                            </button>
                        )}
                    </div>
                    <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-[0.2em] flex items-center justify-center gap-2 uppercase">
                        <span className="h-px w-6 sm:w-8 bg-slate-200 dark:bg-slate-800" />
                        Powered by SchMgtPortal Engine • UniPort
                    </p>
                </div>
            </div>

            {/* Right Side: Full-Bleed Campus Hero Image on Desktop (mirrors Web /login) */}
            <div className="relative hidden w-0 flex-1 lg:block bg-slate-900 overflow-hidden">
                <img
                    src="/portalLogin_image.webp"
                    alt="Students walking on campus"
                    className="absolute inset-0 w-full h-full object-cover"
                    onError={(e) => {
                        const img = e.currentTarget as HTMLImageElement;
                        if (!img.dataset.fallbackTried) {
                            img.dataset.fallbackTried = "1";
                            img.src = "/portalLogin_image.png";
                        }
                    }}
                />
                {/* School branding tint in Light Mode; clean obsidian slate tint in Dark Mode */}
                <div className="absolute inset-0 bg-primary/60 mix-blend-multiply dark:bg-[#030712]/75 dark:mix-blend-normal transition-colors" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-900/45 to-transparent" />

                <div className="absolute bottom-14 left-12 right-12 xl:bottom-16 xl:left-16 xl:right-16 text-white z-10 space-y-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-bold uppercase tracking-widest text-sky-200">
                        <Sparkles className="w-3.5 h-3.5 text-sky-300" />
                        SchMgt UniPort • Desktop &amp; Offline Sync
                    </div>
                    <h2 className="text-4xl xl:text-5xl font-extrabold leading-tight tracking-tight">
                        The Future of <br />Education, Delivered
                    </h2>
                    <p className="text-lg xl:text-xl text-slate-200 max-w-lg leading-relaxed">
                        Join a new era of digital-first schools using our intelligent engine to automate administration and amplify learning outcomes.
                    </p>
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
