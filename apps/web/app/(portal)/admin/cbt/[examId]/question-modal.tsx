"use client";

import { useState, useTransition, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { saveQuestion, updateQuestion } from "@/app/actions/cbt";
import { RichTextEditor } from "@/components/editor/rich-text-editor";
import { Check, FlaskConical, Monitor, FileUp, FileText, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { resolveAssessmentCategory } from "@/lib/cbt-category";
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
    assessmentType?: string; // "CBT" | "CBP" | "CBE"
    allowFileUpload?: boolean;
}

const LABELS = ["A", "B", "C", "D"];
function emptyOptions(): OptionProps[] {
    return LABELS.map(label => ({ label, body: "", isCorrect: false }));
}

export function QuestionModal({
    isOpen,
    onClose,
    examId,
    existingQuestion,
    nextOrderIndex = 1,
    examStatus,
    isPreview,
    onPreviewSave,
    assessmentType = "CBT",
    allowFileUpload = false
}: QuestionModalProps) {
    const examCat = resolveAssessmentCategory({ assessmentType, allowFileUpload });
    const isCbe = examCat === "CBE";
    const isCbp = examCat === "CBP";

    const [isPending, startTransition] = useTransition();
    const [questionType, setQuestionType] = useState<"MCQ" | "PRACTICAL">(isCbp ? "PRACTICAL" : "MCQ");
    const [body, setBody] = useState("");
    const [options, setOptions] = useState<OptionProps[]>(emptyOptions());
    const [filePrompt, setFilePrompt] = useState("");
    const [requireFileUpload, setRequireFileUpload] = useState(false);

    useEffect(() => {
        if (isOpen) {
            if (existingQuestion) {
                setBody(existingQuestion.body || "");
                // If CBP exam, it is ALWAYS practical
                const qType = isCbp ? "PRACTICAL" : (existingQuestion.questionType === "PRACTICAL" ? "PRACTICAL" : "MCQ");
                setQuestionType(qType);
                const fp = existingQuestion.filePrompt || "";
                setFilePrompt(fp);
                setRequireFileUpload(!!fp);

                if (existingQuestion.options && existingQuestion.options.length > 0) {
                    const sortedOptions = [...existingQuestion.options].sort((a, b) => a.label.localeCompare(b.label));
                    // Re-create any missing slot between A and the highest saved label (e.g. A, B, D -> adds an empty C)
                    // so the editor always shows a complete, fillable set instead of silently hiding the gap.
                    const savedIndexes = sortedOptions
                        .map((o: OptionProps) => LABELS.indexOf(o.label))
                        .filter((i: number) => i >= 0);
                    const highestIndex = savedIndexes.length > 0 ? Math.max(...savedIndexes) : sortedOptions.length - 1;
                    const byLabel = new Map<string, OptionProps>(
                        sortedOptions.map((o: OptionProps): [string, OptionProps] => [o.label, o])
                    );
                    setOptions(
                        LABELS.slice(0, Math.max(highestIndex + 1, sortedOptions.length)).map((label) => {
                            const found = byLabel.get(label);
                            return found ? { ...found } : { label, body: "", isCorrect: false };
                        })
                    );
                } else {
                    setOptions(emptyOptions());
                }
            } else {
                setBody("");
                setQuestionType(isCbp ? "PRACTICAL" : "MCQ");
                setFilePrompt("");
                setRequireFileUpload(false);
                setOptions(emptyOptions());
            }
        }
    }, [isOpen, existingQuestion, isCbp]);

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
        if (!strippedBody) {
            return toast.error(
                questionType === "PRACTICAL"
                    ? "Practical task instructions cannot be empty."
                    : "Question body cannot be empty."
            );
        }

        if (questionType === "MCQ") {
            const correctCount = options.filter(o => o.isCorrect).length;
            if (correctCount !== 1) return toast.error("Select exactly one correct option.");

            for (const opt of options) {
                const strippedOpt = opt.body.replace(/<[^>]*>?/gm, '').trim();
                if (!strippedOpt) return toast.error(`Option ${opt.label} cannot be empty.`);
            }
        }

        const finalFilePrompt = requireFileUpload ? (filePrompt.trim() || "File submission required") : null;

        startTransition(async () => {
            if (isPreview && onPreviewSave) {
                onPreviewSave({
                    body,
                    questionType,
                    filePrompt: finalFilePrompt,
                    options: questionType === "MCQ"
                        ? options.map(o => ({ label: o.label, body: o.body, isCorrect: o.isCorrect }))
                        : []
                });
                onClose();
                return;
            }

            let result;
            if (existingQuestion) {
                result = await updateQuestion(existingQuestion.id, {
                    body,
                    questionType,
                    filePrompt: finalFilePrompt,
                    options: questionType === "MCQ"
                        ? options.map(o => ({ id: o.id, label: o.label, body: o.body, isCorrect: o.isCorrect }))
                        : []
                });
            } else {
                result = await saveQuestion({
                    examId,
                    body,
                    orderIndex: nextOrderIndex,
                    questionType,
                    filePrompt: finalFilePrompt,
                    options: questionType === "MCQ"
                        ? options.map(o => ({ label: o.label, body: o.body, isCorrect: o.isCorrect }))
                        : []
                });
            }

            if (result.success) {
                toast.success(
                    existingQuestion
                        ? (questionType === "PRACTICAL" ? "Practical task updated." : "Question updated.")
                        : (questionType === "PRACTICAL" ? "Practical task added." : "Question added.")
                );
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
            <DialogContent className="sm:max-w-[760px] max-h-[92vh] overflow-y-auto">
                <form onSubmit={handleSubmit}>
                    <DialogHeader className="pb-3 border-b border-slate-100">
                        <div className="flex items-center justify-between gap-3 flex-wrap">
                            <DialogTitle className="text-lg font-black text-slate-900">
                                {existingQuestion
                                    ? (isCbp ? "Edit Practical Task" : "Edit Question")
                                    : (isCbp ? "Add Practical Task" : "Add New Question")}
                            </DialogTitle>
                            {isCbp && (
                                <span className="text-[10px] uppercase font-black tracking-widest text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-1 rounded-full flex items-center gap-1.5">
                                    <FlaskConical className="h-3 w-3 text-purple-600" /> CBP — Practical
                                </span>
                            )}
                            {isCbe && (
                                <span className="text-[10px] uppercase font-black tracking-widest text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-full flex items-center gap-1.5">
                                    <Monitor className="h-3 w-3 text-indigo-600" /> CBE — Combined
                                </span>
                            )}
                            {!isCbp && !isCbe && (
                                <span className="text-[10px] uppercase font-black tracking-widest text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full flex items-center gap-1.5">
                                    <Monitor className="h-3 w-3 text-blue-600" /> CBT — Multiple Choice
                                </span>
                            )}
                        </div>
                    </DialogHeader>

                    <div className="grid gap-5 py-4">
                        {/* 
                          Question Format Selector:
                          ONLY active for CBE category (allowing simultaneous use of Practical Task and MCQ).
                          For CBP category, MCQ is not present (strictly practical).
                          For CBT category, strictly MCQ.
                        */}
                        {isCbe && (
                            <div className="space-y-2">
                                <Label className="text-slate-500 font-bold tracking-widest uppercase text-[11px]">
                                    Question Format
                                </Label>
                                <div className="grid grid-cols-2 gap-3">
                                    <button
                                        type="button"
                                        onClick={() => setQuestionType("PRACTICAL")}
                                        className={cn(
                                            "flex flex-col items-start p-3.5 rounded-xl border-2 text-left transition-all",
                                            questionType === "PRACTICAL"
                                                ? "border-purple-600 bg-purple-50/70 text-purple-950 shadow-sm"
                                                : "border-slate-200 bg-white hover:border-slate-300 text-slate-600"
                                        )}
                                    >
                                        <div className="flex items-center gap-2 mb-1">
                                            <div className={cn("p-1.5 rounded-lg", questionType === "PRACTICAL" ? "bg-purple-600 text-white" : "bg-slate-100 text-slate-500")}>
                                                <FlaskConical className="h-4 w-4" />
                                            </div>
                                            <span className="font-black text-xs">Practical Task (CBP)</span>
                                        </div>
                                        <p className="text-[11px] text-slate-500 font-medium">
                                            Open-ended task, rich-text student answers & optional file upload. Teacher graded.
                                        </p>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setQuestionType("MCQ")}
                                        className={cn(
                                            "flex flex-col items-start p-3.5 rounded-xl border-2 text-left transition-all",
                                            questionType === "MCQ"
                                                ? "border-primary bg-primary/5 text-slate-900 shadow-sm"
                                                : "border-slate-200 bg-white hover:border-slate-300 text-slate-600"
                                        )}
                                    >
                                        <div className="flex items-center gap-2 mb-1">
                                            <div className={cn("p-1.5 rounded-lg", questionType === "MCQ" ? "bg-primary text-white" : "bg-slate-100 text-slate-500")}>
                                                <CheckCircle2 className="h-4 w-4" />
                                            </div>
                                            <span className="font-black text-xs">Multiple Choice (MCQ)</span>
                                        </div>
                                        <p className="text-[11px] text-slate-500 font-medium">
                                            Options A–D with single correct answer. Automatically evaluated.
                                        </p>
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Practical Task Content (Active for CBP, or when chosen in CBE) */}
                        {questionType === "PRACTICAL" ? (
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-slate-500 font-bold tracking-widest uppercase text-[11px]">
                                            Practical Task & Instructions
                                        </Label>
                                        <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                                            Open Response
                                        </span>
                                    </div>
                                    <div className="border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-purple-500 transition-all">
                                        <RichTextEditor
                                            value={body}
                                            onChange={setBody}
                                            placeholder="Describe the practical scenario, question prompt, or step-by-step instructions for the students..."
                                        />
                                    </div>
                                    <p className="text-[11px] text-slate-400 font-medium">
                                        Tip: You can include numbered steps, code blocks, tables, or requirements.
                                    </p>
                                </div>

                                {/* Student Answer & Submission Settings */}
                                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-4">
                                    <div className="flex items-start gap-3">
                                        <div className="h-8 w-8 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 mt-0.5">
                                            <FileText className="h-4 w-4" />
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-xs font-black text-slate-800 uppercase tracking-wider">
                                                Student Submission Environment
                                            </p>
                                            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                                                Students write their answers, calculations, code, or practical steps into the CBT App&apos;s rich-text answer editor.
                                            </p>
                                        </div>
                                    </div>

                                    {/* File Attachment Prompt */}
                                    <div className="pt-3 border-t border-slate-200/80 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <div className="space-y-0.5">
                                                <Label htmlFor="require-file" className="text-xs font-bold text-slate-700 cursor-pointer">
                                                    Prompt / Require File Submission
                                                </Label>
                                                <p className="text-[11px] text-slate-400">
                                                    Ask students to attach a working file (.xlsx, .docx, .py, .zip, max 10MB)
                                                </p>
                                            </div>
                                            <Switch
                                                id="require-file"
                                                checked={requireFileUpload}
                                                onCheckedChange={(checked) => {
                                                    setRequireFileUpload(checked);
                                                    if (!checked) setFilePrompt("");
                                                }}
                                            />
                                        </div>

                                        {requireFileUpload && (
                                            <div className="space-y-1.5 pt-1">
                                                <Label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                                                    File Submission Instructions
                                                </Label>
                                                <Input
                                                    value={filePrompt}
                                                    onChange={(e) => setFilePrompt(e.target.value)}
                                                    placeholder="e.g. Upload your completed spreadsheet as a .xlsx file"
                                                    className="bg-white rounded-xl text-xs h-9"
                                                />
                                                {!allowFileUpload && (
                                                    <p className="text-[10px] text-amber-700 font-semibold flex items-center gap-1.5 bg-amber-50 p-2 rounded-lg border border-amber-200/70 mt-1.5">
                                                        <FileUp className="h-3 w-3 shrink-0" />
                                                        Exam file upload is currently disabled in Exam Settings. Enable &quot;Allow File Upload&quot; in settings if students need to upload files.
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    {/* Grading notice */}
                                    <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2 text-[11px] text-slate-500">
                                        <span className="h-2 w-2 rounded-full bg-purple-500 shrink-0" />
                                        <span>
                                            <strong>Manual Grading:</strong> Practical submissions are scored by teachers in the Results view after student completion.
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            /* Multiple Choice MCQ Content (Only in CBE when selected, or in CBT) */
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <Label className="text-slate-500 font-bold tracking-widest uppercase text-[11px]">Question Text</Label>
                                    <div className="border border-slate-200 rounded-xl overflow-hidden focus-within:ring-2 focus-within:ring-primary transition-all">
                                        <RichTextEditor value={body} onChange={setBody} placeholder="Type the question here..." />
                                    </div>
                                </div>

                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <Label className="text-slate-500 font-bold tracking-widest uppercase text-[11px]">Answers & Options</Label>
                                        <span className="text-[11px] text-slate-400 font-medium">Click circle to mark the correct answer</span>
                                    </div>
                                    <div className="grid gap-3.5">
                                        {options.map((opt, idx) => (
                                            <div key={opt.label} className={`flex flex-col gap-2 p-3 rounded-xl border transition-all ${opt.isCorrect ? 'bg-emerald-50/60 border-emerald-300' : 'bg-slate-50 border-slate-200'}`}>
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
                                                    {opt.isCorrect && (
                                                        <span className="text-[10px] uppercase font-black tracking-widest text-emerald-600 bg-emerald-100 px-2 py-0.5 rounded-full">
                                                            Correct Answer
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="rounded-lg overflow-hidden border border-slate-200 bg-white shadow-sm">
                                                    <RichTextEditor value={opt.body} onChange={(v) => handleOptionChange(idx, v)} placeholder={`Option ${opt.label} content...`} />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <DialogFooter className="sticky bottom-0 bg-white pt-4 pb-2 border-t border-slate-100 mt-4">
                        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={isPending} className={questionType === "PRACTICAL" ? "bg-purple-600 hover:bg-purple-700 text-white" : ""}>
                            {existingQuestion
                                ? (questionType === "PRACTICAL" ? "Save Practical Task" : "Save Changes")
                                : (questionType === "PRACTICAL" ? "Create Practical Task" : "Create Question")}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
