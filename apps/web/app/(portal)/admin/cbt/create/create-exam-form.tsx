"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createExam } from "@/app/actions/cbt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Loader2, Monitor, FlaskConical, Layers, CheckCircle2, Upload, BookOpenCheck } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface Subject { id: string; name: string; classId: string; classArmId?: string | null; }
interface ClassArm { id: string; name: string; }
interface ClassItem { id: string; name: string; arms: ClassArm[]; subjects: Subject[]; }

const ASSESSMENT_TYPES = [
    {
        id: "ASSIGNMENT",
        label: "Assignment",
        fullName: "Coursework / Homework",
        description: "Homework, take-home projects, and coursework with open submissions and file attachments.",
        icon: BookOpenCheck,
        color: "text-emerald-600",
        bg: "bg-emerald-50",
        border: "border-emerald-200",
        activeBorder: "border-emerald-500",
        activeBg: "bg-emerald-50/80",
    },
    {
        id: "CBT",
        label: "CBT",
        fullName: "Computer Based Test",
        description: "Single & multiple choice questions. Auto-graded by the system.",
        icon: Monitor,
        color: "text-blue-600",
        bg: "bg-blue-50",
        border: "border-blue-200",
        activeBorder: "border-blue-500",
        activeBg: "bg-blue-50/80",
    },
    {
        id: "CBP",
        label: "CBP",
        fullName: "Computer Based Practical",
        description: "Open-ended practical questions. Students write rich-text answers and can optionally upload files.",
        icon: FlaskConical,
        color: "text-purple-600",
        bg: "bg-purple-50",
        border: "border-purple-200",
        activeBorder: "border-purple-500",
        activeBg: "bg-purple-50/80",
    },
    {
        id: "CBE",
        label: "CBE",
        fullName: "Computer Based Examination",
        description: "Full examination combining both multiple choice (CBT) and practical (CBP) sections.",
        icon: Layers,
        color: "text-indigo-600",
        bg: "bg-indigo-50",
        border: "border-indigo-200",
        activeBorder: "border-indigo-500",
        activeBg: "bg-indigo-50/80",
    },
] as const;

const Field = ({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) => (
    <div className="space-y-1.5">
        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{label}</label>
        {children}
        {hint && <p className="text-[10px] text-slate-400 font-medium">{hint}</p>}
    </div>
);

export function CreateExamForm({ classes, role, defaultType }: { classes: ClassItem[]; role: string; defaultType?: string }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

    const initialType = (defaultType?.toUpperCase() === "ASSIGNMENT")
        ? "ASSIGNMENT"
        : (defaultType?.toUpperCase() === "CBP")
            ? "CBP"
            : (defaultType?.toUpperCase() === "CBE")
                ? "CBE"
                : "CBT";

    const [assessmentType, setAssessmentType] = useState<"CBT" | "CBP" | "CBE" | "ASSIGNMENT">(initialType);
    const [allowFileUpload, setAllowFileUpload] = useState(initialType === "ASSIGNMENT");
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
    const isPractical = assessmentType === "CBP" || assessmentType === "CBE" || assessmentType === "ASSIGNMENT";

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const startAt = form.get("startAt") as string;
        const endAt = form.get("endAt") as string;

        if (new Date(startAt) >= new Date(endAt)) {
            toast.error("End time must be after start time.");
            return;
        }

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
                shuffleItems: assessmentType === "CBT" || assessmentType === "CBE" ? form.get("shuffleItems") === "on" : false,
                assessmentType,
                allowFileUpload: isPractical ? allowFileUpload : false,
            });

            if (result.success) {
                toast.success(assessmentType === "ASSIGNMENT" ? "Assignment created! Now add tasks/rubrics." : "Assessment created! Now add your questions.");
                const base = role === "TEACHER" ? "/teacher/cbt" : "/admin/cbt";
                router.push(`${base}/${result.exam.id}`);
            } else {
                toast.error(result.error || "Failed to create assessment.");
            }
        });
    };

    const selectClass = "w-full h-10 rounded-xl border border-input bg-background px-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 disabled:cursor-not-allowed";

    return (
        <form onSubmit={handleSubmit} className="space-y-6">

            {/* ── Step 1: Assessment Type Selector ── */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-3">
                <div>
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3">
                        Step 1 — Assessment Type & Format
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {ASSESSMENT_TYPES.map(type => {
                            const Icon = type.icon;
                            const isActive = assessmentType === type.id;
                            return (
                                <button
                                    key={type.id}
                                    type="button"
                                    onClick={() => {
                                        setAssessmentType(type.id as any);
                                        if (type.id === "ASSIGNMENT") setAllowFileUpload(true);
                                    }}
                                    className={cn(
                                        "relative text-left p-4 rounded-2xl border-2 transition-all duration-200 hover:shadow-md",
                                        isActive ? `${type.activeBorder} ${type.activeBg} shadow-sm` : `border-slate-100 bg-slate-50/50 hover:border-slate-200`
                                    )}
                                >
                                    {isActive && (
                                        <CheckCircle2 className={cn("absolute top-3 right-3 h-4 w-4", type.color)} />
                                    )}
                                    <div className={cn("h-9 w-9 rounded-xl flex items-center justify-center mb-3", type.bg)}>
                                        <Icon className={cn("h-5 w-5", type.color)} />
                                    </div>
                                    <p className={cn("text-sm font-black", isActive ? type.color : "text-slate-700")}>
                                        {type.label}
                                    </p>
                                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-1">
                                        {type.fullName}
                                    </p>
                                    <p className="text-[11px] text-slate-400 font-medium leading-relaxed">
                                        {type.description}
                                    </p>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </Card>

            {/* ── Step 2: Assessment Details ── */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-5">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Step 2 — Assessment Details
                </p>

                <Field label={assessmentType === "ASSIGNMENT" ? "Assignment Title" : "Exam Title"}>
                    <Input
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        required
                        placeholder={assessmentType === "ASSIGNMENT" ? "e.g. Physics Week 4 Term Paper / Project" : `e.g. Mathematics Mid-Term ${assessmentType}`}
                        className="rounded-xl font-semibold h-10"
                    />
                </Field>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Class">
                        <select name="classId" required value={selectedClassId}
                            onChange={e => { setSelectedClassId(e.target.value); setTargetArmIds([]); setSelectedSubjectId(""); }}
                            className={selectClass}>
                            <option value="">Select class...</option>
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
                            className="w-full rounded-xl border border-input bg-background p-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 disabled:cursor-not-allowed h-32 overflow-y-auto"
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
                    <Field label="Total Score">
                        <Input name="totalScore" type="number" min="1" max="1000" defaultValue={assessmentType === "ASSIGNMENT" ? "20" : "100"} required className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="Duration (mins)" hint={assessmentType === "ASSIGNMENT" ? "e.g. 1440 for 1 day, 4320 for 3 days" : "Exam duration in minutes"}>
                        <Input name="duration" type="number" min="5" max="43200" defaultValue={assessmentType === "ASSIGNMENT" ? "1440" : "60"} required className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="Pass Mark (%)">
                        <Input name="passMark" type="number" min="0" max="100" placeholder="50" className="rounded-xl font-semibold h-10" />
                    </Field>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Start Date & Time">
                        <Input name="startAt" type="datetime-local" required className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="End Date & Time (Due Date)">
                        <Input name="endAt" type="datetime-local" required className="rounded-xl font-semibold h-10" />
                    </Field>
                </div>

                <Field label="Instructions & Guidelines (Optional)">
                    <Textarea name="instructions" rows={3}
                        placeholder={assessmentType === "ASSIGNMENT" ? "e.g. Provide written answers to all parts. Attach your calculations or presentation slides." : "e.g. Answer all questions. Show all working."}
                        className="rounded-xl font-semibold resize-none" />
                </Field>
            </Card>

            {/* ── Step 3: Type-specific Settings ── */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Step 3 — Assessment Settings
                </p>

                {/* CBT + CBE: shuffle toggle */}
                {(assessmentType === "CBT" || assessmentType === "CBE") && (
                    <div className="flex items-center space-x-3 p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                        <Checkbox id="shuffle" name="shuffleItems" className="h-5 w-5 data-[state=checked]:bg-primary" />
                        <div className="space-y-1 leading-none">
                            <label htmlFor="shuffle" className="text-sm font-bold text-slate-700 cursor-pointer">
                                Enable Anti-Cheat Shuffling
                            </label>
                            <p className="text-[11px] font-bold text-slate-400">
                                Randomizes the order of questions and multiple-choice options for each student.
                            </p>
                        </div>
                    </div>
                )}

                {/* CBP + CBE + ASSIGNMENT: file upload toggle */}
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
                            <p className="text-sm font-bold text-slate-700">Allow File Attachment</p>
                            <p className="text-[11px] font-bold text-slate-400">
                                Students can attach files (Word, PDF, Excel, Images up to 10 MB) alongside their written answer.
                            </p>
                        </div>
                        <div className={cn("h-5 w-9 rounded-full transition-colors flex items-center px-0.5 shrink-0", allowFileUpload ? "bg-emerald-500 justify-end" : "bg-slate-300 justify-start")}>
                            <div className="h-4 w-4 rounded-full bg-white shadow" />
                        </div>
                    </div>
                )}

                {assessmentType === "ASSIGNMENT" && (
                    <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-100 text-[11px] text-teal-800 font-medium">
                        <strong>Assignment mode:</strong> Students will view assignment guidelines, compose rich-text answers, and attach deliverables or project files before the deadline.
                    </div>
                )}

                {assessmentType === "CBP" && (
                    <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-100 text-[11px] text-purple-700 font-medium">
                        <strong>CBP mode:</strong> You will add open-ended practical questions in the next step. Students will type rich-text answers using the built-in editor on the CBT app.
                    </div>
                )}

                {assessmentType === "CBE" && (
                    <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-100 text-[11px] text-indigo-700 font-medium">
                        <strong>CBE mode:</strong> In the question builder, you will add both multiple-choice (CBT) and open-ended practical (CBP) questions. Students complete both sections before submitting.
                    </div>
                )}
            </Card>

            {/* ── Actions ── */}
            <div className="flex items-center gap-3">
                <Button type="button" variant="outline" asChild
                    className="rounded-xl font-bold uppercase tracking-widest text-[10px] h-10 px-5">
                    <Link href={backHref}><ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Cancel</Link>
                </Button>
                <Button type="submit"
                    disabled={isPending || !selectedClassId || !selectedSubjectId}
                    className="bg-slate-900 hover:bg-primary text-white rounded-xl h-10 px-6 font-bold transition-all uppercase tracking-widest text-[10px] shadow-sm flex-1">
                    {isPending
                        ? <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> Creating...</>
                        : assessmentType === "ASSIGNMENT"
                            ? "Create Assignment & Add Tasks"
                            : `Create ${assessmentType} Assessment & Add Questions`}
                </Button>
            </div>
        </form>
    );
}
