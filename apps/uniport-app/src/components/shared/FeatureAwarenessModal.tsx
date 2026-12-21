import { useEffect, useMemo, useState, type ComponentType } from "react";
import {
    BookOpen,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Cloud,
    FileSpreadsheet,
    FolderTree,
    ShieldCheck,
    Sparkles,
    X,
} from "lucide-react";

const RELEASE_KEY = "v0_1_0_lesson_notes";

interface UniPortSlide {
    badge: string;
    title: string;
    summary: string;
    bullets: string[];
    highlightTitle: string;
    highlightDesc: string;
    icon: ComponentType<{ className?: string }>;
}

function getSlidesForUniPortRole(role: string): UniPortSlide[] {
    const upper = String(role || "").toUpperCase();
    if (upper === "TEACHER") {
        return [
            {
                badge: "New in SchMgt UniPort v0.1.0",
                title: "Welcome to Lesson Note Studio",
                summary:
                    "Prepare, save, edit, duplicate, and submit structured lesson notes directly inside UniPort — tailored for Nigerian classrooms.",
                bullets: [
                    "School, Teacher, Class, Subject & Term metadata auto-fill cleanly without extra typing",
                    "Standard 5-Column Nigerian Presentation Table (Step, Time, Teacher Activity, Student Activity, Learning Points)",
                    "Rich TipTap editor with Bloom's Taxonomy verb chips, KaTeX equations & compressed diagrams",
                ],
                highlightTitle: "Exclusively Built for UniPort Teachers",
                highlightDesc:
                    "Your notes open instantly from your local vault without burning mobile data or losing progress if internet drops.",
                icon: BookOpen,
            },
            {
                badge: "Offline-First Reliability",
                title: "Write Anywhere. Sync Automatically.",
                summary:
                    "Every draft saves locally with crash recovery and queues safely until internet connectivity returns.",
                bullets: [
                    "Offline edits & submissions automatically replay in exact order once connected",
                    "Duplicate any note to reuse across class arms, parallel subjects, or future weeks",
                    "Export clean branded A4 PDFs, Microsoft Word (.docx) files, or push handouts straight to E-Notes",
                ],
                highlightTitle: "HOD Supervision Support",
                highlightDesc:
                    "If appointed as Head of Department, an HOD Review Queue tab automatically unlocks in your Lesson Note Studio.",
                icon: Cloud,
            },
            {
                badge: "Fast Approvals",
                title: "Instant Feedback & Revision History",
                summary:
                    "See HOD & Principal review comments directly inside returned notes and resubmit revised versions cleanly.",
                bullets: [
                    "Complete audit log and version history retained on every submission",
                    "Locked approval protection prevents accidental edits after sign-off",
                    "Tap Open Lesson Note Studio below to start preparing your week's lessons",
                ],
                highlightTitle: "Ready in Teaching Hub",
                highlightDesc:
                    "Navigate to Teaching Hub -> Lesson Note Studio anytime in your left sidebar.",
                icon: Sparkles,
            },
        ];
    }

    if (upper === "DIRECTOR") {
        return [
            {
                badge: "New in SchMgt UniPort v0.1.0",
                title: "Executive Lesson Note Oversight",
                summary:
                    "Inspect teacher lesson plans, supervise HOD approvals, and monitor termly compliance across campuses right inside UniPort.",
                bullets: [
                    "Review submissions across all campuses from Academics & Oversight -> Lesson Notes",
                    "Verify 5-column Nigerian lesson structure, objectives, and instructional notes",
                    "Download formatted A4 PDFs, editable Word (.docx) documents, and compliance Excel packs",
                ],
                highlightTitle: "Offline Vault Ready",
                highlightDesc:
                    "Cached campus lesson notes stay readable on desktop & Android even when inspecting in low-connectivity areas.",
                icon: BookOpen,
            },
            {
                badge: "Departments & Governance",
                title: "Appoint Departmental HODs & Customize Templates",
                summary:
                    "Configure Academic Departments and approval workflows without adding extra user accounts.",
                bullets: [
                    "Choose HOD -> Principal/Admin, HOD Final, or Direct to Principal approval routing",
                    "Enable, disable, rename, or reorder sections per school or department template",
                    "Monitor weekly Teacher × Week status heatmaps across every subject",
                ],
                highlightTitle: "Full Transparency",
                highlightDesc:
                    "Audit every approval, return feedback, and reopen approved notes whenever needed.",
                icon: FolderTree,
            },
        ];
    }

    // ADMIN
    return [
        {
            badge: "New in SchMgt UniPort v0.1.0",
            title: "Lesson Notes Supervision & Template Studio",
            summary:
                "Review teacher submissions, configure Academic Departments & HODs, and manage curriculum compliance right inside UniPort.",
            bullets: [
                "Inspect formatted lesson notes with Nigerian 5-column presentation tables",
                "Approve individually or in batch, or return notes with clear section feedback",
                "Export clean branded A4 PDFs, Word (.docx) files, or push approved notes to E-Notes",
            ],
            highlightTitle: "Instant Offline Caching",
            highlightDesc:
                "Browse cached lesson notes & compliance tables instantaneously just like WhatsApp.",
            icon: ShieldCheck,
        },
        {
            badge: "Compliance Tracking",
            title: "Weekly Preparation Matrix & Department Setup",
            summary:
                "Set school workflow mode, week counts per term, and departmental HOD assignments from one panel.",
            bullets: [
                "Track every teacher's W1–W12 preparation & approval progress cleanly",
                "Export full Excel (.xlsx) compliance matrices for staff briefings",
                "Tap Open Lesson Notes below to inspect your campus queue immediately",
            ],
            highlightTitle: "Located Under Academics -> Lesson Notes",
            highlightDesc:
                "Teachers prepare lesson notes offline/online directly in UniPort so review queues stay timely.",
            icon: FileSpreadsheet,
        },
    ];
}

export function FeatureAwarenessModal({
    userId,
    role,
    onOpenLessonNotes,
}: {
    userId: string;
    role: string;
    onOpenLessonNotes?: () => void;
}) {
    const upper = String(role || "").toUpperCase();
    const isTargetRole = ["TEACHER", "ADMIN", "DIRECTOR"].includes(upper);

    const storageKey = `schmgt_uniport_awareness_hide_${RELEASE_KEY}_${userId}_${upper}`;
    const sessionKey = `schmgt_uniport_awareness_skip_${RELEASE_KEY}_${userId}_${upper}`;

    const [open, setOpen] = useState(false);
    const [expiryActive, setExpiryActive] = useState(false);
    const [slideIdx, setSlideIdx] = useState(0);
    const [dontShowAgain, setDontShowAgain] = useState(false);

    useEffect(() => {
        if (!isTargetRole || !userId || typeof window === "undefined") return;
        const syncExpiry = () => {
            const active =
                document.body.dataset.expiryAlertActive === "true" ||
                Boolean(document.querySelector('[data-expiry-modal="true"]'));
            setExpiryActive(active);
        };
        syncExpiry();
        const onChange = (ev: Event) => {
            const custom = ev as CustomEvent<{ active?: boolean }>;
            if (typeof custom?.detail?.active === "boolean") {
                setExpiryActive(custom.detail.active);
            } else {
                syncExpiry();
            }
        };
        window.addEventListener("schmgt-expiry-alert-change", onChange);
        return () => window.removeEventListener("schmgt-expiry-alert-change", onChange);
    }, [isTargetRole, userId]);

    useEffect(() => {
        if (!isTargetRole || !userId || typeof window === "undefined") return;
        try {
            const permanentlyHidden = window.localStorage.getItem(storageKey) === "1";
            const skippedSession = window.sessionStorage.getItem(sessionKey) === "1";
            if (!permanentlyHidden && !skippedSession) {
                setOpen(true);
            }
        } catch {
            // Safe fallback
        }
    }, [isTargetRole, sessionKey, storageKey, userId]);

    const slides = useMemo(() => getSlidesForUniPortRole(upper), [upper]);

    if (!open || expiryActive || !isTargetRole) return null;

    const current = slides[slideIdx] || slides[0]!;
    const Icon = current.icon;
    const isFirst = slideIdx === 0;
    const isLast = slideIdx === slides.length - 1;

    function dismissModal(permanent?: boolean) {
        try {
            window.sessionStorage.setItem(sessionKey, "1");
            if (permanent || dontShowAgain) {
                window.localStorage.setItem(storageKey, "1");
            }
        } catch {
            // Ignore
        }
        setOpen(false);
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Lesson Note Studio Feature Awareness"
            className="fixed inset-0 z-[45] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5"
        >
            <div className="w-full max-w-2xl max-h-[80dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0b1224] shadow-2xl">
                {/* Brand Header */}
                <div className="shrink-0 bg-primary px-5 py-3.5 text-white flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/15">
                            <Icon className="h-4 w-4 text-secondary" />
                        </span>
                        <div className="min-w-0">
                            <span className="block text-[10px] font-extrabold uppercase tracking-widest text-secondary">
                                {current.badge}
                            </span>
                            <p className="text-xs font-bold text-white/90 truncate">
                                SchMgt UniPort Feature Tour • {slideIdx + 1} / {slides.length}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => dismissModal(false)}
                        title="Skip"
                        className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Scrollable Body strictly constrained inside <=80dvh */}
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 space-y-4">
                    <div>
                        <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                            {current.title}
                        </h2>
                        <p className="mt-1.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {current.summary}
                        </p>
                    </div>

                    <ul className="space-y-2">
                        {current.bullets.map((item, idx) => (
                            <li
                                key={idx}
                                className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200"
                            >
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                                <span className="font-medium leading-relaxed">{item}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="rounded-xl border border-primary/20 dark:border-sky-500/30 bg-primary/5 dark:bg-sky-500/10 p-3.5 text-xs">
                        <p className="font-extrabold text-primary dark:text-sky-300">
                            {current.highlightTitle}
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                            {current.highlightDesc}
                        </p>
                    </div>

                    <div className="flex items-center justify-center gap-1.5 pt-1">
                        {slides.map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                aria-label={`Slide ${idx + 1}`}
                                onClick={() => setSlideIdx(idx)}
                                className={`h-2 rounded-full transition-all ${
                                    idx === slideIdx
                                        ? "w-6 bg-primary dark:bg-sky-400"
                                        : "w-2 bg-slate-300 dark:bg-slate-700"
                                }`}
                            />
                        ))}
                    </div>
                </div>

                {/* Controls Bar */}
                <div className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={dontShowAgain}
                            onChange={(e) => setDontShowAgain(e.target.checked)}
                            className="rounded border-slate-300"
                        />
                        Don&apos;t show again
                    </label>

                    <div className="flex flex-wrap items-center gap-2 ml-auto">
                        <button
                            type="button"
                            onClick={() => dismissModal(false)}
                            className="rounded-xl px-3 py-1.5 font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                        >
                            Skip
                        </button>
                        <button
                            type="button"
                            disabled={isFirst}
                            onClick={() => setSlideIdx((prev) => Math.max(0, prev - 1))}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 font-bold text-slate-700 dark:text-slate-200 disabled:opacity-40"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Previous
                        </button>
                        {isLast ? (
                            <button
                                type="button"
                                onClick={() => {
                                    dismissModal();
                                    onOpenLessonNotes?.();
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 font-bold text-white shadow-xs hover:opacity-95"
                            >
                                {upper === "TEACHER"
                                    ? "Open Lesson Note Studio"
                                    : "Open Lesson Notes"}
                                <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                        ) : (
                            <button
                                type="button"
                                onClick={() =>
                                    setSlideIdx((prev) => Math.min(slides.length - 1, prev + 1))
                                }
                                className="inline-flex items-center gap-1 rounded-xl bg-primary px-4 py-1.5 font-bold text-white shadow-xs hover:opacity-95"
                            >
                                Next
                                <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

