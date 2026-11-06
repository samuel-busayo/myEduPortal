"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createExam } from "@/app/actions/cbt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import Link from "next/link";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface Subject {
    id: string;
    name: string;
    classId: string;
    classArmId?: string | null;
}

interface ClassArm {
    id: string;
    name: string;
}

interface ClassItem {
    id: string;
    name: string;
    arms: ClassArm[];
    subjects: Subject[];
}

const ASSIGNMENT_FORMATS = [
    {
        id: "CBT" as const,
        code: "CBT",
        title: "Objective Assignment Quiz",
        gradingBadge: "Auto-Scored",
        description:
            "Multiple-choice homework drills and continuous assessment quizzes graded automatically upon submission.",
    },
    {
        id: "CBP" as const,
        code: "CBP",
        title: "Coursework & Practical Project",
        gradingBadge: "Teacher Rubric",
        description:
            "Written essays, lab reports, and take-home projects supporting rich-text answers and coursework file uploads.",
    },
    {
        id: "CBE" as const,
        code: "CBE",
        title: "Combined Dual Assignment",
        gradingBadge: "Hybrid Scoring",
        description:
            "Two-part coursework combining an auto-scored objective quiz section with a teacher-graded practical deliverable.",
    },
];

const SCORE_PRESETS = [10, 20, 30, 40, 50, 100];

const DURATION_PRESETS = [
    { label: "30m", value: 30 },
    { label: "1 Hr", value: 60 },
    { label: "1 Day", value: 1440 },
    { label: "3 Days", value: 4320 },
    { label: "1 Week", value: 10080 },
    { label: "2 Weeks", value: 20160 },
];

function toLocalDateTimeInput(date: Date): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
        date.getHours()
    )}:${pad(date.getMinutes())}`;
}

function formatDurationLabel(mins: number): string {
    if (!mins || mins <= 0) return "—";
    if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"}`;
    if (mins < 1440) {
        const hrs = Math.floor(mins / 60);
        const rem = mins % 60;
        return rem > 0 ? `${hrs}h ${rem}m` : `${hrs} hr${hrs === 1 ? "" : "s"}`;
    }
    const days = Math.floor(mins / 1440);
    const remHrs = Math.floor((mins % 1440) / 60);
    return remHrs > 0
        ? `${days}d ${remHrs}h (${mins.toLocaleString()} mins)`
        : `${days} day${days === 1 ? "" : "s"} (${mins.toLocaleString()} mins)`;
}

function formatDatePreview(val: string): string {
    if (!val) return "Not set";
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return "Invalid date";
    return d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function FieldLabel({
    label,
    required,
    hint,
}: {
    label: string;
    required?: boolean;
    hint?: string;
}) {
    return (
        <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <label className="text-xs font-semibold text-slate-700">
                {label}
                {required && <span className="text-rose-600 ml-0.5">*</span>}
            </label>
            {hint && <span className="text-[11px] text-slate-400">{hint}</span>}
        </div>
    );
}

export function CreateAssignmentForm({
    classes,
    role,
    defaultType,
}: {
    classes: ClassItem[];
    role: string;
    defaultType?: string;
}) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const rawDefault = (defaultType || "").toUpperCase();
    const initialCategory: "CBT" | "CBP" | "CBE" =
        rawDefault.endsWith("CBP") || rawDefault === "CBP"
            ? "CBP"
            : rawDefault.endsWith("CBE") || rawDefault === "CBE"
                ? "CBE"
                : rawDefault.endsWith("CBT")
                    ? "CBT"
                    : "CBP";

    const [category, setCategory] = useState<"CBT" | "CBP" | "CBE">(initialCategory);
    const [title, setTitle] = useState("");
    const [selectedClassId, setSelectedClassId] = useState("");
    const [targetArmIds, setTargetArmIds] = useState<string[]>([]);
    const [selectedSubjectId, setSelectedSubjectId] = useState("");

    const [standardTotalScore, setStandardTotalScore] = useState<number>(20);
    const [cbeCbtScore, setCbeCbtScore] = useState<number>(10);
    const [cbePracticalScore, setCbePracticalScore] = useState<number>(10);
    const [duration, setDuration] = useState<number>(1440);
    const [passMark, setPassMark] = useState<string>("50");
    const [startAt, setStartAt] = useState<string>("");
    const [endAt, setEndAt] = useState<string>("");
    const [instructions, setInstructions] = useState<string>("");
    const [shuffleItems, setShuffleItems] = useState<boolean>(false);

    const isTeacherRole = role === "TEACHER" || role === "CLASS_TEACHER";
    const backHref = isTeacherRole ? "/teacher/cbt" : "/admin/cbt";
    const isPractical = category === "CBP" || category === "CBE";

    const selectedClass = classes.find((c) => c.id === selectedClassId);
    const rawSubjects =
        selectedClass?.subjects.filter(
            (s) =>
                !s.classArmId ||
                targetArmIds.includes(s.classArmId) ||
                targetArmIds.length === 0
        ) ?? [];
    const availableSubjects = Array.from(
        new Map(rawSubjects.map((s) => [s.id, s])).values()
    );
    const selectedSubject = availableSubjects.find((s) => s.id === selectedSubjectId);

    const effectiveTotalScore =
        category === "CBE"
            ? Number(cbeCbtScore || 0) + Number(cbePracticalScore || 0)
            : Number(standardTotalScore || 0);

    const cbtPct =
        category === "CBE" && effectiveTotalScore > 0
            ? Math.round((Number(cbeCbtScore || 0) / effectiveTotalScore) * 100)
            : 0;
    const cbpPct = category === "CBE" ? 100 - cbtPct : 0;

    const hasScheduleConflict =
        Boolean(startAt && endAt) && new Date(startAt) >= new Date(endAt);

    const toggleArm = (armId: string) => {
        setTargetArmIds((prev) => {
            const next = prev.includes(armId)
                ? prev.filter((id) => id !== armId)
                : [...prev, armId];
            if (selectedSubjectId && selectedClass) {
                const stillValid = selectedClass.subjects.some(
                    (s) =>
                        s.id === selectedSubjectId &&
                        (!s.classArmId || next.length === 0 || next.includes(s.classArmId))
                );
                if (!stillValid) setSelectedSubjectId("");
            }
            return next;
        });
    };

    const applySchedulePreset = (daysToAdd: number) => {
        const now = new Date();
        now.setSeconds(0, 0);
        const due = new Date(now.getTime() + daysToAdd * 24 * 60 * 60 * 1000);
        due.setHours(23, 59, 0, 0);
        setStartAt(toLocalDateTimeInput(now));
        setEndAt(toLocalDateTimeInput(due));
        setDuration(daysToAdd * 1440);
    };

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        if (!title.trim()) {
            toast.error("Please enter an assignment title.");
            return;
        }
        if (!selectedClassId || !selectedSubjectId) {
            toast.error("Please select both a target class and subject.");
            return;
        }
        if (!startAt || !endAt) {
            toast.error("Please set both the start date and submission deadline.");
            return;
        }
        if (new Date(startAt) >= new Date(endAt)) {
            toast.error("Submission deadline must be after the available start date.");
            return;
        }

        const finalAssessmentType = `ASSIGNMENT_${category}`;
        const parsedPassMark =
            passMark.trim() !== "" ? Math.min(100, Math.max(0, parseFloat(passMark))) : null;

        startTransition(async () => {
            const result = await createExam({
                title: title.trim(),
                subjectId: selectedSubjectId,
                classId: selectedClassId,
                classArmId: targetArmIds.length === 1 ? targetArmIds[0] : null,
                targetArmIds,
                totalScore: effectiveTotalScore || 20,
                cbtScore: category === "CBE" ? Number(cbeCbtScore) : undefined,
                practicalScore: category === "CBE" ? Number(cbePracticalScore) : undefined,
                duration: Math.max(5, Number(duration) || 1440),
                startAt,
                endAt,
                passMark: parsedPassMark,
                instructions: instructions.trim() || null,
                shuffleItems:
                    category === "CBT" || category === "CBE" ? shuffleItems : false,
                assessmentType: finalAssessmentType,
                allowFileUpload: isPractical,
            });

            if (result.success && result.exam) {
                toast.success(
                    `Assignment (${category}) created. You can now add prompts and tasks.`
                );
                router.push(`${backHref}/${result.exam.id}`);
            } else {
                toast.error(result.error || "Failed to create assignment.");
            }
        });
    };

    const selectClassName =
        "w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 disabled:bg-slate-50 disabled:text-slate-400 disabled:cursor-not-allowed transition-colors";

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {classes.length === 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <p className="text-sm font-bold text-amber-900">
                            No active classes available for assignment creation
                        </p>
                        <p className="text-xs text-amber-800 mt-0.5">
                            {isTeacherRole
                                ? "You do not have any subject allocations yet. Contact an administrator to assign classes and subjects to your profile."
                                : "Create at least one active class and subject in Academics before configuring an assignment."}
                        </p>
                    </div>
                    {!isTeacherRole && (
                        <Button
                            asChild
                            variant="outline"
                            size="sm"
                            className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100 shrink-0"
                        >
                            <Link href="/admin/academics">Go to Academics</Link>
                        </Button>
                    )}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Main Form Column */}
                <div className="lg:col-span-8 space-y-6">
                    {/* Section 1: Evaluation Format */}
                    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                        Section 1
                                    </span>
                                    <h2 className="text-sm font-bold text-slate-900">
                                        Evaluation Format
                                    </h2>
                                </div>
                                <p className="text-xs text-slate-500 mt-1">
                                    Choose how student work will be collected and scored for this assignment.
                                </p>
                            </div>
                        </div>

                        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            {ASSIGNMENT_FORMATS.map((fmt) => {
                                const isActive = category === fmt.id;
                                return (
                                    <button
                                        key={fmt.id}
                                        type="button"
                                        onClick={() => setCategory(fmt.id)}
                                        className={cn(
                                            "text-left p-4 rounded-xl border transition-all flex flex-col justify-between gap-3",
                                            isActive
                                                ? "border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600"
                                                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60"
                                        )}
                                    >
                                        <div className="space-y-2">
                                            <div className="flex items-center justify-between gap-2">
                                                <span
                                                    className={cn(
                                                        "px-2 py-0.5 rounded text-xs font-bold tracking-wide border",
                                                        isActive
                                                            ? "bg-emerald-700 text-white border-emerald-700"
                                                            : "bg-slate-100 text-slate-700 border-slate-200"
                                                    )}
                                                >
                                                    {fmt.code}
                                                </span>
                                                <span
                                                    className={cn(
                                                        "text-[11px] font-semibold px-2 py-0.5 rounded border",
                                                        isActive
                                                            ? "bg-white text-emerald-800 border-emerald-200"
                                                            : "bg-slate-50 text-slate-500 border-slate-200"
                                                    )}
                                                >
                                                    {fmt.gradingBadge}
                                                </span>
                                            </div>
                                            <p className="text-sm font-bold text-slate-900">
                                                {fmt.title}
                                            </p>
                                            <p className="text-xs text-slate-500 leading-relaxed">
                                                {fmt.description}
                                            </p>
                                        </div>

                                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold">
                                            <span
                                                className={
                                                    isActive ? "text-emerald-700" : "text-slate-400"
                                                }
                                            >
                                                {isActive ? "Selected Format" : "Click to select"}
                                            </span>
                                            {(fmt.id === "CBP" || fmt.id === "CBE") && (
                                                <span className="text-slate-500">File Upload Ready</span>
                                            )}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </section>

                    {/* Section 2: Assignment Identity & Class Targeting */}
                    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                                    Section 2
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">
                                    Assignment Identity & Class Targeting
                                </h2>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                                Specify the assignment title, target class, specific arms (optional), and curriculum subject.
                            </p>
                        </div>

                        <div className="p-6 space-y-5">
                            <div>
                                <FieldLabel
                                    label="Assignment Title"
                                    required
                                    hint="Shown on student assignment dashboards and grading sheets"
                                />
                                <Input
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    required
                                    placeholder="e.g. Week 4 Biology Lab Report: Osmosis in Plant Cells"
                                    className="h-10 rounded-lg border-slate-200 text-sm font-medium"
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                    <FieldLabel label="Target Class" required />
                                    <select
                                        name="classId"
                                        required
                                        value={selectedClassId}
                                        onChange={(e) => {
                                            setSelectedClassId(e.target.value);
                                            setTargetArmIds([]);
                                            setSelectedSubjectId("");
                                        }}
                                        className={selectClassName}
                                    >
                                        <option value="">Select class...</option>
                                        {classes.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <FieldLabel
                                        label="Curriculum Subject"
                                        required
                                        hint={
                                            selectedClassId
                                                ? `${availableSubjects.length} available`
                                                : "Select class first"
                                        }
                                    />
                                    <select
                                        required
                                        value={selectedSubjectId}
                                        onChange={(e) => setSelectedSubjectId(e.target.value)}
                                        disabled={!selectedClassId}
                                        className={selectClassName}
                                    >
                                        <option value="">Select subject...</option>
                                        {availableSubjects.map((s) => (
                                            <option key={s.id} value={s.id}>
                                                {s.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Interactive Arm Targeting Pills */}
                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-bold text-slate-800">
                                            Class Arm Scope
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            Leave on All Arms to assign to the entire class, or select specific arms below.
                                        </p>
                                    </div>
                                    {selectedClass && selectedClass.arms.length > 0 && (
                                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-700">
                                            {targetArmIds.length === 0
                                                ? `All Arms (${selectedClass.arms.length})`
                                                : `${targetArmIds.length} of ${selectedClass.arms.length} Arms Selected`}
                                        </span>
                                    )}
                                </div>

                                {!selectedClass ? (
                                    <p className="text-xs text-slate-400 py-1">
                                        Select a target class above to view available class arms.
                                    </p>
                                ) : selectedClass.arms.length === 0 ? (
                                    <p className="text-xs text-slate-500 py-1">
                                        {selectedClass.name} has no sub-arms configured — this assignment will target all enrolled students in {selectedClass.name}.
                                    </p>
                                ) : (
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                        <button
                                            type="button"
                                            onClick={() => setTargetArmIds([])}
                                            className={cn(
                                                "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                                                targetArmIds.length === 0
                                                    ? "bg-slate-900 text-white border-slate-900"
                                                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                                            )}
                                        >
                                            All Arms
                                        </button>
                                        {selectedClass.arms.map((arm) => {
                                            const active = targetArmIds.includes(arm.id);
                                            return (
                                                <button
                                                    key={arm.id}
                                                    type="button"
                                                    onClick={() => toggleArm(arm.id)}
                                                    className={cn(
                                                        "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors",
                                                        active
                                                            ? "bg-emerald-700 text-white border-emerald-700"
                                                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-100"
                                                    )}
                                                >
                                                    {selectedClass.name} {arm.name}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>
                    </section>

                    {/* Section 3: Scoring, Deadlines & Submission Rules */}
                    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                                    Section 3
                                </span>
                                <h2 className="text-sm font-bold text-slate-900">
                                    Scoring, Deadlines & Submission Rules
                                </h2>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                                Configure mark weights, expected work duration, submission window, and student instructions.
                            </p>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Marks Allocation */}
                            {category === "CBE" ? (
                                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <p className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                                                Dual Section Mark Split (CBE)
                                            </p>
                                            <p className="text-xs text-slate-500 mt-0.5">
                                                Define separate maximum marks for Part 1 (Objective) and Part 2 (Practical Coursework).
                                            </p>
                                        </div>
                                        <span className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-bold text-slate-900">
                                            Combined Total: {effectiveTotalScore} Marks ({cbtPct}% / {cbpPct}%)
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <FieldLabel
                                                label="Part 1: Objective Quiz Marks (CBT)"
                                                required
                                                hint="Auto-scored"
                                            />
                                            <Input
                                                type="number"
                                                min={1}
                                                max={1000}
                                                required
                                                value={cbeCbtScore}
                                                onChange={(e) =>
                                                    setCbeCbtScore(
                                                        Math.max(1, parseFloat(e.target.value) || 0)
                                                    )
                                                }
                                                className="h-10 rounded-lg bg-white border-slate-200 font-semibold"
                                            />
                                        </div>
                                        <div>
                                            <FieldLabel
                                                label="Part 2: Practical / Project Marks (CBP)"
                                                required
                                                hint="Teacher-scored"
                                            />
                                            <Input
                                                type="number"
                                                min={1}
                                                max={1000}
                                                required
                                                value={cbePracticalScore}
                                                onChange={(e) =>
                                                    setCbePracticalScore(
                                                        Math.max(1, parseFloat(e.target.value) || 0)
                                                    )
                                                }
                                                className="h-10 rounded-lg bg-white border-slate-200 font-semibold"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <FieldLabel
                                        label="Total Assignment Marks"
                                        required
                                        hint="Maximum obtainable score"
                                    />
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                                        <Input
                                            name="totalScore"
                                            type="number"
                                            min={1}
                                            max={1000}
                                            required
                                            value={standardTotalScore}
                                            onChange={(e) =>
                                                setStandardTotalScore(
                                                    Math.max(1, parseFloat(e.target.value) || 0)
                                                )
                                            }
                                            className="h-10 rounded-lg border-slate-200 font-semibold sm:w-44"
                                        />
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-[11px] font-medium text-slate-400 mr-1">
                                                Quick marks:
                                            </span>
                                            {SCORE_PRESETS.map((preset) => (
                                                <button
                                                    key={preset}
                                                    type="button"
                                                    onClick={() => setStandardTotalScore(preset)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors",
                                                        standardTotalScore === preset
                                                            ? "bg-slate-900 text-white border-slate-900"
                                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                                    )}
                                                >
                                                    {preset}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Duration & Pass Mark */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-1">
                                <div className="md:col-span-8 space-y-2">
                                    <FieldLabel
                                        label="Allowed Work Window / Duration (Minutes)"
                                        required
                                        hint={formatDurationLabel(duration)}
                                    />
                                    <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                                        <Input
                                            name="duration"
                                            type="number"
                                            min={5}
                                            max={43200}
                                            required
                                            value={duration}
                                            onChange={(e) =>
                                                setDuration(
                                                    Math.max(5, parseInt(e.target.value, 10) || 0)
                                                )
                                            }
                                            className="h-10 rounded-lg border-slate-200 font-semibold sm:w-36"
                                        />
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {DURATION_PRESETS.map((p) => (
                                                <button
                                                    key={p.value}
                                                    type="button"
                                                    onClick={() => setDuration(p.value)}
                                                    className={cn(
                                                        "px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors",
                                                        duration === p.value
                                                            ? "bg-emerald-700 text-white border-emerald-700"
                                                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                                                    )}
                                                >
                                                    {p.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="md:col-span-4">
                                    <FieldLabel
                                        label="Pass Benchmark (%)"
                                        hint="Optional"
                                    />
                                    <Input
                                        name="passMark"
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={passMark}
                                        onChange={(e) => setPassMark(e.target.value)}
                                        placeholder="50"
                                        className="h-10 rounded-lg border-slate-200 font-semibold"
                                    />
                                </div>
                            </div>

                            {/* Schedule Window */}
                            <div className="space-y-3 pt-2 border-t border-slate-100">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-slate-800">
                                        Availability & Submission Deadline
                                    </span>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-[11px] text-slate-400 mr-1">
                                            Quick window:
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => applySchedulePreset(1)}
                                            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors"
                                        >
                                            Open Now · Due Tomorrow
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applySchedulePreset(3)}
                                            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors"
                                        >
                                            Open Now · Due in 3 Days
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applySchedulePreset(7)}
                                            className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors"
                                        >
                                            Open Now · Due in 7 Days
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <FieldLabel label="Available From (Start Date & Time)" required />
                                        <Input
                                            name="startAt"
                                            type="datetime-local"
                                            required
                                            value={startAt}
                                            onChange={(e) => setStartAt(e.target.value)}
                                            className="h-10 rounded-lg border-slate-200 font-medium"
                                        />
                                    </div>
                                    <div>
                                        <FieldLabel label="Submission Deadline (Due Date & Time)" required />
                                        <Input
                                            name="endAt"
                                            type="datetime-local"
                                            required
                                            value={endAt}
                                            onChange={(e) => setEndAt(e.target.value)}
                                            className={cn(
                                                "h-10 rounded-lg font-medium",
                                                hasScheduleConflict
                                                    ? "border-rose-400 focus-visible:ring-rose-500/20"
                                                    : "border-slate-200"
                                            )}
                                        />
                                    </div>
                                </div>

                                {hasScheduleConflict && (
                                    <p className="text-xs font-semibold text-rose-600">
                                        Submission deadline must be later than the available start date and time.
                                    </p>
                                )}
                            </div>

                            {/* Submission & Integrity Options */}
                            <div className="space-y-3 pt-2 border-t border-slate-100">
                                {(category === "CBT" || category === "CBE") && (
                                    <label
                                        htmlFor="assignment-shuffle"
                                        className="flex items-start gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-50 transition-colors"
                                    >
                                        <Checkbox
                                            id="assignment-shuffle"
                                            checked={shuffleItems}
                                            onCheckedChange={(checked) =>
                                                setShuffleItems(checked === true)
                                            }
                                            className="mt-0.5 h-4 w-4 data-[state=checked]:bg-emerald-700 data-[state=checked]:border-emerald-700"
                                        />
                                        <div className="space-y-0.5">
                                            <span className="text-xs font-bold text-slate-900 block">
                                                Randomize Objective Question Sequence
                                            </span>
                                            <span className="text-xs text-slate-500 block">
                                                Presents multiple-choice homework items in a unique order for each student.
                                            </span>
                                        </div>
                                    </label>
                                )}

                                {isPractical && (
                                    <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                        <div>
                                            <p className="text-xs font-bold text-slate-900">
                                                Coursework File Attachments Enabled
                                            </p>
                                            <p className="text-xs text-slate-500">
                                                Students can upload supporting documents, diagrams, or lab files alongside written responses.
                                            </p>
                                        </div>
                                        <span className="px-2.5 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 self-start sm:self-center shrink-0">
                                            Active
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Instructions */}
                            <div>
                                <FieldLabel
                                    label="Assignment Instructions & Grading Rubric"
                                    hint="Optional — visible to students before starting"
                                />
                                <Textarea
                                    name="instructions"
                                    rows={4}
                                    value={instructions}
                                    onChange={(e) => setInstructions(e.target.value)}
                                    placeholder="Outline clear expectations, submission format, reference materials, or rubric breakdown..."
                                    className="rounded-lg border-slate-200 text-sm resize-y"
                                />
                            </div>
                        </div>
                    </section>
                </div>

                {/* Sticky Right Summary Rail */}
                <aside className="lg:col-span-4 lg:sticky lg:top-6 space-y-4">
                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/70 flex items-center justify-between">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                                Configuration Summary
                            </h3>
                            <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                ASSIGNMENT · {category}
                            </span>
                        </div>

                        <div className="p-5 space-y-4 text-xs">
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                    Title
                                </p>
                                <p className="text-sm font-bold text-slate-900 mt-0.5 break-words">
                                    {title.trim() || "Untitled Assignment"}
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Target Class
                                    </p>
                                    <p className="font-bold text-slate-800 mt-0.5">
                                        {selectedClass?.name || "Not selected"}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Subject
                                    </p>
                                    <p className="font-bold text-slate-800 mt-0.5 truncate">
                                        {selectedSubject?.name || "Not selected"}
                                    </p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100">
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Arm Scope
                                    </p>
                                    <p className="font-semibold text-slate-700 mt-0.5">
                                        {!selectedClass
                                            ? "—"
                                            : targetArmIds.length === 0
                                                ? "All Class Arms"
                                                : selectedClass.arms
                                                    .filter((a) => targetArmIds.includes(a.id))
                                                    .map((a) => a.name)
                                                    .join(", ")}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                        Total Marks
                                    </p>
                                    <p className="font-bold text-slate-900 mt-0.5">
                                        {effectiveTotalScore} pts
                                        {passMark.trim() !== "" ? ` · Pass ${passMark}%` : ""}
                                    </p>
                                </div>
                            </div>

                            {category === "CBE" && (
                                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
                                    <span className="text-slate-600 font-medium">
                                        CBE Split:
                                    </span>
                                    <span className="font-bold text-slate-900">
                                        {cbeCbtScore} CBT + {cbePracticalScore} CBP
                                    </span>
                                </div>
                            )}

                            <div className="space-y-2 pt-3 border-t border-slate-100">
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">Work Duration</span>
                                    <span className="font-semibold text-slate-800">
                                        {formatDurationLabel(duration)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">Opens</span>
                                    <span className="font-semibold text-slate-800">
                                        {formatDatePreview(startAt)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className="text-slate-500">Deadline</span>
                                    <span
                                        className={cn(
                                            "font-semibold",
                                            hasScheduleConflict
                                                ? "text-rose-600"
                                                : "text-slate-800"
                                        )}
                                    >
                                        {formatDatePreview(endAt)}
                                    </span>
                                </div>
                            </div>

                            <div className="pt-4 border-t border-slate-100 space-y-2.5">
                                <Button
                                    type="submit"
                                    disabled={
                                        isPending ||
                                        !title.trim() ||
                                        !selectedClassId ||
                                        !selectedSubjectId ||
                                        hasScheduleConflict
                                    }
                                    className="w-full h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-xs tracking-wide"
                                >
                                    {isPending
                                        ? "Saving Assignment..."
                                        : `Save ${category} Assignment & Add Tasks`}
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    asChild
                                    className="w-full h-9 rounded-lg border-slate-200 text-slate-700 font-semibold text-xs"
                                >
                                    <Link href={`${backHref}?hub=ASSIGNMENT`}>
                                        Cancel & Return
                                    </Link>
                                </Button>
                            </div>
                        </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs text-slate-600 leading-relaxed">
                        <p className="font-bold text-slate-800 mb-1">
                            Next Step: Content & Rubric Builder
                        </p>
                        <p>
                            Assignments are created in <strong>Draft</strong> status first so you can review questions, prompts, and mark allocations before publishing to students.
                        </p>
                    </div>
                </aside>
            </div>
        </form>
    );
}
