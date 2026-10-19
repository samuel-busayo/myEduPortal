"use client";

import { useState, useTransition, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { saveQuestion, updateQuestion } from "@/app/actions/cbt";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { Check, FlaskConical, Monitor, FileUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";

interface OptionProps {
    id?: string;
    label: string;
    body: string;
    isCorrect: boolean;
}

interface QuestionModalProps {
    isOpen: boolean;
    onClose: () => void;
    examId: string;
    existingQuestion?: any; // If provided, we are editing. If undefined, we are adding.
    nextOrderIndex?: number;
    examStatus?: string;
    isPreview?: boolean;
    onPreviewSave?: (q: any) => void;
}

const LABELS = ["A", "B", "C", "D"];
function emptyOptions(): OptionProps[] {
    return LABELS.map(label => ({ label, body: "", isCorrect: false }));
}

export function QuestionModal({ isOpen, onClose, examId, existingQuestion, nextOrderIndex = 1, examStatus, isPreview, onPreviewSave }: QuestionModalProps) {
    const [isPending, startTransition] = useTransition();
    const [body, setBody] = useState("");
    const [options, setOptions] = useState<OptionProps[]>(emptyOptions());

    useEffect(() => {
        if (isOpen) {
            if (existingQuestion) {
                setBody(existingQuestion.body || "");
                // Ensure options are sorted mechanically A, B, C, D
                const sortedOptions = [...existingQuestion.options].sort((a,b) => a.label.localeCompare(b.label));
                setOptions(sortedOptions);
            } else {
                setBody("");
                setOptions(emptyOptions());
            }
        }
    }, [isOpen, existingQuestion]);

    const handleOptionChange = (idx: number, newBody: string) => {
        const newOpts = [...options];
        if (newOpts[idx]) {
            newOpts[idx].body = newBody;
            setOptions(newOpts);
        }
    };

    const setCorrectOption = (idx: number) => {
        const newOpts = options.map((opt, i) => ({
            ...opt,
            isCorrect: i === idx
        }));
        setOptions(newOpts);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const strippedBody = body.replace(/<[^>]*>?/gm, '').trim();
        if (!strippedBody) return toast.error("Question body cannot be empty.");

        const correctCount = options.filter(o => o.isCorrect).length;
        if (correctCount !== 1) return toast.error("Select exactly one correct option.");

        for (const opt of options) {
            const strippedOpt = opt.body.replace(/<[^>]*>?/gm, '').trim();
            if (!strippedOpt) return toast.error(`Option ${opt.label} cannot be empty.`);
        }

        startTransition(async () => {
            if (isPreview && onPreviewSave) {
                // In-memory edit without making API calls yet
                onPreviewSave({
                    body,
                    options: options.map(o => ({ label: o.label, body: o.body, isCorrect: o.isCorrect }))
                });
                onClose();
                return;
            }

            let result;
            if (existingQuestion) {
                result = await updateQuestion(existingQuestion.id, {
                    body,
                    options: options.map(o => ({ id: o.id, label: o.label, body: o.body, isCorrect: o.isCorrect }))
                });
            } else {
                result = await saveQuestion({
                    examId,
                    body,
                    orderIndex: nextOrderIndex,
                    options: options.map(o => ({ label: o.label, body: o.body, isCorrect: o.isCorrect }))
                });
            }

            if (result.success) {
                toast.success(existingQuestion ? "Question updated." : "Question added.");
                if (examStatus === "PUBLISHED") {
                    toast.warning("Exam automatically moved back to Draft due to edits.");
                }
                onClose();
            } else {
                toast.error(result.error || "Failed to save question.");
            }
        });
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
                <form onSubmit={handleSubmit}>
                    <DialogHeader>
                        <DialogTitle>{existingQuestion ? "Edit Question" : "Add New Question"}</DialogTitle>
                    </DialogHeader>
                    
                    <div className="grid gap-6 py-4">
                        {/* Question Body */}
                        <div className="space-y-2">
                            <Label className="text-slate-500 font-bold tracking-widest uppercase text-[11px]">Question Text</Label>
                            <div className="border border-slate-200 rounded-xl overflow-hidden">
                                <RichTextEditor value={body} onChange={setBody} placeholder="Type the question here..." />
                            </div>
                        </div>

                        {/* Options */}
                        <div className="space-y-4">
                            <Label className="text-slate-500 font-bold tracking-widest uppercase text-[11px]">Answers & Options</Label>
                            <div className="grid gap-4">
                                {options.map((opt, idx) => (
                                    <div key={opt.label} className={`flex flex-col gap-2 p-3 rounded-xl border ${opt.isCorrect ? 'bg-emerald-50/50 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <button 
                                                    type="button" 
                                                    onClick={() => setCorrectOption(idx)}
                                                    className={`h-6 w-6 rounded-full border flex items-center justify-center transition-colors ${opt.isCorrect ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-slate-300 text-transparent hover:border-emerald-400'}`}
                                                >
                                                    <Check className="h-3.5 w-3.5" />
                                                </button>
                                                <span className={`text-[12px] font-black ${opt.isCorrect ? 'text-emerald-700' : 'text-slate-500'}`}>Option {opt.label}</span>
                                            </div>
                                            {opt.isCorrect && <span className="text-[10px] uppercase font-black tracking-widest text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded-full">Correct Answer</span>}
                                        </div>
                                        <div className="rounded-lg overflow-hidden border border-slate-200 bg-white shadow-sm">
                                            <RichTextEditor value={opt.body} onChange={(v) => handleOptionChange(idx, v)} placeholder={`Option ${opt.label} content...`} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    <DialogFooter className="sticky bottom-0 bg-white pt-4 pb-2 border-t border-slate-100 mt-4">
                        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>Cancel</Button>
                        <Button type="submit" disabled={isPending}>
                            {existingQuestion ? "Save Changes" : "Create Question"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
