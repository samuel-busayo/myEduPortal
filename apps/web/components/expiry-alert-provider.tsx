"use client";

import {
    useState, useTransition, useCallback, useMemo, useEffect
} from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
    AlertTriangle, CalendarX, GraduationCap, ChevronRight,
    Check, X, RotateCcw, Search, ChevronDown, ChevronUp,
    Users, Loader2, Trophy, ArrowRight, Clock, RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { SerializedExpiry } from "@/app/actions/expiry-check";
import { snoozeExpiry } from "@/app/actions/expiry-check";
import { createSession, createTerm, toggleSessionStatus } from "@/app/actions/admin-academics";
import { getPromotionData, savePromotion } from "@/app/actions/promotion";
import { suggestNextClassId } from "@/lib/class-utils";
import type { PromotionDecision } from "@/app/actions/promotion";
import { saveWizardProgress, clearWizardProgress } from "@/app/actions/wizard-progress";

// --- Types -------------------------------------------------------------------

type PromotionAction = "PROMOTED" | "REPEATED" | "GRADUATED" | "PENDING";

interface Decision {
    action: PromotionAction;
    toClassId?: string;
    toClassArmId?: string | null;
}

type Decisions = Record<string, Decision>;

interface StudentEntry {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    passportPhoto: string | null;
    classId: string;
    className: string;
    classArmId: string | null;
    classArmName: string | null;
    sessionAverage: number | null;
    belowThreshold: boolean | null;
}

interface ClassData {
    id: string;
    name: string;
    arms: Array<{ id: string; name: string }>;
}

// --- Main Provider ------------------------------------------------------------

export function ExpiryAlertProvider({ expiryData }: { expiryData: SerializedExpiry }) {
    const [dismissed, setDismissed] = useState(false);
    const isActive = Boolean(expiryData && !dismissed);

    useEffect(() => {
        if (typeof document === "undefined") return;
        if (isActive) {
            document.body.dataset.expiryAlertActive = "true";
        } else {
            delete document.body.dataset.expiryAlertActive;
        }
        window.dispatchEvent(
            new CustomEvent("schmgt-expiry-alert-change", { detail: { active: isActive } })
        );
        return () => {
            delete document.body.dataset.expiryAlertActive;
            window.dispatchEvent(
                new CustomEvent("schmgt-expiry-alert-change", { detail: { active: false } })
            );
        };
    }, [isActive]);

    if (!isActive || !expiryData) return null;
    if (expiryData.type === "TERM") {
        return <TermExpiryModal data={expiryData} onDismiss={() => setDismissed(true)} />;
    }
    if (expiryData.type === "WIZARD_RESUME") {
        return <SessionExpiryWizard
            data={{ type: "SESSION", session: expiryData.session }}
            resumeStep={expiryData.step as 1 | 2 | 3 | 4}
            resumeSessionId={expiryData.newSessionId}
            resumeDecisions={expiryData.decisions as Decisions}
            onDismiss={() => setDismissed(true)}
        />;
    }
    return <SessionExpiryWizard data={expiryData} onDismiss={() => setDismissed(true)} />;
}

// --- Term Expiry Modal --------------------------------------------------------

function TermExpiryModal({ data, onDismiss }: { data: Extract<SerializedExpiry, { type: "TERM" }>; onDismiss: () => void }) {
    const [view, setView] = useState<"main" | "create">("main");
    const [termName, setTermName] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [loading, startTransition] = useTransition();

    const endDateFormatted = new Date(data.term.endDate).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

    const handleCreate = () => {
        if (!termName || !startDate || !endDate) return;
        startTransition(async () => {
            await createTerm(termName, data.session.id, new Date(startDate), new Date(endDate));
            onDismiss();
        });
    };

    const handleSnooze = () => {
        startTransition(async () => {
            await snoozeExpiry(data.term.id, "TERM");
            onDismiss();
        });
    };

    return (
        <Dialog open modal>
            <DialogContent
                data-expiry-modal="true"
                overlayClassName="z-[260]"
                className="z-[260] sm:max-w-md rounded-3xl border-0 shadow-2xl p-0 overflow-hidden"
                onInteractOutside={(e) => e.preventDefault()}
            >
                <div className="bg-gradient-to-br from-amber-500 to-orange-500 px-6 pt-6 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="bg-white/20 rounded-2xl p-2.5"><CalendarX className="h-6 w-6 text-white" /></div>
                        <div>
                            <p className="text-white/80 text-xs font-black uppercase tracking-widest">Term Ended</p>
                            <h2 className="text-white font-black text-xl leading-tight">{data.term.name}</h2>
                        </div>
                    </div>
                    <p className="text-white/80 text-sm mt-2 font-medium">Ended on {endDateFormatted} - {data.session.name}</p>
                </div>

                {view === "main" ? (
                    <div className="px-6 py-5 space-y-4">
                        <p className="text-slate-600 text-sm font-medium">
                            The current term has elapsed. Would you like to create the next term now?
                        </p>
                        <div className="space-y-2">
                            <Button className="w-full bg-primary text-white font-bold rounded-xl h-11" onClick={() => setView("create")}>
                                <RefreshCw className="h-4 w-4 mr-2" /> Create Next Term
                            </Button>
                            <div className="grid grid-cols-2 gap-2">
                                <Button variant="outline" className="rounded-xl h-10 font-bold text-slate-600 border-slate-200" onClick={onDismiss}>
                                    Skip for Now
                                </Button>
                                <Button variant="outline" className="rounded-xl h-10 font-bold text-amber-600 border-amber-200 bg-amber-50 hover:bg-amber-100" onClick={handleSnooze} disabled={loading}>
                                    <Clock className="h-3.5 w-3.5 mr-1.5" /> Remind Me Later
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="px-6 py-5 space-y-4">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Term Name</Label>
                            <Input placeholder="e.g. Second Term" value={termName} onChange={e => setTermName(e.target.value)} className="h-10 rounded-xl" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Start Date</Label>
                                <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="h-10 rounded-xl" />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">End Date</Label>
                                <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="h-10 rounded-xl" />
                            </div>
                        </div>
                        <DialogFooter className="gap-2">
                            <Button variant="outline" className="rounded-xl" onClick={() => setView("main")}>Back</Button>
                            <Button className="rounded-xl font-bold bg-primary text-white" onClick={handleCreate} disabled={loading || !termName || !startDate || !endDate}>
                                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null} Create Term
                            </Button>
                        </DialogFooter>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

// --- Session Expiry Wizard ----------------------------------------------------

type WizardStep = 1 | 2 | 3 | 4;

function SessionExpiryWizard({
    data, onDismiss, resumeStep, resumeSessionId, resumeDecisions,
}: {
    data: Extract<SerializedExpiry, { type: "SESSION" }>;
    onDismiss: () => void;
    resumeStep?: 1 | 2 | 3 | 4;
    resumeSessionId?: string | null;
    resumeDecisions?: Decisions;
}) {
    const [step, setStep] = useState<WizardStep>(resumeStep ?? 1);
    const [newSessionId, setNewSessionId] = useState<string | null>(resumeSessionId ?? null);
    const [promotionData, setPromotionData] = useState<{ students: StudentEntry[]; allClasses: ClassData[]; threshold: number } | null>(null);
    const [decisions, setDecisions] = useState<Decisions>(resumeDecisions ?? {});
    const [summary, setSummary] = useState<{ promoted: number; repeated: number; graduated: number } | null>(null);
    const [isPending, startTransition] = useTransition();

    // Auto-save decisions to DB whenever they change while on step 3
    useEffect(() => {
        if (step === 3 && newSessionId && Object.keys(decisions).length > 0) {
            const t = setTimeout(() => {
                saveWizardProgress({
                    step: 3,
                    newSessionId,
                    decisions: decisions as Record<string, unknown>,
                    sessionName: data.session.name,
                    expiringSessionId: data.session.id,
                });
            }, 1500); // debounce 1.5s
            return () => clearTimeout(t);
        }
    }, [decisions, step, newSessionId, data.session.id, data.session.name]);

    // Auto-load promotion data if resuming at step 3
    useEffect(() => {
        if ((resumeStep === 3) && !promotionData) {
            handlePromotionDataLoad();
        }
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const handleSnooze = () => {
        startTransition(async () => {
            await snoozeExpiry(data.session.id, "SESSION");
            onDismiss();
        });
    };

    const handlePromotionDataLoad = useCallback(() => {
        startTransition(async () => {
            const d = await getPromotionData(data.session.id);
            setPromotionData(d as any);
        });
    }, [data.session.id]);

    const handleSavePromotion = () => {
        const dec: PromotionDecision[] = Object.entries(decisions)
            .filter(([, d]) => d.action !== "PENDING")
            .map(([studentId, d]) => ({
                studentId,
                action: d.action as any,
                toClassId: d.toClassId,
                toClassArmId: d.toClassArmId,
            }));
        const promoted = dec.filter(d => d.action === "PROMOTED").length;
        const repeated = dec.filter(d => d.action === "REPEATED").length;
        const graduated = dec.filter(d => d.action === "GRADUATED").length;
        startTransition(async () => {
            await savePromotion(dec, data.session.id);
            await clearWizardProgress();
            setSummary({ promoted, repeated, graduated });
            setStep(4);
        });
    };

    const STEPS = ["Create Session", "Setup Terms", "Promotion Exercise", "Summary"];

    return (
        <Dialog open modal>
            <DialogContent
                data-expiry-modal="true"
                overlayClassName="z-[260]"
                className="z-[260] max-w-4xl w-[95vw] rounded-3xl border-0 shadow-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]"
                onInteractOutside={(e) => e.preventDefault()}
                onEscapeKeyDown={(e) => e.preventDefault()}
            >
                {/* Header */}
                <div className="bg-gradient-to-r from-primary to-indigo-700 px-6 pt-5 pb-4 shrink-0">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                            <div className="bg-white/20 rounded-2xl p-2"><AlertTriangle className="h-5 w-5 text-white" /></div>
                            <div>
                                <p className="text-white/80 text-[10px] font-black uppercase tracking-widest">Session Ended</p>
                                <h2 className="text-white font-black text-lg leading-tight">{data.session.name} Has Concluded</h2>
                            </div>
                        </div>
                        {step === 1 && (
                            <Button variant="ghost" size="sm" className="text-white/70 hover:text-white hover:bg-white/10 text-xs font-bold rounded-lg h-8" onClick={handleSnooze} disabled={isPending}>
                                <Clock className="h-3 w-3 mr-1" /> Remind me next login
                            </Button>
                        )}
                    </div>
                    {/* Step indicator */}
                    <div className="flex items-center gap-0">
                        {STEPS.map((label, i) => {
                            const n = i + 1;
                            const done = n < step;
                            const active = n === step;
                            return (
                                <div key={n} className="flex items-center flex-1 min-w-0">
                                    <div className={cn("flex items-center gap-1.5 shrink-0", active ? "text-white" : done ? "text-white/60" : "text-white/30")}>
                                        <div className={cn("h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-black border-2",
                                            active ? "bg-white text-primary border-white" : done ? "bg-white/20 border-white/40 text-white" : "border-white/20 text-white/30")}>
                                            {done ? <Check className="h-3 w-3" /> : n}
                                        </div>
                                        <span className={cn("text-[10px] font-bold whitespace-nowrap hidden sm:block", active ? "text-white" : "text-white/50")}>{label}</span>
                                    </div>
                                    {i < STEPS.length - 1 && <div className={cn("h-px flex-1 mx-2", done ? "bg-white/40" : "bg-white/15")} />}
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Step content */}
                <div className="flex-1 overflow-y-auto">
                    {step === 1 && <Step1CreateSession expiringSessionId={data.session.id} expiringSessionName={data.session.name} onCreated={(id) => {
                        setNewSessionId(id);
                        setStep(2);
                        saveWizardProgress({ step: 2, newSessionId: id, sessionName: data.session.name, expiringSessionId: data.session.id });
                    }} />}
                    {step === 2 && newSessionId && <Step2CreateTerms sessionId={newSessionId} onNext={() => {
                        setStep(3);
                        handlePromotionDataLoad();
                        saveWizardProgress({ step: 3, newSessionId, sessionName: data.session.name, expiringSessionId: data.session.id });
                    }} onSkip={() => {
                        setStep(3);
                        handlePromotionDataLoad();
                        saveWizardProgress({ step: 3, newSessionId, sessionName: data.session.name, expiringSessionId: data.session.id });
                    }} />}
                    {step === 3 && (
                        promotionData
                            ? <Step3PromotionExercise
                                expiringSessionName={data.session.name}
                                students={promotionData.students}
                                allClasses={promotionData.allClasses}
                                threshold={promotionData.threshold}
                                decisions={decisions}
                                setDecisions={setDecisions}
                                onComplete={handleSavePromotion}
                                isSaving={isPending}
                              />
                            : <div className="flex flex-col items-center justify-center py-20 gap-3">
                                <Loader2 className="h-8 w-8 animate-spin text-primary" />
                                <p className="text-slate-500 font-bold text-sm">Loading student data...</p>
                              </div>
                    )}
                    {step === 4 && summary && <Step4Summary summary={summary} onClose={onDismiss} />}
                </div>
            </DialogContent>
        </Dialog>
    );
}

// --- Step 1: Create New Session -----------------------------------------------

function Step1CreateSession({ expiringSessionId, expiringSessionName, onCreated }: { expiringSessionId: string; expiringSessionName: string; onCreated: (id: string) => void }) {
    const [name, setName] = useState("");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [makeActive, setMakeActive] = useState(true);
    const [error, setError] = useState("");
    const [isPending, startTransition] = useTransition();

    const handleCreate = () => {
        if (!name.trim() || !startDate || !endDate) { setError("All fields are required."); return; }
        setError("");
        startTransition(async () => {
            const res = await createSession(name.trim(), new Date(startDate), new Date(endDate), makeActive);
            if (res?.error) { setError(res.error as string); return; }
            // If not already active (not set in createSession), deactivate old session separately
            if (!makeActive) await toggleSessionStatus(expiringSessionId, false);
            onCreated((res as any).id ?? "new");
        });
    };

    return (
        <div className="px-6 py-6 space-y-5">
            <div>
                <h3 className="text-lg font-black text-slate-900">Create the New Academic Session</h3>
                <p className="text-slate-500 text-sm mt-0.5">Set up the next session to replace <span className="font-bold text-slate-700">{expiringSessionName}</span>.</p>
            </div>
            {error && <div className="bg-rose-50 border border-rose-200 text-rose-600 text-sm font-bold rounded-xl px-4 py-2.5">{error}</div>}
            <div className="space-y-4">
                <div className="space-y-1.5">
                    <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Session Name</Label>
                    <Input placeholder="e.g. 2026/2027" value={name} onChange={e => setName(e.target.value)} className="h-11 rounded-xl" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                        <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">Start Date</Label>
                        <Input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="h-11 rounded-xl" />
                    </div>
                    <div className="space-y-1.5">
                        <Label className="text-xs font-bold uppercase tracking-wider text-slate-500">End Date</Label>
                        <Input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="h-11 rounded-xl" />
                    </div>
                </div>
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-primary/5 border border-primary/15">
                    <div>
                        <p className="text-sm font-bold text-slate-800">Set as Active Session</p>
                        <p className="text-[11px] text-slate-400">Deactivates the current session immediately</p>
                    </div>
                    <button type="button" onClick={() => setMakeActive(v => !v)}
                        className={cn("relative inline-flex h-6 w-11 items-center rounded-full transition-colors", makeActive ? "bg-primary" : "bg-slate-300")}>
                        <span className={cn("inline-block h-4 w-4 rounded-full bg-white shadow transition-transform", makeActive ? "translate-x-6" : "translate-x-1")} />
                    </button>
                </div>
            </div>
            <div className="pt-2">
                <Button className="w-full h-12 font-black rounded-xl bg-primary text-white text-sm" onClick={handleCreate} disabled={isPending || !name || !startDate || !endDate}>
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Create Session & Continue <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
            </div>
        </div>
    );
}

// --- Step 2: Create Terms (Optional) -----------------------------------------

interface TermDraft {
    name: string;
    startDate: string;
    endDate: string;
}

function Step2CreateTerms({ sessionId, onNext, onSkip }: { sessionId: string; onNext: () => void; onSkip: () => void }) {
    const defaultTerms: TermDraft[] = [
        { name: "First Term", startDate: "", endDate: "" },
        { name: "Second Term", startDate: "", endDate: "" },
        { name: "Third Term", startDate: "", endDate: "" },
    ];
    const [terms, setTerms] = useState<TermDraft[]>(defaultTerms);
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState("");

    const updateTerm = (i: number, field: keyof TermDraft, value: string) => {
        setTerms(prev => prev.map((t, idx) => idx === i ? { ...t, [field]: value } : t));
    };

    const filledTerms = terms.filter(t => t.name && t.startDate && t.endDate);

    const handleCreate = () => {
        if (filledTerms.length === 0) { setError("Fill in at least one term."); return; }
        setError("");
        startTransition(async () => {
            for (const t of filledTerms) {
                await createTerm(t.name, sessionId, new Date(t.startDate), new Date(t.endDate));
            }
            onNext();
        });
    };

    return (
        <div className="px-6 py-6 space-y-5">
            <div>
                <h3 className="text-lg font-black text-slate-900">Set Up Terms for the New Session</h3>
                <p className="text-slate-500 text-sm mt-0.5">Configure the academic terms. Leave fields blank to skip a term.</p>
            </div>
            {error && <div className="bg-rose-50 border border-rose-200 text-rose-600 text-sm font-bold rounded-xl px-4 py-2.5">{error}</div>}
            <div className="space-y-3">
                {terms.map((t, i) => (
                    <div key={i} className="border border-slate-200 rounded-2xl p-4 space-y-3 bg-slate-50/50">
                        <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-black">{i + 1}</div>
                            <Input
                                value={t.name}
                                onChange={e => updateTerm(i, "name", e.target.value)}
                                placeholder={`Term ${i + 1} name`}
                                className="h-9 rounded-xl font-bold flex-1"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label className="text-[10px] font-bold uppercase text-slate-400">Start</Label>
                                <Input type="date" value={t.startDate} onChange={e => updateTerm(i, "startDate", e.target.value)} className="h-9 rounded-xl" />
                            </div>
                            <div className="space-y-1">
                                <Label className="text-[10px] font-bold uppercase text-slate-400">End</Label>
                                <Input type="date" value={t.endDate} onChange={e => updateTerm(i, "endDate", e.target.value)} className="h-9 rounded-xl" />
                            </div>
                        </div>
                    </div>
                ))}
            </div>
            <div className="flex items-center gap-3 pt-2">
                <Button variant="outline" className="rounded-xl font-bold text-slate-500 border-slate-200 h-11" onClick={onSkip}>
                    Skip for Now
                </Button>
                <Button className="flex-1 h-11 font-black rounded-xl bg-primary text-white" onClick={handleCreate} disabled={isPending || filledTerms.length === 0}>
                    {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                    Create {filledTerms.length > 0 ? `${filledTerms.length} Term${filledTerms.length > 1 ? "s" : ""}` : "Terms"} & Continue <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
            </div>
        </div>
    );
}

// --- Step 3: Promotion Exercise -----------------------------------------------

type ExerciseView = "byClass" | "individual";

function Step3PromotionExercise({
    expiringSessionName, students, allClasses, threshold,
    decisions, setDecisions, onComplete, isSaving,
}: {
    expiringSessionName: string;
    students: StudentEntry[];
    allClasses: ClassData[];
    threshold: number;
    decisions: Decisions;
    setDecisions: React.Dispatch<React.SetStateAction<Decisions>>;
    onComplete: () => void;
    isSaving: boolean;
}) {
    const [view, setView] = useState<ExerciseView>("byClass");
    const [search, setSearch] = useState("");

    const decided = Object.values(decisions).filter(d => d.action !== "PENDING").length;
    const total = students.length;
    const pct = total > 0 ? Math.round((decided / total) * 100) : 0;

    const setDecision = useCallback((studentId: string, decision: Decision) => {
        setDecisions(prev => ({ ...prev, [studentId]: decision }));
    }, [setDecisions]);

    // Batch set decisions for a group of students
    const batchDecide = useCallback((studentIds: string[], action: "PROMOTED" | "REPEATED" | "GRADUATED", toClassId?: string, toClassArmId?: string | null) => {
        setDecisions(prev => {
            const next = { ...prev };
            for (const id of studentIds) {
                next[id] = { action, toClassId, toClassArmId };
            }
            return next;
        });
    }, [setDecisions]);

    // Group students by class + arm (arm-aware grouping)
    const byClass = useMemo(() => {
        const map: Record<string, { className: string; classId: string; armId: string | null; armName: string | null; students: StudentEntry[] }> = {};
        for (const s of students) {
            const key = s.classId + "||" + (s.classArmId ?? "__none__");
            if (!map[key]) map[key] = { className: s.className, classId: s.classId, armId: s.classArmId ?? null, armName: s.classArmName ?? null, students: [] };
            map[key]!.students.push(s);
        }
        return Object.values(map).sort((a, b) => {
            const cn = a.className.localeCompare(b.className);
            if (cn !== 0) return cn;
            return (a.armName ?? "").localeCompare(b.armName ?? "");
        });
    }, [students]);

    const filteredStudents = useMemo(() => {
        if (!search) return students;
        const q = search.toLowerCase();
        return students.filter(s =>
            s.firstName.toLowerCase().includes(q) ||
            s.lastName.toLowerCase().includes(q) ||
            s.admissionNumber.toLowerCase().includes(q)
        );
    }, [students, search]);

    return (
        <div className="flex flex-col h-full">
            {/* Sticky toolbar */}
            <div className="px-6 py-4 border-b border-slate-100 bg-white sticky top-0 z-10 space-y-3">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="font-black text-slate-900 text-base">Promotion Exercise</h3>
                        <p className="text-[11px] text-slate-400 font-medium">{expiringSessionName} - {decided}/{total} students actioned</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className={cn("text-sm font-black px-3 py-1.5 rounded-xl border",
                            pct === 100 ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-600 border-slate-200")}>
                            {pct}%
                        </div>
                    </div>
                </div>
                {/* Progress bar */}
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
                {/* View toggle + threshold note */}
                <div className="flex items-center justify-between">
                    <div className="flex bg-slate-100 rounded-xl p-0.5 gap-0.5">
                        {([["byClass", "By Class"], ["individual", "Individual"]] as const).map(([v, label]) => (
                            <button key={v} onClick={() => setView(v)}
                                className={cn("px-3 py-1.5 rounded-[10px] text-xs font-bold transition-colors",
                                    view === v ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-700")}>
                                {label}
                            </button>
                        ))}
                    </div>
                    <span className="text-[10px] text-slate-400 font-bold">
                        <span className="inline-block h-2 w-2 rounded-full bg-rose-400 mr-1" />Below {threshold}% threshold (guide only)
                    </span>
                </div>
                {view === "individual" && (
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                        <Input
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search by name or admission number..."
                            className="pl-9 h-9 rounded-xl"
                        />
                    </div>
                )}
            </div>

            {/* Student list */}
            <div className="flex-1 px-6 py-4 space-y-3 overflow-y-auto">
                {view === "byClass" && byClass.map(group => (
                    <ClassGroup
                        key={group.classId + "||" + (group.armId ?? "__none__")}
                        group={group}
                        allClasses={allClasses}
                        decisions={decisions}
                        setDecision={setDecision}
                        batchDecide={batchDecide}
                    />
                ))}
                {view === "individual" && filteredStudents.map(s => (
                    <StudentRow
                        key={s.id}
                        student={s}
                        allClasses={allClasses}
                        decision={decisions[s.id]}
                        onDecide={(d) => setDecision(s.id, d)}
                        showClass
                    />
                ))}
                {view === "individual" && filteredStudents.length === 0 && (
                    <div className="text-center py-12 text-slate-400 font-bold text-sm">No students found.</div>
                )}
            </div>

            {/* Footer CTA */}
            <div className="px-6 py-4 border-t border-slate-100 bg-white shrink-0">
                <Button
                    className="w-full h-12 font-black rounded-xl bg-primary text-white text-sm"
                    onClick={onComplete}
                    disabled={isSaving || decided === 0}
                >
                    {isSaving
                        ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Applying decisions...</>
                        : <><Trophy className="h-4 w-4 mr-2" /> Complete Exercise ({decided} actioned) <ChevronRight className="h-4 w-4 ml-1" /></>
                    }
                </Button>
                {pct < 100 && decided > 0 && (
                    <p className="text-center text-[11px] text-amber-600 font-bold mt-2">
                        {total - decided} student{total - decided > 1 ? "s" : ""} still pending - you can complete with partial decisions
                    </p>
                )}
            </div>
        </div>
    );
}

// --- ClassGroup (By Class accordion) -----------------------------------------

function ClassGroup({
    group, allClasses, decisions, setDecision, batchDecide,
}: {
    group: { className: string; classId: string; armId: string | null; armName: string | null; students: StudentEntry[] };
    allClasses: ClassData[];
    decisions: Decisions;
    setDecision: (id: string, d: Decision) => void;
    batchDecide: (ids: string[], action: "PROMOTED" | "REPEATED" | "GRADUATED", toClassId?: string, toClassArmId?: string | null) => void;
}) {
    // Display label: "Year 8 --- Arm A" when arm exists, otherwise just "Year 8"
    const groupLabel = group.armName ? group.className + " - " + group.armName : group.className;
    const [open, setOpen] = useState(true);
    const [batchTarget, setBatchTarget] = useState<"PROMOTED" | "REPEATED" | "GRADUATED" | null>(null);
    const [batchClassId, setBatchClassId] = useState("");
    const [batchArmId, setBatchArmId] = useState("");

    const ids = group.students.map(s => s.id);
    const decidedCount = ids.filter(id => decisions[id] && decisions[id].action !== "PENDING").length;

    const suggestedClassId = suggestNextClassId(group.className, allClasses) ?? "";
    const batchArms = allClasses.find(c => c.id === batchClassId)?.arms ?? [];

    // Pre-select the matching arm in the destination class (same arm name as source)
    const suggestMatchingArmId = (targetClassId: string) => {
        if (!group.armName) return "";
        const targetArms = allClasses.find(c => c.id === targetClassId)?.arms ?? [];
        const match = targetArms.find(a => a.name.trim().toLowerCase() === group.armName!.trim().toLowerCase());
        return match?.id ?? "";
    };

    const applyBatch = (action: "PROMOTED" | "REPEATED" | "GRADUATED") => {
        if (action === "PROMOTED") {
            setBatchTarget("PROMOTED");
            setBatchClassId(suggestedClassId);
            // Pre-select the arm with the same name in the destination class
            setBatchArmId(suggestedClassId ? suggestMatchingArmId(suggestedClassId) : "");
        } else {
            batchDecide(ids, action);
        }
    };

    const confirmBatchPromote = () => {
        if (!batchClassId) return;
        batchDecide(ids, "PROMOTED", batchClassId, batchArmId || null);
        setBatchTarget(null);
        setBatchClassId("");
        setBatchArmId("");
    };

    return (
        <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-sm">
            {/* Header row */}
            <div className="px-4 py-3 bg-slate-50/70 border-b border-slate-100 flex items-center justify-between gap-3 flex-wrap">
                <button className="flex items-center gap-2 flex-1 min-w-0" onClick={() => setOpen(v => !v)}>
                    <span className="font-black text-slate-900 text-sm truncate">{groupLabel}</span>
                    <Badge variant="secondary" className="text-[10px] font-black rounded-lg px-2 py-0.5 bg-slate-100 text-slate-500 shrink-0">
                        {decidedCount}/{group.students.length}
                    </Badge>
                    {open ? <ChevronUp className="h-3.5 w-3.5 text-slate-400 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
                </button>
                {/* Batch actions */}
                <div className="flex items-center gap-1.5 shrink-0">
                    <button onClick={() => applyBatch("PROMOTED")}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary/10 text-primary text-[10px] font-black hover:bg-primary/20 transition-colors">
                        <ArrowRight className="h-3 w-3" /> Promote All
                    </button>
                    <button onClick={() => applyBatch("REPEATED")}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 text-[10px] font-black hover:bg-amber-100 transition-colors">
                        <RotateCcw className="h-3 w-3" /> Repeat All
                    </button>
                    <button onClick={() => applyBatch("GRADUATED")}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-50 text-violet-700 text-[10px] font-black hover:bg-violet-100 transition-colors">
                        <GraduationCap className="h-3 w-3" /> Graduate All
                    </button>
                </div>
            </div>

            {/* Batch promote destination picker */}
            {batchTarget === "PROMOTED" && (
                <div className="px-4 py-3 bg-primary/5 border-b border-primary/10 flex items-end gap-3 flex-wrap">
                    <div className="flex-1 min-w-[140px] space-y-1">
                        <Label className="text-[10px] font-black uppercase text-primary/70">Promote {groupLabel} To (Class)</Label>
                        <select value={batchClassId} onChange={e => { setBatchClassId(e.target.value); setBatchArmId(suggestMatchingArmId(e.target.value)); }}
                            className="w-full h-9 rounded-xl border border-primary/20 bg-white text-sm font-bold px-3 focus:outline-none focus:ring-2 focus:ring-primary/30">
                            <option value="">Select class...</option>
                            {allClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    {batchArms.length > 0 && (
                        <div className="flex-1 min-w-[120px] space-y-1">
                            <Label className="text-[10px] font-black uppercase text-primary/70">Arm (Optional)</Label>
                            <select value={batchArmId} onChange={e => setBatchArmId(e.target.value)}
                                className="w-full h-9 rounded-xl border border-primary/20 bg-white text-sm font-bold px-3 focus:outline-none focus:ring-2 focus:ring-primary/30">
                                <option value="">No specific arm</option>
                                {batchArms.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                            </select>
                        </div>
                    )}
                    <div className="flex gap-2 shrink-0">
                        <Button size="sm" className="rounded-xl bg-primary text-white font-bold h-9" onClick={confirmBatchPromote} disabled={!batchClassId}>
                            <Check className="h-3.5 w-3.5 mr-1" /> Apply
                        </Button>
                        <Button size="sm" variant="outline" className="rounded-xl h-9 font-bold" onClick={() => setBatchTarget(null)}>
                            <X className="h-3.5 w-3.5" />
                        </Button>
                    </div>
                </div>
            )}

            {/* Student rows */}
            {open && (
                <div className="divide-y divide-slate-50">
                    {group.students.map(s => (
                        <StudentRow
                            key={s.id}
                            student={s}
                            allClasses={allClasses}
                            decision={decisions[s.id]}
                            onDecide={(d) => setDecision(s.id, d)}
                            showClass={false}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

// --- StudentRow ---------------------------------------------------------------

function StudentRow({
    student, allClasses, decision, onDecide, showClass,
}: {
    student: StudentEntry;
    allClasses: ClassData[];
    decision?: Decision;
    onDecide: (d: Decision) => void;
    showClass: boolean;
}) {
    const [showPicker, setShowPicker] = useState(false);
    const [pickedClass, setPickedClass] = useState("");
    const [pickedArm, setPickedArm] = useState("");

    const suggestedClassId = suggestNextClassId(student.className, allClasses) ?? "";
    const pickerArms = allClasses.find(c => c.id === pickedClass)?.arms ?? [];

    useEffect(() => {
        if (showPicker && !pickedClass) setPickedClass(suggestedClassId);
    }, [showPicker, suggestedClassId, pickedClass]);

    const confirmPromote = () => {
        if (!pickedClass) return;
        onDecide({ action: "PROMOTED", toClassId: pickedClass, toClassArmId: pickedArm || null });
        setShowPicker(false);
        setPickedClass("");
        setPickedArm("");
    };

    const action = decision?.action ?? "PENDING";
    const initials = `${student.firstName[0] ?? ""}${student.lastName[0] ?? ""}`.toUpperCase();

    const scoreColor = student.belowThreshold === true
        ? "text-rose-500 bg-rose-50"
        : student.belowThreshold === false
        ? "text-emerald-600 bg-emerald-50"
        : "text-slate-400 bg-slate-50";

    const dotColor = student.belowThreshold === true ? "bg-rose-400" : student.belowThreshold === false ? "bg-emerald-400" : "bg-slate-300";

    return (
        <div className="px-4 py-2.5">
            <div className="flex items-center gap-3">
                {/* Avatar */}
                <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xs font-black shrink-0">
                    {initials}
                </div>
                {/* Name + info */}
                <div className="flex-1 min-w-0">
                    <p className="font-black text-slate-900 text-sm leading-tight truncate">
                        {student.lastName}, {student.firstName}
                    </p>
                    <p className="text-[10px] text-slate-400 font-bold truncate">
                        {student.admissionNumber}{showClass ? ` - ${student.className}${student.classArmName ? " " + student.classArmName : ""}` : ""}
                    </p>
                </div>
                {/* Score badge */}
                <div className={cn("flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-black shrink-0", scoreColor)}>
                    <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", dotColor)} />
                    {student.sessionAverage !== null ? `${student.sessionAverage}%` : "-"}
                </div>
                {/* Action buttons */}
                {action === "PENDING" ? (
                    <div className="flex items-center gap-1 shrink-0">
                        <button onClick={() => setShowPicker(v => !v)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary/10 text-primary text-[10px] font-black hover:bg-primary/20 transition-colors">
                            <ArrowRight className="h-3 w-3" /> Promote
                        </button>
                        <button onClick={() => onDecide({ action: "REPEATED" })}
                            className="px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-700 text-[10px] font-black hover:bg-amber-100 transition-colors">
                            <RotateCcw className="h-3 w-3" />
                        </button>
                        <button onClick={() => onDecide({ action: "GRADUATED" })}
                            className="px-2.5 py-1.5 rounded-lg bg-violet-50 text-violet-700 text-[10px] font-black hover:bg-violet-100 transition-colors">
                            <GraduationCap className="h-3 w-3" />
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 shrink-0">
                        <ActionBadge decision={decision!} allClasses={allClasses} />
                        <button onClick={() => { onDecide({ action: "PENDING" }); setShowPicker(false); }}
                            className="h-6 w-6 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center hover:bg-slate-200 transition-colors">
                            <X className="h-3 w-3" />
                        </button>
                    </div>
                )}
            </div>
            {/* Inline promote picker */}
            {showPicker && action === "PENDING" && (
                <div className="mt-2 ml-11 p-3 rounded-xl bg-primary/5 border border-primary/10 flex items-end gap-2 flex-wrap">
                    <div className="flex-1 min-w-[130px] space-y-1">
                        <Label className="text-[10px] font-black uppercase text-primary/70">Promote to</Label>
                        <select value={pickedClass} onChange={e => { setPickedClass(e.target.value); setPickedArm(""); }}
                            className="w-full h-9 rounded-xl border border-primary/20 bg-white text-sm font-bold px-3 focus:outline-none focus:ring-2 focus:ring-primary/30">
                            <option value="">Select class...</option>
                            {allClasses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    {pickerArms.length > 0 && (
                        <div className="flex-1 min-w-[100px] space-y-1">
                            <Label className="text-[10px] font-black uppercase text-primary/70">Arm</Label>
                            <select value={pickedArm} onChange={e => setPickedArm(e.target.value)}
                                className="w-full h-9 rounded-xl border border-primary/20 bg-white text-sm font-bold px-3 focus:outline-none focus:ring-2 focus:ring-primary/30">
                                <option value="">Any</option>
                                {pickerArms.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                            </select>
                        </div>
                    )}
                    <Button size="sm" className="rounded-xl bg-primary text-white font-bold h-9" onClick={confirmPromote} disabled={!pickedClass}>
                        <Check className="h-3.5 w-3.5 mr-1" /> Confirm
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-xl h-9 font-bold" onClick={() => setShowPicker(false)}>
                        <X className="h-3.5 w-3.5" />
                    </Button>
                </div>
            )}
        </div>
    );
}

function ActionBadge({ decision, allClasses }: { decision: Decision; allClasses: ClassData[] }) {
    if (decision.action === "PROMOTED") {
        const cls = allClasses.find(c => c.id === decision.toClassId);
        const arm = cls?.arms.find(a => a.id === decision.toClassArmId);
        return (
            <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-primary/10 text-primary text-[10px] font-black">
                <ArrowRight className="h-3 w-3" />
                {cls?.name ?? "?"}{arm ? " " + arm.name : ""}
            </span>
        );
    }
    if (decision.action === "REPEATED") {
        return <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 text-amber-700 text-[10px] font-black"><RotateCcw className="h-3 w-3" /> Repeat</span>;
    }
    return <span className="flex items-center gap-1 px-2 py-1 rounded-lg bg-violet-50 text-violet-700 text-[10px] font-black"><GraduationCap className="h-3 w-3" /> Graduated</span>;
}

// --- Step 4: Summary ----------------------------------------------------------

function Step4Summary({ summary, onClose }: { summary: { promoted: number; repeated: number; graduated: number }; onClose: () => void }) {
    const total = summary.promoted + summary.repeated + summary.graduated;
    return (
        <div className="px-6 py-10 flex flex-col items-center text-center gap-6">
            <div className="h-20 w-20 rounded-3xl bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center">
                <Trophy className="h-10 w-10 text-emerald-500" />
            </div>
            <div>
                <h3 className="text-2xl font-black text-slate-900">Exercise Complete!</h3>
                <p className="text-slate-500 text-sm mt-1 font-medium">{total} students have been processed for the new session.</p>
            </div>
            <div className="grid grid-cols-3 gap-4 w-full max-w-sm">
                {[
                    { label: "Promoted", value: summary.promoted, color: "bg-primary/10 text-primary", icon: ArrowRight },
                    { label: "Repeated", value: summary.repeated, color: "bg-amber-50 text-amber-700", icon: RotateCcw },
                    { label: "Graduated", value: summary.graduated, color: "bg-violet-50 text-violet-700", icon: GraduationCap },
                ].map(({ label, value, color, icon: Icon }) => (
                    <div key={label} className={cn("rounded-2xl p-4 flex flex-col items-center gap-1.5", color)}>
                        <Icon className="h-5 w-5 opacity-70" />
                        <p className="text-2xl font-black">{value}</p>
                        <p className="text-[10px] font-black uppercase tracking-wider opacity-70">{label}</p>
                    </div>
                ))}
            </div>
            <Button className="w-full max-w-sm h-12 font-black rounded-xl bg-primary text-white" onClick={onClose}>
                <Check className="h-4 w-4 mr-2" /> Close & Continue to Dashboard
            </Button>
        </div>
    );
}

