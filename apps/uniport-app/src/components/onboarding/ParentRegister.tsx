import { useMemo, useState } from "react";
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Check,
    CheckCircle2,
    Eye,
    EyeOff,
    Globe,
    GraduationCap,
    Loader2,
    Lock,
    Plus,
    Trash2,
    UserCheck,
    Users,
} from "lucide-react";
import {
    fetchSchoolMetadata,
    normalizeSubdomainInput,
    type SchoolConfig,
} from "../../lib/auth";
import { ENDPOINTS, resolvePortalAssetUrl } from "../../lib/config";
import { portalFetch } from "../../lib/portalApi";
import { ThemeModeSelector } from "../ThemeModeSelector";

interface ParentRegisterProps {
    initialSchool?: SchoolConfig | null;
    onBack: () => void;
    onRegistered: (school: SchoolConfig, prefillEmail: string) => void;
}

interface VerifiedWard {
    studentId: string;
    admissionNumber: string;
    studentName: string;
    classLabel: string;
    campusName: string;
}

export function ParentRegister({
    initialSchool,
    onBack,
    onRegistered,
}: ParentRegisterProps) {
    const [connectedSchool, setConnectedSchool] = useState<SchoolConfig | null>(
        initialSchool || null
    );
    const [schoolInput, setSchoolInput] = useState(
        initialSchool?.subdomain || ""
    );
    const [connectingSchool, setConnectingSchool] = useState(false);
    const [schoolError, setSchoolError] = useState<string | null>(null);

    const [wardIdInput, setWardIdInput] = useState("");
    const [checkingWard, setCheckingWard] = useState(false);
    const [wardNotice, setWardNotice] = useState<{
        type: "error" | "success";
        text: string;
    } | null>(null);
    const [verifiedWards, setVerifiedWards] = useState<VerifiedWard[]>([]);

    const [parentName, setParentName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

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

    const handleConnectSchool = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const cleanSub = normalizeSubdomainInput(schoolInput);
        if (!cleanSub) {
            setSchoolError("Please enter your school portal code (e.g. itgen).");
            return;
        }
        setSchoolError(null);
        setWardNotice(null);
        setConnectingSchool(true);
        try {
            const meta = await fetchSchoolMetadata(cleanSub);
            setConnectedSchool(meta);
            setVerifiedWards([]);
            setWardIdInput("");
        } catch (err: any) {
            setSchoolError(
                err?.message || "Could not find an active school matching that code."
            );
        } finally {
            setConnectingSchool(false);
        }
    };

    const handleSwitchSchool = () => {
        setConnectedSchool(null);
        setVerifiedWards([]);
        setWardNotice(null);
        setWardIdInput("");
        setSchoolError(null);
    };

    const handleVerifyAndAddWard = async () => {
        if (!connectedSchool) return;
        const cleanId = wardIdInput.trim();
        if (!cleanId) {
            setWardNotice({
                type: "error",
                text: "Enter your ward's Student Admission ID before checking.",
            });
            return;
        }
        const alreadyAdded = verifiedWards.some(
            (w) => w.admissionNumber.toLowerCase() === cleanId.toLowerCase()
        );
        if (alreadyAdded) {
            setWardNotice({
                type: "error",
                text: `Student ID "${cleanId}" is already added to your link list.`,
            });
            return;
        }

        setWardNotice(null);
        setCheckingWard(true);
        try {
            const res = await portalFetch<{
                found: boolean;
                alreadyLinked?: boolean;
                studentId?: string;
                admissionNumber?: string;
                studentName?: string;
                classLabel?: string;
                campusName?: string;
                error?: string;
            }>(
                ENDPOINTS.LOOKUP_PARENT_WARD(
                    connectedSchool.subdomain,
                    cleanId
                )
            );

            if (!res?.found || !res.studentId || !res.admissionNumber || !res.studentName) {
                setWardNotice({
                    type: "error",
                    text:
                        res?.error ||
                        `No student with Admission ID "${cleanId}" was found in ${connectedSchool.schoolName}.`,
                });
                return;
            }

            if (res.alreadyLinked) {
                setWardNotice({
                    type: "error",
                    text: `${res.studentName} (${res.admissionNumber}) is already linked to another parent account.`,
                });
                return;
            }

            const newWard: VerifiedWard = {
                studentId: res.studentId,
                admissionNumber: res.admissionNumber,
                studentName: res.studentName,
                classLabel: res.classLabel || "Student",
                campusName: res.campusName || connectedSchool.schoolName,
            };

            setVerifiedWards((prev) => [...prev, newWard]);
            setWardIdInput("");
            setWardNotice({
                type: "success",
                text: `Confirmed ${newWard.studentName} (${newWard.classLabel}) — ready to link.`,
            });
        } catch (err: any) {
            setWardNotice({
                type: "error",
                text:
                    err?.message ||
                    `Could not find Student ID "${cleanId}" in ${connectedSchool.schoolName}.`,
            });
        } finally {
            setCheckingWard(false);
        }
    };

    const handleRemoveWard = (admissionNumber: string) => {
        setVerifiedWards((prev) =>
            prev.filter((w) => w.admissionNumber !== admissionNumber)
        );
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!connectedSchool) {
            setSubmitError("Connect to your school portal domain first.");
            return;
        }
        if (verifiedWards.length === 0) {
            setSubmitError(
                "Verify and add at least one unlinked ward using their Student Admission ID."
            );
            return;
        }
        setSubmitError(null);
        setSubmitting(true);
        try {
            const cleanEmail = email.trim().toLowerCase();
            await portalFetch(ENDPOINTS.REGISTER_PARENT(), {
                method: "POST",
                body: JSON.stringify({
                    subdomain: connectedSchool.subdomain,
                    parentName: parentName.trim(),
                    email: cleanEmail,
                    password,
                    admissionNumbers: verifiedWards
                        .map((w) => w.admissionNumber)
                        .join(","),
                }),
            });

            onRegistered(connectedSchool, cleanEmail);
        } catch (err: any) {
            setSubmitError(err?.message || "Parent registration failed.");
        } finally {
            setSubmitting(false);
        }
    };

    const schoolLogo =
        connectedSchool?.cachedLogoDataUrl ||
        resolvePortalAssetUrl(connectedSchool?.logoUrl) ||
        "/schmgt_logo.png";

    return (
        <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white overflow-y-auto flex flex-col font-sans transition-colors">
            {/* Clean Flat Sticky Header */}
            <header className="sticky top-0 z-20 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 py-3 safe-area-pt">
                <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
                    <button
                        type="button"
                        onClick={onBack}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-cyan-400 transition"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                    </button>

                    <div className="flex items-center gap-2.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            <Users className="h-4 w-4" />
                            <span className="hidden sm:inline">Parent Ward Linking</span>
                        </span>
                        <ThemeModeSelector compact />
                    </div>
                </div>
            </header>

            <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-5 safe-area-pb uniport-fade-up">
                {/* Intro Header Card */}
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
                    <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">
                        Link Parent Account &amp; Wards
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                        First connect to your child&apos;s school domain, verify each Student ID by name and availability, then create your guardian login.
                    </p>
                </div>

                {/* STEP 1: Connect School Domain First */}
                <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-sm">
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-black flex items-center justify-center">
                                1
                            </span>
                            <div>
                                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    Connect to School Domain
                                </h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Ward ID lookup is strictly scoped to this connected school.
                                </p>
                            </div>
                        </div>

                        {connectedSchool && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="w-3 h-3" />
                                Connected
                            </span>
                        )}
                    </div>

                    {connectedSchool ? (
                        <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                                <img
                                    src={schoolLogo}
                                    alt={connectedSchool.schoolName}
                                    className="w-11 h-11 rounded-xl bg-white p-1 border border-slate-200 object-contain shrink-0"
                                    onError={(e) => {
                                        (e.currentTarget as HTMLImageElement).src =
                                            "/schmgt_logo.png";
                                    }}
                                />
                                <div className="min-w-0">
                                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                        {connectedSchool.schoolName}
                                    </p>
                                    <p className="text-xs font-mono text-slate-500 dark:text-cyan-300 truncate">
                                        {connectedSchool.subdomain}.schmgtportal.com
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={handleSwitchSchool}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-slate-400 dark:hover:border-cyan-400 shrink-0"
                            >
                                Change School
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={handleConnectSchool} className="space-y-3">
                            <div className="flex flex-col sm:flex-row gap-2">
                                <div className="flex-1 flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden focus-within:border-slate-900 dark:focus-within:border-cyan-400">
                                    <Globe className="h-4 w-4 text-slate-400 ml-3.5 shrink-0" />
                                    <input
                                        type="text"
                                        required
                                        value={schoolInput}
                                        onChange={(e) => {
                                            setSchoolInput(e.target.value);
                                            if (schoolError) setSchoolError(null);
                                        }}
                                        placeholder="Enter school code (e.g. itgen)"
                                        className="flex-1 h-11 bg-transparent px-3 text-sm font-mono font-semibold text-slate-900 dark:text-white focus:outline-none"
                                    />
                                    <span className="px-3 text-[11px] font-mono font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 h-11 flex items-center border-l border-slate-200 dark:border-slate-700 shrink-0">
                                        .schmgtportal.com
                                    </span>
                                </div>
                                <button
                                    type="submit"
                                    disabled={connectingSchool || !schoolInput.trim()}
                                    className="h-11 px-4 rounded-xl bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-black hover:opacity-95 disabled:opacity-50 inline-flex items-center justify-center gap-2 shrink-0"
                                >
                                    {connectingSchool ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        "Connect School"
                                    )}
                                </button>
                            </div>
                            {schoolError && (
                                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-200 flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{schoolError}</span>
                                </div>
                            )}
                        </form>
                    )}
                </section>

                {/* STEP 2: Verify & Add Multiple Wards by Student ID */}
                <section
                    className={`bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-sm transition ${!connectedSchool ? "opacity-60 pointer-events-none select-none" : ""
                        }`}
                >
                    <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                            <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-black flex items-center justify-center">
                                2
                            </span>
                            <div>
                                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                    Confirm Ward Student ID(s)
                                </h2>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                    Check each child&apos;s Student ID to confirm their full name and ensure they are not already linked. You can add multiple wards.
                                </p>
                            </div>
                        </div>

                        {verifiedWards.length > 0 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-cyan-950 border border-indigo-200 dark:border-cyan-500/40 text-[11px] font-extrabold text-indigo-700 dark:text-cyan-300 shrink-0">
                                {verifiedWards.length}{" "}
                                {verifiedWards.length === 1 ? "Ward" : "Wards"}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                        <div className="flex-1 relative">
                            <GraduationCap className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                            <input
                                type="text"
                                value={wardIdInput}
                                onChange={(e) => {
                                    setWardIdInput(e.target.value);
                                    if (wardNotice) setWardNotice(null);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        void handleVerifyAndAddWard();
                                    }
                                }}
                                placeholder="Enter Student Admission ID (e.g. STD/25/0001)"
                                className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 text-sm font-mono font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                            />
                        </div>
                        <button
                            type="button"
                            disabled={checkingWard || !wardIdInput.trim() || !connectedSchool}
                            onClick={() => void handleVerifyAndAddWard()}
                            className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-black inline-flex items-center justify-center gap-1.5 shrink-0 transition"
                        >
                            {checkingWard ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Checking...
                                </>
                            ) : (
                                <>
                                    <Plus className="h-4 w-4" />
                                    Verify &amp; Add Ward
                                </>
                            )}
                        </button>
                    </div>

                    {wardNotice && (
                        <div
                            className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2 ${wardNotice.type === "success"
                                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200"
                                    : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-500/40 text-rose-700 dark:text-rose-200"
                                }`}
                        >
                            {wardNotice.type === "success" ? (
                                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                            ) : (
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                            )}
                            <span>{wardNotice.text}</span>
                        </div>
                    )}

                    {verifiedWards.length > 0 && (
                        <div className="space-y-2 pt-1">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Verified Wards Ready to Link
                            </p>
                            <div className="space-y-2">
                                {verifiedWards.map((ward) => (
                                    <div
                                        key={ward.admissionNumber}
                                        className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/25 px-4 py-3"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                            <div className="min-w-0">
                                                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                                    {ward.studentName}
                                                </p>
                                                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate font-mono">
                                                    {ward.admissionNumber} • {ward.classLabel}
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            title="Remove ward"
                                            onClick={() => handleRemoveWard(ward.admissionNumber)}
                                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </section>

                {/* STEP 3: Create Guardian Credentials */}
                <form
                    onSubmit={handleSubmit}
                    className={`bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-sm transition ${!connectedSchool || verifiedWards.length === 0
                            ? "opacity-65"
                            : ""
                        }`}
                >
                    <div className="flex items-center gap-2.5">
                        <span className="w-6 h-6 rounded-lg bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-xs font-black flex items-center justify-center">
                            3
                        </span>
                        <div>
                            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                Create Parent Login Account
                            </h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {verifiedWards.length === 0
                                    ? "Verify at least 1 ward above to complete registration."
                                    : `Linking ${verifiedWards.length} confirmed ${verifiedWards.length === 1 ? "ward" : "wards"} to this account.`}
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                                Parent / Guardian Full Name
                            </label>
                            <div className="relative">
                                <UserCheck className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                                <input
                                    required
                                    value={parentName}
                                    onChange={(e) => setParentName(e.target.value)}
                                    placeholder="Mrs. Adebayo"
                                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                                Email Address
                            </label>
                            <input
                                required
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="parent@email.com"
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
                                    required
                                    type={showPassword ? "text" : "password"}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Create a strong password"
                                    className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-10 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:border-slate-900 dark:focus:border-cyan-400"
                                />
                                <button
                                    type="button"
                                    aria-label={
                                        showPassword ? "Hide password" : "Show password"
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

                            <div className="flex flex-wrap gap-1.5 pt-1">
                                {passwordChecks.map((rule) => (
                                    <span
                                        key={rule.label}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${rule.met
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

                    {submitError && (
                        <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 px-3.5 py-2.5 text-xs font-semibold text-rose-700 dark:text-rose-200 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0" />
                            <span>{submitError}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={
                            submitting ||
                            !connectedSchool ||
                            verifiedWards.length === 0
                        }
                        className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-black text-sm text-white inline-flex items-center justify-center gap-2 transition shadow-sm"
                    >
                        {submitting ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Registering &amp; Linking Wards...
                            </>
                        ) : (
                            <>
                                Register &amp; Link {verifiedWards.length || ""}{" "}
                                {verifiedWards.length === 1 ? "Ward" : "Wards"}
                                <ArrowRight className="h-4 w-4" />
                            </>
                        )}
                    </button>
                </form>
            </main>
        </div>
    );
}
