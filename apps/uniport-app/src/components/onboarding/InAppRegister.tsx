import { useEffect, useMemo, useState } from "react";
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Building2,
    Check,
    CheckCircle2,
    Copy,
    ExternalLink,
    Eye,
    EyeOff,
    Globe,
    Layers,
    Loader2,
    Lock,
    Mail,
    ScrollText,
    ShieldCheck,
    UserCheck,
    X,
} from "lucide-react";
import {
    fetchSchoolMetadata,
    normalizeSubdomainInput,
    type SchoolConfig,
} from "../../lib/auth";
import { ENDPOINTS } from "../../lib/config";
import {
    openUrlInAppBrowser,
    openUrlInExternalBrowser,
} from "../../lib/inAppBrowser";
import { portalFetch } from "../../lib/portalApi";
import { ThemeModeSelector } from "../ThemeModeSelector";

interface InAppRegisterProps {
    onBack: () => void;
    onProvisioned: (school: SchoolConfig, prefillEmail: string) => void;
}

interface ProvisionedResult {
    schoolName: string;
    subdomain: string;
    portalUrl: string;
    adminEmail: string;
    campusType: "SINGLE" | "MULTI";
    approvalDeadlineAt?: string | null;
}

export function InAppRegister({ onBack, onProvisioned }: InAppRegisterProps) {
    const [campusType, setCampusType] = useState<"SINGLE" | "MULTI">("SINGLE");
    const [schoolName, setSchoolName] = useState("");
    const [subdomain, setSubdomain] = useState("");
    const [schoolEmail, setSchoolEmail] = useState("");
    const [adminName, setAdminName] = useState("");
    const [adminRole, setAdminRole] = useState("Principal / Administrator");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [acceptedTerms, setAcceptedTerms] = useState(true);
    const [showTermsModal, setShowTermsModal] = useState(false);

    const [otpStage, setOtpStage] = useState(false);
    const [otpCode, setOtpCode] = useState("");
    const [sendingOtp, setSendingOtp] = useState(false);
    const [otpMessage, setOtpMessage] = useState<string | null>(null);

    const [subStatus, setSubStatus] = useState<{
        checking: boolean;
        available?: boolean;
        reason?: string | null;
    }>({ checking: false });
    const [submitting, setSubmitting] = useState(false);
    const [continuing, setContinuing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successData, setSuccessData] = useState<ProvisionedResult | null>(null);
    const [copiedUrl, setCopiedUrl] = useState(false);

    const cleanSubPreview = useMemo(
        () => normalizeSubdomainInput(subdomain),
        [subdomain]
    );

    const passwordChecks = useMemo(
        () => [
            { label: "8+ chars", met: password.length >= 8 },
            { label: "Uppercase", met: /[A-Z]/.test(password) },
            { label: "Lowercase", met: /[a-z]/.test(password) },
            { label: "Number", met: /\d/.test(password) },
            { label: "Symbol (@$!%*?&)", met: /[@$!%*?&]/.test(password) },
        ],
        [password]
    );

    useEffect(() => {
        if (!cleanSubPreview || cleanSubPreview.length < 3) {
            setSubStatus({ checking: false });
            return;
        }
        let cancelled = false;
        setSubStatus({ checking: true });
        const timer = setTimeout(async () => {
            try {
                const res = await portalFetch<any>(
                    ENDPOINTS.CHECK_SUBDOMAIN(cleanSubPreview)
                );
                if (!cancelled) {
                    setSubStatus({
                        checking: false,
                        available: Boolean(res?.available),
                        reason: res?.reason || null,
                    });
                }
            } catch {
                if (!cancelled) setSubStatus({ checking: false });
            }
        }, 400);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [cleanSubPreview]);

    const handleCampusTypeChange = (type: "SINGLE" | "MULTI") => {
        setCampusType(type);
        setAdminRole(
            type === "MULTI" ? "School Director" : "Principal / Administrator"
        );
    };

    const requestVerificationCode = async () => {
        setError(null);
        setOtpMessage(null);
        const cleanSub = normalizeSubdomainInput(subdomain);
        if (!schoolName.trim() || !cleanSub || !schoolEmail.trim() || !adminName.trim() || !email.trim() || !password) {
            setError("Please fill in all required institution and administrator fields.");
            return;
        }
        if (!acceptedTerms) {
            setError("Please review and accept the Terms & Conditions to continue.");
            return;
        }
        if (passwordChecks.some((r) => !r.met)) {
            setError("Please choose a stronger password meeting all 5 requirements above.");
            return;
        }
        setSendingOtp(true);
        try {
            await portalFetch(ENDPOINTS.REGISTER_SEND_CODE(), {
                method: "POST",
                body: JSON.stringify({
                    schoolName: schoolName.trim(),
                    subdomain: cleanSub,
                    schoolEmail: schoolEmail.trim().toLowerCase(),
                    email: email.trim().toLowerCase(),
                }),
            });
            setOtpStage(true);
            setOtpMessage(`6-digit confirmation code sent to ${schoolEmail.trim().toLowerCase()} (expires in 10 minutes).`);
        } catch (err: any) {
            setError(err?.message || "Failed to send confirmation code.");
        } finally {
            setSendingOtp(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!otpStage) {
            await requestVerificationCode();
            return;
        }
        setError(null);
        const cleanCode = otpCode.replace(/\D/g, "").slice(0, 6);
        if (cleanCode.length !== 6) {
            setError("Please enter the 6-digit verification code sent to your school email.");
            return;
        }
        setSubmitting(true);
        try {
            const cleanSub = normalizeSubdomainInput(subdomain);
            const cleanEmail = email.trim().toLowerCase();
            const res = await portalFetch<{
                portalUrl?: string;
                adminEmail?: string;
                campusType?: "SINGLE" | "MULTI";
                approvalDeadlineAt?: string | null;
            }>(ENDPOINTS.REGISTER(), {
                method: "POST",
                body: JSON.stringify({
                    campusType,
                    schoolName: schoolName.trim(),
                    subdomain: cleanSub,
                    schoolEmail: schoolEmail.trim().toLowerCase(),
                    adminName: adminName.trim(),
                    adminRole:
                        campusType === "MULTI"
                            ? "School Director"
                            : adminRole.trim() || "Admin",
                    email: cleanEmail,
                    password,
                    verificationCode: cleanCode,
                    termsAccepted: true,
                    dpaAccepted: true,
                    dpaVersion: "2026-12-20-v1",
                }),
            });

            setSuccessData({
                schoolName: schoolName.trim(),
                subdomain: cleanSub,
                portalUrl:
                    res?.portalUrl || `https://${cleanSub}.schmgtportal.com/login`,
                adminEmail: res?.adminEmail || cleanEmail,
                campusType: res?.campusType || campusType,
                approvalDeadlineAt: res?.approvalDeadlineAt || null,
            });
        } catch (err: any) {
            setError(err?.message || "Failed to provision institutional portal");
        } finally {
            setSubmitting(false);
        }
    };

    const handleCopyPortalUrl = async () => {
        if (!successData?.portalUrl) return;
        try {
            await navigator.clipboard.writeText(successData.portalUrl);
            setCopiedUrl(true);
            setTimeout(() => setCopiedUrl(false), 2500);
        } catch {
            // Clipboard fallback ignored
        }
    };

    const handleContinueInApp = async () => {
        if (!successData) return;
        setContinuing(true);
        try {
            const fetched = await fetchSchoolMetadata(successData.subdomain).catch(
                () => null
            );
            const fallbackConfig: SchoolConfig = fetched || {
                schoolId: "",
                schoolName: successData.schoolName,
                subdomain: successData.subdomain,
                themePrimary: "#1e293b",
                themeSecondary: "#c8a84b",
                logoUrl: null,
            };
            onProvisioned(fallbackConfig, successData.adminEmail);
        } finally {
            setContinuing(false);
        }
    };

    return (
        <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white overflow-y-auto flex flex-col font-sans transition-colors">
            {/* Sticky Clean Navigation Bar (flat colors, zero gradients) */}
            <header className="sticky top-0 z-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3 safe-area-pt">
                <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
                    {!successData ? (
                        <button
                            type="button"
                            onClick={onBack}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-cyan-400 transition"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Back
                        </button>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-4 w-4" /> Portal Provisioned
                        </span>
                    )}

                    <div className="flex items-center gap-2.5">
                        <ThemeModeSelector compact />
                        <div className="flex items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-800">
                            <img
                                src="/schmgt_logo.png"
                                alt="SchMgt UniPort"
                                className="h-7 w-7 rounded-lg bg-black border border-slate-200 dark:border-cyan-500/40 p-0.5 object-contain"
                            />
                            <span className="text-xs font-extrabold tracking-tight text-slate-900 dark:text-white hidden sm:inline">
                                SchMgt UniPort
                            </span>
                        </div>
                    </div>
                </div>
            </header>

            <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-8 py-6 sm:py-8 safe-area-pb">
                {successData ? (
                    /* Post-Provisioning Dedicated Portal Guide */
                    <div className="max-w-lg mx-auto bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm space-y-6 uniport-fade-up">
                        <div className="h-16 w-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-700 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                            <CheckCircle2 className="h-9 w-9" />
                        </div>

                        <div className="text-center space-y-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                {successData.campusType === "MULTI"
                                    ? "Multi-Campus School Group Live"
                                    : "Dedicated School Portal Live"}
                            </span>
                            <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                                {successData.schoolName} Is Ready!
                            </h2>
                            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                                Your institutional portal and dedicated web address are active.
                                Platform verification is pending — our team will approve your school within <strong>72 hours</strong> to activate your 30-day free trial.
                            </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 dark:border-cyan-500/30 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
                            <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wider text-slate-700 dark:text-cyan-300">
                                <span className="flex items-center gap-1.5">
                                    <Globe className="h-3.5 w-3.5" />
                                    Dedicated Web Portal URL
                                </span>
                                <span className="text-emerald-700 dark:text-emerald-400">
                                    Active
                                </span>
                            </div>
                            <div className="flex items-center gap-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2.5">
                                <button
                                    type="button"
                                    onClick={() =>
                                        void openUrlInExternalBrowser(
                                            successData.portalUrl
                                        )
                                    }
                                    className="text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-cyan-300 hover:underline truncate flex-1 text-left flex items-center gap-1.5"
                                >
                                    <span className="truncate">
                                        {successData.portalUrl}
                                    </span>
                                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => void handleCopyPortalUrl()}
                                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 shrink-0"
                                >
                                    {copiedUrl ? (
                                        <>
                                            <Check className="h-3 w-3 text-emerald-600" />{" "}
                                            Copied
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-3 w-3" /> Copy
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>

                        <div className="space-y-2.5">
                            <button
                                type="button"
                                disabled={continuing}
                                onClick={() => void handleContinueInApp()}
                                className="w-full h-12 rounded-xl bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 font-black text-sm hover:opacity-95 transition flex items-center justify-center gap-2 disabled:opacity-60"
                            >
                                {continuing ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Connecting Portal...
                                    </>
                                ) : (
                                    <>
                                        Continue in App (Go to Login)
                                        <ArrowRight className="h-4 w-4" />
                                    </>
                                )}
                            </button>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() =>
                                        void openUrlInExternalBrowser(
                                            successData.portalUrl
                                        )
                                    }
                                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition flex items-center justify-center gap-2"
                                >
                                    <ExternalLink className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-400" />
                                    Open External Browser
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        void openUrlInAppBrowser(
                                            successData.portalUrl,
                                            `${successData.schoolName} Web Portal`
                                        )
                                    }
                                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs transition flex items-center justify-center gap-2"
                                >
                                    <Globe className="h-3.5 w-3.5 text-indigo-600 dark:text-cyan-400" />
                                    Open Built-In Browser
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                    /* Upgraded Architectural Onboarding Form (Flat Solid UI, Zero Gradients) */
                    <form
                        onSubmit={handleSubmit}
                        className="space-y-6 uniport-fade-up"
                    >
                        {/* Title & Guarantee Header Card */}
                        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                            <div className="space-y-1">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-cyan-950/60 border border-indigo-200 dark:border-cyan-500/40 text-indigo-700 dark:text-cyan-300 text-[10px] font-bold uppercase tracking-wider">
                                    <ShieldCheck className="w-3 h-3" />
                                    Instant School Onboarding
                                </span>
                                <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                                    Register Your School Portal
                                </h1>
                                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                                    Provision your dedicated web domain, offline sync database, and CBT Exam Room in 3 quick blocks.
                                </p>
                            </div>
                            <div className="shrink-0 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-4 py-2.5 text-left sm:text-right">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Portal Address
                                </p>
                                <p className="text-xs font-mono font-bold text-slate-900 dark:text-cyan-300">
                                    {(cleanSubPreview || "yourschool")}.schmgtportal.com
                                </p>
                            </div>
                        </div>

                        {error && (
                            <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 p-4 flex items-start gap-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200">
                                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                <span>{error}</span>
                            </div>
                        )}

                        {/* Step 1: Campus Architecture */}
                        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-sm">
                            <div className="flex items-center gap-2.5">
                                <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-black flex items-center justify-center">
                                    1
                                </span>
                                <div>
                                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                        Choose Institution Structure
                                    </h2>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Select whether you operate a single campus or manage multiple branches.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => handleCampusTypeChange("SINGLE")}
                                    className={`relative rounded-2xl border-2 p-4 text-left transition ${
                                        campusType === "SINGLE"
                                            ? "border-slate-900 dark:border-cyan-400 bg-slate-50 dark:bg-slate-950"
                                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
                                            <Building2 className="h-4 w-4 text-indigo-600 dark:text-cyan-400" />
                                            Single-Campus School
                                        </span>
                                        {campusType === "SINGLE" && (
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-cyan-400 shrink-0" />
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                                        Best for one school campus led by a Principal or School Administrator.
                                    </p>
                                    <span className="inline-block mt-2.5 px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                                        Admin Workspace
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => handleCampusTypeChange("MULTI")}
                                    className={`relative rounded-2xl border-2 p-4 text-left transition ${
                                        campusType === "MULTI"
                                            ? "border-slate-900 dark:border-cyan-400 bg-slate-50 dark:bg-slate-950"
                                            : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700"
                                    }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
                                            <Layers className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                                            Multi-Campus Group
                                        </span>
                                        {campusType === "MULTI" && (
                                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-cyan-400 shrink-0" />
                                        )}
                                    </div>
                                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                                        Manage Nursery, Primary, Secondary, or regional campuses under one Director console.
                                    </p>
                                    <span className="inline-block mt-2.5 px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                        Executive Director Console
                                    </span>
                                </button>
                            </div>
                        </section>

                        {/* Step 2: Institution & Subdomain Details */}
                        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-sm">
                            <div className="flex items-center gap-2.5">
                                <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-black flex items-center justify-center">
                                    2
                                </span>
                                <div>
                                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                        School Identity &amp; Portal Subdomain
                                    </h2>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Staff, parents, and students use this code to sign in across web, desktop, and mobile.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                                        {campusType === "MULTI"
                                            ? "School Group / Network Name"
                                            : "Official School Name"}
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={schoolName}
                                        onChange={(e) => setSchoolName(e.target.value)}
                                        placeholder="e.g. Kingsway International College"
                                        className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                                        Official School Email
                                    </label>
                                    <div className="relative">
                                        <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="email"
                                            required
                                            value={schoolEmail}
                                            onChange={(e) => setSchoolEmail(e.target.value)}
                                            placeholder="info@school.edu.ng"
                                            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                                        />
                                    </div>
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                                        Portal Subdomain Code
                                    </label>
                                    <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden focus-within:border-slate-900 dark:focus-within:border-cyan-400 transition">
                                        <Globe className="h-4 w-4 text-slate-400 ml-3.5 shrink-0" />
                                        <input
                                            type="text"
                                            required
                                            value={subdomain}
                                            onChange={(e) =>
                                                setSubdomain(
                                                    e.target.value
                                                        .toLowerCase()
                                                        .replace(/[^a-z0-9-]/g, "")
                                                )
                                            }
                                            placeholder="kingsway"
                                            className="flex-1 h-11 bg-transparent px-3 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none"
                                        />
                                        <span className="px-3.5 text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 h-11 flex items-center border-l border-slate-200 dark:border-slate-700 shrink-0">
                                            .schmgtportal.com
                                        </span>
                                    </div>
                                    {cleanSubPreview.length >= 3 && (
                                        <p
                                            className={`mt-1.5 text-[11px] font-semibold flex items-center gap-1.5 ${
                                                subStatus.checking
                                                    ? "text-slate-500 dark:text-slate-400"
                                                    : subStatus.available
                                                      ? "text-emerald-700 dark:text-emerald-400"
                                                      : "text-rose-600 dark:text-rose-400"
                                            }`}
                                        >
                                            {subStatus.checking ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />{" "}
                                                    Verifying domain availability...
                                                </>
                                            ) : subStatus.available ? (
                                                <>
                                                    <CheckCircle2 className="h-3.5 w-3.5" />{" "}
                                                    {cleanSubPreview}.schmgtportal.com is available
                                                </>
                                            ) : (
                                                subStatus.reason || "Subdomain unavailable"
                                            )}
                                        </p>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* Step 3: Primary Administrator / Director Credentials */}
                        <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-sm">
                            <div className="flex items-center gap-2.5">
                                <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-black flex items-center justify-center">
                                    3
                                </span>
                                <div>
                                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                        {campusType === "MULTI"
                                            ? "Executive Director Account"
                                            : "Primary Administrator Account"}
                                    </h2>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Use these credentials to sign in immediately after setup.
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                                        {campusType === "MULTI"
                                            ? "Director Full Name"
                                            : "Administrator Full Name"}
                                    </label>
                                    <div className="relative">
                                        <UserCheck className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type="text"
                                            required
                                            value={adminName}
                                            onChange={(e) => setAdminName(e.target.value)}
                                            placeholder="Dr. Adebayo"
                                            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                                        Role Title
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={
                                            campusType === "MULTI"
                                                ? "School Director"
                                                : adminRole
                                        }
                                        readOnly={campusType === "MULTI"}
                                        onChange={(e) => setAdminRole(e.target.value)}
                                        className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                                    />
                                </div>

                                <div className="sm:col-span-2">
                                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                                        Login Email Address
                                    </label>
                                    <input
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="director@school.edu.ng"
                                        className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                                    />
                                </div>

                                <div className="sm:col-span-2 space-y-2">
                                    <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                                        Account Password
                                    </label>
                                    <div className="relative">
                                        <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            required
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="Create a strong institutional password"
                                            className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-10 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                                        />
                                        <button
                                            type="button"
                                            aria-label={
                                                showPassword
                                                    ? "Hide password"
                                                    : "Show password"
                                            }
                                            onClick={() => setShowPassword((v) => !v)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                                        >
                                            {showPassword ? (
                                                <EyeOff className="h-4 w-4" />
                                            ) : (
                                                <Eye className="h-4 w-4" />
                                            )}
                                        </button>
                                    </div>

                                    {/* Live Password Strength Indicators */}
                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                        {passwordChecks.map((rule) => (
                                            <span
                                                key={rule.label}
                                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                                    rule.met
                                                        ? "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300"
                                                        : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400"
                                                }`}
                                            >
                                                <Check className="w-2.5 h-2.5" />
                                                {rule.label}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer pt-2 border-t border-slate-100 dark:border-slate-800">
                                <input
                                    type="checkbox"
                                    checked={acceptedTerms}
                                    onChange={(e) => setAcceptedTerms(e.target.checked)}
                                    className="mt-0.5 rounded border-slate-300 dark:border-slate-700 text-indigo-600 focus:ring-indigo-500"
                                />
                                <span>
                                    I accept the SchMgt UniPort{" "}
                                    <button
                                        type="button"
                                        onClick={() => setShowTermsModal(true)}
                                        className="font-bold text-indigo-600 dark:text-cyan-400 underline"
                                    >
                                        Terms &amp; Conditions
                                    </button>
                                    ,{" "}
                                    <a
                                        href="https://schmgtportal.com/privacy"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-bold text-indigo-600 dark:text-cyan-400 underline"
                                    >
                                        Privacy Policy
                                    </a>
                                    , and{" "}
                                    <a
                                        href="https://schmgtportal.com/dpa"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="font-bold text-indigo-600 dark:text-cyan-400 underline"
                                    >
                                        Standard DPA
                                    </a>
                                    .
                                </span>
                            </label>

                            {otpStage && (
                                <div className="rounded-2xl border border-indigo-200 dark:border-cyan-500/40 bg-indigo-50/70 dark:bg-cyan-950/30 p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div>
                                            <p className="text-xs font-black text-indigo-950 dark:text-cyan-200 uppercase tracking-wider">
                                                Step 2: Confirm School Email (10-Min Expiry)
                                            </p>
                                            <p className="text-[11px] text-indigo-800 dark:text-slate-300 mt-0.5">
                                                {otpMessage || `Enter the 6-digit code sent to ${schoolEmail}`}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setOtpStage(false);
                                                setOtpCode("");
                                                setError(null);
                                            }}
                                            className="text-[11px] font-bold text-slate-600 dark:text-slate-300 underline shrink-0"
                                        >
                                            Edit Details
                                        </button>
                                    </div>
                                    <div className="flex flex-col sm:flex-row gap-2">
                                        <input
                                            type="text"
                                            inputMode="numeric"
                                            maxLength={6}
                                            value={otpCode}
                                            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                                            placeholder="000000"
                                            className="flex-1 h-11 rounded-xl border border-indigo-300 dark:border-cyan-500/40 bg-white dark:bg-slate-900 px-4 text-center font-mono text-lg font-black tracking-[0.35em] text-slate-900 dark:text-white outline-none"
                                        />
                                        <button
                                            type="button"
                                            disabled={sendingOtp}
                                            onClick={() => void requestVerificationCode()}
                                            className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-50"
                                        >
                                            {sendingOtp ? "Sending..." : "Resend Code"}
                                        </button>
                                    </div>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={submitting || sendingOtp}
                                className="w-full h-12 rounded-xl bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 font-black text-sm shadow-sm hover:opacity-95 transition flex items-center justify-center gap-2 disabled:opacity-60"
                            >
                                {sendingOtp ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Sending 6-Digit Verification Code...
                                    </>
                                ) : submitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Verifying &amp; Provisioning Portal...
                                    </>
                                ) : otpStage ? (
                                    <>
                                        Confirm Code &amp; Get Dedicated Domain
                                        <ArrowRight className="h-4 w-4" />
                                    </>
                                ) : (
                                    <>
                                        Send 6-Digit Code to School Email
                                        <Mail className="h-4 w-4" />
                                    </>
                                )}
                            </button>
                        </section>
                    </form>
                )}
            </main>

            {showTermsModal && (
                <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700">
                        <div className="p-5 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <ScrollText className="h-4 w-4 text-cyan-400" />
                                <h3 className="font-black text-sm">
                                    SchMgt UniPort — Terms &amp; Conditions
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowTermsModal(false)}
                                className="p-1 rounded-lg bg-white/10 hover:bg-white/20"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="p-5 overflow-y-auto text-xs text-slate-600 dark:text-slate-300 space-y-3 leading-relaxed">
                            <p>
                                <strong>1. Acceptance of Terms:</strong> By registering a
                                school or multi-campus network on SchMgt UniPort, you agree
                                to manage academic, financial, and examination records
                                responsibly.
                            </p>
                            <p>
                                <strong>2. Institutional Access:</strong> New schools
                                receive institutional access according to your SchMgtPortal
                                plan schedule.
                            </p>
                            <p>
                                <strong>3. Data Ownership &amp; NDPA DPA:</strong> Institutions
                                act as Data Controllers and retain full ownership of student records, report sheets, fee
                                bills, e-notes, and offline CBT/academic data. GenAlpha EdTech Solution LTD processes data strictly under the Standard DPA (schmgtportal.com/dpa) without selling student data or training external AI models.
                            </p>
                            <p>
                                <strong>4. Account Security:</strong> Staff and Administrator passwords use cost-12 bcrypt hashing with optional TOTP 2FA and are never vaulted in plaintext. Student admission credentials are managed exclusively by authorized School Administrators.
                            </p>
                        </div>
                        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setShowTermsModal(false)}
                                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-black"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
