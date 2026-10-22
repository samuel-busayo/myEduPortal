"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createExam } from "@/app/actions/cbt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
    ArrowLeft, Loader2, Monitor, FlaskConical, Layers,
    CheckCircle2, Upload, BookOpenCheck, ShieldCheck
} from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface Subject { id: string; name: string; classId: string; classArmId?: string | null; }
interface ClassArm { id: string; name: string; }
interface ClassItem { id: string; name: string; arms: ClassArm[]; subjects: Subject[]; }

const ASSIGNMENT_FORMATS = [
    {
        id: "CBT",
        label: "CBT",
        fullName: "Objective Assignment Quiz",
        engine: "Auto-Scored Quiz Engine",
        description: "Objective multiple-choice questions for homework and weekly continuous assessment drills. Auto-scored upon student submission.",
        icon: Monitor,
        color: "text-emerald-700",
        bg: "bg-emerald-50",
        border: "border-emerald-200",
        activeBorder: "border-emerald-600",
        activeBg: "bg-emerald-50/90",
    },
    {
        id: "CBP",
        label: "CBP",
        fullName: "Practical Coursework & Projects",
        engine: "Teacher Rubric Evaluation",
        description: "Open-ended essay, coursework, term paper or laboratory report. Students submit written responses, drawings, and file attachments.",
        icon: FlaskConical,
        color: "text-teal-700",
        bg: "bg-teal-50",
        border: "border-teal-200",
        activeBorder: "border-teal-600",
        activeBg: "bg-teal-50/90",
    },
    {
        id: "CBE",
        label: "CBE",
        fullName: "Combined Dual Assignment",
        engine: "Hybrid Auto + Manual Grading",
        description: "Comprehensive assignment with Part 1 Objective drill (auto-graded) plus Part 2 Open Project/Practical (teacher graded).",
        icon: Layers,
        color: "text-cyan-700",
        bg: "bg-cyan-50",
        border: "border-cyan-200",
        activeBorder: "border-cyan-600",
        activeBg: "bg-cyan-50/90",
    },
] as const;

const Field = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (
    <div className="space-y-1.5">
        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{label}</label>
        {children}
        {hint && <p className="text-[10px] text-slate-400 font-medium">{hint}</p>}
    </div>
);

export function CreateAssignmentForm({ classes, role, defaultType }: { classes: ClassItem[]; role: string; defaultType?: string }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const rawDefault = (defaultType || "").toUpperCase();
    const initialCategory: "CBT" | "CBP" | "CBE" = rawDefault.endsWith("CBP") || rawDefault === "CBP"
        ? "CBP"
        : rawDefault.endsWith("CBE") || rawDefault === "CBE"
            ? "CBE"
            : rawDefault.endsWith("CBT")
                ? "CBT"
                : "CBP"; // CBP practical/project is the preferred default for assignments

    const [category, setCategory] = useState<"CBT" | "CBP" | "CBE">(initialCategory);
    const [allowFileUpload, setAllowFileUpload] = useState(true);
    const [title, setTitle] = useState("");
    const [selectedClassId, setSelectedClassId] = useState("");
    const [targetArmIds, setTargetArmIds] = useState<string[]>([]);
    const [selectedSubjectId, setSelectedSubjectId] = useState("");

    const selectedClass = classes.find(c => c.id === selectedClassId);
    const rawSubjects = selectedClass?.subjects.filter(s =>
        !s.classArmId || targetArmIds.includes(s.classArmId) || targetArmIds.length === 0
    ) ?? [];
    const availableSubjects = Array.from(new Map(rawSubjects.map(s => [s.id, s])).values());

    const backHref = role === "TEACHER" ? "/teacher/cbt" : "/admin/cbt";
    const isPractical = category === "CBP" || category === "CBE";

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const startAt = form.get("startAt") as string;
        const endAt = form.get("endAt") as string;

        if (new Date(startAt) >= new Date(endAt)) {
            toast.error("Due date must be after available start date.");
            return;
        }

        const finalAssessmentType = `ASSIGNMENT_${category}`;

        startTransition(async () => {
            const result = await createExam({
                title,
                subjectId: selectedSubjectId,
                classId: selectedClassId,
                classArmId: targetArmIds.length === 1 ? targetArmIds[0] : null,
                targetArmIds,
                totalScore: parseFloat(form.get("totalScore") as string),
                duration: parseInt(form.get("duration") as string),
                startAt,
                endAt,
                passMark: form.get("passMark") ? parseFloat(form.get("passMark") as string) : null,
                instructions: (form.get("instructions") as string) || null,
                shuffleItems: category === "CBT" || category === "CBE" ? form.get("shuffleItems") === "on" : false,
                assessmentType: finalAssessmentType,
                allowFileUpload: isPractical ? allowFileUpload : false,
            });

            if (result.success && result.exam) {
                toast.success(`Assignment (${category}) created successfully! Now add your prompts and tasks.`);
                const base = role === "TEACHER" ? "/teacher/cbt" : "/admin/cbt";
                router.push(`${base}/${result.exam.id}`);
            } else {
                toast.error(result.error || "Failed to create assignment.");
            }
        });
    };

    const selectClass = "w-full h-10 rounded-xl border border-input bg-background px-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-50 disabled:cursor-not-allowed";

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {/* ── Step 1: Assignment Format Engine ── */}
            <Card className="bg-white rounded-2xl border border-emerald-100/80 shadow-sm p-5 space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800">
                            Step 1
                        </span>
                        <p className="text-xs font-black text-slate-700 uppercase tracking-widest">
                            Assignment Format Engine
                        </p>
                    </div>
                    <span className="text-[11px] font-bold text-slate-400">
                        Select how students will complete and submit this assignment
                    </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                    {ASSIGNMENT_FORMATS.map(fmt => {
                        const Icon = fmt.icon;
                        const isActive = category === fmt.id;
                        return (
                            <button
                                key={fmt.id}
                                type="button"
                                onClick={() => {
                                    setCategory(fmt.id as any);
                                    if (fmt.id === "CBP") setAllowFileUpload(true);
                                }}
                                className={cn(
                                    "relative text-left p-4 rounded-2xl border-2 transition-all duration-200 hover:shadow-md",
                                    isActive ? `${fmt.activeBorder} ${fmt.activeBg} shadow-sm` : "border-slate-100 bg-slate-50/50 hover:border-slate-200"
                                )}
                            >
                                {isActive && (
                                    <CheckCircle2 className={cn("absolute top-3 right-3 h-4 w-4", fmt.color)} />
                                )}
                                <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center mb-2.5", fmt.bg)}>
                                    <Icon className={cn("h-5 w-5", fmt.color)} />
                                </div>
                                <p className={cn("text-sm font-black", isActive ? fmt.color : "text-slate-800")}>
                                    {fmt.label}
                                </p>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">
                                    {fmt.fullName}
                                </p>
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-white text-slate-600 border border-slate-200 inline-block mb-1.5">
                                    {fmt.engine}
                                </span>
                                <p className="text-[11px] text-slate-400 font-medium leading-relaxed">
                                    {fmt.description}
                                </p>
                            </button>
                        );
                    })}
                </div>
            </Card>

            {/* ── Step 2: Assignment Details ── */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-5">
                <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700">
                        Step 2
                    </span>
                    <p className="text-xs font-black text-slate-700 uppercase tracking-widest">
                        Assignment Details & Targeting
                    </p>
                </div>

                <Field label="Assignment Title" hint="Provide a clear, recognizable name for this homework or coursework.">
                    <Input
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        required
                        placeholder="e.g. Biology Week 3 Practical Assignment: Photosynthesis Lab"
                        className="rounded-xl font-semibold h-10"
                    />
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Class">
                        <select name="classId" required value={selectedClassId}
                            onChange={e => { setSelectedClassId(e.target.value); setTargetArmIds([]); setSelectedSubjectId(""); }}
                            className={selectClass}>
                            <option value="">Select target class...</option>
                            {classes.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </Field>

                    <Field label="Class Arm (Optional. Hold Ctrl/Cmd to select multiple)">
                        <select
                            multiple
                            value={targetArmIds}
                            onChange={e => {
                                setTargetArmIds(Array.from(e.target.selectedOptions, o => o.value));
                                setSelectedSubjectId("");
                            }}
                            disabled={!selectedClassId || !selectedClass || selectedClass.arms.length === 0}
                            className="w-full rounded-xl border border-input bg-background p-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-50 disabled:cursor-not-allowed h-32 overflow-y-auto"
                        >
                            {selectedClass?.arms.map(a => <option key={a.id} value={a.id} className="p-1.5 rounded-md hover:bg-slate-100">{a.name}</option>)}
                        </select>
                        <p className="text-[10px] text-slate-400 font-medium">
                            {targetArmIds.length === 0 ? "Targeting ALL arms in this class." : `Targeting ${targetArmIds.length} out of ${selectedClass?.arms.length || 0} arms.`}
                        </p>
                    </Field>
                </div>

                <Field label="Subject">
                    <select required value={selectedSubjectId}
                        onChange={e => setSelectedSubjectId(e.target.value)}
                        disabled={!selectedClassId}
                        className={selectClass}>
                        <option value="">Select subject...</option>
                        {availableSubjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Field label="Total Marks" hint="Max possible score for this assignment">
                        <Input name="totalScore" type="number" min="1" max="1000" defaultValue="20" required className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="Expected Duration (mins)" hint="e.g. 1440 for 1 day, 4320 for 3 days">
                        <Input name="duration" type="number" min="5" max="43200" defaultValue="1440" required className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="Pass Mark (%)" hint="Optional minimum passing grade">
                        <Input name="passMark" type="number" min="0" max="100" placeholder="50" className="rounded-xl font-semibold h-10" />
                    </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Available From (Start Date & Time)">
                        <Input name="startAt" type="datetime-local" required className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="Due Date & Time (Submission Deadline)">
                        <Input name="endAt" type="datetime-local" required className="rounded-xl font-semibold h-10" />
                    </Field>
                </div>

                <Field label="Assignment Instructions & Rubrics (Optional)">
                    <Textarea name="instructions" rows={3}
                        placeholder="Provide homework guidelines, question prompts, rubric criteria, or instructions for students..."
                        className="rounded-xl font-semibold resize-none" />
                </Field>
            </Card>

            {/* ── Step 3: Submission & Evaluation Settings ── */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
                <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-100 text-slate-700">
                        Step 3
                    </span>
                    <p className="text-xs font-black text-slate-700 uppercase tracking-widest">
                        Submission & Evaluation Settings
                    </p>
                </div>

                {/* Practical / Project: file upload toggle */}
                {isPractical && (
                    <div
                        onClick={() => setAllowFileUpload(v => !v)}
                        className={cn(
                            "flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all",
                            allowFileUpload ? "border-emerald-300 bg-emerald-50/60" : "border-slate-100 bg-slate-50/50 hover:border-slate-200"
                        )}
                    >
                        <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-colors", allowFileUpload ? "bg-emerald-100 text-emerald-600" : "bg-slate-100 text-slate-400")}>
                            <Upload className="h-5 w-5" />
                        </div>
                        <div className="flex-1 space-y-1 leading-none">
                            <div className="flex items-center gap-2">
                                <p className="text-sm font-bold text-slate-700">File Attachment Submission Mode</p>
                                <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded-full", allowFileUpload ? "bg-emerald-200 text-emerald-800" : "bg-slate-200 text-slate-600")}>
                                    {allowFileUpload ? "File Upload Active" : "Practical Suite Active"}
                                </span>
                            </div>
                            <p className="text-[11px] font-bold text-slate-400 mt-1">
                                {allowFileUpload
                                    ? "Active: Students will upload coursework documents/files (up to 10 MB). The in-app Practical Suite editors are automatically deactivated."
                                    : "Inactive: Students will use the built-in Practical Suite (Word Processor, Spreadsheet, Presentation) to complete their coursework."}
                            </p>
                        </div>
                        <div className={cn("h-5 w-9 rounded-full transition-colors flex items-center px-0.5 shrink-0", allowFileUpload ? "bg-emerald-500 justify-end" : "bg-slate-300 justify-start")}>
                            <div className="h-4 w-4 rounded-full bg-white shadow" />
                        </div>
                    </div>
                )}

                {/* CBT + CBE: shuffle toggle */}
                {(category === "CBT" || category === "CBE") && (
                    <div className="flex items-center space-x-3 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                        <Checkbox id="shuffle" name="shuffleItems" className="h-5 w-5 data-[state=checked]:bg-emerald-600" />
                        <div className="space-y-1 leading-none">
                            <label htmlFor="shuffle" className="text-sm font-bold text-slate-700 cursor-pointer">
                                Randomize Question Order
                            </label>
                            <p className="text-[11px] font-bold text-slate-400">
                                Shuffles the sequence of multiple-choice questions for each student submission.
                            </p>
                        </div>
                    </div>
                )}

                {/* Status Notice */}
                <div className="p-3.5 rounded-xl border border-emerald-100 bg-emerald-50/70 text-emerald-900 text-[11px] font-medium leading-relaxed flex items-start gap-2.5">
                    <BookOpenCheck className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                        <strong>Configured under Assignment Hub • {category} Format:</strong>{" "}
                        {category === "CBT" && "Objective homework drills auto-evaluated immediately upon submission."}
                        {category === "CBP" && "Coursework / practical submissions are routed to the Assignment Hub grading queue for teacher evaluation & feedback."}
                        {category === "CBE" && "Dual assignment: Part 1 objective answers are scored automatically, and Part 2 project deliverables are reviewed manually."}
                    </div>
                </div>
            </Card>

            {/* ── Actions ── */}
            <div className="flex items-center gap-3">
                <Button type="button" variant="outline" asChild
                    className="rounded-xl font-bold uppercase tracking-widest text-[10px] h-10 px-5 border-slate-200">
                    <Link href={`${backHref}?hub=ASSIGNMENT`}><ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Cancel</Link>
                </Button>
                <Button type="submit"
                    disabled={isPending || !selectedClassId || !selectedSubjectId}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl h-10 px-6 font-bold transition-all uppercase tracking-widest text-[10px] shadow-sm flex-1">
                    {isPending
                        ? <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> Creating Assignment...</>
                        : `Create Assignment (${category}) & Add Content`}
                </Button>
            </div>
        </form>
    );
}
