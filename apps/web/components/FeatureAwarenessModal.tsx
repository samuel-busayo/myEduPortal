"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
    BookOpen,
    CheckCircle2,
    ChevronLeft,
    ChevronRight,
    Download,
    FileSpreadsheet,
    FolderTree,
    Laptop,
    ShieldCheck,
    Sparkles,
    X,
} from "lucide-react";

const RELEASE_KEY = "v0_1_0_lesson_notes";

interface AwarenessSlide {
    badge: string;
    title: string;
    summary: string;
    bullets: string[];
    highlightTitle: string;
    highlightDesc: string;
    icon: React.ComponentType<{ className?: string }>;
}

function getSlidesForWebRole(role: string): AwarenessSlide[] {
    const r = role.toLowerCase();
    if (r === "teacher" || r === "class-teacher") {
        return [
            {
                badge: "New Feature • Teachers",
                title: "Meet Lesson Note Studio in SchMgt UniPort",
                summary:
                    "Digital lesson note preparation is now live. Teacher authoring runs exclusively inside the SchMgt UniPort app for offline-ready reliability.",
                bullets: [
                    "Structured Nigerian Education Board template with auto-filled school, class & term metadata",
                    "Interactive 5-Column Presentation Table (Step, Time, Teacher Activity, Student Activity, Learning Points)",
                    "Built-in equations (KaTeX), symbols, compressed instructional diagrams & Bloom verb helpers",
                ],
                highlightTitle: "Why UniPort Only for Teachers?",
                highlightDesc:
                    "Save mobile data, keep writing even when school Wi-Fi drops, recover drafts automatically after power cuts, and queue submissions cleanly for online sync.",
                icon: Laptop,
            },
            {
                badge: "HOD & Review Workflow",
                title: "Seamless HOD & Principal Feedback",
                summary:
                    "Track every draft, HOD review note, and Principal approval stamp from one clear workspace.",
                bullets: [
                    "Duplicate / carry forward previous term or parallel arm lesson notes in one tap",
                    "Receive targeted section feedback and resubmit revisions with full version history",
                    "Assigned Departmental HODs also unlock a dedicated Departmental Review Queue right in UniPort and Web",
                ],
                highlightTitle: "One-Click Handouts & Document Exports",
                highlightDesc:
                    "Export approved notes into clean A4 PDF, editable Microsoft Word (.docx), or publish directly into Student E-Notes.",
                icon: ShieldCheck,
            },
            {
                badge: "Get Started",
                title: "Download or Open SchMgt UniPort v0.1.0",
                summary:
                    "Visit Lesson Notes in your Teaching sidebar anytime to grab the latest Windows (x64/x86) installer or Android APK.",
                bullets: [
                    "Sign in with your exact school domain and teacher credentials",
                    "Open Teaching Hub -> Lesson Note Studio to create Week 1 notes immediately",
                    "All drafts & approved records stay safely synced with your school campus",
                ],
                highlightTitle: "Built for Fast Daily Classroom Preparation",
                highlightDesc:
                    "Zero repetitive header typing — only your lesson objectives, presentation steps, content, evaluation & assignments.",
                icon: Download,
            },
        ];
    }

    if (r === "director") {
        return [
            {
                badge: "What's New • Directors",
                title: "Multi-Campus Lesson Note Oversight",
                summary:
                    "Monitor weekly teacher lesson preparation, academic standards, and compliance across all your school campuses from one executive workspace.",
                bullets: [
                    "Switch smoothly between campuses under Academics & Oversight -> Lesson Notes",
                    "Inspect formatted A4 lesson notes with 5-column Nigerian presentation tables",
                    "Audit every submission, HOD review comment, revision snapshot, and approval timestamp",
                ],
                highlightTitle: "Executive Academic Governance",
                highlightDesc:
                    "Standardize templates and workflow routing (HOD -> Principal, HOD Final, or Direct to Admin) per campus.",
                icon: BookOpen,
            },
            {
                badge: "Compliance & Departments",
                title: "Track Compliance & Appoint Departmental HODs",
                summary:
                    "Eliminate blind spots before mid-term inspections with live Teacher × Week heatmaps.",
                bullets: [
                    "Organize school subjects into Academic Departments and appoint existing Teachers as HODs",
                    "Identify overdue lesson notes by teacher, subject, department, or week at a glance",
                    "Download full Term Compliance Workbooks (.xlsx) for proprietorship briefings",
                ],
                highlightTitle: "Zero Extra Accounts Required for HODs",
                highlightDesc:
                    "Teachers appointed as Heads of Department automatically receive their departmental review queue inside their existing account.",
                icon: FolderTree,
            },
            {
                badge: "Exports & Records",
                title: "Instant A4 PDF, Word (.docx) & Compliance Exports",
                summary:
                    "Export single or batch lesson notes in clean branded A4 PDF or editable Word format across both Web Portal and SchMgt UniPort.",
                bullets: [
                    "Batch-approve verified submissions or reopen approved notes when syllabus revisions occur",
                    "Publish approved lesson notes directly into Student E-Notes handouts",
                    "Included automatically inside NDPA school archival exports",
                ],
                highlightTitle: "Available Across Web Portal & UniPort v0.1.0",
                highlightDesc:
                    "Open Lesson Notes in your left sidebar whenever you're ready to configure departments or audit submissions.",
                icon: FileSpreadsheet,
            },
        ];
    }

    // ADMIN
    return [
        {
            badge: "What's New • Administrators",
            title: "Introducing Lesson Note Oversight & Templates",
            summary:
                "Standardize how teachers prepare and submit weekly lesson notes under Academics -> Lesson Notes on both Web Portal and SchMgt UniPort.",
            bullets: [
                "Inspect submissions with school branding, auto-hydrated teacher/class headers & 5-column presentation tables",
                "Customize section labels, ordering, and required validation per school or department",
                "Teachers prepare offline/online in SchMgt UniPort; Admins review, approve, return, and export anywhere",
            ],
            highlightTitle: "Built Around Nigerian School Curricula",
            highlightDesc:
                "Supports Objectives, Entry Behaviour, Instructional Aids, 5-Col Presentation Table, Content, Evaluation, Summary & Assignment.",
            icon: BookOpen,
        },
        {
            badge: "Departments & HOD Routing",
            title: "Organize Departments & Multi-Stage Reviews",
            summary:
                "Route lesson notes directly to Principal/Admin, or let Heads of Department verify subject accuracy first.",
            bullets: [
                "Create departments like Science, Languages & Humanities and assign subject lists",
                "Appoint any existing Teacher as HOD — they see a departmental queue without needing a separate login",
                "Batch-approve cleared notes or return drafts with clear revision comments",
            ],
            highlightTitle: "Automatic Smart Routing",
            highlightDesc:
                "If a department has no HOD yet or the HOD authored the note, submissions route smoothly to Principal/Admin so nothing stalls.",
            icon: ShieldCheck,
        },
        {
            badge: "Compliance & Reporting",
            title: "Weekly Compliance Heatmap & Word / PDF Exports",
            summary:
                "Stay inspection-ready every week with visual teacher submission tracking and one-click exports.",
            bullets: [
                "View color-coded Teacher × Week (W1–W12+) compliance status matrices",
                "Download branded A4 PDFs, editable Microsoft Word (.docx) packs, or Compliance Excel (.xlsx)",
                "Push approved lesson notes straight into Student E-Notes handouts",
            ],
            highlightTitle: "Ready to Configure Your School",
            highlightDesc:
                "Open Academics -> Lesson Notes from the sidebar to set your workflow mode and departments.",
            icon: Sparkles,
        },
    ];
}

export function FeatureAwarenessModal({
    userId,
    role,
}: {
    userId: string;
    role: string;
}) {
    const router = useRouter();
    const normalizedRole = String(role || "").toLowerCase();
    const isTargetRole = ["teacher", "class-teacher", "admin", "director"].includes(
        normalizedRole
    );

    const storageKey = `schmgt_awareness_hide_${RELEASE_KEY}_${userId}_${normalizedRole}`;
    const sessionKey = `schmgt_awareness_skip_${RELEASE_KEY}_${userId}_${normalizedRole}`;

    const [open, setOpen] = useState(false);
    const [expiryActive, setExpiryActive] = useState(false);
    const [slideIdx, setSlideIdx] = useState(0);
    const [dontShowAgain, setDontShowAgain] = useState(false);

    useEffect(() => {
        if (!isTargetRole || !userId || typeof window === "undefined") return;
        const syncExpiryFlag = () => {
            const active =
                document.body.dataset.expiryAlertActive === "true" ||
                Boolean(document.querySelector('[data-expiry-modal="true"]'));
            setExpiryActive(active);
        };
        syncExpiryFlag();

        const onExpiryChange = (ev: Event) => {
            const custom = ev as CustomEvent<{ active?: boolean }>;
            if (typeof custom?.detail?.active === "boolean") {
                setExpiryActive(custom.detail.active);
            } else {
                syncExpiryFlag();
            }
        };
        window.addEventListener("schmgt-expiry-alert-change", onExpiryChange);
        return () => {
            window.removeEventListener("schmgt-expiry-alert-change", onExpiryChange);
        };
    }, [isTargetRole, userId]);

    useEffect(() => {
        if (!isTargetRole || !userId || typeof window === "undefined") return;
        try {
            const permanentlyHidden = window.localStorage.getItem(storageKey) === "1";
            const skippedThisSession = window.sessionStorage.getItem(sessionKey) === "1";
            if (!permanentlyHidden && !skippedThisSession) {
                setOpen(true);
            }
        } catch {
            // Safe ignore
        }
    }, [isTargetRole, sessionKey, storageKey, userId]);

    const slides = useMemo(() => getSlidesForWebRole(normalizedRole), [normalizedRole]);

    if (!open || expiryActive || !isTargetRole) return null;

    const current = slides[slideIdx] || slides[0]!;
    const Icon = current.icon;
    const isFirst = slideIdx === 0;
    const isLast = slideIdx === slides.length - 1;

    function persistSessionSkip() {
        try {
            window.sessionStorage.setItem(sessionKey, "1");
        } catch {
            // Ignore
        }
    }

    function persistPermanentHide() {
        try {
            window.localStorage.setItem(storageKey, "1");
            window.sessionStorage.setItem(sessionKey, "1");
        } catch {
            // Ignore
        }
    }

    function handleDismiss(permanentOverride?: boolean) {
        if (permanentOverride || dontShowAgain) {
            persistPermanentHide();
        } else {
            persistSessionSkip();
        }
        setOpen(false);
    }

    function handleOpenTargetAndDismiss() {
        handleDismiss();
        if (normalizedRole === "director") {
            router.push("/director/lesson-notes");
        } else if (normalizedRole === "admin") {
            router.push("/admin/lesson-notes");
        } else {
            router.push("/teacher/lesson-notes");
        }
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Lesson Note Feature Awareness"
            className="fixed inset-0 z-[45] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5"
        >
            <div className="w-full max-w-2xl max-h-[80dvh] flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
                {/* Compact Header */}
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
                                Platform Feature Spotlight • Step {slideIdx + 1} of {slides.length}
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleDismiss(false)}
                        title="Skip for now"
                        className="rounded-lg p-1.5 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Scrollable Body (Never exceeds 80dvh container) */}
                <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5 space-y-4">
                    <div>
                        <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                            {current.title}
                        </h2>
                        <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                            {current.summary}
                        </p>
                    </div>

                    <ul className="space-y-2">
                        {current.bullets.map((b, i) => (
                            <li
                                key={i}
                                className="flex items-start gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-700"
                            >
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                                <span className="font-medium leading-relaxed">{b}</span>
                            </li>
                        ))}
                    </ul>

                    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs">
                        <p className="font-extrabold text-primary">{current.highlightTitle}</p>
                        <p className="text-slate-600 mt-0.5 leading-relaxed">
                            {current.highlightDesc}
                        </p>
                    </div>

                    {/* Slide Dots */}
                    <div className="flex items-center justify-center gap-1.5 pt-1">
                        {slides.map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                aria-label={`Go to slide ${idx + 1}`}
                                onClick={() => setSlideIdx(idx)}
                                className={`h-2 rounded-full transition-all ${
                                    idx === slideIdx
                                        ? "w-6 bg-primary"
                                        : "w-2 bg-slate-300 hover:bg-slate-400"
                                }`}
                            />
                        ))}
                    </div>
                </div>

                {/* Pinned Footer with Don't Show Again + Skip + Previous + Next */}
                <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-5 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <label className="inline-flex items-center gap-1.5 font-semibold text-slate-600 cursor-pointer select-none">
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
                            onClick={() => handleDismiss(false)}
                            className="rounded-xl px-3 py-1.5 font-bold text-slate-600 hover:bg-slate-200/70 transition-colors"
                        >
                            Skip
                        </button>
                        <button
                            type="button"
                            disabled={isFirst}
                            onClick={() => setSlideIdx((prev) => Math.max(0, prev - 1))}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                        >
                            <ChevronLeft className="h-3.5 w-3.5" />
                            Previous
                        </button>
                        {isLast ? (
                            <button
                                type="button"
                                onClick={handleOpenTargetAndDismiss}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 font-bold text-white shadow-xs hover:opacity-95"
                            >
                                Open Lesson Notes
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

