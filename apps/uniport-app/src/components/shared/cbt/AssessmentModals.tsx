import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import katex from "katex";
import {
    AlertTriangle,
    Check,
    FileUp,
    FlaskConical,
    Layers,
    Loader2,
    Monitor,
    Printer,
    X,
} from "lucide-react";
import { resolvePortalAssetUrl } from "../../../lib/config";
import {
    extractCbeScores,
    hasRichContent,
    resolveAssessmentCategory,
    stripCbeConfig,
    toLocalDateTimeInput,
    validateMcqOptionSetDraft,
} from "../../../lib/cbtUtils";
import { getInitials } from "../../../lib/staffUtils";
import { QuestionRichEditor } from "../QuestionRichEditor";

const LABELS = ["A", "B", "C", "D"];

function emptyOptions() {
    return LABELS.map((label) => ({ label, body: "", isCorrect: false }));
}

const EXAM_FORMATS = [
    {
        id: "CBT" as const,
        code: "CBT",
        title: "Computer-Based Test",
        badge: "Auto-Graded",
        desc: "Timed objective MCQ paper graded immediately upon submission.",
    },
    {
        id: "CBP" as const,
        code: "CBP",
        title: "Computer-Based Practical",
        badge: "Manual Marking",
        desc: "Structured practical/theory tasks with rich editor & optional candidate file upload.",
    },
    {
        id: "CBE" as const,
        code: "CBE",
        title: "Computer-Based Exam",
        badge: "Hybrid Engine",
        desc: "Combines Part 1 Objective (auto-scored) and Part 2 Practical (teacher-evaluated).",
    },
];

// ── 1. Create / Edit Assessment Modal ─────────────────────────────────────────

export interface AssessmentFormModalProps {
    open: boolean;
    mode: "create" | "edit";
    hubMode: "TEST_EXAM" | "ASSIGNMENT";
    classes: any[];
    exam?: any | null;
    onClose: () => void;
    onSave: (payload: Record<string, any>) => Promise<void>;
    onToast?: (msg: string) => void;
}

export function AssessmentFormModal({
    open,
    mode,
    hubMode,
    classes,
    exam,
    onClose,
    onSave,
    onToast,
}: AssessmentFormModalProps) {
    const isAssignment =
        mode === "edit"
            ? (exam?.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT")
            : hubMode === "ASSIGNMENT";

    const [category, setCategory] = useState<"CBT" | "CBP" | "CBE">("CBT");
    const [title, setTitle] = useState("");
    const [classId, setClassId] = useState("");
    const [subjectId, setSubjectId] = useState("");
    const [targetArmIds, setTargetArmIds] = useState<string[]>([]);
    const [duration, setDuration] = useState(60);
    const [passMark, setPassMark] = useState(50);
    const [totalScore, setTotalScore] = useState(100);
    const [cbtScore, setCbtScore] = useState(50);
    const [practicalScore, setPracticalScore] = useState(50);
    const [startAt, setStartAt] = useState("");
    const [endAt, setEndAt] = useState("");
    const [instructions, setInstructions] = useState("");
    const [shuffleItems, setShuffleItems] = useState(true);
    const [allowFileUpload, setAllowFileUpload] = useState(false);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);
    const wasOpenRef = useRef(false);
    const lastExamIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!open) {
            wasOpenRef.current = false;
            lastExamIdRef.current = null;
            setFormError(null);
            return;
        }
        const examKey = mode === "edit" && exam ? String(exam.id || "") : `create:${hubMode}`;
        const openingFresh = !wasOpenRef.current || lastExamIdRef.current !== examKey;

        if (openingFresh) {
            wasOpenRef.current = true;
            lastExamIdRef.current = examKey;
            setFormError(null);

            if (mode === "edit" && exam) {
                const cat = resolveAssessmentCategory(exam);
                const cbe = extractCbeScores(exam);
                setCategory(cat);
                setTitle(exam.title || "");
                setClassId(exam.classId || classes[0]?.id || "");
                setSubjectId(exam.subjectId || "");
                setTargetArmIds(Array.isArray(exam.targetArmIds) ? exam.targetArmIds : []);
                setDuration(Number(exam.duration || 45));
                setPassMark(Number(exam.passMark ?? 50));
                setTotalScore(Number(exam.totalScore ?? 100));
                setCbtScore(cbe.cbtScore);
                setPracticalScore(cbe.practicalScore);
                setStartAt(toLocalDateTimeInput(exam.startAt));
                setEndAt(toLocalDateTimeInput(exam.endAt));
                setInstructions(stripCbeConfig(exam.instructions));
                setShuffleItems(Boolean(exam.shuffleItems));
                setAllowFileUpload(Boolean(exam.allowFileUpload));
            } else {
                const defaultCat = hubMode === "ASSIGNMENT" ? "CBP" : "CBT";
                const firstCls = classes.find((c) => (c.subjects || []).length > 0) || classes[0];
                setCategory(defaultCat);
                setTitle("");
                setClassId(firstCls?.id || "");
                setSubjectId(firstCls?.subjects?.[0]?.id || "");
                setTargetArmIds([]);
                setDuration(hubMode === "ASSIGNMENT" ? 1440 : 60);
                setPassMark(50);
                setTotalScore(100);
                setCbtScore(50);
                setPracticalScore(50);
                setStartAt(toLocalDateTimeInput(new Date(Date.now() + 3600_000)));
                setEndAt(toLocalDateTimeInput(new Date(Date.now() + 7 * 86400_000)));
                setInstructions("");
                setShuffleItems(hubMode !== "ASSIGNMENT");
                setAllowFileUpload(defaultCat !== "CBT");
            }
            return;
        }

        if (mode === "create" && !classId && classes.length > 0) {
            const firstCls = classes.find((c) => (c.subjects || []).length > 0) || classes[0];
            if (firstCls) {
                setClassId(firstCls.id);
                setSubjectId(firstCls.subjects?.[0]?.id || "");
            }
        }
    }, [open, mode, exam, hubMode, classes, classId]);

    const selectedClass = useMemo(
        () => classes.find((c) => c.id === classId) || null,
        [classes, classId]
    );
    const subjectsForClass: any[] = useMemo(() => {
        const raw: any[] = selectedClass?.subjects || [];
        const scoped = raw.filter(
            (s) =>
                !s.classArmId ||
                targetArmIds.length === 0 ||
                targetArmIds.includes(s.classArmId)
        );
        return Array.from(new Map(scoped.map((s) => [s.id, s])).values());
    }, [selectedClass, targetArmIds]);
    const armsForClass: any[] = selectedClass?.arms || [];

    useEffect(() => {
        if (!open || mode === "edit") return;
        if (subjectsForClass.length > 0 && !subjectsForClass.some((s) => s.id === subjectId)) {
            setSubjectId(subjectsForClass[0].id);
        } else if (subjectsForClass.length === 0 && subjectId) {
            setSubjectId("");
        }
    }, [open, mode, subjectsForClass, subjectId]);

    if (!open) return null;

    const isCbe = category === "CBE";
    const isPractical = category === "CBP" || category === "CBE";
    const scorePresets = isAssignment ? [10, 20, 30, 40, 50, 100] : [20, 30, 40, 60, 70, 100];
    const durationPresets = isAssignment
        ? [
            { label: "30m", value: 30 },
            { label: "1h", value: 60 },
            { label: "1d", value: 1440 },
            { label: "3d", value: 4320 },
            { label: "1wk", value: 10080 },
        ]
        : [
            { label: "20m", value: 20 },
            { label: "30m", value: 30 },
            { label: "45m", value: 45 },
            { label: "60m", value: 60 },
            { label: "90m", value: 90 },
            { label: "120m", value: 120 },
        ];

    const applySchedulePreset = (preset: "NOW_2H" | "TODAY_6PM" | "TOMORROW_9AM") => {
        const now = new Date();
        now.setSeconds(0, 0);
        if (preset === "NOW_2H") {
            const end = new Date(now.getTime() + 2 * 3600_000);
            setStartAt(toLocalDateTimeInput(now));
            setEndAt(toLocalDateTimeInput(end));
        } else if (preset === "TODAY_6PM") {
            const end = new Date(now);
            end.setHours(18, 0, 0, 0);
            if (end <= now) end.setHours(23, 59, 0, 0);
            setStartAt(toLocalDateTimeInput(now));
            setEndAt(toLocalDateTimeInput(end));
        } else {
            const start = new Date(now);
            start.setDate(start.getDate() + 1);
            start.setHours(9, 0, 0, 0);
            const end = new Date(start.getTime() + 3 * 3600_000);
            setStartAt(toLocalDateTimeInput(start));
            setEndAt(toLocalDateTimeInput(end));
        }
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setFormError(null);
        if (!title.trim() || !classId || !startAt || !endAt) {
            const msg = "Please fill in title, class, start window, and closing time.";
            setFormError(msg);
            onToast?.(msg);
            return;
        }
        if (mode === "create" && !subjectId) {
            const msg = "Please select a subject for this assessment.";
            setFormError(msg);
            onToast?.(msg);
            return;
        }
        if (new Date(endAt) <= new Date(startAt)) {
            const msg = "Closing date & time must be after the start window.";
            setFormError(msg);
            onToast?.(msg);
            return;
        }

        if (isCbe && (Number(cbtScore) <= 0 || Number(practicalScore) <= 0)) {
            const msg = "For CBE assessments, both Part 1 (MCQ) and Part 2 (Practical) scores must be at least 1.";
            setFormError(msg);
            onToast?.(msg);
            return;
        }

        const resolvedTotal = isCbe ? Number(cbtScore) + Number(practicalScore) : Number(totalScore);
        if (!resolvedTotal || resolvedTotal <= 0) {
            const msg = "Total score must be greater than 0.";
            setFormError(msg);
            onToast?.(msg);
            return;
        }

        const assessmentType = isAssignment
            ? category === "CBT"
                ? "ASSIGNMENT_CBT"
                : category === "CBE"
                    ? "ASSIGNMENT_CBE"
                    : "ASSIGNMENT_CBP"
            : category;

        setSaving(true);
        try {
            await onSave({
                ...(mode === "edit" && exam ? { examId: exam.id } : { subjectId }),
                title: title.trim(),
                classId,
                targetArmIds,
                assessmentType,
                duration: Math.max(1, Number(duration || 30)),
                passMark: Number(passMark ?? 50),
                totalScore: resolvedTotal,
                ...(isCbe
                    ? { cbtScore: Number(cbtScore), practicalScore: Number(practicalScore) }
                    : {}),
                startAt: new Date(startAt).toISOString(),
                endAt: new Date(endAt).toISOString(),
                instructions: instructions.trim() || null,
                shuffleItems,
                allowFileUpload: isPractical ? allowFileUpload : false,
            });
            onClose();
        } catch (err: any) {
            const msg = err?.message || "Failed to save assessment. Please check details and try again.";
            setFormError(msg);
            onToast?.(msg);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
            <form
                onSubmit={(e) => void handleSubmit(e)}
                className="max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl text-xs"
            >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                            {mode === "edit"
                                ? "Edit Assessment Settings"
                                : isAssignment
                                    ? "Create New Assignment"
                                    : "Create New Test / Examination"}
                        </h4>
                        <p className="text-slate-500">
                            {mode === "edit" && exam?.status === "PUBLISHED"
                                ? "Editing settings on a published paper moves it back to Draft until re-published."
                                : "Configure format, class arm targeting, scoring breakdown, and exam schedule."}
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Format Cards */}
                <div className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-slate-400">
                        Assessment Format
                    </span>
                    <div className="grid sm:grid-cols-3 gap-2">
                        {EXAM_FORMATS.map((fmt) => {
                            const active = category === fmt.id;
                            return (
                                <button
                                    key={fmt.id}
                                    type="button"
                                    onClick={() => {
                                        setCategory(fmt.id);
                                        setFormError(null);
                                        setAllowFileUpload(fmt.id !== "CBT");
                                    }}
                                    className={`text-left p-3 rounded-xl border transition space-y-1 ${active
                                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                                            : "border-slate-200 dark:border-slate-700 hover:border-slate-300"
                                        }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="font-black text-slate-900 dark:text-slate-100">
                                            {fmt.code}
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px] font-bold">
                                            {fmt.badge}
                                        </span>
                                    </div>
                                    <p className="font-bold text-[11px] text-primary">{fmt.title}</p>
                                    <p className="text-[10px] text-slate-500 leading-snug">{fmt.desc}</p>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Title, Class, Subject */}
                <div className="grid sm:grid-cols-2 gap-3">
                    <label className="sm:col-span-2 space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Title *</span>
                        <input
                            required
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="e.g. First Term Continuous Assessment 1"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        />
                    </label>

                    <label className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Class *</span>
                        <select
                            value={classId}
                            onChange={(e) => {
                                const nextCid = e.target.value;
                                setClassId(nextCid);
                                setTargetArmIds([]);
                                const clsObj = classes.find((c) => c.id === nextCid);
                                setSubjectId(clsObj?.subjects?.[0]?.id || "");
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        >
                            {classes.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name}
                                </option>
                            ))}
                        </select>
                    </label>

                    <label className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">Subject *</span>
                        <select
                            disabled={mode === "edit"}
                            value={subjectId}
                            onChange={(e) => setSubjectId(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold disabled:opacity-60"
                        >
                            {mode === "edit" && exam?.subject ? (
                                <option value={exam.subjectId}>{exam.subject.name}</option>
                            ) : subjectsForClass.length === 0 ? (
                                <option value="">No active subjects for class</option>
                            ) : (
                                subjectsForClass.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))
                            )}
                        </select>
                    </label>
                </div>

                {/* Target Arms */}
                {armsForClass.length > 0 && (
                    <div className="space-y-1.5">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                            Target Class Arms (leave empty for All Arms)
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                            {armsForClass.map((arm) => {
                                const selected = targetArmIds.includes(arm.id);
                                return (
                                    <button
                                        key={arm.id}
                                        type="button"
                                        onClick={() =>
                                            setTargetArmIds((prev) =>
                                                selected
                                                    ? prev.filter((id) => id !== arm.id)
                                                    : [...prev, arm.id]
                                            )
                                        }
                                        className={`px-3 py-1 rounded-lg border font-bold ${selected
                                                ? "bg-primary text-white border-primary"
                                                : "border-slate-200 dark:border-slate-700"
                                            }`}
                                    >
                                        {arm.name}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Score & Duration */}
                <div className="grid sm:grid-cols-2 gap-3">
                    {isCbe ? (
                        <div className="sm:col-span-2 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 p-3.5 space-y-2.5">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                                <span className="font-black uppercase text-[10px] text-indigo-800 dark:text-indigo-200 inline-flex items-center gap-1.5">
                                    <Layers className="w-3.5 h-3.5" /> CBE Dual Score Split
                                </span>
                                <div className="flex items-center gap-2">
                                    {Number(cbtScore) + Number(practicalScore) > 0 && (
                                        <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                                            MCQ{" "}
                                            {Math.round(
                                                (Number(cbtScore) /
                                                    (Number(cbtScore) + Number(practicalScore))) *
                                                    100
                                            )}
                                            % · Prac{" "}
                                            {100 -
                                                Math.round(
                                                    (Number(cbtScore) /
                                                        (Number(cbtScore) + Number(practicalScore))) *
                                                        100
                                                )}
                                            %
                                        </span>
                                    )}
                                    <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-indigo-200 font-black">
                                        Total: {Number(cbtScore) + Number(practicalScore)} pts
                                    </span>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <label className="space-y-1">
                                    <span className="text-[10px] font-bold text-blue-700">
                                        Part 1: MCQ Total
                                    </span>
                                    <input
                                        type="number"
                                        min={1}
                                        value={cbtScore || ""}
                                        onChange={(e) => setCbtScore(Number(e.target.value || 0))}
                                        className="w-full px-3 py-1.5 rounded-lg border border-blue-200 bg-white dark:bg-slate-950 font-bold"
                                    />
                                </label>
                                <label className="space-y-1">
                                    <span className="text-[10px] font-bold text-purple-700">
                                        Part 2: Practical Total
                                    </span>
                                    <input
                                        type="number"
                                        min={1}
                                        value={practicalScore || ""}
                                        onChange={(e) => setPracticalScore(Number(e.target.value || 0))}
                                        className="w-full px-3 py-1.5 rounded-lg border border-purple-200 bg-white dark:bg-slate-950 font-bold"
                                    />
                                </label>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-bold uppercase text-slate-400">
                                    Total Marks *
                                </span>
                                <div className="flex gap-1">
                                    {scorePresets.map((p) => (
                                        <button
                                            key={p}
                                            type="button"
                                            onClick={() => setTotalScore(p)}
                                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${totalScore === p
                                                    ? "bg-primary text-white"
                                                    : "bg-slate-100 dark:bg-slate-800"
                                                }`}
                                        >
                                            {p}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <input
                                type="number"
                                min={1}
                                value={totalScore || ""}
                                onChange={(e) => setTotalScore(Number(e.target.value || 0))}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                            />
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase text-slate-400">
                                Duration (mins) *
                            </span>
                            <div className="flex gap-1">
                                {durationPresets.map((d) => (
                                    <button
                                        key={d.value}
                                        type="button"
                                        onClick={() => setDuration(d.value)}
                                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${duration === d.value
                                                ? "bg-primary text-white"
                                                : "bg-slate-100 dark:bg-slate-800"
                                            }`}
                                    >
                                        {d.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <input
                            type="number"
                            min={1}
                            value={duration || ""}
                            onChange={(e) => setDuration(Number(e.target.value || 0))}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        />
                    </div>

                    <label className="space-y-1">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                            Pass Mark (%)
                        </span>
                        <input
                            type="number"
                            min={0}
                            max={100}
                            value={passMark}
                            onChange={(e) => setPassMark(Number(e.target.value || 0))}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-bold"
                        />
                    </label>
                </div>

                {/* Window & Options */}
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase text-slate-400">
                            Availability Schedule
                        </span>
                        <div className="flex flex-wrap gap-1">
                            <button
                                type="button"
                                onClick={() => applySchedulePreset("NOW_2H")}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary font-bold text-[10px]"
                            >
                                Start Now (2h)
                            </button>
                            <button
                                type="button"
                                onClick={() => applySchedulePreset("TODAY_6PM")}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary font-bold text-[10px]"
                            >
                                Today Until 6PM
                            </button>
                            <button
                                type="button"
                                onClick={() => applySchedulePreset("TOMORROW_9AM")}
                                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary font-bold text-[10px]"
                            >
                                Tomorrow 9AM
                            </button>
                        </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                        <label className="space-y-1">
                            <span className="text-[10px] font-bold uppercase text-slate-400">
                                Window Opens *
                            </span>
                            <input
                                type="datetime-local"
                                required
                                value={startAt}
                                onChange={(e) => setStartAt(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>
                        <label className="space-y-1">
                            <span className="text-[10px] font-bold uppercase text-slate-400">
                                Window Closes *
                            </span>
                            <input
                                type="datetime-local"
                                required
                                value={endAt}
                                onChange={(e) => setEndAt(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                            />
                        </label>
                    </div>
                </div>

                <label className="block space-y-1">
                    <span className="text-[10px] font-bold uppercase text-slate-400">
                        Instructions (Optional)
                    </span>
                    <textarea
                        rows={2}
                        value={instructions}
                        onChange={(e) => setInstructions(e.target.value)}
                        placeholder="Candidate instructions or rubric expectations..."
                        className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                </label>

                <div className="flex flex-wrap gap-4 pt-1">
                    <label className="flex items-center gap-2 font-bold cursor-pointer">
                        <input
                            type="checkbox"
                            checked={shuffleItems}
                            onChange={(e) => setShuffleItems(e.target.checked)}
                        />
                        Shuffle question &amp; option order per candidate
                    </label>
                    {isPractical && (
                        <label className="flex items-center gap-2 font-bold cursor-pointer">
                            <input
                                type="checkbox"
                                checked={allowFileUpload}
                                onChange={(e) => setAllowFileUpload(e.target.checked)}
                            />
                            Enable practical file attachments by default
                        </label>
                    )}
                </div>

                {formError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/50 dark:border-rose-900 px-3.5 py-2.5 text-rose-700 dark:text-rose-200 font-bold flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{formError}</span>
                    </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {mode === "edit" ? "Save Assessment Changes" : "Create Draft Assessment"}
                    </button>
                </div>
            </form>
        </div>
    );
}

// ── 2. Add / Edit Single Question Modal ───────────────────────────────────────

export interface QuestionEditorModalProps {
    open: boolean;
    assessmentType: string;
    allowFileUpload?: boolean;
    existingQuestion?: any | null;
    isPreview?: boolean;
    onClose: () => void;
    onSave: (q: {
        questionId?: string;
        body: string;
        questionType: "MCQ" | "PRACTICAL";
        filePrompt: string | null;
        options: Array<{ label: string; body: string; isCorrect: boolean }>;
    }) => Promise<void>;
    onToast?: (msg: string) => void;
}

export function QuestionEditorModal({
    open,
    assessmentType,
    allowFileUpload = false,
    existingQuestion,
    isPreview = false,
    onClose,
    onSave,
    onToast,
}: QuestionEditorModalProps) {
    const examCat = resolveAssessmentCategory({ assessmentType, allowFileUpload });
    const isCbe = examCat === "CBE";
    const isCbp = examCat === "CBP";

    const [qType, setQType] = useState<"MCQ" | "PRACTICAL">(isCbp ? "PRACTICAL" : "MCQ");
    const [body, setBody] = useState("");
    const [options, setOptions] = useState(emptyOptions);
    const [requireFile, setRequireFile] = useState(false);
    const [filePrompt, setFilePrompt] = useState("");
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) {
            setFormError(null);
            return;
        }
        setFormError(null);
        if (existingQuestion) {
            setBody(existingQuestion.body || "");
            const nextType: "MCQ" | "PRACTICAL" = isCbp
                ? "PRACTICAL"
                : existingQuestion.questionType === "PRACTICAL"
                    ? "PRACTICAL"
                    : "MCQ";
            setQType(nextType);
            setRequireFile(Boolean(existingQuestion.filePrompt));
            setFilePrompt(existingQuestion.filePrompt || "");

            const savedOpts: any[] = Array.isArray(existingQuestion.options)
                ? existingQuestion.options
                : [];
            if (savedOpts.length > 0) {
                const sorted = [...savedOpts].sort((a, b) => a.label.localeCompare(b.label));
                const byLabel = new Map(sorted.map((o) => [o.label, o]));
                const highestIdx = Math.max(
                    ...sorted.map((o) => LABELS.indexOf(o.label)).filter((i) => i >= 0),
                    sorted.length - 1
                );
                setOptions(
                    LABELS.slice(0, Math.max(highestIdx + 1, sorted.length)).map((lbl) => {
                        const hit = byLabel.get(lbl);
                        return hit
                            ? { label: lbl, body: hit.body || "", isCorrect: Boolean(hit.isCorrect) }
                            : { label: lbl, body: "", isCorrect: false };
                    })
                );
            } else {
                setOptions(emptyOptions());
            }
        } else {
            setBody("");
            setQType(isCbp ? "PRACTICAL" : "MCQ");
            setRequireFile(false);
            setFilePrompt("");
            setOptions(emptyOptions());
        }
    }, [open, existingQuestion, isCbp]);

    if (!open) return null;

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setFormError(null);
        if (!hasRichContent(body)) {
            const msg =
                qType === "PRACTICAL"
                    ? "Practical task instructions cannot be empty."
                    : "Question prompt cannot be empty.";
            setFormError(msg);
            onToast?.(msg);
            return;
        }
        if (qType === "MCQ") {
            const err = validateMcqOptionSetDraft(options);
            if (err) {
                setFormError(err);
                onToast?.(err);
                return;
            }
        }
        setSaving(true);
        try {
            await onSave({
                ...(existingQuestion?.id ? { questionId: existingQuestion.id } : {}),
                body,
                questionType: qType,
                filePrompt:
                    qType === "PRACTICAL" && requireFile
                        ? filePrompt.trim() || "File submission required"
                        : null,
                options: qType === "MCQ" ? options : [],
            });
            onClose();
        } catch (err: any) {
            const msg = err?.message || "Failed to save question.";
            setFormError(msg);
            onToast?.(msg);
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
            <form
                onSubmit={(e) => void handleSubmit(e)}
                className="max-w-3xl w-full max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5 space-y-4 shadow-2xl text-xs"
            >
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div>
                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                            {isPreview
                                ? "Edit Extracted Question"
                                : existingQuestion
                                    ? "Edit Question"
                                    : isCbp
                                        ? "Add Practical Task"
                                        : "Add Question"}
                        </h4>
                        <p className="text-slate-500">
                            Supports formatted text, tables, images (2MB max), mathematical symbols, and KaTeX equations.
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {isCbe && (
                    <div className="grid grid-cols-2 gap-2.5">
                        <button
                            type="button"
                            onClick={() => setQType("MCQ")}
                            className={`p-2.5 rounded-xl border font-bold inline-flex items-center justify-center gap-2 ${qType === "MCQ"
                                    ? "bg-blue-50 border-blue-500 text-blue-700"
                                    : "border-slate-200 dark:border-slate-700"
                                }`}
                        >
                            <Monitor className="w-4 h-4" /> Part 1: Objective MCQ
                        </button>
                        <button
                            type="button"
                            onClick={() => setQType("PRACTICAL")}
                            className={`p-2.5 rounded-xl border font-bold inline-flex items-center justify-center gap-2 ${qType === "PRACTICAL"
                                    ? "bg-purple-50 border-purple-500 text-purple-700"
                                    : "border-slate-200 dark:border-slate-700"
                                }`}
                        >
                            <FlaskConical className="w-4 h-4" /> Part 2: Practical Task
                        </button>
                    </div>
                )}

                <div className="space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-slate-400">
                        {qType === "PRACTICAL" ? "Task Prompt & Instructions *" : "Question Prompt *"}
                    </span>
                    <QuestionRichEditor
                        value={body}
                        onChange={setBody}
                        placeholder={
                            qType === "PRACTICAL"
                                ? "Enter step-by-step practical task, scenario, or essay prompt..."
                                : "Type your question here (use Ω for symbols or ∑ for LaTeX equations)..."
                        }
                        onErrorToast={onToast}
                    />
                </div>

                {qType === "MCQ" ? (
                    <div className="space-y-2.5">
                        <span className="text-[10px] font-black uppercase text-slate-400">
                            Options &amp; Correct Key (Click option badge to mark answer)
                        </span>
                        <div className="grid sm:grid-cols-2 gap-3">
                            {options.map((opt, idx) => (
                                <div
                                    key={opt.label}
                                    className={`rounded-xl border p-2.5 space-y-2 ${opt.isCorrect
                                            ? "border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20"
                                            : "border-slate-200 dark:border-slate-800"
                                        }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setOptions((prev) =>
                                                    prev.map((o, j) => ({ ...o, isCorrect: j === idx }))
                                                )
                                            }
                                            className={`px-2.5 py-1 rounded-lg font-black inline-flex items-center gap-1 ${opt.isCorrect
                                                    ? "bg-emerald-600 text-white"
                                                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                                }`}
                                        >
                                            {opt.isCorrect && <Check className="w-3 h-3" />}
                                            Option {opt.label}
                                        </button>
                                        {opt.isCorrect && (
                                            <span className="text-[10px] font-extrabold text-emerald-700 uppercase">
                                                Correct Answer
                                            </span>
                                        )}
                                    </div>
                                    <QuestionRichEditor
                                        compact
                                        value={opt.body}
                                        onChange={(val) =>
                                            setOptions((prev) =>
                                                prev.map((o, j) => (j === idx ? { ...o, body: val } : o))
                                            )
                                        }
                                        placeholder={`Option ${opt.label} text, symbol, or equation...`}
                                        onErrorToast={onToast}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="rounded-xl border border-purple-200 dark:border-purple-900 bg-purple-50/40 dark:bg-purple-950/20 p-3.5 space-y-2">
                        <label className="flex items-center gap-2 font-bold text-purple-900 dark:text-purple-200 cursor-pointer">
                            <input
                                type="checkbox"
                                checked={requireFile}
                                onChange={(e) => setRequireFile(e.target.checked)}
                            />
                            <FileUp className="w-3.5 h-3.5" /> Require student file upload (.xlsx, .docx, .py, .pdf, .zip)
                        </label>
                        {requireFile && (
                            <input
                                value={filePrompt}
                                onChange={(e) => setFilePrompt(e.target.value)}
                                placeholder="e.g. Upload completed spreadsheet as .xlsx"
                                className="w-full px-3 py-2 rounded-xl border border-purple-200 dark:border-purple-800 bg-white dark:bg-slate-950"
                            />
                        )}
                    </div>
                )}

                {formError && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/50 dark:border-rose-900 px-3.5 py-2.5 text-rose-700 dark:text-rose-200 font-bold flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{formError}</span>
                    </div>
                )}

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={saving}
                        className={`px-5 py-2 rounded-xl text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50 ${
                            qType === "PRACTICAL" ? "bg-purple-600 hover:bg-purple-700" : "bg-primary"
                        }`}
                    >
                        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {existingQuestion
                            ? qType === "PRACTICAL"
                                ? "Save Practical Task"
                                : "Update Question"
                            : qType === "PRACTICAL"
                              ? "Save Practical Task"
                              : "Save Question"}
                    </button>
                </div>
            </form>
        </div>
    );
}

// ── 3. Bulk Edit All Questions Modal ──────────────────────────────────────────

export function BulkEditQuestionsModal({
    open,
    initialQuestions,
    onClose,
    onSaveAll,
    onToast,
}: {
    open: boolean;
    initialQuestions: any[];
    onClose: () => void;
    onSaveAll: (questions: any[]) => Promise<void>;
    onToast?: (msg: string) => void;
}) {
    const [items, setItems] = useState<any[]>([]);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (open) {
            setItems(JSON.parse(JSON.stringify(initialQuestions || [])));
        }
    }, [open, initialQuestions]);

    if (!open) return null;

    const handleSave = async () => {
        for (let i = 0; i < items.length; i++) {
            const q = items[i];
            if (!hasRichContent(q.body)) {
                onToast?.(`Question ${i + 1} cannot be empty.`);
                return;
            }
            if (q.questionType !== "PRACTICAL") {
                const err = validateMcqOptionSetDraft(q.options || []);
                if (err) {
                    onToast?.(`Question ${i + 1}: ${err}`);
                    return;
                }
            }
        }
        setSaving(true);
        try {
            await onSaveAll(items);
            onClose();
        } catch (err: any) {
            onToast?.(err?.message || "Failed to save updated questions.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="max-w-4xl w-full h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden shadow-2xl text-xs">
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div>
                        <h4 className="text-base font-black text-slate-900 dark:text-slate-100">
                            Bulk Edit Questions ({items.length})
                        </h4>
                        <p className="text-slate-500">
                            Edit prompts, equations, tables, images, and correct answers across the entire paper before saving.
                        </p>
                    </div>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-slate-50/70 dark:bg-slate-950/60">
                    {items.map((q, qIdx) => (
                        <div
                            key={q.id || qIdx}
                            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                        >
                            <div className="flex items-center justify-between">
                                <span className="font-black text-slate-900 dark:text-slate-100">
                                    {q.questionType === "PRACTICAL"
                                        ? `Practical Task #${qIdx + 1}`
                                        : `Question #${qIdx + 1}`}
                                </span>
                                <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${q.questionType === "PRACTICAL"
                                            ? "bg-purple-100 text-purple-700"
                                            : "bg-blue-100 text-blue-700"
                                        }`}
                                >
                                    {q.questionType === "PRACTICAL" ? "Practical" : "Multiple Choice"}
                                </span>
                            </div>

                            <QuestionRichEditor
                                value={q.body || ""}
                                onChange={(val) =>
                                    setItems((prev) =>
                                        prev.map((row, idx) =>
                                            idx === qIdx ? { ...row, body: val } : row
                                        )
                                    )
                                }
                                onErrorToast={onToast}
                            />

                            {q.questionType === "PRACTICAL" ? (
                                <input
                                    value={q.filePrompt || ""}
                                    onChange={(e) =>
                                        setItems((prev) =>
                                            prev.map((row, idx) =>
                                                idx === qIdx ? { ...row, filePrompt: e.target.value } : row
                                            )
                                        )
                                    }
                                    placeholder="Optional file upload prompt..."
                                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                                />
                            ) : (
                                <div className="grid sm:grid-cols-2 gap-3">
                                    {(q.options || []).map((opt: any, oIdx: number) => (
                                        <div
                                            key={opt.label || oIdx}
                                            className={`rounded-xl border p-2 space-y-1.5 ${opt.isCorrect
                                                    ? "border-emerald-500 bg-emerald-50/30"
                                                    : "border-slate-200 dark:border-slate-800"
                                                }`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setItems((prev) =>
                                                        prev.map((row, idx) =>
                                                            idx === qIdx
                                                                ? {
                                                                    ...row,
                                                                    options: row.options.map(
                                                                        (o: any, j: number) => ({
                                                                            ...o,
                                                                            isCorrect: j === oIdx,
                                                                        })
                                                                    ),
                                                                }
                                                                : row
                                                        )
                                                    )
                                                }
                                                className={`px-2 py-0.5 rounded font-black text-[10px] ${opt.isCorrect
                                                        ? "bg-emerald-600 text-white"
                                                        : "bg-slate-100 dark:bg-slate-800 text-slate-600"
                                                    }`}
                                            >
                                                Option {opt.label} {opt.isCorrect ? "✓ Correct" : ""}
                                            </button>
                                            <QuestionRichEditor
                                                compact
                                                value={opt.body || ""}
                                                onChange={(val) =>
                                                    setItems((prev) =>
                                                        prev.map((row, idx) =>
                                                            idx === qIdx
                                                                ? {
                                                                    ...row,
                                                                    options: row.options.map(
                                                                        (o: any, j: number) =>
                                                                            j === oIdx
                                                                                ? { ...o, body: val }
                                                                                : o
                                                                    ),
                                                                }
                                                                : row
                                                        )
                                                    )
                                                }
                                                onErrorToast={onToast}
                                            />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2 bg-white dark:bg-slate-900">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={saving || items.length === 0}
                        onClick={() => void handleSave()}
                        className="px-5 py-2 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                        {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        Save All {items.length} Questions
                    </button>
                </div>
            </div>
        </div>
    );
}

// ── 4. Export Examination Paper PDF Modal ─────────────────────────────────────

export function renderRichHtmlWithKatex(rawHtml?: string | null): string {
    if (!rawHtml) return "";
    if (typeof window === "undefined") return rawHtml;
    try {
        const doc = new DOMParser().parseFromString(rawHtml, "text/html");
        doc.querySelectorAll("span.ql-formula[data-value]").forEach((span) => {
            const latex = span.getAttribute("data-value") || "";
            if (!latex) return;
            try {
                span.innerHTML = katex.renderToString(latex, {
                    throwOnError: false,
                    displayMode: false,
                });
            } catch {
                // Keep raw text fallback
            }
        });
        return doc.body.innerHTML;
    } catch {
        return rawHtml;
    }
}

export function ExportExamPaperModal({
    open,
    exam,
    questionsOverride,
    onClose,
    onToast,
}: {
    open: boolean;
    exam: any | null;
    questionsOverride?: any[];
    onClose: () => void;
    onToast?: (msg: string) => void;
}) {
    const [showAnswerKey, setShowAnswerKey] = useState(false);
    const [showMarks, setShowMarks] = useState(true);
    const [showHeader, setShowHeader] = useState(true);
    const paperRef = useRef<HTMLDivElement>(null);

    if (!open || !exam) return null;

    const questions: any[] = questionsOverride || exam.questions || [];
    const school = exam.school || {};
    const rs = school.reportSettings || {};
    const primary = school.themePrimary || "#1e3a5f";
    const secondary = school.themeSecondary || "#c8a84b";
    const schoolName = rs.reportSchoolName || school.name || "Examination Paper";
    const logoUrl = resolvePortalAssetUrl(school.logoUrl);
    const cleanInstructions = stripCbeConfig(exam.instructions);

    const mcqQs = questions.filter((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL");
    const pracQs = questions.filter((q) => (q.questionType || "").toUpperCase() === "PRACTICAL");

    const handlePrint = () => {
        if (!paperRef.current) return;
        const iframe = document.createElement("iframe");
        iframe.style.position = "fixed";
        iframe.style.width = "0";
        iframe.style.height = "0";
        iframe.style.border = "0";
        document.body.appendChild(iframe);
        const doc = iframe.contentWindow?.document;
        if (!doc) {
            document.body.removeChild(iframe);
            onToast?.("Unable to open print preview.");
            return;
        }
        const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
            .map((el) => el.outerHTML)
            .join("\n");
        doc.open();
        doc.write(`<!doctype html><html><head><meta charset="utf-8" /><title>${exam.title}</title>${styles}<style>@page{size:A4 portrait;margin:12mm;}body{background:#fff;color:#0f172a;font-family:Arial,sans-serif;}img{max-width:100%;}</style></head><body>${paperRef.current.outerHTML}</body></html>`);
        doc.close();
        setTimeout(() => {
            try {
                iframe.contentWindow?.focus();
                iframe.contentWindow?.print();
            } finally {
                setTimeout(() => {
                    iframe.parentNode?.removeChild(iframe);
                }, 1500);
            }
        }, 400);
    };

    const renderQ = (q: any, num: number, isPrac: boolean) => (
        <div
            key={q.id || num}
            style={{
                pageBreakInside: "avoid",
                breakInside: "avoid",
                borderBottom: "1px dashed #e2e8f0",
                paddingBottom: "10px",
                marginBottom: "10px",
            }}
        >
            <div style={{ display: "flex", gap: "8px", alignItems: "flex-start", fontSize: "12.5px" }}>
                <span style={{ fontWeight: 800, color: primary, minWidth: isPrac ? "56px" : "22px" }}>
                    {isPrac ? `Task ${num}.` : `${num}.`}
                </span>
                <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                        <div
                            dangerouslySetInnerHTML={{ __html: renderRichHtmlWithKatex(q.body) }}
                        />
                        {showMarks && (
                            <span
                                style={{
                                    fontSize: "10px",
                                    fontWeight: 700,
                                    padding: "1px 6px",
                                    border: "1px solid #cbd5e1",
                                    borderRadius: "4px",
                                    whiteSpace: "nowrap",
                                }}
                            >
                                {Number(q.scoreValue ?? 1).toFixed(1)} mks
                            </span>
                        )}
                    </div>
                    {!isPrac && (q.options || []).length > 0 && (
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 16px", marginTop: "6px" }}>
                            {q.options.map((opt: any) => (
                                <div
                                    key={opt.label}
                                    style={{
                                        display: "flex",
                                        gap: "5px",
                                        fontWeight: showAnswerKey && opt.isCorrect ? 800 : 400,
                                        color: showAnswerKey && opt.isCorrect ? "#047857" : "#1e293b",
                                    }}
                                >
                                    <span>({opt.label})</span>
                                    <div
                                        dangerouslySetInnerHTML={{
                                            __html: renderRichHtmlWithKatex(opt.body),
                                        }}
                                    />
                                    {showAnswerKey && opt.isCorrect && <span>✓</span>}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );

    return (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex flex-col p-3 sm:p-5 text-xs">
            <div className="max-w-5xl w-full mx-auto rounded-t-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-4">
                    <strong className="text-sm font-black text-slate-900 dark:text-slate-100">
                        Exam Paper Print &amp; PDF Preview
                    </strong>
                    <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                        <input type="checkbox" checked={showHeader} onChange={(e) => setShowHeader(e.target.checked)} />
                        School Masthead
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                        <input type="checkbox" checked={showMarks} onChange={(e) => setShowMarks(e.target.checked)} />
                        Show Marks
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-bold text-emerald-700 cursor-pointer">
                        <input type="checkbox" checked={showAnswerKey} onChange={(e) => setShowAnswerKey(e.target.checked)} />
                        Teacher Answer Key
                    </label>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={handlePrint}
                        className="px-4 py-1.5 rounded-xl bg-primary text-white font-bold inline-flex items-center gap-1.5"
                    >
                        <Printer className="w-3.5 h-3.5" /> Print / Save PDF
                    </button>
                    <button type="button" onClick={onClose} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            <div className="max-w-5xl w-full mx-auto flex-1 overflow-auto bg-slate-200 dark:bg-slate-950 p-4 rounded-b-2xl border-x border-b border-slate-200 dark:border-slate-700">
                <div
                    ref={paperRef}
                    style={{
                        maxWidth: "800px",
                        margin: "0 auto",
                        backgroundColor: "#ffffff",
                        color: "#0f172a",
                        padding: "28px",
                        borderRadius: "8px",
                        boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
                    }}
                >
                    {showHeader && (
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                paddingBottom: "14px",
                                borderBottom: `3px solid ${primary}`,
                                marginBottom: "14px",
                            }}
                        >
                            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                {logoUrl ? (
                                    <img
                                        src={logoUrl}
                                        alt={schoolName}
                                        style={{ width: "54px", height: "54px", objectFit: "contain" }}
                                    />
                                ) : (
                                    <div
                                        style={{
                                            width: "54px",
                                            height: "54px",
                                            borderRadius: "8px",
                                            backgroundColor: primary,
                                            color: "#fff",
                                            display: "flex",
                                            alignItems: "center",
                                            justifyContent: "center",
                                            fontWeight: 900,
                                        }}
                                    >
                                        {getInitials(schoolName)}
                                    </div>
                                )}
                                <div>
                                    <div style={{ fontSize: "16px", fontWeight: 900, color: primary, textTransform: "uppercase" }}>
                                        {schoolName}
                                    </div>
                                    {rs.slogan && (
                                        <div style={{ fontSize: "11px", fontStyle: "italic", color: secondary, fontWeight: 700 }}>
                                            {rs.slogan}
                                        </div>
                                    )}
                                    {(rs.address || rs.telephone) && (
                                        <div style={{ fontSize: "10px", color: "#475569" }}>
                                            {[rs.address, rs.telephone].filter(Boolean).join(" · ")}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div style={{ textAlign: "right", fontSize: "11px" }}>
                                <div style={{ fontWeight: 900, fontSize: "13px", color: primary }}>{exam.title}</div>
                                <div>
                                    <strong>{exam.subject?.name || exam.subjectName}</strong> · {exam.class?.name || exam.className}
                                </div>
                                <div>
                                    Time: {exam.duration} mins · Total: {exam.totalScore} mks
                                </div>
                            </div>
                        </div>
                    )}

                    <div
                        style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: "12px",
                            marginBottom: "14px",
                            fontSize: "11px",
                            padding: "8px 10px",
                            backgroundColor: "#f8fafc",
                            border: "1px solid #cbd5e1",
                            borderRadius: "6px",
                        }}
                    >
                        <div>Name: _______________________________________</div>
                        <div>Admission No: ________________________________</div>
                    </div>

                    {cleanInstructions && (
                        <div
                            style={{
                                marginBottom: "14px",
                                padding: "8px 10px",
                                backgroundColor: "#eff6ff",
                                border: "1px solid #bfdbfe",
                                borderRadius: "6px",
                                fontSize: "11px",
                            }}
                        >
                            <strong>Instructions: </strong>
                            {cleanInstructions}
                        </div>
                    )}

                    {mcqQs.length > 0 && (
                        <div>
                            {pracQs.length > 0 && (
                                <h4 style={{ fontSize: "12px", fontWeight: 900, color: primary, textTransform: "uppercase", margin: "10px 0" }}>
                                    Section A: Multiple Choice Objectives
                                </h4>
                            )}
                            {mcqQs.map((q, idx) => renderQ(q, idx + 1, false))}
                        </div>
                    )}

                    {pracQs.length > 0 && (
                        <div>
                            {mcqQs.length > 0 && (
                                <h4 style={{ fontSize: "12px", fontWeight: 900, color: primary, textTransform: "uppercase", margin: "14px 0 10px" }}>
                                    Section B: Theory &amp; Practical Tasks
                                </h4>
                            )}
                            {pracQs.map((q, idx) => renderQ(q, idx + 1, true))}
                        </div>
                    )}

                    {questions.length === 0 && (
                        <div style={{ textAlign: "center", padding: "30px", color: "#64748b" }}>
                            <AlertTriangle style={{ display: "inline", marginRight: "6px" }} />
                            No questions configured yet.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
