"use client";

import { useState, useTransition, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { bulkCreateQuestions } from "@/app/actions/cbt";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { Check, Loader2, AlertTriangle, Info } from "lucide-react";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";

interface OptionProps {
    label: string;
    body: string;
    isCorrect: boolean;
}

interface QuestionProps {
    body: string;
    options: OptionProps[];
}

interface BulkEditModalProps {
    isOpen: boolean;
    onClose: () => void;
    examId: string;
    initialQuestions: QuestionProps[];
}

export function BulkEditModal({ isOpen, onClose, examId, initialQuestions }: BulkEditModalProps) {
    const [isPending, startTransition] = useTransition();
    const [questions, setQuestions] = useState<QuestionProps[]>([]);

    useEffect(() => {
        if (isOpen) {
            setQuestions(JSON.parse(JSON.stringify(initialQuestions)));
        }
    }, [isOpen, initialQuestions]);

    const handleQuestionBodyChange = (qIdx: number, newBody: string) => {
        const newQs = [...questions];
        if (newQs[qIdx]) {
            newQs[qIdx].body = newBody;
            setQuestions(newQs);
        }
    };

    const handleOptionChange = (qIdx: number, oIdx: number, newBody: string) => {
        const newQs = [...questions];
        if (newQs[qIdx] && newQs[qIdx].options[oIdx]) {
            newQs[qIdx].options[oIdx].body = newBody;
            setQuestions(newQs);
        }
    };

    const setCorrectOption = (qIdx: number, oIdx: number) => {
        const newQs = [...questions];
        if (newQs[qIdx]) {
            newQs[qIdx].options = newQs[qIdx].options.map((opt, i) => ({
                ...opt,
                isCorrect: i === oIdx
            }));
            setQuestions(newQs);
        }
    };

    const handleSubmit = async () => {
        // Validation
        for (let i = 0; i < questions.length; i++) {
            const q = questions[i];
            if (!q) continue;
            
            const strippedBody = q.body.replace(/<[^>]*>?/gm, '').trim();
            if (!strippedBody) return toast.error(`Question ${i + 1} cannot be empty.`);
            
            const hasCorrect = q.options.some(o => o.isCorrect);
            if (!hasCorrect) return toast.error(`Question ${i + 1} must have a correct answer selected.`);

            for (const opt of q.options) {
                const strippedOpt = opt.body.replace(/<[^>]*>?/gm, '').trim();
                if (!strippedOpt) return toast.error(`Question ${i + 1}, Option ${opt.label} cannot be empty.`);
            }
        }

        startTransition(async () => {
            const result = await bulkCreateQuestions(examId, questions);
            if (result.success) {
                toast.success("All questions updated successfully.");
                onClose();
            } else {
                toast.error(result.error || "Failed to update questions.");
            }
        });
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[950px] w-[95vw] h-[95vh] flex flex-col p-0 overflow-hidden">
                <DialogHeader className="p-6 border-b border-slate-100 bg-white z-10 shrink-0">
                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <DialogTitle className="text-xl font-black uppercase tracking-tight text-slate-900">Bulk Edit Exam Questions</DialogTitle>
                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                Managing {questions.length} questions • All changes will overwrite existing data
                            </p>
                        </div>
                        {isPending && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
                    </div>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-6 space-y-12 bg-slate-50/50 scrollbar-thin">
                    {questions.length === 0 && (
                        <div className="flex flex-col items-center justify-center py-20 text-slate-400 italic">
                            <Info className="h-10 w-10 mb-2 opacity-20" />
                            <p>No questions loaded.</p>
                        </div>
                    )}

                    {questions.map((q, qIdx) => (
                        <div key={qIdx} className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden transition-all duration-300 hover:border-slate-300">
                            <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                                <span className="h-8 w-8 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-sm">
                                    {qIdx + 1}
                                </span>
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Question Workspace</span>
                                </div>
                            </div>
                            
                            <div className="p-6 space-y-8">
                                {/* Question Body */}
                                <div className="space-y-4">
                                    <Label className="text-slate-500 font-bold tracking-widest uppercase text-[11px] flex items-center gap-2">
                                        Question Text
                                        <div className="h-px flex-1 bg-slate-100" />
                                    </Label>
                                    <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-inner bg-white">
                                        <RichTextEditor 
                                            value={q.body} 
                                            onChange={(v) => handleQuestionBodyChange(qIdx, v)} 
                                            placeholder={`Type question ${qIdx + 1} here...`} 
                                        />
                                    </div>
                                </div>

                                {/* Options */}
                                <div className="space-y-4">
                                    <Label className="text-slate-500 font-bold tracking-widest uppercase text-[11px] flex items-center gap-2">
                                        Answers & Options
                                        <div className="h-px flex-1 bg-slate-100" />
                                    </Label>
                                    <div className="grid md:grid-cols-2 gap-4">
                                        {q.options.map((opt, oIdx) => (
                                            <div key={opt.label} className={`flex flex-col gap-3 p-4 rounded-2xl border transition-all duration-300 ${opt.isCorrect ? 'bg-emerald-50/50 border-emerald-200 ring-4 ring-emerald-500/5' : 'bg-white border-slate-200 hover:border-slate-300'}`}>
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <button 
                                                            type="button" 
                                                            onClick={() => setCorrectOption(qIdx, oIdx)}
                                                            className={`h-7 w-7 rounded-lg border-2 flex items-center justify-center transition-all ${opt.isCorrect ? 'bg-emerald-500 border-emerald-500 text-white shadow-lg shadow-emerald-200' : 'bg-white border-slate-200 text-transparent hover:border-emerald-400'}`}
                                                        >
                                                            <Check className="h-4 w-4 stroke-[3px]" />
                                                        </button>
                                                        <span className={`text-[12px] font-black uppercase tracking-widest ${opt.isCorrect ? 'text-emerald-700' : 'text-slate-400'}`}>Option {opt.label}</span>
                                                    </div>
                                                    {opt.isCorrect && (
                                                        <span className="text-[9px] uppercase font-black tracking-[0.15em] text-emerald-600 bg-emerald-100/50 border border-emerald-100 px-2 py-0.5 rounded-md">Correct</span>
                                                    )}
                                                </div>
                                                <div className="rounded-xl overflow-hidden border border-slate-200 bg-white shadow-sm ring-1 ring-slate-900/5 transition-all focus-within:ring-primary/20">
                                                    <RichTextEditor 
                                                        value={opt.body} 
                                                        onChange={(v) => handleOptionChange(qIdx, oIdx, v)} 
                                                        placeholder={`Option ${opt.label}...`} 
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <DialogFooter className="p-6 bg-white border-t border-slate-100 shrink-0 shadow-2xl shadow-black/5 z-10">
                    <div className="flex items-center justify-between w-full">
                        <div className="hidden md:flex items-center gap-3 text-amber-600">
                            <AlertTriangle className="h-4 w-4" />
                            <span className="text-[10px] font-black uppercase tracking-widest">Warning: Action overrides all existing questions</span>
                        </div>
                        <div className="flex items-center gap-3 w-full md:w-auto">
                            <Button variant="ghost" onClick={onClose} disabled={isPending} className="font-bold uppercase tracking-widest text-[11px] px-6">Cancel</Button>
                            <Button 
                                onClick={handleSubmit} 
                                disabled={isPending || questions.length === 0}
                                className="bg-slate-900 hover:bg-primary text-white rounded-xl h-12 px-8 font-black uppercase tracking-widest text-[11px] shadow-lg shadow-slate-200 active:scale-[0.98] transition-all flex-1 md:flex-none"
                            >
                                {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <div className="h-2 w-2 rounded-full bg-emerald-400 mr-2 animate-pulse" />}
                                Save All Changes
                            </Button>
                        </div>
                    </div>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
