import { useState } from "react";
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Building2,
    Check,
    CheckCircle2,
    Globe,
    GraduationCap,
    HelpCircle,
    Layers,
    Loader2,
    Server,
    Sparkles,
    Users,
} from "lucide-react";
import {
    fetchSchoolMetadata,
    type SavedPortalAccount,
    type SchoolConfig,
} from "../../lib/auth";
import {
    getDevApiBaseUrlOverride,
    getPortalBaseUrl,
    setDevApiBaseUrlOverride,
} from "../../lib/config";
import { ThemeModeSelector } from "../ThemeModeSelector";

export type OnboardingStage =
    | "guide"
    | "question-role"
    | "question-owner"
    | "question-parent"
    | "question-connect";

const GUIDE_COMPLETED_KEY = "uniport_guide_completed_v1";

interface GuideSlide {
    icon: typeof Sparkles;
    title: string;
    body: string;
}

const GUIDE_SLIDES: GuideSlide[] = [
    {
        icon: Sparkles,
        title: "Welcome to SchMgt UniPort",
        body: "One calm desktop and mobile workspace built for schools, directors, teachers, parents, and students.",
    },
    {
        icon: Building2,
        title: "Tailored for Every Role",
        body: "School owners manage campuses and reports, teachers grade offline with auto-sync, and students switch seamlessly into the Exam Room.",
    },
    {
        icon: Globe,
        title: "Portal & Exam Room in One Place",
        body: "Connect your school portal code, register a brand-new school directly in-app, and access results, e-notes, bills, and CBT offline.",
    },
];

interface WelcomeGatewayProps {
    savedAccounts: SavedPortalAccount[];
    onSchoolConnected: (school: SchoolConfig) => void;
    onOpenSchoolRegister: () => void;
    onOpenParentRegister: () => void;
    onSelectSavedAccount: (acc: SavedPortalAccount) => void;
}

function readInitialStage(hasSavedAccounts: boolean): OnboardingStage {
    if (hasSavedAccounts) return "question-connect";
    try {
        if (localStorage.getItem(GUIDE_COMPLETED_KEY) === "true") {
            return "question-connect";
        }
    } catch {
        // Ignore storage errors
    }
    return "guide";
}

function markGuideCompleted() {
    try {
        localStorage.setItem(GUIDE_COMPLETED_KEY, "true");
    } catch {
        // Ignore storage errors
    }
}

export function WelcomeGateway({
    savedAccounts,
    onSchoolConnected,
    onOpenSchoolRegister,
    onOpenParentRegister,
    onSelectSavedAccount,
}: WelcomeGatewayProps) {
    const [stage, setStage] = useState<OnboardingStage>(() =>
        readInitialStage(savedAccounts.length > 0)
    );
    const [guideIndex, setGuideIndex] = useState(0);
    const [selectedPersona, setSelectedPersona] = useState<
        "OWNER" | "MEMBER" | "PARENT" | null
    >(null);
    const [subdomain, setSubdomain] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showDevServer, setShowDevServer] = useState(false);
    const [devUrl, setDevUrl] = useState(() => getDevApiBaseUrlOverride());

    const activeSlide = GUIDE_SLIDES[guideIndex] || GUIDE_SLIDES[0];
    const SlideIcon = activeSlide.icon;

    const stepLabel =
        stage === "guide"
            ? `Guide ${guideIndex + 1} of ${GUIDE_SLIDES.length}`
            : stage === "question-role"
              ? "Question 1 of 2"
              : stage === "question-owner" || stage === "question-parent"
                ? "Question 2 of 2"
                : "Connect School";

    const handleNextGuide = () => {
        if (guideIndex < GUIDE_SLIDES.length - 1) {
            setGuideIndex((idx) => idx + 1);
        } else {
            markGuideCompleted();
            setStage("question-role");
        }
    };

    const handleSkipGuide = () => {
        markGuideCompleted();
        setStage("question-role");
    };

    const handleReplayGuide = () => {
        setError(null);
        setGuideIndex(0);
        setStage("guide");
    };

    const handleSkipToSignIn = () => {
        markGuideCompleted();
        setError(null);
        setStage("question-connect");
    };

    const handleConnect = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setLoading(true);
        try {
            const school = await fetchSchoolMetadata(subdomain);
            markGuideCompleted();
            onSchoolConnected(school);
        } catch (err: any) {
            setError(
                err?.message ||
                    "Could not find a school portal matching that address."
            );
        } finally {
            setLoading(false);
        }
    };

    const handleSaveDevUrl = () => {
        setDevApiBaseUrlOverride(devUrl);
        setShowDevServer(false);
    };

    return (
        <div className="min-h-screen w-full bg-white dark:bg-slate-950 text-slate-900 dark:text-white overflow-y-auto flex flex-col justify-between px-5 sm:px-10 py-6 safe-area-pt safe-area-pb font-sans transition-colors">
            {/* Minimal Calm Top Bar — matches GenAlpha OMR Welcome Gateway */}
            <header className="max-w-3xl w-full mx-auto flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                    <img
                        src="/schmgt_logo.png"
                        alt="SchMgt UniPort"
                        className="h-8 w-8 rounded-xl object-contain bg-black border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
                    />
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tracking-wide">
                        {stepLabel}
                    </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                    <ThemeModeSelector />
                </div>
            </header>

            {/* Centered Minimalist Interactive Stage */}
            <main className="my-auto py-8 max-w-lg w-full mx-auto">
                {stage === "guide" && (
                    <div
                        key={`slide-${guideIndex}`}
                        className="text-center space-y-7 uniport-fade-up"
                    >
                        <div className="mx-auto h-16 w-16 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-900 dark:text-cyan-400 shadow-sm">
                            <SlideIcon className="h-7 w-7" />
                        </div>

                        <div className="space-y-3 max-w-md mx-auto">
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-snug">
                                {activeSlide.title}
                            </h1>
                            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                                {activeSlide.body}
                            </p>
                        </div>

                        {/* Interactive Step Dots */}
                        <div className="flex items-center justify-center gap-2 pt-1">
                            {GUIDE_SLIDES.map((s, idx) => (
                                <button
                                    key={s.title}
                                    type="button"
                                    onClick={() => setGuideIndex(idx)}
                                    aria-label={`Welcome step ${idx + 1}`}
                                    className={`h-2 rounded-full transition-all duration-300 ${
                                        idx === guideIndex
                                            ? "w-7 bg-slate-900 dark:bg-cyan-400"
                                            : "w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400"
                                    }`}
                                />
                            ))}
                        </div>

                        {/* Centered Back / Next / Skip Controls */}
                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                            {guideIndex > 0 && (
                                <button
                                    type="button"
                                    onClick={() =>
                                        setGuideIndex((idx) => Math.max(0, idx - 1))
                                    }
                                    className="w-full sm:w-auto px-5 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition inline-flex items-center justify-center gap-1.5"
                                >
                                    <ArrowLeft className="h-4 w-4" />
                                    Back
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={handleNextGuide}
                                className="w-full sm:w-44 h-11 rounded-xl bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-sm font-bold hover:opacity-95 active:scale-[0.98] transition inline-flex items-center justify-center gap-2 shadow-md shadow-slate-900/15 dark:shadow-cyan-500/20"
                            >
                                {guideIndex < GUIDE_SLIDES.length - 1
                                    ? "Next"
                                    : "Get Started"}
                                <ArrowRight className="h-4 w-4" />
                            </button>
                            <button
                                type="button"
                                onClick={handleSkipGuide}
                                className="w-full sm:w-auto px-6 h-11 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-semibold transition"
                            >
                                Skip
                            </button>
                        </div>
                    </div>
                )}

                {stage === "question-role" && (
                    <div key="q-role" className="space-y-6 uniport-fade-up">
                        <div className="text-center space-y-2">
                            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-cyan-400">
                                Question 1
                            </p>
                            <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                                Who are you setting up this device for?
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Choose your role so we can prepare the right setup step.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedPersona("OWNER");
                                    setError(null);
                                    setStage("question-owner");
                                }}
                                className={`w-full text-left rounded-2xl border-2 p-4 sm:p-5 transition-all group flex items-start gap-4 ${
                                    selectedPersona === "OWNER"
                                        ? "border-amber-500 bg-amber-50/40 dark:bg-amber-950/20"
                                        : "border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 hover:bg-slate-50 dark:hover:bg-slate-900/70"
                                }`}
                            >
                                <div className="h-11 w-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0">
                                    <Building2 className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-base font-bold text-slate-900 dark:text-white">
                                            School Owner (Admin / Director)
                                        </span>
                                        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-cyan-400 group-hover:translate-x-0.5 transition" />
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Create a new school portal directly or open an existing administration workspace.
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedPersona("MEMBER");
                                    setError(null);
                                    setStage("question-connect");
                                }}
                                className={`w-full text-left rounded-2xl border-2 p-4 sm:p-5 transition-all group flex items-start gap-4 ${
                                    selectedPersona === "MEMBER"
                                        ? "border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20"
                                        : "border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 hover:bg-slate-50 dark:hover:bg-slate-900/70"
                                }`}
                            >
                                <div className="h-11 w-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center shrink-0">
                                    <GraduationCap className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-base font-bold text-slate-900 dark:text-white">
                                            Teacher, Class Teacher or Student
                                        </span>
                                        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-cyan-400 group-hover:translate-x-0.5 transition" />
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Connect to your school, enter scores offline, view report cards, or enter Exam Room.
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setSelectedPersona("PARENT");
                                    setError(null);
                                    setStage("question-parent");
                                }}
                                className={`w-full text-left rounded-2xl border-2 p-4 sm:p-5 transition-all group flex items-start gap-4 ${
                                    selectedPersona === "PARENT"
                                        ? "border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20"
                                        : "border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 hover:bg-slate-50 dark:hover:bg-slate-900/70"
                                }`}
                            >
                                <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                                    <Users className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-base font-bold text-slate-900 dark:text-white">
                                            Parent / Guardian
                                        </span>
                                        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition" />
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Register with your wards&apos; admission numbers or sign in to view results and bills.
                                    </p>
                                </div>
                            </button>
                        </div>

                        <div className="flex justify-center pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setGuideIndex(GUIDE_SLIDES.length - 1);
                                    setStage("guide");
                                }}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-cyan-400 transition"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" /> Back to Welcome Guide
                            </button>
                        </div>
                    </div>
                )}

                {stage === "question-owner" && (
                    <div key="q-owner" className="space-y-6 uniport-fade-up">
                        <div className="text-center space-y-2">
                            <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-cyan-400">
                                Question 2
                            </p>
                            <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                                Are you a new user or an existing school?
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                You can launch a brand-new school domain or connect one you already have.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <button
                                type="button"
                                onClick={() => {
                                    markGuideCompleted();
                                    onOpenSchoolRegister();
                                }}
                                className="w-full text-left rounded-2xl border-2 border-slate-200 dark:border-slate-800 hover:border-emerald-600 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/20 p-4 sm:p-5 transition-all group flex items-start gap-4"
                            >
                                <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                                    <Layers className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-base font-bold text-slate-900 dark:text-white">
                                            New User — Register School
                                        </span>
                                        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition" />
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Create your dedicated school domain (Single or Multi-Campus).
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setError(null);
                                    setStage("question-connect");
                                }}
                                className="w-full text-left rounded-2xl border-2 border-slate-200 dark:border-slate-800 hover:border-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-900/70 p-4 sm:p-5 transition-all group flex items-start gap-4"
                            >
                                <div className="h-11 w-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center shrink-0">
                                    <Users className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-base font-bold text-slate-900 dark:text-white">
                                            Existing User — Connect School
                                        </span>
                                        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-cyan-400 group-hover:translate-x-0.5 transition" />
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Link this app to your existing school portal domain.
                                    </p>
                                </div>
                            </button>
                        </div>

                        <div className="flex justify-center pt-1">
                            <button
                                type="button"
                                onClick={() => setStage("question-role")}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-cyan-400 transition"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" /> Back
                            </button>
                        </div>
                    </div>
                )}

                {stage === "question-parent" && (
                    <div key="q-parent" className="space-y-6 uniport-fade-up">
                        <div className="text-center space-y-2">
                            <p className="text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                                Question 2
                            </p>
                            <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                                Are you registering as a new parent?
                            </h2>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Link your wards directly or connect to an existing guardian account.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <button
                                type="button"
                                onClick={() => {
                                    markGuideCompleted();
                                    onOpenParentRegister();
                                }}
                                className="w-full text-left rounded-2xl border-2 border-slate-200 dark:border-slate-800 hover:border-emerald-600 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/20 p-4 sm:p-5 transition-all group flex items-start gap-4"
                            >
                                <div className="h-11 w-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center shrink-0">
                                    <Users className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-base font-bold text-slate-900 dark:text-white">
                                            New Parent — Link Wards
                                        </span>
                                        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition" />
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Create your parent profile using your school code and children admission IDs.
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setError(null);
                                    setStage("question-connect");
                                }}
                                className="w-full text-left rounded-2xl border-2 border-slate-200 dark:border-slate-800 hover:border-indigo-600 hover:bg-slate-50 dark:hover:bg-slate-900/70 p-4 sm:p-5 transition-all group flex items-start gap-4"
                            >
                                <div className="h-11 w-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center shrink-0">
                                    <Globe className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-base font-bold text-slate-900 dark:text-white">
                                            Existing Parent — Connect School
                                        </span>
                                        <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-indigo-600 dark:group-hover:text-cyan-400 group-hover:translate-x-0.5 transition" />
                                    </div>
                                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                                        Enter your school portal domain to sign in directly.
                                    </p>
                                </div>
                            </button>
                        </div>

                        <div className="flex justify-center pt-1">
                            <button
                                type="button"
                                onClick={() => setStage("question-role")}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-cyan-400 transition"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" /> Back
                            </button>
                        </div>
                    </div>
                )}

                {stage === "question-connect" && (
                    <div key="q-connect" className="space-y-6 uniport-fade-up">
                        <form onSubmit={handleConnect} className="space-y-5">
                            <div className="text-center space-y-2">
                                <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-cyan-400">
                                    Connect Workspace
                                </p>
                                <h2 className="text-2xl sm:text-[26px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                                    Enter your school portal domain
                                </h2>
                                <p className="text-sm text-slate-500 dark:text-slate-400">
                                    Type the school subdomain you received at registration (e.g.{" "}
                                    <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                                        kingsway
                                    </span>
                                    ).
                                </p>
                            </div>

                            {error && (
                                <div className="rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-3.5 py-2.5 flex items-start gap-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
                                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                    <span>{error}</span>
                                </div>
                            )}

                            <div className="space-y-3">
                                <div className="flex items-center rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 overflow-hidden focus-within:border-indigo-600 dark:focus-within:border-cyan-400 focus-within:bg-white dark:focus-within:bg-slate-950 transition">
                                    <Globe className="h-4 w-4 text-slate-400 ml-3.5 shrink-0" />
                                    <input
                                        type="text"
                                        autoFocus
                                        required
                                        value={subdomain}
                                        onChange={(e) => {
                                            setSubdomain(e.target.value);
                                            if (error) setError(null);
                                        }}
                                        placeholder="yourschool"
                                        className="flex-1 h-12 bg-transparent px-3 text-sm sm:text-base font-semibold text-slate-900 dark:text-white focus:outline-none"
                                    />
                                    <span className="px-3.5 h-12 flex items-center text-xs font-mono font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 shrink-0">
                                        .schmgtportal.com
                                    </span>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading || !subdomain.trim()}
                                    className="w-full h-12 rounded-xl bg-slate-900 dark:bg-cyan-500 text-white dark:text-slate-950 text-sm font-bold hover:opacity-95 active:scale-[0.99] transition flex items-center justify-center gap-2 disabled:opacity-50 shadow-md"
                                >
                                    {loading ? (
                                        <>
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Verifying School Portal...
                                        </>
                                    ) : (
                                        <>
                                            <Check className="h-4 w-4" />
                                            Connect &amp; Continue to Sign In
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>

                        {savedAccounts.length > 0 && (
                            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center">
                                    Quick Resume Saved Profiles
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                                    {savedAccounts.slice(0, 4).map((acc) => (
                                        <button
                                            key={acc.userId}
                                            type="button"
                                            onClick={() => onSelectSavedAccount(acc)}
                                            className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 text-left transition"
                                        >
                                            <div
                                                className="w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold text-white shrink-0"
                                                style={{
                                                    backgroundColor:
                                                        acc.themePrimary || "#3b82f6",
                                                }}
                                            >
                                                {acc.name.slice(0, 2).toUpperCase()}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-semibold truncate text-slate-900 dark:text-white">
                                                    {acc.name}
                                                </p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                                    {acc.roleLabel} • {acc.subdomain}
                                                </p>
                                            </div>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="flex flex-wrap items-center justify-center gap-4 pt-1 text-xs">
                            <button
                                type="button"
                                onClick={() =>
                                    setStage(
                                        selectedPersona === "OWNER"
                                            ? "question-owner"
                                            : selectedPersona === "PARENT"
                                              ? "question-parent"
                                              : "question-role"
                                    )
                                }
                                className="inline-flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-cyan-400 transition"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" /> Back
                            </button>
                            <span className="text-slate-300 dark:text-slate-700">•</span>
                            <button
                                type="button"
                                onClick={() => {
                                    markGuideCompleted();
                                    onOpenSchoolRegister();
                                }}
                                className="font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                            >
                                Register New School
                            </button>
                            <span className="text-slate-300 dark:text-slate-700">•</span>
                            <button
                                type="button"
                                onClick={() => {
                                    markGuideCompleted();
                                    onOpenParentRegister();
                                }}
                                className="font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                            >
                                Parent Registration
                            </button>
                        </div>
                    </div>
                )}
            </main>

            {/* Quiet Bottom Utility Strip — matches GenAlpha OMR Footer */}
            <footer className="max-w-3xl w-full mx-auto pt-4 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400 shrink-0">
                <div className="flex items-center gap-3 flex-wrap">
                    <span className="flex items-center gap-1.5 font-medium text-slate-500 dark:text-slate-400">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                        SchMgt UniPort v0.0.1
                    </span>
                    {import.meta.env.DEV && (
                        <button
                            type="button"
                            onClick={() => setShowDevServer((v) => !v)}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-white"
                        >
                            <Server className="h-3 w-3" />
                            API: {getPortalBaseUrl()}
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-4">
                    {stage !== "guide" && (
                        <button
                            type="button"
                            onClick={handleReplayGuide}
                            className="inline-flex items-center gap-1 font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-cyan-400 transition"
                        >
                            <HelpCircle className="h-3.5 w-3.5" />
                            Welcome Guide
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleSkipToSignIn}
                        className="font-semibold text-slate-500 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-cyan-400 transition"
                    >
                        Already connected? Sign in
                    </button>
                </div>
            </footer>

            {import.meta.env.DEV && showDevServer && (
                <div className="max-w-3xl w-full mx-auto mt-3 flex gap-2">
                    <input
                        type="text"
                        value={devUrl}
                        onChange={(e) => setDevUrl(e.target.value)}
                        placeholder="http://192.168.1.x:3000"
                        className="flex-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs text-slate-900 dark:text-white"
                    />
                    <button
                        type="button"
                        onClick={handleSaveDevUrl}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-xs font-semibold text-white"
                    >
                        Save API URL
                    </button>
                </div>
            )}
        </div>
    );
}
