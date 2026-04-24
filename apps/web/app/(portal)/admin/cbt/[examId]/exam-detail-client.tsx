"use client";

import { useState, useTransition, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    publishExam, deleteExam, saveQuestion, deleteQuestion, bulkCreateQuestions,
} from "@/app/actions/cbt";
import { type ParsedQuestion } from "@/lib/cbt-parser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
    PlusCircle, Trash2, Upload, CheckCircle2, Eye, BarChart3,
    Loader2, ChevronDown, ChevronUp, AlertTriangle, BookOpen, Download,
} from "lucide-react";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Option { id: string; label: string; body: string; isCorrect: boolean; imageUrl?: string | null; }
interface Question { id: string; body: string; imageUrl?: string | null; orderIndex: number; scoreValue: number; options: Option[]; }
interface Exam {
    id: string; title: string; status: string; totalScore: number; duration: number;
    passMark?: number | null; instructions?: string | null;
    startAt: string; endAt: string;
    subject: { name: string }; class: { name: string }; classArm?: { name: string } | null;
    questions: Question[];
    _count: { submissions: number };
}

const STATUS_FALLBACK = { label: "Draft", className: "text-slate-400 bg-slate-50 border-slate-100" };
const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
    DRAFT:     { label: "Draft",     className: "text-slate-400 bg-slate-50 border-slate-100" },
    PUBLISHED: { label: "Published", className: "text-blue-600 bg-blue-50 border-blue-100" },
    ACTIVE:    { label: "Active",    className: "text-emerald-600 bg-emerald-50 border-emerald-100" },
    CLOSED:    { label: "Closed",    className: "text-rose-500 bg-rose-50 border-rose-100" },
};

const LABELS = ["A", "B", "C", "D"];
function emptyOptions() {
    return LABELS.map(label => ({ label, body: "", isCorrect: false }));
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function ExamDetailClient({ exam: initialExam, role }: { exam: Exam; role: string }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [exam] = useState(initialExam);
    const [questions, setQuestions] = useState<Question[]>(initialExam.questions);

    const [showAddForm, setShowAddForm] = useState(false);
    const [newQuestion, setNewQuestion] = useState({ body: "", options: emptyOptions() });
    const [expandedQId, setExpandedQId] = useState<string | null>(null);
    const [showFormatGuide, setShowFormatGuide] = useState(false);

    const [uploadPreview, setUploadPreview] = useState<ParsedQuestion[] | null>(null);
    const [uploadErrors, setUploadErrors] = useState<{ line: number; message: string }[]>([]);
    const [isUploading, setIsUploading] = useState(false);

    const canPublish = questions.length > 0 && exam.status === "DRAFT";
    const hasSubmissions = exam._count.submissions > 0;
    const baseHref = role === "TEACHER" ? "/teacher" : "/admin";

    // ── Publish ───────────────────────────────────────────────────────────────
    const handlePublish = () => {
        startTransition(async () => {
            const result = await publishExam(exam.id);
            if (result.success) {
                toast.success("Exam published! Students can now see it.");
                router.refresh();
            } else toast.error(result.error || "Failed to publish.");
        });
    };

    // ── Delete ────────────────────────────────────────────────────────────────
    const handleDelete = () => {
        if (!confirm("Delete this exam permanently? This cannot be undone.")) return;
        startTransition(async () => {
            const result = await deleteExam(exam.id);
            if (result.success) {
                toast.success("Exam deleted.");
                router.push(`${baseHref}/cbt`);
            } else toast.error(result.error || "Failed to delete.");
        });
    };

    // ── Add Question ──────────────────────────────────────────────────────────
    const handleAddQuestion = () => {
        const correctCount = newQuestion.options.filter(o => o.isCorrect).length;
        if (!newQuestion.body.trim()) return toast.error("Question text is required.");
        if (newQuestion.options.some(o => !o.body.trim())) return toast.error("All option fields must be filled.");
        if (correctCount !== 1) return toast.error("Select exactly one correct answer.");

        startTransition(async () => {
            const result = await saveQuestion({
                examId: exam.id,
                body: newQuestion.body,
                orderIndex: questions.length + 1,
                options: newQuestion.options,
            });
            if (result.success) {
                toast.success("Question added.");
                setNewQuestion({ body: "", options: emptyOptions() });
                setShowAddForm(false);
                router.refresh();
            } else toast.error(result.error || "Failed to add question.");
        });
    };

    // ── Delete Question ───────────────────────────────────────────────────────
    const handleDeleteQuestion = (questionId: string) => {
        if (!confirm("Remove this question?")) return;
        startTransition(async () => {
            const result = await deleteQuestion(questionId);
            if (result.success) {
                toast.success("Question removed.");
                router.refresh();
            } else toast.error(result.error || "Failed.");
        });
    };

    // ── File Upload ───────────────────────────────────────────────────────────
    const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const ext = file.name.split(".").pop()?.toLowerCase();
        if (ext !== "txt" && ext !== "docx") {
            toast.error("Only .txt and .docx files are supported.");
            return;
        }

        setIsUploading(true);
        setUploadPreview(null);
        setUploadErrors([]);

        try {
            let result;
            if (ext === "txt") {
                const text = await file.text();
                const { parseTxtContent } = await import("@/lib/cbt-parser");
                result = parseTxtContent(text);
            } else {
                const buffer = await file.arrayBuffer();
                const { parseDocxBuffer } = await import("@/lib/cbt-parser");
                result = await parseDocxBuffer(Buffer.from(buffer));
            }

            setUploadPreview(result.questions);
            setUploadErrors(result.errors);

            if (result.questions.length > 0) {
                toast.success(`${result.questions.length} question(s) parsed. Review and confirm.`);
            } else {
                toast.error("No valid questions found in the file.");
            }
        } catch {
            toast.error("Failed to read file.");
        } finally {
            setIsUploading(false);
            e.target.value = "";
        }
    }, []);

    const handleConfirmUpload = () => {
        if (!uploadPreview?.length) return;
        if (!confirm(`Replace all existing questions with ${uploadPreview.length} new ones?`)) return;
        startTransition(async () => {
            const result = await bulkCreateQuestions(exam.id, uploadPreview);
            if (result.success) {
                toast.success(`${result.count} questions imported.`);
                setUploadPreview(null);
                setUploadErrors([]);
                router.refresh();
            } else toast.error(result.error || "Import failed.");
        });
    };

    const downloadSample = () => {
        const sample = [
            "1. What is the capital of Nigeria?",
            "A. Lagos",
            "B. Abuja",
            "C. Ibadan",
            "D. Kano",
            "Answer: B",
            "",
            "2. Which gas do plants absorb during photosynthesis?",
            "A. Oxygen",
            "B. Nitrogen",
            "C. Carbon Dioxide",
            "D. Hydrogen",
            "Answer: C",
            "",
            "3. What is 15 + 27?",
            "A. 32",
            "B. 40",
            "C. 42",
            "D. 52",
            "Answer: C",
        ].join("\n");

        const blob = new Blob([sample], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "sample_questions.txt";
        a.click();
        URL.revokeObjectURL(url);
    };

    const s = STATUS_CONFIG[exam.status] ?? STATUS_FALLBACK;

    return (
        <div className="space-y-6">
            {/* Exam Info Card */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">{exam.title}</h1>
                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border ${s.className}`}>
                                {s.label}
                            </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                            {exam.subject.name} · {exam.class.name}{exam.classArm ? ` / ${exam.classArm.name}` : ""} ·{" "}
                            {exam.duration} mins · {exam.totalScore} pts{exam.passMark ? ` · Pass: ${exam.passMark}%` : ""}
                        </p>
                        <p className="text-[10px] text-slate-400 font-bold mt-1">
                            {questions.length} question{questions.length !== 1 ? "s" : ""}
                            {questions.length > 0 && ` · ${(exam.totalScore / questions.length).toFixed(1)} pts each`}
                            {hasSubmissions && ` · ${exam._count.submissions} submission${exam._count.submissions !== 1 ? "s" : ""}`}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {hasSubmissions && (
                            <Button asChild variant="outline"
                                className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[10px]">
                                <Link href={`${baseHref}/cbt/${exam.id}/results`}>
                                    <BarChart3 className="h-3.5 w-3.5 mr-1.5" /> View Results
                                </Link>
                            </Button>
                        )}
                        {canPublish && (
                            <Button onClick={handlePublish} disabled={isPending}
                                className="bg-slate-900 hover:bg-primary text-white rounded-xl h-9 px-5 font-bold uppercase tracking-widest text-[10px] shadow-sm">
                                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><Eye className="h-3.5 w-3.5 mr-1.5" />Publish</>}
                            </Button>
                        )}
                        {!hasSubmissions && exam.status === "DRAFT" && (
                            <Button onClick={handleDelete} disabled={isPending} variant="outline"
                                className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[10px] text-rose-500 border-rose-100 hover:bg-rose-50">
                                <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
                            </Button>
                        )}
                    </div>
                </div>

                {exam.instructions && (
                    <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-100">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Instructions</p>
                        <p className="text-sm text-slate-600 font-medium">{exam.instructions}</p>
                    </div>
                )}
            </Card>

            {/* Bulk Upload */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
                {/* Header row */}
                <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                        <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Bulk Upload Questions</p>
                        <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                            Upload a <span className="font-black text-slate-600">.txt</span> or <span className="font-black text-slate-600">.docx</span> file with numbered questions.
                            Each question needs 4 options (A–D) and an Answer line.
                        </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                        {/* Download Sample */}
                        <Button onClick={downloadSample} variant="outline"
                            className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[10px] text-primary border-primary/20 hover:bg-primary/5">
                            <Download className="h-3.5 w-3.5 mr-1.5" /> Sample File
                        </Button>
                        {/* Choose File */}
                        <label className="cursor-pointer">
                            <input type="file" accept=".txt,.docx" onChange={handleFileUpload} className="hidden"
                                disabled={isUploading || isPending} />
                            <Button asChild variant="outline"
                                className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[10px] pointer-events-none">
                                <span>
                                    {isUploading
                                        ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                        : <Upload className="h-3.5 w-3.5 mr-1.5" />}
                                    Choose File
                                </span>
                            </Button>
                        </label>
                    </div>
                </div>

                {/* Collapsible format guide */}
                <div className="border border-slate-100 rounded-xl overflow-hidden">
                    <button
                        onClick={() => setShowFormatGuide(v => !v)}
                        className="w-full flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-slate-100 transition-colors">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                            <AlertTriangle className="h-3 w-3 text-amber-500" />
                            File Format Rules
                        </span>
                        {showFormatGuide
                            ? <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                            : <ChevronDown className="h-3.5 w-3.5 text-slate-400" />}
                    </button>

                    {showFormatGuide && (
                        <div className="p-3 space-y-3 bg-white">
                            {/* Rules list */}
                            <ul className="space-y-1.5">
                                {[
                                    "Each question must start with a number followed by a period: 1. Question text",
                                    "Four options are required, labeled A. B. C. D. (with period or closing bracket)",
                                    "The correct answer MUST appear as: Answer: A (or B, C, D)",
                                    "Leave a blank line between questions (recommended)",
                                    "Supported formats: .txt (plain text) and .docx (Word document)",
                                    "Do NOT include extra headers, instructions or tables in the file",
                                ].map((rule, i) => (
                                    <li key={i} className="flex items-start gap-2 text-[11px] text-slate-600 font-medium">
                                        <span className="h-4 w-4 rounded bg-primary/10 text-primary font-black text-[9px] flex items-center justify-center shrink-0 mt-0.5">
                                            {i + 1}
                                        </span>
                                        {rule}
                                    </li>
                                ))}
                            </ul>

                            {/* Inline example */}
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Example</p>
                                <pre className="text-[11px] text-slate-700 font-mono leading-relaxed bg-slate-50 rounded-xl border border-slate-100 px-3 py-2 overflow-x-auto whitespace-pre">{`1. What is the capital of Nigeria?
A. Lagos
B. Abuja
C. Ibadan
D. Kano
Answer: B

2. Which gas do plants absorb during photosynthesis?
A. Oxygen
B. Nitrogen
C. Carbon Dioxide
D. Hydrogen
Answer: C`}</pre>
                            </div>
                        </div>
                    )}
                </div>

                {uploadErrors.length > 0 && (
                    <div className="p-3 bg-amber-50 rounded-xl border border-amber-100 space-y-1">
                        <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" /> {uploadErrors.length} Warning{uploadErrors.length > 1 ? "s" : ""}
                        </p>
                        {uploadErrors.map((err, i) => (
                            <p key={i} className="text-[11px] text-amber-700 font-medium">
                                {err.line > 0 ? `Line ${err.line}: ` : ""}{err.message}
                            </p>
                        ))}
                    </div>
                )}

                {uploadPreview && uploadPreview.length > 0 && (
                    <div className="space-y-2">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                            Preview — {uploadPreview.length} questions parsed
                        </p>
                        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                            {uploadPreview.slice(0, 5).map((q, i) => (
                                <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-100">
                                    <p className="font-bold text-slate-900 text-[11px]">{i + 1}. {q.body}</p>
                                    <div className="mt-1 space-y-0.5">
                                        {q.options.map(o => (
                                            <p key={o.label} className={`text-[10px] font-medium ${o.isCorrect ? "text-emerald-600 font-black" : "text-slate-500"}`}>
                                                {o.label}. {o.body} {o.isCorrect && "✓"}
                                            </p>
                                        ))}
                                    </div>
                                </div>
                            ))}
                            {uploadPreview.length > 5 && (
                                <p className="text-[10px] text-slate-400 font-bold text-center">
                                    ...and {uploadPreview.length - 5} more
                                </p>
                            )}
                        </div>
                        <Button onClick={handleConfirmUpload} disabled={isPending}
                            className="bg-slate-900 hover:bg-primary text-white rounded-xl h-9 px-5 font-bold uppercase tracking-widest text-[10px] shadow-sm w-full">
                            {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" />}
                            Import {uploadPreview.length} Questions (Replaces Existing)
                        </Button>
                    </div>
                )}
            </Card>

            {/* Questions List */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                        Questions ({questions.length})
                    </p>
                    {exam.status === "DRAFT" && (
                        <Button onClick={() => setShowAddForm(v => !v)} variant="outline"
                            className="rounded-xl h-8 px-4 font-bold uppercase tracking-widest text-[10px]">
                            <PlusCircle className="h-3.5 w-3.5 mr-1.5" />
                            {showAddForm ? "Cancel" : "Add Question"}
                        </Button>
                    )}
                </div>

                {/* Add Question Form */}
                {showAddForm && (
                    <Card className="bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-5 space-y-4">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">New Question</p>
                        <Textarea
                            value={newQuestion.body}
                            onChange={e => setNewQuestion(q => ({ ...q, body: e.target.value }))}
                            placeholder="Enter question text..."
                            rows={2} className="rounded-xl font-semibold resize-none text-sm" />

                        <div className="space-y-2">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Options</p>
                            {newQuestion.options.map((opt, i) => (
                                <div key={opt.label} className="flex items-center gap-2">
                                    <button type="button"
                                        onClick={() => setNewQuestion(q => ({
                                            ...q,
                                            options: q.options.map((o, idx) => ({ ...o, isCorrect: idx === i }))
                                        }))}
                                        className={`h-7 w-7 rounded-full border-2 flex items-center justify-center shrink-0 font-black text-[10px] transition-all ${opt.isCorrect ? "border-emerald-500 bg-emerald-50 text-emerald-600" : "border-slate-200 text-slate-400 hover:border-primary"}`}>
                                        {opt.label}
                                    </button>
                                    <Input
                                        value={opt.body}
                                        onChange={e => setNewQuestion(q => ({
                                            ...q,
                                            options: q.options.map((o, idx) => idx === i ? { ...o, body: e.target.value } : o)
                                        }))}
                                        placeholder={`Option ${opt.label}`}
                                        className="rounded-xl font-semibold h-9 text-sm" />
                                </div>
                            ))}
                            <p className="text-[10px] text-slate-400 font-medium">Click a letter circle to mark it as the correct answer.</p>
                        </div>

                        <Button onClick={handleAddQuestion} disabled={isPending}
                            className="bg-slate-900 hover:bg-primary text-white rounded-xl h-9 px-5 font-bold uppercase tracking-widest text-[10px] shadow-sm">
                            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-2" /> : <PlusCircle className="h-3.5 w-3.5 mr-2" />}
                            Add Question
                        </Button>
                    </Card>
                )}

                {/* Question Cards */}
                {questions.length === 0 ? (
                    <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                        <div className="h-14 w-14 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-3">
                            <BookOpen className="h-7 w-7" />
                        </div>
                        <p className="text-slate-400 font-bold italic">No questions yet.</p>
                        <p className="text-slate-400 text-xs mt-1">Upload a file or add questions manually above.</p>
                    </div>
                ) : (
                    questions.map((q, index) => (
                        <Card key={q.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                            <div className="p-4 flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3 flex-1 min-w-0">
                                    <span className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 font-black text-xs">
                                        {index + 1}
                                    </span>
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-900 leading-snug">{q.body}</p>
                                        <button
                                            onClick={() => setExpandedQId(expandedQId === q.id ? null : q.id)}
                                            className="flex items-center gap-1 text-[10px] text-primary font-black uppercase tracking-widest mt-1">
                                            {expandedQId === q.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                                            {expandedQId === q.id ? "Hide" : "View"} Options
                                        </button>

                                        {expandedQId === q.id && (
                                            <div className="mt-2 space-y-1">
                                                {q.options.map(opt => (
                                                    <div key={opt.id}
                                                        className={`flex items-center gap-2 text-[11px] font-medium rounded-lg px-2 py-1 ${opt.isCorrect ? "bg-emerald-50 text-emerald-700" : "text-slate-500"}`}>
                                                        <span className={`font-black text-[10px] h-5 w-5 rounded flex items-center justify-center shrink-0 ${opt.isCorrect ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"}`}>
                                                            {opt.label}
                                                        </span>
                                                        {opt.body}
                                                        {opt.isCorrect && <CheckCircle2 className="h-3 w-3 ml-auto text-emerald-600" />}
                                                    </div>
                                                ))}
                                                <p className="text-[10px] text-slate-400 font-bold">{q.scoreValue.toFixed(2)} pts</p>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {exam.status === "DRAFT" && (
                                    <button onClick={() => handleDeleteQuestion(q.id)} disabled={isPending}
                                        className="h-7 w-7 rounded-lg flex items-center justify-center text-slate-300 hover:text-rose-500 hover:bg-rose-50 transition-colors shrink-0">
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>
                        </Card>
                    ))
                )}
            </div>
        </div>
    );
}
