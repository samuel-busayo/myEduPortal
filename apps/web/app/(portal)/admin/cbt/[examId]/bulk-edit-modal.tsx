"use client";

import { useState, useTransition, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { bulkCreateQuestions } from "@/app/actions/cbt";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { Check, Loader2, AlertTriangle, Info, FlaskConical, CheckCircle2, FileUp } from "lucide-react";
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
    questionType?: string;
    filePrompt?: string | null;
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

    const handleFilePromptChange = (qIdx: number, newPrompt: string) => {
        const newQs = [...questions];
        if (newQs[qIdx]) {
            newQs[qIdx].filePrompt = newPrompt;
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
            
            if (q.questionType !== "PRACTICAL") {
                const hasCorrect = q.options.some(o => o.isCorrect);
                if (!hasCorrect) return toast.error(`Question ${i + 1} must have a correct answer selected.`);

                for (const opt of q.options) {
                    const strippedOpt = opt.body.replace(/<[^>]*>?/gm, '').trim();
                    if (!strippedOpt) return toast.error(`Question ${i + 1}, Option ${opt.label} cannot be empty.`);
                }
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
                            <DialogTitle className="text-xl font-black uppercase tracking-tight text-slate-900">
                                Bulk Edit Exam Questions
                            </DialogTitle>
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
                            No questions to edit.
                        </div>
                    )}

                    {questions.map((q, qIdx) => (
                        <div key={qIdx} className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-6">
                            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                                <div className="flex items-center gap-3">
                                    <span className={`h-7 rounded-lg flex items-center justify-center font-black text-xs ${
                                        q.questionType === "PRACTICAL" ? "px-2.5 bg-purple-100 text-purple-800" : "w-7 bg-primary/10 text-primary"
                                    }`}>
                                        {q.questionType === "PRACTICAL" ? `Task ${qIdx + 1}` : qIdx + 1}
                                    </span>
                                    <span className="font-black text-sm uppercase tracking-wide text-slate-700">
                                        {q.questionType === "PRACTICAL" ? `Task #${qIdx + 1}` : `Question #${qIdx + 1}`}
                                    </span>
                                    {q.questionType === "PRACTICAL" ? (
                                        <span className="text-[10px] font-black uppercase tracking-widest text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                            <FlaskConical className="h-3 w-3 text-purple-600" /> Practical Task
                                        </span>
                                    ) : (
                                        <span className="text-[10px] font-black uppercase tracking-widest text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                                            <CheckCircle2 className="h-3 w-3 text-blue-600" /> Multiple Choice
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Question Body */}
                            <div className="space-y-2">
                                <Label className="text-slate-400 font-black tracking-widest uppercase text-[10px]">
                                    {q.questionType === "PRACTICAL" ? "Practical Task Instructions" : "Question Body"}
                                </Label>
                                <div className="border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-primary/20 transition-all">
                                    <RichTextEditor 
                                        value={q.body} 
                                        onChange={(val) => handleQuestionBodyChange(qIdx, val)} 
                                        placeholder={q.questionType === "PRACTICAL" ? "Type practical task instructions..." : "Type question here..."} 
                                    />
                                </div>
                            </div>

                            {/* Practical Details */}
                            {q.questionType === "PRACTICAL" ? (
                                <div className="p-4 bg-purple-50/50 rounded-xl border border-purple-100 space-y-2">
                                    <Label className="text-[10px] font-black uppercase tracking-widest text-purple-800 flex items-center gap-1.5">
                                        <FileUp className="h-3 w-3 text-purple-600" /> File Submission Requirement (Optional)
                                    </Label>
                                    <Input
                                        value={q.filePrompt || ""}
                                        onChange={(e) => handleFilePromptChange(qIdx, e.target.value)}
                                        placeholder="e.g. Upload your completed spreadsheet as a .xlsx file"
                                        className="bg-white rounded-xl text-xs h-9"
                                    />
                                    <p className="text-[10px] text-purple-600 font-medium italic">
                                        Students type answers in the rich-text editor on the desktop app.
                                    </p>
                                </div>
                            ) : (
                                /* MCQ Options */
                                <div className="space-y-4">
                                    <Label className="text-slate-400 font-black tracking-widest uppercase text-[10px]">
                                        Answers & Options
                                    </Label>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {q.options.map((opt, oIdx) => (
                                            <div 
                                                key={opt.label} 
                                                className={`flex flex-col gap-2 p-3 rounded-xl border transition-all ${
                                                    opt.isCorrect 
                                                        ? 'bg-emerald-50/50 border-emerald-300 ring-1 ring-emerald-300/30' 
                                                        : 'bg-slate-50/50 border-slate-200 hover:border-slate-300'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-2">
                                                        <button 
                                                            type="button" 
                                                            onClick={() => setCorrectOption(qIdx, oIdx)}
                                                            className={`h-5 w-5 rounded-full border flex items-center justify-center transition-colors ${
                                                                opt.isCorrect 
                                                                    ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm' 
                                                                    : 'bg-white border-slate-300 text-transparent hover:border-emerald-400'
                                                            }`}
                                                        >
                                                            <Check className="h-3 w-3" />
                                                        </button>
                                                        <span className={`text-[11px] font-black ${opt.isCorrect ? 'text-emerald-700' : 'text-slate-600'}`}>
                                                            Option {opt.label}
                                                        </span>
                                                    </div>
                                                    {opt.isCorrect && (
                                                        <span className="text-[9px] uppercase font-black tracking-widest text-emerald-600 bg-emerald-100/60 px-2 py-0.5 rounded-full">
                                                            Correct
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="rounded-lg overflow-hidden border border-slate-200 bg-white">
                                                    <RichTextEditor 
                                                        value={opt.body} 
                                                        onChange={(v) => handleOptionChange(qIdx, oIdx, v)} 
                                                        placeholder={`Option ${opt.label} content...`} 
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                <DialogFooter className="p-4 border-t border-slate-100 bg-white shrink-0 flex items-center justify-end gap-3">
                    <Button variant="outline" onClick={onClose} disabled={isPending} className="rounded-xl font-bold uppercase tracking-widest text-xs h-10">
                        Cancel
                    </Button>
                    <Button onClick={handleSubmit} disabled={isPending} className="rounded-xl font-black uppercase tracking-widest text-xs h-10 px-6 shadow-md shadow-primary/20">
                        {isPending ? "Saving Changes..." : "Save All Changes"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
