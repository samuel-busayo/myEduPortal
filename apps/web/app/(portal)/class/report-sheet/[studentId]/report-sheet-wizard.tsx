"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn, formatStudentFullName } from "@/lib/utils";
import {
    upsertDaysOpened,
    upsertStudentReportData,
    addCustomClub,
    addCustomPrefectPosition,
    addCustomClassPosition,
} from "@/app/actions/report-sheet";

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
    { id: 1, label: "Attendance" },
    { id: 2, label: "Psychomotor" },
    { id: 3, label: "Affective" },
    { id: 4, label: "Clubs" },
    { id: 5, label: "Prefect & Position" },
    { id: 6, label: "Comment" },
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

function ScaleTick({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
    return (
        <div className="flex flex-wrap items-center gap-1.5">
            {[1, 2, 3, 4, 5].map((n) => (
                <button
                    key={n}
                    type="button"
                    onClick={() => onChange(n)}
                    className={cn(
                        "h-9 w-9 rounded-lg text-xs font-black border-2 transition-colors tabular-nums",
                        value === n
                            ? "bg-primary text-white border-primary shadow-xs"
                            : "bg-white text-slate-700 border-slate-200 hover:border-primary/60 hover:text-primary"
                    )}
                    title={SCALE_LABELS[n]}
                >
                    {n}
                </button>
            ))}
            {value !== null && (
                <span className="text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg ml-1">
                    {SCALE_LABELS[value]}
                </span>
            )}
        </div>
    );
}

export function ReportSheetWizard({
    student,
    classTeacherRole,
    activeSession,
    activeTerm,
    sharedAttendance,
    reportData,
    clubs: initialClubs,
    prefects: initialPrefects,
    positions: initialPositions,
    prevStudentId,
    nextStudentId,
    currentIndex,
    totalStudents,
}: Props) {
    const [stage, setStage] = useState(1);
    const [, startTransition] = useTransition();
    const [savingStage, setSavingStage] = useState<number | null>(null);

    // Stage 1: Attendance
    const [daysOpened, setDaysOpened] = useState<string>(String(sharedAttendance?.daysOpened ?? ""));
    const [daysPresent, setDaysPresent] = useState<string>(String(reportData?.daysPresent ?? ""));

    // Stage 2: Psychomotor
    const [psyScores, setPsyScores] = useState<Record<string, number | null>>({
        psyNeatness: reportData?.psyNeatness ?? null,
        psyPoliteness: reportData?.psyPoliteness ?? null,
        psyPunctuality: reportData?.psyPunctuality ?? null,
        psyCreativity: reportData?.psyCreativity ?? null,
        psySports: reportData?.psySports ?? null,
        psyHandwriting: reportData?.psyHandwriting ?? null,
        psyVerbalFluency: reportData?.psyVerbalFluency ?? null,
    });

    // Stage 3: Affective
    const [affScores, setAffScores] = useState<Record<string, number | null>>({
        affAttentiveness: reportData?.affAttentiveness ?? null,
        affHonesty: reportData?.affHonesty ?? null,
        affCooperation: reportData?.affCooperation ?? null,
        affPerseverance: reportData?.affPerseverance ?? null,
    });

    // Stage 4: Clubs
    const [clubs, setClubs] = useState<any[]>(initialClubs);
    const [selectedClubs, setSelectedClubs] = useState<string[]>(reportData?.clubs ?? []);
    const [newClubInput, setNewClubInput] = useState("");

    // Stage 5: Prefect & Class Position
    const [prefects, setPrefects] = useState<any[]>(initialPrefects);
    const [positions, setPositions] = useState<any[]>(initialPositions);
    const [selectedPrefects, setSelectedPrefects] = useState<string[]>(reportData?.prefectRoles ?? []);
    const [classPosition, setClassPosition] = useState<string>(reportData?.classPosition ?? "");
    const [newPrefectInput, setNewPrefectInput] = useState("");
    const [newPositionInput, setNewPositionInput] = useState("");

    // Stage 6: Comment
    const [comment, setComment] = useState<string>(reportData?.teacherComment ?? "");

    function getStageComplete(s: number): boolean {
        switch (s) {
            case 1:
                return daysPresent !== "" && daysPresent !== "0";
            case 2:
                return PSY_TRAITS.some((t) => psyScores[t.key] !== null);
            case 3:
                return AFF_TRAITS.some((t) => affScores[t.key] !== null);
            case 4:
                return selectedClubs.length > 0;
            case 5:
                return selectedPrefects.length > 0 || classPosition !== "";
            case 6:
                return comment.trim().length > 0;
            default:
                return false;
        }
    }

    const daysAbsent =
        daysOpened !== "" && daysPresent !== ""
            ? Math.max(0, Number(daysOpened) - Number(daysPresent))
            : null;

    async function saveAttendance() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(1);
        const doOp = async () => {
            const [r1, r2] = await Promise.all([
                daysOpened !== ""
                    ? upsertDaysOpened(activeTerm.id, activeSession.id, Number(daysOpened))
                    : Promise.resolve({ success: true }),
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
            if ((res as any).error) {
                toast.error((res as any).error);
            } else {
                toast.success("Psychomotor scores saved");
                setStage(3);
            }
            setSavingStage(null);
        });
    }

    async function saveAffective() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(3);
        startTransition(async () => {
            const res = await upsertStudentReportData(student.id, activeTerm.id, activeSession.id, affScores);
            if ((res as any).error) {
                toast.error((res as any).error);
            } else {
                toast.success("Affective scores saved");
                setStage(4);
            }
            setSavingStage(null);
        });
    }

    async function saveClubs() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(4);
        startTransition(async () => {
            const res = await upsertStudentReportData(student.id, activeTerm.id, activeSession.id, {
                clubs: selectedClubs,
            });
            if ((res as any).error) {
                toast.error((res as any).error);
            } else {
                toast.success("Clubs saved");
                setStage(5);
            }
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
            if ((res as any).error) {
                toast.error((res as any).error);
            } else {
                toast.success("Prefect & Position saved");
                setStage(6);
            }
            setSavingStage(null);
        });
    }

    async function saveComment() {
        if (!activeTerm || !activeSession) return;
        setSavingStage(6);
        startTransition(async () => {
            const res = await upsertStudentReportData(student.id, activeTerm.id, activeSession.id, {
                teacherComment: comment,
            });
            if ((res as any).error) {
                toast.error((res as any).error);
            } else {
                toast.success("Comment saved! All report stages updated.");
            }
            setSavingStage(null);
        });
    }

    async function handleAddClub() {
        if (!newClubInput.trim()) return;
        const res = await addCustomClub(newClubInput.trim());
        if ((res as any).error) {
            toast.error((res as any).error);
            return;
        }
        setClubs((prev) => [...prev, (res as any).club].sort((a, b) => a.name.localeCompare(b.name)));
        setNewClubInput("");
        toast.success("Club added");
    }

    async function handleAddPrefect() {
        if (!newPrefectInput.trim()) return;
        const res = await addCustomPrefectPosition(newPrefectInput.trim());
        if ((res as any).error) {
            toast.error((res as any).error);
            return;
        }
        setPrefects((prev) =>
            [...prev, (res as any).position].sort((a, b) => a.name.localeCompare(b.name))
        );
        setNewPrefectInput("");
        toast.success("Prefect position added");
    }

    async function handleAddPosition() {
        if (!newPositionInput.trim()) return;
        const res = await addCustomClassPosition(newPositionInput.trim());
        if ((res as any).error) {
            toast.error((res as any).error);
            return;
        }
        setPositions((prev) => [...prev, (res as any).pos].sort((a, b) => a.name.localeCompare(b.name)));
        setNewPositionInput("");
        toast.success("Class position added");
    }

    const completedCount = STAGES.filter((s) => getStageComplete(s.id)).length;
    const overallProgress = Math.round((completedCount / STAGES.length) * 100);
    const fullName = formatStudentFullName(
        student.lastName,
        student.firstName,
        student.middleName
    );

    return (
        <div className="space-y-6 pb-12 max-w-5xl mx-auto">
            {/* Navigation & Student Pagination Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                    <Link href="/class/report-sheet" className="text-primary hover:underline">
                        ← Report Sheet Register
                    </Link>
                    <span className="text-slate-300">/</span>
                    <span className="text-slate-900 truncate max-w-[220px]">{fullName}</span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-lg tabular-nums">
                        {currentIndex + 1} of {totalStudents}
                    </span>
                    {prevStudentId ? (
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-9 px-3 rounded-xl border-slate-300 text-xs font-bold text-slate-800"
                        >
                            <Link href={`/class/report-sheet/${prevStudentId}`}>‹ Prev Student</Link>
                        </Button>
                    ) : (
                        <Button
                            variant="outline"
                            size="sm"
                            disabled
                            className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold"
                        >
                            ‹ Prev Student
                        </Button>
                    )}
                    {nextStudentId ? (
                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="h-9 px-3 rounded-xl border-slate-300 text-xs font-bold text-slate-800"
                        >
                            <Link href={`/class/report-sheet/${nextStudentId}`}>Next Student ›</Link>
                        </Button>
                    ) : (
                        <Button
                            variant="outline"
                            size="sm"
                            disabled
                            className="h-9 px-3 rounded-xl border-slate-200 text-xs font-bold"
                        >
                            Next Student ›
                        </Button>
                    )}
                </div>
            </div>

            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            Report Sheet Builder
                        </span>
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-slate-100 text-slate-800 border border-slate-200 font-mono">
                            {student.admissionNumber}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-slate-900 uppercase break-words">
                        {fullName}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium">
                        {classTeacherRole.class?.name}{" "}
                        {classTeacherRole.classArm?.name ?? "All Arms"} &bull;{" "}
                        {activeTerm?.name ?? "No Active Term"} &bull; {activeSession?.name ?? "No Active Session"}
                    </p>
                </div>

                {/* Overall Progress Block */}
                <div className="w-full lg:w-56 bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2 shrink-0">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span className="text-slate-700">{completedCount} of 6 Stages</span>
                        <span
                            className={cn(
                                "px-2 py-0.5 rounded-md border tabular-nums",
                                completedCount === 6
                                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                            )}
                        >
                            {overallProgress}%
                        </span>
                    </div>
                    <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
                        <div
                            className={cn(
                                "h-full rounded-full transition-all",
                                completedCount === 6 ? "bg-emerald-600" : "bg-primary"
                            )}
                            style={{ width: `${overallProgress}%` }}
                        />
                    </div>
                </div>
            </div>

            {/* Stage Stepper Pill Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-2.5 overflow-x-auto">
                <div className="flex items-center gap-1.5 min-w-max">
                    {STAGES.map((s) => {
                        const isActive = stage === s.id;
                        const isDone = getStageComplete(s.id);
                        return (
                            <button
                                key={s.id}
                                type="button"
                                onClick={() => setStage(s.id)}
                                className={cn(
                                    "px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 border",
                                    isActive
                                        ? "bg-primary text-white border-primary shadow-xs"
                                        : isDone
                                            ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                                )}
                            >
                                {s.id}. {s.label}
                                {isDone && !isActive ? " ✓" : ""}
                            </button>
                        );
                    })}
                </div>
            </div>

            {(!activeSession || !activeTerm) && (
                <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-center">
                    <p className="font-bold text-sm text-amber-900">
                        No active academic session or term is configured. Please contact the school administrator.
                    </p>
                </div>
            )}

            {/* Stage 1: Attendance */}
            {stage === 1 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6">
                    <SectionHeader
                        title="Stage 1: Term Attendance"
                        subtitle="Record school days opened (shared across your class) and this student's days present."
                    />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-800 block">
                                Days School Opened
                            </label>
                            <p className="text-xs text-slate-600">Shared for all students in this arm.</p>
                            <input
                                type="number"
                                min={0}
                                max={365}
                                value={daysOpened}
                                onChange={(e) => setDaysOpened(e.target.value)}
                                placeholder="e.g. 65"
                                className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/25 bg-white"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-800 block">Days Present</label>
                            <p className="text-xs text-slate-600">Specific to {student.firstName}.</p>
                            <input
                                type="number"
                                min={0}
                                max={Number(daysOpened) || 365}
                                value={daysPresent}
                                onChange={(e) => setDaysPresent(e.target.value)}
                                placeholder="e.g. 60"
                                className="w-full h-11 rounded-xl border border-slate-300 px-3.5 text-sm font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/25 bg-white"
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-bold text-slate-800 block">Days Absent</label>
                            <p className="text-xs text-slate-600">Automatically calculated.</p>
                            <div className="w-full h-11 rounded-xl border border-slate-200 px-3.5 flex items-center bg-slate-50">
                                <span className="text-sm font-black text-slate-900 tabular-nums">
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

            {/* Stage 2: Psychomotor */}
            {stage === 2 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6">
                    <SectionHeader
                        title="Stage 2: Psychomotor Domain"
                        subtitle="Rate practical and physical skills on a 1 (Poor) to 5 (Excellent) scale."
                    />
                    <div className="divide-y divide-slate-200/70">
                        {PSY_TRAITS.map((t) => (
                            <div
                                key={t.key}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 py-3.5"
                            >
                                <span className="text-sm font-bold text-slate-900 sm:w-44 shrink-0">
                                    {t.label}
                                </span>
                                <ScaleTick
                                    value={(psyScores[t.key] as number | null) ?? null}
                                    onChange={(v) => setPsyScores((p) => ({ ...p, [t.key]: v }))}
                                />
                            </div>
                        ))}
                    </div>
                    <StageActions
                        onSave={savePsychomotor}
                        isSaving={savingStage === 2}
                        canSkipToStage={setStage}
                        currentStage={2}
                    />
                </div>
            )}

            {/* Stage 3: Affective */}
            {stage === 3 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6">
                    <SectionHeader
                        title="Stage 3: Affective Domain"
                        subtitle="Rate character, behaviour, and social habits on a 1 (Poor) to 5 (Excellent) scale."
                    />
                    <div className="divide-y divide-slate-200/70">
                        {AFF_TRAITS.map((t) => (
                            <div
                                key={t.key}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 py-3.5"
                            >
                                <span className="text-sm font-bold text-slate-900 sm:w-44 shrink-0">
                                    {t.label}
                                </span>
                                <ScaleTick
                                    value={(affScores[t.key] as number | null) ?? null}
                                    onChange={(v) => setAffScores((p) => ({ ...p, [t.key]: v }))}
                                />
                            </div>
                        ))}
                    </div>
                    <StageActions
                        onSave={saveAffective}
                        isSaving={savingStage === 3}
                        canSkipToStage={setStage}
                        currentStage={3}
                    />
                </div>
            )}

            {/* Stage 4: Clubs */}
            {stage === 4 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6">
                    <SectionHeader
                        title="Stage 4: Co-Curricular Clubs"
                        subtitle="Select the clubs or societies this student actively participates in."
                    />
                    <div className="flex flex-wrap gap-2">
                        {clubs.map((c: any) => {
                            const selected = selectedClubs.includes(c.name);
                            return (
                                <button
                                    key={c.id}
                                    type="button"
                                    onClick={() =>
                                        setSelectedClubs((p) =>
                                            selected ? p.filter((x) => x !== c.name) : [...p, c.name]
                                        )
                                    }
                                    className={cn(
                                        "px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors",
                                        selected
                                            ? "bg-primary text-white border-primary"
                                            : "bg-white text-slate-700 border-slate-300 hover:border-primary/60"
                                    )}
                                >
                                    {selected ? `✓ ${c.name}` : c.name}
                                </button>
                            );
                        })}
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                        <input
                            type="text"
                            value={newClubInput}
                            onChange={(e) => setNewClubInput(e.target.value)}
                            placeholder="Add custom club name..."
                            className="flex-1 h-10 rounded-xl border border-slate-300 px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/25"
                            onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                    e.preventDefault();
                                    handleAddClub();
                                }
                            }}
                        />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleAddClub}
                            className="rounded-xl h-10 px-4 border-slate-300 text-xs font-bold text-slate-800"
                        >
                            + Add Club
                        </Button>
                    </div>

                    {selectedClubs.length > 0 && (
                        <div className="pt-2 border-t border-slate-200 space-y-2">
                            <p className="text-xs font-bold text-slate-700">Selected Clubs:</p>
                            <div className="flex flex-wrap gap-1.5">
                                {selectedClubs.map((c) => (
                                    <span
                                        key={c}
                                        className="inline-flex items-center gap-1.5 bg-primary/10 text-primary border border-primary/20 text-xs font-bold px-3 py-1 rounded-full"
                                    >
                                        {c}
                                        <button
                                            type="button"
                                            onClick={() => setSelectedClubs((p) => p.filter((x) => x !== c))}
                                            className="hover:text-rose-700 font-black"
                                            aria-label={`Remove ${c}`}
                                        >
                                            ×
                                        </button>
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    <StageActions
                        onSave={saveClubs}
                        isSaving={savingStage === 4}
                        canSkipToStage={setStage}
                        currentStage={4}
                    />
                </div>
            )}

            {/* Stage 5: Prefect & Class Position */}
            {stage === 5 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6">
                    <SectionHeader
                        title="Stage 5: Prefect Roles & Class Position"
                        subtitle="Assign any school prefect positions and class leadership titles held by this student."
                    />

                    <div className="space-y-3">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            School Prefect Positions (multi-select)
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {prefects.map((p: any) => {
                                const sel = selectedPrefects.includes(p.name);
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() =>
                                            setSelectedPrefects((prev) =>
                                                sel ? prev.filter((x) => x !== p.name) : [...prev, p.name]
                                            )
                                        }
                                        className={cn(
                                            "px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors",
                                            sel
                                                ? "bg-primary text-white border-primary"
                                                : "bg-white text-slate-700 border-slate-300 hover:border-primary/60"
                                        )}
                                    >
                                        {sel ? `✓ ${p.name}` : p.name}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="text"
                                value={newPrefectInput}
                                onChange={(e) => setNewPrefectInput(e.target.value)}
                                placeholder="Add custom prefect title..."
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleAddPrefect();
                                    }
                                }}
                                className="flex-1 h-10 rounded-xl border border-slate-300 px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/25"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleAddPrefect}
                                className="rounded-xl h-10 px-4 border-slate-300 text-xs font-bold text-slate-800"
                            >
                                + Add Prefect Role
                            </Button>
                        </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-slate-200">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-700">
                            Class Leadership Title (single-select)
                        </p>
                        <div className="flex flex-wrap gap-2">
                            {positions.map((p: any) => {
                                const sel = classPosition === p.name;
                                return (
                                    <button
                                        key={p.id}
                                        type="button"
                                        onClick={() => setClassPosition(sel ? "" : p.name)}
                                        className={cn(
                                            "px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors",
                                            sel
                                                ? "bg-violet-700 text-white border-violet-700"
                                                : "bg-white text-slate-700 border-slate-300 hover:border-violet-400"
                                        )}
                                    >
                                        {sel ? `✓ ${p.name}` : p.name}
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="text"
                                value={newPositionInput}
                                onChange={(e) => setNewPositionInput(e.target.value)}
                                placeholder="Add custom class position..."
                                onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleAddPosition();
                                    }
                                }}
                                className="flex-1 h-10 rounded-xl border border-slate-300 px-3.5 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/25"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleAddPosition}
                                className="rounded-xl h-10 px-4 border-slate-300 text-xs font-bold text-slate-800"
                            >
                                + Add Class Role
                            </Button>
                        </div>
                    </div>

                    <StageActions
                        onSave={savePrefectPosition}
                        isSaving={savingStage === 5}
                        canSkipToStage={setStage}
                        currentStage={5}
                    />
                </div>
            )}

            {/* Stage 6: Comment */}
            {stage === 6 && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-6">
                    <SectionHeader
                        title="Stage 6: Class Teacher Comment"
                        subtitle="Write a clear, constructive end-of-term remark for this student's report sheet."
                    />
                    <div className="space-y-2">
                        <textarea
                            rows={5}
                            value={comment}
                            onChange={(e) => setComment(e.target.value)}
                            placeholder="e.g. A diligent and focused student who has shown remarkable improvement this term..."
                            className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/25 bg-white resize-y"
                        />
                        <p className="text-xs font-semibold text-slate-600 text-right tabular-nums">
                            {comment.length} characters
                        </p>
                    </div>
                    <StageActions
                        onSave={saveComment}
                        isSaving={savingStage === 6}
                        canSkipToStage={setStage}
                        currentStage={6}
                        isLast
                    />
                </div>
            )}
        </div>
    );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
    return (
        <div className="pb-4 border-b border-slate-200">
            <h2 className="font-black text-slate-900 text-base sm:text-lg leading-tight">{title}</h2>
            <p className="text-xs sm:text-sm font-medium text-slate-600 mt-0.5">{subtitle}</p>
        </div>
    );
}

function StageActions({
    onSave,
    isSaving,
    canSkipToStage,
    currentStage,
    isLast,
}: {
    onSave: () => void;
    isSaving: boolean;
    canSkipToStage: (s: number) => void;
    currentStage: number;
    isLast?: boolean;
}) {
    return (
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 pt-4 border-t border-slate-200">
            <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => canSkipToStage(currentStage - 1)}
                disabled={currentStage === 1}
                className="rounded-xl border-slate-300 text-slate-800 font-bold text-xs h-10 px-4 w-full sm:w-auto"
            >
                ‹ Previous Stage
            </Button>
            <Button
                type="button"
                onClick={onSave}
                disabled={isSaving}
                className="rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs h-10 px-6 w-full sm:w-auto flex items-center justify-center gap-2"
            >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSaving
                    ? "Saving..."
                    : isLast
                        ? "Save & Complete Report Sheet"
                        : "Save & Continue →"}
            </Button>
        </div>
    );
}
