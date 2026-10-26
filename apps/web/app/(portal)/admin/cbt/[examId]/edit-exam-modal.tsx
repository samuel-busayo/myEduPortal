"use client";

import { useState, useTransition, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { updateExam } from "@/app/actions/cbt";
import { Upload, Layers } from "lucide-react";
import { cn } from "@/lib/utils";
import { extractCbeScores, stripCbeConfig } from "@/lib/cbt-category";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

interface EditExamModalProps {
    isOpen: boolean;
    onClose: () => void;
    exam: any;
    classes: any[];
}

export function EditExamModal({ isOpen, onClose, exam, classes }: EditExamModalProps) {
    const [isPending, startTransition] = useTransition();
    const rawType = ((exam?.assessmentType as string) || "CBT").toUpperCase();
    const isPractical = rawType.includes("CBP") || rawType.includes("CBE");
    const isCbe = rawType.includes("CBE");

    const [formData, setFormData] = useState<{
        title: string; duration: number; passMark: number; totalScore: number; startAt: string; endAt: string; instructions: string; classId: string; targetArmIds: string[]; shuffleItems: boolean; allowFileUpload: boolean; cbtScore: number; practicalScore: number;
    }>({
        title: "",
        duration: 0,
        passMark: 50,
        totalScore: 100,
        startAt: "",
        endAt: "",
        instructions: "",
        classId: "",
        targetArmIds: [],
        shuffleItems: false,
        allowFileUpload: false,
        cbtScore: 50,
        practicalScore: 50,
    });

    // Converts a UTC ISO string to a local datetime-local input value (YYYY-MM-DDTHH:mm).
    // Using .toISOString() would give UTC, causing 1-hour drift per save for UTC+1 timezones.
    const toLocalInput = (iso: string): string => {
        const d = new Date(iso);
        const pad = (n: number) => String(n).padStart(2, "0");
        return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    useEffect(() => {
        if (exam) {
            const cbeConfig = extractCbeScores(exam);
            setFormData({
                title: exam.title || "",
                duration: exam.duration || 0,
                passMark: exam.passMark ?? 50,
                totalScore: exam.totalScore ?? 100,
                startAt: toLocalInput(exam.startAt),
                endAt: toLocalInput(exam.endAt),
                instructions: stripCbeConfig(exam.instructions),
                classId: exam.classId || "",
                targetArmIds: exam.targetArmIds || [],
                shuffleItems: exam.shuffleItems ?? false,
                allowFileUpload: Boolean(exam.allowFileUpload),
                cbtScore: cbeConfig.cbtScore,
                practicalScore: cbeConfig.practicalScore,
            });
        }
    }, [exam]);

    const selectedClass = classes?.find(c => c.id === formData.classId);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        startTransition(async () => {
            const finalTotal = isCbe 
                ? (Number(formData.cbtScore) + Number(formData.practicalScore))
                : Number(formData.totalScore);

            const result = await updateExam(exam.id, {
                title: formData.title,
                duration: Number(formData.duration),
                passMark: Number(formData.passMark),
                totalScore: finalTotal,
                cbtScore: isCbe ? Number(formData.cbtScore) : undefined,
                practicalScore: isCbe ? Number(formData.practicalScore) : undefined,
                startAt: new Date(formData.startAt).toISOString(),
                endAt: new Date(formData.endAt).toISOString(),
                instructions: formData.instructions,
                classId: formData.classId,
                targetArmIds: formData.targetArmIds,
                shuffleItems: formData.shuffleItems,
                allowFileUpload: formData.allowFileUpload,
            });
            if (result.success) {
                toast.success("Exam details updated.");
                if (exam.status === "PUBLISHED") {
                    toast.warning("Exam automatically moved back to Draft due to edits.");
                }
                onClose();
            } else {
                toast.error(result.error || "Failed to update exam.");
            }
        });
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[500px] max-h-[90vh] flex flex-col p-6 overflow-hidden">
                <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden h-full">
                    <DialogHeader className="shrink-0 mb-4">
                        <DialogTitle>Edit Exam Details</DialogTitle>
                    </DialogHeader>
                    
                    <div className="grid gap-4 py-2 pr-2 overflow-y-auto flex-1 h-full min-h-0">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5 col-span-2">
                                <Label>Exam Title</Label>
                                <Input value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} required />
                            </div>
                            
                            <div className="space-y-1.5 col-span-2">
                                <Label>Select Class</Label>
                                <Select value={formData.classId} onValueChange={(val) => setFormData({ ...formData, classId: val, targetArmIds: [] })} required>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Class" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {classes?.map(c => (
                                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5 col-span-2">
                                <Label>Target Specific Arms (Optional. Hold Ctrl/Cmd to select multiple)</Label>
                                <select 
                                    multiple 
                                    value={formData.targetArmIds}
                                    onChange={e => {
                                        const selectedOptions = Array.from(e.target.selectedOptions, option => option.value);
                                        setFormData({ ...formData, targetArmIds: selectedOptions });
                                    }}
                                    disabled={!selectedClass || !selectedClass.arms || selectedClass.arms.length === 0}
                                    className="w-full rounded-xl border border-input bg-background p-3 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50 disabled:cursor-not-allowed h-32 overflow-y-auto"
                                >
                                    {selectedClass?.arms.map((a: any) => (
                                        <option key={a.id} value={a.id} className="p-1.5 rounded-md hover:bg-slate-100">{a.name}</option>
                                    ))}
                                </select>
                                <p className="text-[10px] text-slate-400 font-medium">
                                    {formData.targetArmIds.length === 0 ? "Targeting ALL arms in this class." : `Targeting ${formData.targetArmIds.length} out of ${selectedClass?.arms.length || 0} arms.`}
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label>Duration (Minutes)</Label>
                                <Input type="number" value={formData.duration} onChange={e => setFormData({...formData, duration: Number(e.target.value)})} min={1} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Pass Mark (%)</Label>
                                <Input type="number" value={formData.passMark} onChange={e => setFormData({...formData, passMark: Number(e.target.value)})} min={0} max={100} required />
                            </div>
                            {isCbe ? (
                                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200/80 space-y-2.5 col-span-2">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-[10px] font-black text-indigo-950 uppercase tracking-widest flex items-center gap-1.5">
                                            <Layers className="h-3 w-3 text-indigo-600" />
                                            CBE Dual-Category Score Allocation
                                        </Label>
                                        <span className="text-[11px] font-black text-indigo-900 bg-white px-2 py-0.5 rounded-md border border-indigo-200 shadow-xs">
                                            Total: {Number(formData.cbtScore) + Number(formData.practicalScore)} pts
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label className="text-[10px] text-blue-900 font-bold uppercase tracking-wider">
                                                MCQ / CBT Section Total
                                            </Label>
                                            <Input
                                                type="number"
                                                min={1}
                                                value={formData.cbtScore}
                                                onChange={e => setFormData({ ...formData, cbtScore: Math.max(1, Number(e.target.value)) })}
                                                required
                                                className="bg-white border-blue-200 text-blue-950 font-bold"
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-[10px] text-purple-900 font-bold uppercase tracking-wider">
                                                Practical Tasks Section Total
                                            </Label>
                                            <Input
                                                type="number"
                                                min={1}
                                                value={formData.practicalScore}
                                                onChange={e => setFormData({ ...formData, practicalScore: Math.max(1, Number(e.target.value)) })}
                                                required
                                                className="bg-white border-purple-200 text-purple-950 font-bold"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-1.5 col-span-2">
                                    <Label>Allocated Score <span className="text-[10px] font-bold text-slate-400 normal-case tracking-normal ml-1">(Total marks for this exam — redistributes per question)</span></Label>
                                    <Input
                                        type="number"
                                        value={formData.totalScore}
                                        onChange={e => setFormData({...formData, totalScore: Number(e.target.value)})}
                                        min={1}
                                        required
                                        placeholder="e.g. 100"
                                    />
                                </div>
                            )}
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                                <Label>Start Timing</Label>
                                <Input type="datetime-local" value={formData.startAt} step={60} onChange={e => setFormData({...formData, startAt: e.target.value})} required />
                            </div>
                            <div className="space-y-1.5">
                                <Label>End Timing</Label>
                                <Input type="datetime-local" value={formData.endAt} step={60} onChange={e => setFormData({...formData, endAt: e.target.value})} required />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <Label>Instructions (Optional)</Label>
                            <Textarea value={formData.instructions} onChange={e => setFormData({...formData, instructions: e.target.value})} className="h-20" />
                        </div>
                        
                        <div className="flex items-center space-x-3 p-4 rounded-xl border border-slate-100 bg-slate-50/50 mt-2">
                            <Checkbox 
                                id="edit-shuffle" 
                                checked={formData.shuffleItems} 
                                onChange={(e) => setFormData({...formData, shuffleItems: e.target.checked})} 
                                className="h-5 w-5 data-[state=checked]:bg-primary" 
                            />
                            <div className="space-y-1 leading-none">
                                <label htmlFor="edit-shuffle" className="text-sm font-bold text-slate-700 cursor-pointer">
                                    Enable Anti-Cheat Shuffling
                                </label>
                                <p className="text-[11px] font-bold text-slate-400">
                                    Randomizes the order of questions and multiple-choice options for each student.
                                </p>
                            </div>
                        </div>

                        {/* CBP + CBE: File Attachment vs Practical Suite mode toggle */}
                        {isPractical && (
                            <div
                                onClick={() => setFormData(prev => ({ ...prev, allowFileUpload: !prev.allowFileUpload }))}
                                className={cn(
                                    "flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all mt-2",
                                    formData.allowFileUpload ? "border-purple-300 bg-purple-50/60" : "border-slate-100 bg-slate-50/50 hover:border-slate-200"
                                )}
                            >
                                <div className={cn("h-10 w-10 rounded-xl flex items-center justify-center shrink-0 transition-colors", formData.allowFileUpload ? "bg-purple-100 text-purple-600" : "bg-slate-100 text-slate-400")}>
                                    <Upload className="h-5 w-5" />
                                </div>
                                <div className="flex-1 space-y-1 leading-none">
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-bold text-slate-700">File Attachment Submission Mode</p>
                                        <span className={cn("text-[9px] font-black uppercase px-2 py-0.5 rounded-full", formData.allowFileUpload ? "bg-purple-200 text-purple-800" : "bg-slate-200 text-slate-600")}>
                                            {formData.allowFileUpload ? "File Upload Active" : "Practical Suite Active"}
                                        </span>
                                    </div>
                                    <p className="text-[11px] font-bold text-slate-400 mt-1">
                                        {formData.allowFileUpload
                                            ? "Active: Candidates submit external files (Word, PDF, Excel, Images up to 10 MB). The in-app Practical Suite editors are automatically deactivated."
                                            : "Inactive: Candidates use the built-in Practical Suite (Word Processor, Spreadsheet, Presentation) to complete their practical work."}
                                    </p>
                                </div>
                                <div className={cn("h-5 w-9 rounded-full transition-colors flex items-center px-0.5 shrink-0", formData.allowFileUpload ? "bg-purple-600 justify-end" : "bg-slate-300 justify-start")}>
                                    <div className="h-4 w-4 rounded-full bg-white shadow" />
                                </div>
                            </div>
                        )}
                    </div>

                    <DialogFooter className="shrink-0 mt-6 pt-4 border-t border-slate-100">
                        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
                        <Button type="submit" disabled={isPending}>Save Changes</Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
