"use client";

import { useState, useTransition, useEffect } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
    ArrowLeft, ChevronLeft, ChevronRight, Check, Loader2,
    CalendarDays, Brain, Heart, Users, Star, MessageSquare, Plus, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
    upsertDaysOpened,
    upsertStudentReportData,
    addCustomClub,
    addCustomPrefectPosition,
    addCustomClassPosition,
} from "@/app/actions/report-sheet";

// ─── Types ──────────────────────────────────────────────────────────────────

interface Props {
    student: any;
    classTeacherRole: any;
    activeSession: any;
    activeTerm: any;
    sharedAttendance: any;
    reportData: any;
    clubs: any[];
    prefects: any[];
    positions: any[];
    prevStudentId: string | null;
    nextStudentId: string | null;
    currentIndex: number;
    totalStudents: number;
}

const STAGES = [
    { id: 1, label: "Attendance", icon: CalendarDays },
    { id: 2, label: "Psychomotor", icon: Brain },
    { id: 3, label: "Affective", icon: Heart },
    { id: 4, label: "Clubs", icon: Users },
    { id: 5, label: "Prefect & Position", icon: Star },
    { id: 6, label: "Comment", icon: MessageSquare },
];

const PSY_TRAITS = [
    { key: "psyNeatness", label: "Neatness" },
    { key: "psyPoliteness", label: "Politeness" },
    { key: "psyPunctuality", label: "Punctuality" },
    { key: "psyCreativity", label: "Creativity" },
    { key: "psySports", label: "Sports" },
    { key: "psyHandwriting", label: "Handwriting" },
    { key: "psyVerbalFluency", label: "Verbal Fluency" },
];

const AFF_TRAITS = [
    { key: "affAttentiveness", label: "Attentiveness" },
    { key: "affHonesty", label: "Honesty" },
    { key: "affCooperation", label: "Cooperation" },
    { key: "affPerseverance", label: "Perseverance" },
];

const SCALE_LABELS: Record<number, string> = {
    1: "Poor",
    2: "Fair",
    3: "Good",
    4: "Very Good",
    5: "Excellent",
};

// ─── Scale Tick Component ────────────────────────────────────────────────────

function ScaleTick({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
    return (
        <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
                <button
                    key={n}
                    type="button"
                    onClick={() => onChange(n)}
                    className={cn(
                        "h-8 w-8 rounded-lg text-xs font-black border-2 transition-all",
                        value === n
                            ? "bg-primary text-white border-primary shadow-md scale-110"
                            : "bg-white text-slate-400 border-slate-200 hover:border-primary/50 hover:text-primary"
                    )}
                    title={SCALE_LABELS[n]}
                >
                    {n}
                </button>
            ))}
            {value !== null && (
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500 ml-2">
                    {SCALE_LABELS[value!]}
                </span>
            )}
        </div>
    );
}

// ─── Main Wizard ─────────────────────────────────────────────────────────────

export function ReportSheetWizard({
    student, classTeacherRole, activeSession, activeTerm,
    sharedAttendance, reportData, clubs: initialClubs,
    prefects: initialPrefects, positions: initialPositions,
    prevStudentId, nextStudentId, currentIndex, totalStudents,
}: Props) {
    const [stage, setStage] = useState(1);
    const [isPending, startTransition] = useTransition();
    const [savingStage, setSavingStage] = useState<number | null>(null);

    // ── Stage 1: Attendance
    const [daysOpened, setDaysOpened] = useState<string>(String(sharedAttendance?.daysOpened ?? ""));
    const [daysPresent, setDaysPresent] = useState<string>(String(reportData?.daysPresent ?? ""));

    // ── Stage 2: Psychomotor
    const [psyScores, setPsyScores] = useState<Record<string, number | null>>({
        psyNeatness: reportData?.psyNeatness ?? null,
        psyPoliteness: reportData?.psyPoliteness ?? null,
        psyPunctuality: reportData?.psyPunctuality ?? null,
        psyCreativity: reportData?.psyCreativity ?? null,
        psySports: reportData?.psySports ?? null,
        psyHandwriting: reportData?.psyHandwriting ?? null,
        psyVerbalFluency: reportData?.psyVerbalFluency ?? null,
    });

    // ── Stage 3: Affective
    const [affScores, setAffScores] = useState<Record<string, number | null>>({
        affAttentiveness: reportData?.affAttentiveness ?? null,
        affHonesty: reportData?.affHonesty ?? null,
        affCooperation: reportData?.affCooperation ?? null,
        affPerseverance: reportData?.affPerseverance ?? null,
    });

    // ── Stage 4: Clubs
    const [clubs, setClubs] = useState<any[]>(initialClubs);
    const [selectedClubs, setSelectedClubs] = useState<string[]>(reportData?.clubs ?? []);
    const [newClubInput, setNewClubInput] = useState("");

    // ── Stage 5: Prefect / Class Position
    const [prefects, setPrefects] = useState<any[]>(initialPrefects);
    const [positions, setPositions] = useState<any[]>(initialPositions);
    const [selectedPrefects, setSelectedPrefects] = useState<string[]>(reportData?.prefectRoles ?? []);
    const [classPosition, setClassPosition] = useState<string>(reportData?.classPosition ?? "");
    const [newPrefectInput, setNewPrefectInput] = useState("");
    const [newPositionInput, setNewPositionInput] = useState("");

    // ── Stage 6: Comment
    const [comment, setComment] = useState<string>(reportData?.teacherComment ?? "");

    // ── Stage completion tracking
    function getStageComplete(s: number): boolean {
        switch (s) {
            case 1: return daysPresent !== "" && daysPresent !== "0";
            case 2: return PSY_TRAITS.some((t) => psyScores[t.key] !== null);
            case 3: return AFF_TRAITS.some((t) => affScores[t.key] !== null);
            case 4: return selectedClubs.length > 0;
            case 5: return selectedPrefects.length > 0 || classPosition !== "";
            case 6: return comment.trim().length > 0;
            default: return false;
        }
    }

    const daysAbsent = daysOpened !== "" && daysPresent !== ""
        ? Math.max(0, Number(daysOpened) - Number(daysPresent))
        : null;

    // ── Save helpers
    async function saveAttendance() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(1);
        const doOp = async () => {
            const [r1, r2] = await Promise.all([
                daysOpened !== "" ? upsertDaysOpened(activeTerm.id, activeSession.id, Number(daysOpened)) : Promise.resolve({ success: true }),
                upsertStudentReportData(student.id, activeTerm.id, activeSession.id, {
                    daysPresent: daysPresent !== "" ? Number(daysPresent) : null,
                }),
            ]);
            if ((r1 as any).error || (r2 as any).error) throw new Error((r1 as any).error || (r2 as any).error);
        };
        startTransition(async () => {
            try {
                await doOp();
                toast.success("Attendance saved");
                setSavingStage(null);
                setStage(2);
            } catch (e: any) {
                toast.error(e.message || "Failed to save");
                setSavingStage(null);
            }
        });
    }

    async function savePsychomotor() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(2);
        startTransition(async () => {
            const res = await upsertStudentReportData(student.id, activeTerm.id, activeSession.id, psyScores);
            if ((res as any).error) { toast.error((res as any).error); }
            else { toast.success("Psychomotor scores saved"); setStage(3); }
            setSavingStage(null);
        });
    }

    async function saveAffective() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(3);
        startTransition(async () => {
            const res = await upsertStudentReportData(student.id, activeTerm.id, activeSession.id, affScores);
            if ((res as any).error) { toast.error((res as any).error); }
            else { toast.success("Affective scores saved"); setStage(4); }
            setSavingStage(null);
        });
    }

    async function saveClubs() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(4);
        startTransition(async () => {
            const res = await upsertStudentReportData(student.id, activeTerm.id, activeSession.id, { clubs: selectedClubs });
            if ((res as any).error) { toast.error((res as any).error); }
            else { toast.success("Clubs saved"); setStage(5); }
            setSavingStage(null);
        });
    }

    async function savePrefectPosition() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(5);
        startTransition(async () => {
            const res = await upsertStudentReportData(student.id, activeTerm.id, activeSession.id, {
                prefectRoles: selectedPrefects,
                classPosition: classPosition || null,
            });
            if ((res as any).error) { toast.error((res as any).error); }
            else { toast.success("Prefect & Position saved"); setStage(6); }
            setSavingStage(null);
        });
    }

    async function saveComment() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(6);
        startTransition(async () => {
            const res = await upsertStudentReportData(student.id, activeTerm.id, activeSession.id, { teacherComment: comment });
            if ((res as any).error) { toast.error((res as any).error); }
            else { toast.success("Comment saved! All stages complete 🎉"); }
            setSavingStage(null);
        });
    }

    async function handleAddClub() {
        if (!newClubInput.trim()) return;
        const res = await addCustomClub(newClubInput.trim());
        if ((res as any).error) { toast.error((res as any).error); return; }
        setClubs((prev) => [...prev, (res as any).club].sort((a, b) => a.name.localeCompare(b.name)));
        setNewClubInput("");
        toast.success("Club added");
    }

    async function handleAddPrefect() {
        if (!newPrefectInput.trim()) return;
        const res = await addCustomPrefectPosition(newPrefectInput.trim());
        if ((res as any).error) { toast.error((res as any).error); return; }
        setPrefects((prev) => [...prev, (res as any).position].sort((a, b) => a.name.localeCompare(b.name)));
        setNewPrefectInput("");
        toast.success("Prefect position added");
    }

    async function handleAddPosition() {
        if (!newPositionInput.trim()) return;
        const res = await addCustomClassPosition(newPositionInput.trim());
        if ((res as any).error) { toast.error((res as any).error); return; }
        setPositions((prev) => [...prev, (res as any).pos].sort((a, b) => a.name.localeCompare(b.name)));
        setNewPositionInput("");
        toast.success("Class position added");
    }

    const completedCount = STAGES.filter((s) => getStageComplete(s.id)).length;
    const overallProgress = Math.round((completedCount / STAGES.length) * 100);

    // ── Render ─────────────────────────────────────────────────────────────

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-10">
            {/* Header nav */}
            <div className="flex items-start justify-between">
                <div>
                    <div className="flex items-center gap-2 -ml-2 mb-2">
                        <Button variant="ghost" size="sm" asChild className="h-8 px-2 rounded-lg text-slate-500 hover:text-slate-900">
                            <Link href="/class/report-sheet"><ArrowLeft className="h-4 w-4 mr-1" /> Back</Link>
                        </Button>
                        <span className="text-slate-200">|</span>
                        {prevStudentId ? (
                            <Button variant="ghost" size="sm" asChild className="h-8 px-2.5 rounded-lg text-slate-500 hover:text-slate-900">
                                <Link href={`/class/report-sheet/${prevStudentId}`}>
                                    <ChevronLeft className="h-4 w-4" />
                                    <span className="text-[10px] font-black uppercase tracking-widest">Prev</span>
                                </Link>
                            </Button>
                        ) : (
                            <span className="inline-flex items-center h-8 px-2.5 text-slate-300 text-[10px] font-black uppercase tracking-widest cursor-not-allowed">
                                <ChevronLeft className="h-4 w-4" /> Prev
                            </span>
                        )}
                        {nextStudentId ? (
                            <Button variant="ghost" size="sm" asChild className="h-8 px-2.5 rounded-lg text-slate-500 hover:text-slate-900">
                                <Link href={`/class/report-sheet/${nextStudentId}`}>
                                    <span className="text-[10px] font-black uppercase tracking-widest">Next</span>
                                    <ChevronRight className="h-4 w-4" />
                                </Link>
                            </Button>
                        ) : (
                            <span className="inline-flex items-center h-8 px-2.5 text-slate-300 text-[10px] font-black uppercase tracking-widest cursor-not-allowed">
                                Next <ChevronRight className="h-4 w-4" />
                            </span>
                        )}
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">
                            {currentIndex + 1} / {totalStudents}
                        </span>
                    </div>
                    <h1 className="text-2xl font-black tracking-tight text-slate-900 uppercase">
                        {student.lastName}, {student.firstName}
                    </h1>
                    <p className="text-slate-400 font-bold text-xs uppercase tracking-widest mt-0.5">
                        {student.admissionNumber} &bull; Report Sheet &bull; {activeTerm?.name}
                    </p>
                </div>
                {/* Overall progress badge */}
                <div className="flex flex-col items-end gap-1">
                    <span className={cn(
                        "text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-full border",
                        completedCount === 6
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-amber-50 text-amber-700 border-amber-200"
                    )}>
                        {completedCount === 6 ? "✓ All Complete" : `${completedCount}/6 Stages`}
                    </span>
                    <div className="flex items-center gap-1 w-32">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div className={cn("h-full rounded-full transition-all", completedCount === 6 ? "bg-emerald-500" : "bg-primary")}
                                style={{ width: `${overallProgress}%` }} />
                        </div>
                        <span className="text-[9px] font-black text-slate-400">{overallProgress}%</span>
                    </div>
                </div>
            </div>

            {/* Stage stepper */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                    {STAGES.map((s, i) => {
                        const Icon = s.icon;
                        const isActive = stage === s.id;
                        const isDone = getStageComplete(s.id);
                        return (
                            <button
                                key={s.id}
                                onClick={() => setStage(s.id)}
                                className={cn(
                                    "flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap shrink-0",
                                    isActive ? "bg-primary text-white shadow" :
                                        isDone ? "bg-emerald-50 text-emerald-700 border border-emerald-200" :
                                            "text-slate-400 hover:bg-slate-50"
                                )}
                            >
                                {isDone && !isActive ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
                                {s.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* No active session */}
            {(!activeSession || !activeTerm) && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 text-center">
                    <p className="font-bold text-amber-800">No active session or term found.</p>
                </div>
            )}

            {/* ── Stage 1: Attendance ── */}
            {stage === 1 && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-6">
                    <SectionHeader icon={CalendarDays} title="Attendance" subtitle="Fill the number of school days and days present" />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Days School Opened</label>
                            <p className="text-[9px] text-slate-400">Shared across all students. Fill once.</p>
                            <input
                                type="number" min={0} max={365}
                                value={daysOpened}
                                onChange={(e) => setDaysOpened(e.target.value)}
                                placeholder="e.g. 65"
                                className="w-full h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 bg-slate-50"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Days Present</label>
                            <p className="text-[9px] text-slate-400">Individual for this student.</p>
                            <input
                                type="number" min={0} max={Number(daysOpened) || 365}
                                value={daysPresent}
                                onChange={(e) => setDaysPresent(e.target.value)}
                                placeholder="e.g. 60"
                                className="w-full h-11 rounded-xl border border-slate-200 px-4 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 bg-slate-50"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Days Absent</label>
                            <p className="text-[9px] text-slate-400">Auto-calculated.</p>
                            <div className="w-full h-11 rounded-xl border border-slate-100 px-4 flex items-center bg-slate-50">
                                <span className="text-sm font-black text-slate-400">
                                    {daysAbsent !== null ? daysAbsent : "—"}
                                </span>
                            </div>
                        </div>
                    </div>

                    <StageActions
                        onSave={saveAttendance}
                        isSaving={savingStage === 1}
                        canSkipToStage={(s) => setStage(s)}
                        currentStage={1}
                    />
                </div>
            )}

            {/* ── Stage 2: Psychomotor ── */}
            {stage === 2 && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-6">
                    <SectionHeader icon={Brain} title="Psychomotor Domain" subtitle="Rate practical / physical skills — scale 1 (Poor) to 5 (Excellent)" />
                    <div className="space-y-4">
                        {PSY_TRAITS.map((t) => (
                            <div key={t.key} className="flex items-center justify-between gap-4 py-2 border-b border-slate-50 last:border-0">
                                <span className="text-sm font-bold text-slate-700 w-36 shrink-0">{t.label}</span>
                                <ScaleTick
                                    value={(psyScores[t.key] as number | null) ?? null}
                                    onChange={(v) => setPsyScores((p) => ({ ...p, [t.key]: v }))}
                                />
                            </div>
                        ))}
                    </div>
                    <StageActions onSave={savePsychomotor} isSaving={savingStage === 2} canSkipToStage={setStage} currentStage={2} />
                </div>
            )}

            {/* ── Stage 3: Affective ── */}
            {stage === 3 && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-6">
                    <SectionHeader icon={Heart} title="Affective Domain" subtitle="Rate character &amp; social skills — scale 1 (Poor) to 5 (Excellent)" />
                    <div className="space-y-4">
                        {AFF_TRAITS.map((t) => (
                            <div key={t.key} className="flex items-center justify-between gap-4 py-2 border-b border-slate-50 last:border-0">
                                <span className="text-sm font-bold text-slate-700 w-36 shrink-0">{t.label}</span>
                                <ScaleTick
                                    value={(affScores[t.key] as number | null) ?? null}
                                    onChange={(v) => setAffScores((p) => ({ ...p, [t.key]: v }))}
                                />
                            </div>
                        ))}
                    </div>
                    <StageActions onSave={saveAffective} isSaving={savingStage === 3} canSkipToStage={setStage} currentStage={3} />
                </div>
            )}

            {/* ── Stage 4: Clubs ── */}
            {stage === 4 && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-6">
                    <SectionHeader icon={Users} title="School Clubs" subtitle="Select the clubs this student belongs to" />
                    <div className="flex flex-wrap gap-2">
                        {clubs.map((c: any) => {
                            const selected = selectedClubs.includes(c.name);
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setSelectedClubs((p) => selected ? p.filter((x) => x !== c.name) : [...p, c.name])}
                                    className={cn(
                                        "px-3 py-1.5 rounded-full text-xs font-black border transition-all",
                                        selected ? "bg-primary text-white border-primary" : "bg-white text-slate-600 border-slate-200 hover:border-primary/50"
                                    )}
                                >
                                    {selected && <Check className="inline h-3 w-3 mr-1" />}{c.name}
                                </button>
                            );
                        })}
                    </div>
                    {/* Add custom club */}
                    <div className="flex gap-2">
                        <input
                            type="text"
                            value={newClubInput}
                            onChange={(e) => setNewClubInput(e.target.value)}
                            placeholder="Add custom club..."
                            className="flex-1 h-9 rounded-xl border border-slate-200 px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30"
                            onKeyDown={(e) => e.key === "Enter" && handleAddClub()}
                        />
                        <Button type="button" variant="outline" size="sm" onClick={handleAddClub} className="rounded-xl h-9">
                            <Plus className="h-3.5 w-3.5 mr-1" /> Add
                        </Button>
                    </div>
                    {selectedClubs.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {selectedClubs.map((c) => (
                                <span key={c} className="flex items-center gap-1 bg-primary/10 text-primary text-[10px] font-black px-2 py-1 rounded-full">
                                    {c}
                                    <button onClick={() => setSelectedClubs((p) => p.filter((x) => x !== c))}><X className="h-3 w-3" /></button>
                                </span>
                            ))}
                        </div>
                    )}
                    <StageActions onSave={saveClubs} isSaving={savingStage === 4} canSkipToStage={setStage} currentStage={4} />
                </div>
            )}

            {/* ── Stage 5: Prefect & Class Position ── */}
            {stage === 5 && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-6">
                    <SectionHeader icon={Star} title="Prefect Roles &amp; Class Position" subtitle="Mark any leadership roles this student holds" />

                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Prefect Positions (multi-select)</p>
                        <div className="flex flex-wrap gap-2">
                            {prefects.map((p: any) => {
                                const sel = selectedPrefects.includes(p.name);
                                return (
                                    <button key={p.id} type="button"
                                        onClick={() => setSelectedPrefects((prev) => sel ? prev.filter((x) => x !== p.name) : [...prev, p.name])}
                                        className={cn("px-3 py-1.5 rounded-full text-xs font-black border transition-all",
                                            sel ? "bg-primary text-white border-primary" : "bg-white text-slate-600 border-slate-200 hover:border-primary/50")}>
                                        {sel && <Check className="inline h-3 w-3 mr-1" />}{p.name}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex gap-2 mt-3">
                            <input type="text" value={newPrefectInput} onChange={(e) => setNewPrefectInput(e.target.value)}
                                placeholder="Add custom prefect position..." onKeyDown={(e) => e.key === "Enter" && handleAddPrefect()}
                                className="flex-1 h-9 rounded-xl border border-slate-200 px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30" />
                            <Button type="button" variant="outline" size="sm" onClick={handleAddPrefect} className="rounded-xl h-9">
                                <Plus className="h-3.5 w-3.5 mr-1" /> Add
                            </Button>
                        </div>
                    </div>

                    <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Class Leadership Title (single-select)</p>
                        <div className="flex flex-wrap gap-2">
                            {positions.map((p: any) => {
                                const sel = classPosition === p.name;
                                return (
                                    <button key={p.id} type="button"
                                        onClick={() => setClassPosition(sel ? "" : p.name)}
                                        className={cn("px-3 py-1.5 rounded-full text-xs font-black border transition-all",
                                            sel ? "bg-violet-600 text-white border-violet-600" : "bg-white text-slate-600 border-slate-200 hover:border-violet-300")}>
                                        {sel && <Check className="inline h-3 w-3 mr-1" />}{p.name}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex gap-2 mt-3">
                            <input type="text" value={newPositionInput} onChange={(e) => setNewPositionInput(e.target.value)}
                                placeholder="Add custom class position..." onKeyDown={(e) => e.key === "Enter" && handleAddPosition()}
                                className="flex-1 h-9 rounded-xl border border-slate-200 px-3 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/30" />
                            <Button type="button" variant="outline" size="sm" onClick={handleAddPosition} className="rounded-xl h-9">
                                <Plus className="h-3.5 w-3.5 mr-1" /> Add
                            </Button>
                        </div>
                    </div>

                    <StageActions onSave={savePrefectPosition} isSaving={savingStage === 5} canSkipToStage={setStage} currentStage={5} />
                </div>
            )}

            {/* ── Stage 6: Comment ── */}
            {stage === 6 && (
                <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-6">
                    <SectionHeader icon={MessageSquare} title="Class Teacher Comment" subtitle="Write a personal remark for this student's report sheet" />
                    <div className="space-y-2">
                        <textarea
                            rows={5}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="e.g. A diligent and focused student who has shown remarkable improvement..."
                            className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 bg-slate-50 resize-none"
                        />
                        <p className="text-[10px] text-slate-400 text-right">{comment.length} characters</p>
                    </div>
                    <StageActions onSave={saveComment} isSaving={savingStage === 6} canSkipToStage={setStage} currentStage={6} isLast />
                </div>
            )}
        </div>
    );
}

// ─── Helper sub-components ───────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title, subtitle }: { icon: any; title: string; subtitle: string }) {
    return (
        <div className="flex items-start gap-4">
            <div className="p-2.5 bg-primary/10 text-primary rounded-xl shrink-0">
                <Icon className="h-5 w-5" />
            </div>
            <div>
                <h2 className="font-black text-slate-900 text-lg leading-tight">{title}</h2>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mt-0.5"
                    dangerouslySetInnerHTML={{ __html: subtitle }} />
            </div>
        </div>
    );
}

function StageActions({
    onSave, isSaving, canSkipToStage, currentStage, isLast,
}: {
    onSave: () => void;
    isSaving: boolean;
    canSkipToStage: (s: number) => void;
    currentStage: number;
    isLast?: boolean;
}) {
    return (
        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <Button variant="ghost" size="sm" onClick={() => canSkipToStage(currentStage - 1)}
                disabled={currentStage === 1}
                className="rounded-xl text-slate-500 font-bold text-xs uppercase tracking-widest h-9">
                <ChevronLeft className="h-4 w-4 mr-1" /> Back
            </Button>
            <Button onClick={onSave} disabled={isSaving}
                className="rounded-xl font-black text-xs uppercase tracking-widest h-9 px-5">
                {isSaving ? <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> Saving…</> :
                    isLast ? <><Check className="h-3.5 w-3.5 mr-2" /> Save & Finish</> :
                        <><Check className="h-3.5 w-3.5 mr-2" /> Save & Continue</>}
            </Button>
        </div>
    );
}
