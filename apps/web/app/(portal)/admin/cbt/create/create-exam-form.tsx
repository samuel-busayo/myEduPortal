"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createExam } from "@/app/actions/cbt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";

interface Subject { id: string; name: string; classId: string; classArmId?: string | null; }
interface ClassArm { id: string; name: string; }
interface ClassItem { id: string; name: string; arms: ClassArm[]; subjects: Subject[]; }

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="space-y-1.5">
        <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{label}</label>
        {children}
    </div>
);

export function CreateExamForm({ classes, role }: { classes: ClassItem[]; role: string }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();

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
                title: title,
                subjectId: selectedSubjectId,
                classId: selectedClassId,
                classArmId: targetArmIds.length === 1 ? targetArmIds[0] : null,
                targetArmIds: targetArmIds,
                totalScore: parseFloat(form.get("totalScore") as string),
                duration: parseInt(form.get("duration") as string),
                startAt,
                endAt,
                passMark: form.get("passMark") ? parseFloat(form.get("passMark") as string) : null,
                instructions: (form.get("instructions") as string) || null,
                shuffleItems: form.get("shuffleItems") === "on",
            });

            if (result.success) {
                toast.success("Exam created! Now add your questions.");
                const base = role === "TEACHER" ? "/teacher/cbt" : "/admin/cbt";
                router.push(`${base}/${result.exam.id}`);
            } else {
                toast.error(result.error || "Failed to create exam.");
            }
        });
    };



    const selectClass = "w-full h-10 rounded-xl border border-input bg-background px-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 disabled:cursor-not-allowed";

    return (
        <form onSubmit={handleSubmit}>
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-5">
                
                <Field label="Exam Title">
                    <Input 
                        value={title}
                        onChange={e => setTitle(e.target.value)}
                        required 
                        placeholder="e.g. Mathematics Mid-Term CBT"
                        className="rounded-xl font-semibold h-10" 
                    />
                </Field>

                <div className="grid grid-cols-2 gap-4">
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
                                const selectedOptions = Array.from(e.target.selectedOptions, option => option.value);
                                setTargetArmIds(selectedOptions);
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

                <div className="grid grid-cols-3 gap-4">
                    <Field label="Total Score">
                        <Input name="totalScore" type="number" min="1" max="1000" defaultValue="100" required
                            className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="Duration (mins)">
                        <Input name="duration" type="number" min="5" max="300" defaultValue="60" required
                            className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="Pass Mark (%)">
                        <Input name="passMark" type="number" min="0" max="100" placeholder="50"
                            className="rounded-xl font-semibold h-10" />
                    </Field>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <Field label="Start Date & Time">
                        <Input name="startAt" type="datetime-local" required className="rounded-xl font-semibold h-10" />
                    </Field>
                    <Field label="End Date & Time">
                        <Input name="endAt" type="datetime-local" required className="rounded-xl font-semibold h-10" />
                    </Field>
                </div>

                <Field label="Instructions (Optional)">
                    <Textarea name="instructions" rows={3}
                        placeholder="e.g. Answer all questions. No calculator permitted."
                        className="rounded-xl font-semibold resize-none" />
                </Field>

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

                <div className="flex items-center gap-3 pt-1">
                    <Button type="button" variant="outline" asChild
                        className="rounded-xl font-bold uppercase tracking-widest text-[10px] h-10 px-5">
                        <Link href={backHref}><ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Cancel</Link>
                    </Button>
                    <Button type="submit"
                        disabled={isPending || !selectedClassId || !selectedSubjectId}
                        className="bg-slate-900 hover:bg-primary text-white rounded-xl h-10 px-6 font-bold transition-all uppercase tracking-widest text-[10px] shadow-sm flex-1">
                        {isPending
                            ? <><Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> Creating...</>
                            : "Create Exam & Add Questions"}
                    </Button>
                </div>
            </Card>
        </form>
    );
}
