"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
    togglePublishExam, deleteExam, saveQuestion, updateQuestion, deleteQuestion, bulkCreateQuestions,
} from "@/app/actions/cbt";
import { type ParsedQuestion } from "@/lib/cbt-parser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import {
    PlusCircle, Trash2, Upload, CheckCircle2, Eye, BarChart3, FlaskConical, FileUp, FileText,
    Loader2, ChevronDown, ChevronUp, AlertTriangle, BookOpen, Download, Settings, Edit3,
    ArrowLeft
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { resolveAssessmentCategory, extractCbeScores, stripCbeConfig } from "@/lib/cbt-category";
import { RichContent } from "@/components/editor/rich-content";
import type { ExamPaperSchoolInfo } from "@/components/cbt/exam-pdf-export-modal";

const EditExamModal = dynamic(
    () => import("./edit-exam-modal").then((m) => m.EditExamModal),
    { ssr: false }
);
const QuestionModal = dynamic(
    () => import("./question-modal").then((m) => m.QuestionModal),
    { ssr: false }
);
const BulkEditModal = dynamic(
    () => import("./bulk-edit-modal").then((m) => m.BulkEditModal),
    { ssr: false }
);
const ExamPdfExportModal = dynamic(
    () => import("@/components/cbt/exam-pdf-export-modal").then((m) => m.ExamPdfExportModal),
    { ssr: false }
);

// ─── Types ────────────────────────────────────────────────────────────────────

interface Option { id: string; label: string; body: string; isCorrect: boolean; imageUrl?: string | null; }
interface Question { id: string; body: string; imageUrl?: string | null; orderIndex: number; scoreValue: number; options: Option[]; questionType?: string; filePrompt?: string | null; }
interface Exam {
    id: string; title: string; status: string; totalScore: number; duration: number;
    passMark?: number | null; instructions?: string | null;
    startAt: string; endAt: string;
    classId: string;
    targetArmIds: string[];
    shuffleItems: boolean;
    assessmentType: string;
    allowFileUpload: boolean;
    subject: { name: string };
    class: { name: string, arms?: { id: string; name: string }[] };
    classArm?: { name: string } | null;
    school?: ExamPaperSchoolInfo | null;
    questions: Question[];
    _count: { submissions: number };
}

const STATUS_FALLBACK = { label: "Draft", className: "text-slate-400 bg-slate-50 border-slate-100" };
const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
    DRAFT: { label: "Draft", className: "text-slate-400 bg-slate-50 border-slate-100" },
    PUBLISHED: { label: "Published", className: "text-blue-600 bg-blue-50 border-blue-100" },
    ACTIVE: { label: "Active", className: "text-emerald-600 bg-emerald-50 border-emerald-100" },
    CLOSED: { label: "Closed", className: "text-rose-500 bg-rose-50 border-rose-100" },
};

const LABELS = ["A", "B", "C", "D"];
function emptyOptions() {
    return LABELS.map(label => ({ label, body: "", isCorrect: false }));
}

function getCategory(type?: string | null, allowFileUpload?: boolean, questions?: any[]): "CBT" | "CBP" | "CBE" {
    return resolveAssessmentCategory({ assessmentType: type, allowFileUpload, questions });
}

/** Flags MCQs whose stored option set looks incomplete (e.g. A, B, D with C missing). */
function getOptionIssue(options: { label: string }[]): { level: "error" | "warn"; text: string } | null {
    const labels = options.map((o) => o.label).sort();
    if (labels.length === 0) return { level: "error", text: "No options" };
    const highest = Math.max(...labels.map((l) => "ABCD".indexOf(l)));
    const gaps = ["A", "B", "C", "D"].filter((l, i) => !labels.includes(l) && i < highest);
    if (gaps.length > 0) {
        return { level: "error", text: `Missing option ${gaps.join(", ")} (has ${labels.join(", ")})` };
    }
    if (labels.length === 3) return { level: "warn", text: "Only 3 options" };
    return null;
}

function isAssignmentHub(type?: string | null): boolean {
    return (type || "").toUpperCase().startsWith("ASSIGNMENT");
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function ExamDetailClient({ exam: initialExam, role, classes }: { exam: Exam; role: string; classes?: any[] }) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const exam = initialExam;
    const examCat = getCategory(exam.assessmentType, exam.allowFileUpload, exam.questions);
    const isAssignment = isAssignmentHub(exam.assessmentType);
    const [questions, setQuestions] = useState<Question[]>(initialExam.questions);

    // Sync questions when initialExam changes (e.g. after router.refresh())
    useEffect(() => {
        setQuestions(initialExam.questions);
    }, [initialExam.questions]);

    const [optimisticStatus, setOptimisticStatus] = useState<string | null>(null);
    const [editingExam, setEditingExam] = useState(false);
    const [editingQuestion, setEditingQuestion] = useState<Question | 'NEW' | 'PREVIEW' | null>(null);
    const [previewEditIndex, setPreviewEditIndex] = useState<number | null>(null);
    const [expandedQId, setExpandedQId] = useState<string | null>(null);
    const [showFormatGuide, setShowFormatGuide] = useState(false);

    const [uploadPreview, setUploadPreview] = useState<ParsedQuestion[] | null>(null);
    const [uploadErrors, setUploadErrors] = useState<{ line: number; message: string }[]>([]);
    const [isUploading, setIsUploading] = useState(false);
    const [isBulkEditing, setIsBulkEditing] = useState(false);
    const [showPdfExportModal, setShowPdfExportModal] = useState(false);
    const [updatingPromptQId, setUpdatingPromptQId] = useState<string | null>(null);

    const handleToggleFilePrompt = async (questionId: string, currentFilePrompt: string | null | undefined, enabled: boolean) => {
        if (exam.status !== "DRAFT") {
            toast.error("Questions can only be modified while exam is in Draft status.");
            return;
        }

        const newFilePrompt = enabled
            ? (currentFilePrompt || "Upload your completed practical file (.xlsx, .docx, .py, .zip, max 10MB)")
            : null;

        // Optimistically update
        setQuestions(prev => prev.map(q => q.id === questionId ? { ...q, questionType: "PRACTICAL", filePrompt: newFilePrompt } : q));
        setUpdatingPromptQId(questionId);

        try {
            const res = await updateQuestion(questionId, { questionType: "PRACTICAL", filePrompt: newFilePrompt });
            if (res.success) {
                toast.success(enabled ? "File submission enabled for this question." : "File submission disabled for this question.");
                router.refresh();
            } else {
                toast.error(res.error || "Failed to update submission setting.");
                router.refresh();
            }
        } catch {
            toast.error("Failed to update submission setting.");
            router.refresh();
        } finally {
            setUpdatingPromptQId(null);
        }
    };

    const handleSaveFilePromptText = async (questionId: string, text: string) => {
        if (exam.status !== "DRAFT") return;
        const trimmed = text.trim();
        if (!trimmed) {
            toast.error("File prompt instructions cannot be empty. Turn off switch if not required.");
            return;
        }

        setQuestions(prev => prev.map(q => q.id === questionId ? { ...q, questionType: "PRACTICAL", filePrompt: trimmed } : q));
        setUpdatingPromptQId(questionId);

        try {
            const res = await updateQuestion(questionId, { questionType: "PRACTICAL", filePrompt: trimmed });
            if (res.success) {
                toast.success("File submission instruction updated.");
                router.refresh();
            } else {
                toast.error(res.error || "Failed to save instructions.");
                router.refresh();
            }
        } catch {
            toast.error("Failed to save instructions.");
            router.refresh();
        } finally {
            setUpdatingPromptQId(null);
        }
    };

    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        title: string;
        description: string;
        onConfirm: () => void;
        variant?: "default" | "destructive";
        confirmText?: string;
    }>({ isOpen: false, title: "", description: "", onConfirm: () => { } });

    const canPublish = questions.length > 0 && exam.status === "DRAFT";
    const hasSubmissions = exam._count.submissions > 0;
    const baseHref = role === "TEACHER" || role === "CLASS_TEACHER" ? "/teacher" : "/admin";

    // ── Publish ───────────────────────────────────────────────────────────────
    const handleTogglePublish = (checked: boolean) => {
        setOptimisticStatus(checked ? "PUBLISHED" : "DRAFT");
        startTransition(async () => {
            const result = await togglePublishExam(exam.id, checked);
            if (result.success) {
                toast.success(checked ? "Exam published! Students can now see it." : "Exam moved to Drafts.");
                router.refresh();
            } else {
                toast.error(result.error || "Failed to update publish state.");
            }
            setOptimisticStatus(null);
        });
    };

    // ── Delete ────────────────────────────────────────────────────────────────
    const handleDelete = () => {
        setConfirmModal({
            isOpen: true,
            title: "Delete Exam",
            description: "Delete this exam permanently? This cannot be undone.",
            variant: "destructive",
            confirmText: "Delete",
            onConfirm: () => {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                startTransition(async () => {
                    const result = await deleteExam(exam.id);
                    if (result.success) {
                        toast.success("Exam deleted.");
                        router.push(`${baseHref}/cbt`);
                    } else toast.error(result.error || "Failed to delete.");
                });
            }
        });
    };

    const handlePreviewSave = (q: any) => {
        if (!uploadPreview || previewEditIndex === null) return;
        const newList = [...uploadPreview];
        newList[previewEditIndex] = q;
        setUploadPreview(newList);
        toast.success("Question updated in preview.");
    };

    // ── Delete Question ───────────────────────────────────────────────────────
    const handleDeleteQuestion = (questionId: string) => {
        setConfirmModal({
            isOpen: true,
            title: "Remove Question",
            description: "Are you sure you want to remove this question?",
            variant: "destructive",
            confirmText: "Remove",
            onConfirm: () => {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                startTransition(async () => {
                    const result = await deleteQuestion(questionId);
                    if (result.success) {
                        toast.success("Question removed.");
                        router.refresh();
                    } else toast.error(result.error || "Failed.");
                });
            }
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
                const { parseTxtContent, parsePracticalTxtContent, parseCombinedTxtContent } = await import("@/lib/cbt-parser");
                if (examCat === "CBP") {
                    result = parsePracticalTxtContent(text);
                } else if (examCat === "CBE") {
                    result = parseCombinedTxtContent(text);
                } else {
                    result = parseTxtContent(text);
                }
            } else {
                const arrayBuffer = await file.arrayBuffer();
                const { parseDocxBuffer } = await import("@/lib/cbt-parser");
                result = await parseDocxBuffer(arrayBuffer, examCat as any);
            }

            setUploadPreview(result.questions);
            setUploadErrors(result.errors);

            if (result.questions.length > 0) {
                if (examCat === "CBE") {
                    const mcqCount = result.questions.filter((q: any) => q.questionType !== "PRACTICAL").length;
                    const practicalCount = result.questions.filter((q: any) => q.questionType === "PRACTICAL").length;
                    toast.success(`${result.questions.length} question(s) parsed (${mcqCount} MCQ, ${practicalCount} Practical). Review, edit, or add below.`);
                } else {
                    const unit = examCat === "CBP" ? "practical task(s)" : "question(s)";
                    toast.success(`${result.questions.length} ${unit} parsed. Review, edit, or add below.`);
                }
            } else {
                toast.error("No valid questions found in the file.");
            }
        } catch {
            toast.error("Failed to read file.");
        } finally {
            setIsUploading(false);
            e.target.value = "";
        }
    }, [exam.assessmentType, examCat]);

    const handleConfirmUpload = (mode: "replace" | "append" = "replace") => {
        if (!uploadPreview?.length) return;
        const isCbp = examCat === "CBP" || isAssignment;
        const unitName = isCbp ? "practical tasks" : "questions";
        setConfirmModal({
            isOpen: true,
            title: mode === "replace" ? `Import ${unitName}` : `Add ${unitName}`,
            description: mode === "replace"
                ? `Replace all existing ${unitName} with ${uploadPreview.length} new ${unitName}? This action cannot be undone.`
                : `Add ${uploadPreview.length} new ${unitName} to the existing ${questions.length} questions?`,
            variant: "default",
            confirmText: mode === "replace" ? "Import (Replace)" : "Add to Exam",
            onConfirm: () => {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                startTransition(async () => {
                    const result = await bulkCreateQuestions(exam.id, uploadPreview as any, mode);
                    if (result.success) {
                        toast.success(`${result.count} ${unitName} saved.`);
                        setUploadPreview(null);
                        setUploadErrors([]);
                        router.refresh();
                    } else toast.error(result.error || "Import failed.");
                });
            }
        });
    };

    const downloadSample = (format: "txt" | "docx", sampleType?: "cbt" | "cbp" | "cbe") => {
        const type = sampleType || (examCat === "CBP" ? "cbp" : examCat === "CBE" ? "cbe" : "cbt");
        const a = document.createElement("a");
        a.href = `/api/cbt/sample-download?format=${format}&type=${type}`;
        let filename = `sample_questions.${format}`;
        if (type === "cbp") filename = `sample_practical_tasks.${format}`;
        else if (type === "cbe") filename = `sample_combined_cbe_questions.${format}`;
        else if (type === "cbt") filename = `sample_mcq_questions.${format}`;
        a.download = filename;
        a.click();
    };

    const s = STATUS_CONFIG[exam.status] ?? STATUS_FALLBACK;
    const cbeScores = examCat === "CBE" ? extractCbeScores(exam) : null;
    const cleanInstructions = stripCbeConfig(exam.instructions);

    const activeArmNames = exam.targetArmIds && exam.targetArmIds.length > 0
        ? exam.class.arms?.filter((a: any) => exam.targetArmIds.includes(a.id)).map((a: any) => a.name).join(", ")
        : (exam.classArm?.name || "All Arms");

    return (
        <div className="space-y-6">
            <Link
                href={`${baseHref}/cbt?hub=${isAssignment ? "ASSIGNMENT" : "TEST_EXAM"}`}
                className="inline-flex items-center gap-2 text-[11px] font-black text-slate-500 hover:text-primary uppercase tracking-[0.2em] transition-colors group"
            >
                <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
                Back to {isAssignment ? "Assignment Hub" : "Test & Exam Hub"}
            </Link>

            {/* Exam Info Card */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">{exam.title}</h1>
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${s.className}`}>
                                {s.label}
                            </span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest">
                            {exam.subject.name} · {exam.class.name} <span className="text-slate-300 mx-1">/</span> {activeArmNames} ·{" "}
                            {exam.duration} mins ·{" "}
                            {cbeScores ? (
                                <span className="text-indigo-600 font-black">
                                    {exam.totalScore} pts (MCQ: {cbeScores.cbtScore} pts • Practical: {cbeScores.practicalScore} pts)
                                </span>
                            ) : (
                                `${exam.totalScore} pts`
                            )}
                            {exam.passMark ? ` · Pass: ${exam.passMark}%` : ""}
                        </p>
                        <p className="text-[11px] text-slate-400 font-bold mt-1">
                            {examCat === "CBE" && cbeScores ? (
                                <>
                                    {questions.filter(q => q.questionType !== "PRACTICAL").length} MCQ ({cbeScores.cbtScore} pts) ·{" "}
                                    {questions.filter(q => q.questionType === "PRACTICAL").length} Practical ({cbeScores.practicalScore} pts)
                                </>
                            ) : (
                                <>
                                    {questions.length} question{questions.length !== 1 ? "s" : ""}
                                    {questions.length > 0 && ` · ${(exam.totalScore / questions.length).toFixed(1)} pts each`}
                                </>
                            )}
                            {hasSubmissions && ` · ${exam._count.submissions} submission${exam._count.submissions !== 1 ? "s" : ""}`}
                        </p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">

                        <div className={`flex items-center gap-3 sm:mr-2 sm:pr-6 sm:border-r border-slate-200 transition-opacity duration-300 ${isPending ? "opacity-50 pointer-events-none" : ""}`}>
                            <Label htmlFor="publish-mode" className="text-[10px] font-black uppercase text-slate-500 tracking-widest cursor-pointer">
                                {isPending && <Loader2 className="h-3 w-3 animate-spin inline-block mr-1.5 align-text-bottom" />}
                                {(optimisticStatus ?? exam.status) === "PUBLISHED" || (optimisticStatus ?? exam.status) === "ACTIVE" ? "PUBLISHED" : "UNPUBLISHED"}
                            </Label>
                            <Switch
                                id="publish-mode"
                                checked={(optimisticStatus ?? exam.status) === "PUBLISHED" || (optimisticStatus ?? exam.status) === "ACTIVE"}
                                onCheckedChange={handleTogglePublish}
                                disabled={isPending || questions.length === 0}
                                className="data-[state=checked]:bg-green-500"
                            />
                        </div>
                        <Button
                            type="button"
                            onClick={() => setShowPdfExportModal(true)}
                            disabled={questions.length === 0}
                            variant="outline"
                            className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[11px] border-indigo-200 text-indigo-700 bg-indigo-50/60 hover:bg-indigo-100"
                            title={questions.length === 0 ? "Add at least 1 question to export PDF" : "Preview and export formatted question paper as PDF"}
                        >
                            <FileText className="h-3.5 w-3.5 mr-1.5" /> Export PDF
                        </Button>
                        {exam.status === "DRAFT" && (
                            <Button onClick={() => setEditingExam(true)} variant="outline" className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[11px]">
                                <Settings className="h-3.5 w-3.5 mr-1.5" /> Edit Settings
                            </Button>
                        )}
                        {!hasSubmissions && exam.status === "DRAFT" && (
                            <Button onClick={handleDelete} disabled={isPending} variant="outline"
                                className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[11px] text-rose-500 border-rose-100 hover:bg-rose-50">
                                <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
                            </Button>
                        )}
                    </div>
                </div>

                {cleanInstructions && (
                    <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-100">
                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1">Instructions</p>
                        <p className="text-sm text-slate-600 font-medium whitespace-pre-wrap">{cleanInstructions}</p>
                    </div>
                )}
            </Card>

            {/* Bulk Upload */}
            <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5 space-y-4">
                {/* Header row */}
                <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                            <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">
                                {isAssignment
                                    ? `Bulk Upload Assignment Tasks (${examCat})`
                                    : examCat === "CBP"
                                        ? "Bulk Upload Practical Tasks"
                                        : examCat === "CBE"
                                            ? "Bulk Upload Questions (CBT / Practical)"
                                            : "Bulk Upload Questions"}
                            </p>
                            {examCat === "CBP" && (
                                <span className="text-[10px] font-black tracking-wider text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full uppercase flex items-center gap-1">
                                    <FlaskConical className="h-3 w-3 text-purple-600" /> CBP Practical Mode
                                </span>
                            )}
                            {examCat === "CBE" && (
                                <span className="text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                                    Combined Mode
                                </span>
                            )}
                        </div>
                        <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                            {examCat === "CBP" ? (
                                <>
                                    Upload a <span className="font-black text-slate-600">.txt</span> or <span className="font-black text-slate-600">.docx</span> file with numbered practical tasks. Add an optional <span className="font-black text-purple-600">File: ...</span> line to prompt for student file attachments.
                                </>
                            ) : examCat === "CBE" ? (
                                <>
                                    Upload a <span className="font-black text-slate-600">.txt</span> or <span className="font-black text-slate-600">.docx</span> file containing <span className="font-black text-blue-600">Multiple Choice</span>, <span className="font-black text-purple-600">Practical Tasks</span>, or both formats combined in one file.
                                </>
                            ) : (
                                <>
                                    Upload a <span className="font-black text-slate-600">.txt</span> or <span className="font-black text-slate-600">.docx</span> file with numbered questions. Each multiple-choice question needs 4 options (A–D) and an Answer line.
                                </>
                            )}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
                        {examCat === "CBE" ? (
                            <>
                                {/* Sample for MCQ */}
                                <div className="flex items-center bg-blue-50/70 border border-blue-200/80 rounded-xl p-1 gap-0.5">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-blue-700 px-2 flex items-center gap-1">
                                        <CheckCircle2 className="h-3 w-3 text-blue-600" /> MCQ Sample:
                                    </span>
                                    <Button
                                        onClick={() => downloadSample("txt", "cbt")}
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 px-2.5 rounded-lg font-bold text-[10px] uppercase text-blue-700 hover:bg-blue-100/80"
                                        title="Download Sample MCQ .txt"
                                    >
                                        <Download className="h-3 w-3 mr-1" /> .txt
                                    </Button>
                                    <Button
                                        onClick={() => downloadSample("docx", "cbt")}
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 px-2.5 rounded-lg font-bold text-[10px] uppercase text-blue-700 hover:bg-blue-100/80"
                                        title="Download Sample MCQ .docx"
                                    >
                                        <Download className="h-3 w-3 mr-1" /> .docx
                                    </Button>
                                </div>

                                {/* Sample for Practical Test */}
                                <div className="flex items-center bg-purple-50/70 border border-purple-200/80 rounded-xl p-1 gap-0.5">
                                    <span className="text-[10px] font-black uppercase tracking-wider text-purple-700 px-2 flex items-center gap-1">
                                        <FlaskConical className="h-3 w-3 text-purple-600" /> Practical Sample:
                                    </span>
                                    <Button
                                        onClick={() => downloadSample("txt", "cbp")}
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 px-2.5 rounded-lg font-bold text-[10px] uppercase text-purple-700 hover:bg-purple-100/80"
                                        title="Download Sample Practical .txt"
                                    >
                                        <Download className="h-3 w-3 mr-1" /> .txt
                                    </Button>
                                    <Button
                                        onClick={() => downloadSample("docx", "cbp")}
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 px-2.5 rounded-lg font-bold text-[10px] uppercase text-purple-700 hover:bg-purple-100/80"
                                        title="Download Sample Practical .docx"
                                    >
                                        <Download className="h-3 w-3 mr-1" /> .docx
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <>
                                <Button onClick={() => downloadSample("txt")} variant="outline"
                                    className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[11px] text-primary border-primary/20 hover:bg-primary/5">
                                    <Download className="h-3.5 w-3.5 mr-1.5" /> Sample .txt
                                </Button>
                                <Button onClick={() => downloadSample("docx")} variant="outline"
                                    className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[11px] text-blue-600 border-blue-100 hover:bg-blue-50">
                                    <Download className="h-3.5 w-3.5 mr-1.5" /> Sample .docx
                                </Button>
                            </>
                        )}

                        {/* Choose File */}
                        <label className="cursor-pointer">
                            <input type="file" accept=".txt,.docx" onChange={handleFileUpload} className="hidden"
                                disabled={isUploading || isPending} />
                            <Button asChild variant="outline"
                                className="rounded-xl h-9 px-4 font-bold uppercase tracking-widest text-[11px] pointer-events-none">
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
                        <span className="text-[11px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                            <AlertTriangle className="h-3 w-3 text-amber-500" />
                            File Format Rules
                        </span>
                        {showFormatGuide
                            ? <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                            : <ChevronDown className="h-3.5 w-3.5 text-slate-400" />}
                    </button>

                    {showFormatGuide && (
                        <div className="p-4 space-y-4 bg-white">
                            {exam.assessmentType === "CBE" ? (
                                <>
                                    {/* CBE Combined Mode Overview & Sample Download */}
                                    <div className="bg-indigo-50/60 border border-indigo-200 rounded-2xl p-4 space-y-2">
                                        <div className="flex items-center justify-between flex-wrap gap-2">
                                            <div>
                                                <p className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                                                    <BookOpen className="h-4 w-4 text-indigo-600" />
                                                    CBE Combined Mode Format Guide
                                                </p>
                                                <p className="text-xs text-slate-600 mt-1">
                                                    You can upload <span className="font-bold text-blue-700">Multiple Choice</span>, <span className="font-bold text-purple-700">Practical Tasks</span>, or <span className="font-bold text-slate-800">both in one document</span>! Sequential numbering or section headers (<code className="text-xs font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">SECTION A: MCQ</code>, <code className="text-xs font-mono bg-white px-1.5 py-0.5 rounded border border-slate-200">SECTION B: PRACTICAL</code>) are fully supported.
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => downloadSample("txt", "cbe")}
                                                    className="h-8 px-3 text-xs font-bold uppercase tracking-wider rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                                >
                                                    <Download className="h-3.5 w-3.5 mr-1" /> Combined Sample .txt
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() => downloadSample("docx", "cbe")}
                                                    className="h-7 px-3 text-[10px] font-bold uppercase tracking-wider rounded-xl border-indigo-200 text-indigo-700 hover:bg-indigo-50"
                                                >
                                                    <Download className="h-3 w-3 mr-1" /> Combined Sample .docx
                                                </Button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Two Columns: MCQ Sample & Rules VS Practical Sample & Rules */}
                                    <div className="grid md:grid-cols-2 gap-4">
                                        {/* Place 1 inside guide: MCQ Format & Samples */}
                                        <div className="border border-blue-200/80 bg-blue-50/30 rounded-2xl p-4 space-y-3">
                                            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-blue-100">
                                                <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                                                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />
                                                    1. Multiple Choice (MCQ) Format
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => downloadSample("txt", "cbt")}
                                                        className="h-6 px-2 text-[9px] font-black uppercase tracking-wider rounded-lg border-blue-200 text-blue-700 hover:bg-blue-100"
                                                    >
                                                        <Download className="h-2.5 w-2.5 mr-1" /> Sample .txt
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => downloadSample("docx", "cbt")}
                                                        className="h-6 px-2 text-[9px] font-black uppercase tracking-wider rounded-lg border-blue-200 text-blue-700 hover:bg-blue-100"
                                                    >
                                                        <Download className="h-2.5 w-2.5 mr-1" /> Sample .docx
                                                    </Button>
                                                </div>
                                            </div>
                                            <ul className="space-y-1 text-[11px] text-slate-600">
                                                <li>• Number each question: <code className="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono text-[10px]">1. Question text</code></li>
                                                <li>• 4 options labeled <code className="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono text-[10px]">A. B. C. D.</code></li>
                                                <li>• Correct answer line: <code className="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono text-[10px]">Answer: B</code></li>
                                                <li>• Leave a blank line between questions</li>
                                            </ul>
                                            <div>
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">MCQ Example</p>
                                                <pre className="text-[10px] text-slate-700 font-mono leading-relaxed bg-white rounded-xl border border-slate-200 px-3 py-2 overflow-x-auto whitespace-pre">{`1. What is the capital of Nigeria?
A. Lagos
B. Abuja
C. Ibadan
D. Kano
Answer: B`}</pre>
                                            </div>
                                        </div>

                                        {/* Place 2 inside guide: Practical Format & Samples */}
                                        <div className="border border-purple-200/80 bg-purple-50/30 rounded-2xl p-4 space-y-3">
                                            <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-purple-100">
                                                <span className="text-[11px] font-black uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                                                    <FlaskConical className="h-3.5 w-3.5 text-purple-600" />
                                                    2. Practical Test Format
                                                </span>
                                                <div className="flex items-center gap-1">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => downloadSample("txt", "cbp")}
                                                        className="h-6 px-2 text-[9px] font-black uppercase tracking-wider rounded-lg border-purple-200 text-purple-700 hover:bg-purple-100"
                                                    >
                                                        <Download className="h-2.5 w-2.5 mr-1" /> Sample .txt
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => downloadSample("docx", "cbp")}
                                                        className="h-6 px-2 text-[9px] font-black uppercase tracking-wider rounded-lg border-purple-200 text-purple-700 hover:bg-purple-100"
                                                    >
                                                        <Download className="h-2.5 w-2.5 mr-1" /> Sample .docx
                                                    </Button>
                                                </div>
                                            </div>
                                            <ul className="space-y-1 text-[11px] text-slate-600">
                                                <li>• Number each task: <code className="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono text-[10px]">1. Task instruction...</code></li>
                                                <li>• Multi-line instructions, scenarios, and code steps supported</li>
                                                <li>• Optional file upload prompt: <code className="bg-white px-1 py-0.5 rounded border border-slate-200 font-mono text-[10px]">File: Upload workbook as .xlsx</code></li>
                                                <li>• Leave a blank line between tasks</li>
                                            </ul>
                                            <div>
                                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Practical Example</p>
                                                <pre className="text-[10px] text-slate-700 font-mono leading-relaxed bg-white rounded-xl border border-slate-200 px-3 py-2 overflow-x-auto whitespace-pre">{`2. Using Microsoft Excel, create a payroll worksheet for 10 employees calculating Gross Pay, Tax (7.5%), Pension (8%), and Net Pay.
File: Upload your completed payroll workbook as a .xlsx file`}</pre>
                                            </div>
                                        </div>
                                    </div>
                                </>
                            ) : exam.assessmentType === "CBP" ? (
                                <>
                                    <ul className="space-y-1.5">
                                        {[
                                            "Each practical task must start with a number followed by a period: 1. Task instructions...",
                                            "Multi-line instructions, step-by-step procedures, code blocks, and scenarios are fully supported",
                                            "Optional file attachment: Add a line starting with File: or Attachment: to prompt students to upload a file (e.g. File: Upload your completed spreadsheet as a .xlsx file)",
                                            "Leave a blank line between tasks (recommended)",
                                            "Supported formats: .txt (plain text) and .docx (Word document)",
                                        ].map((rule, i) => (
                                            <li key={i} className="flex items-start gap-2 text-[11px] text-slate-600 font-medium">
                                                <span className="h-4 w-4 rounded bg-purple-100 text-purple-700 font-black text-[9px] flex items-center justify-center shrink-0 mt-0.5">
                                                    {i + 1}
                                                </span>
                                                {rule}
                                            </li>
                                        ))}
                                    </ul>
                                    <div>
                                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5">CBP Practical Example</p>
                                        <pre className="text-[11px] text-slate-700 font-mono leading-relaxed bg-slate-50 rounded-xl border border-slate-100 px-3 py-2 overflow-x-auto whitespace-pre">{`1. Using Microsoft Excel, create a payroll worksheet for 10 employees calculating Gross Pay, Tax (7.5%), Pension (8%), and Net Pay. Apply conditional formatting to highlight Net Pay above 150,000.
File: Upload your completed payroll workbook as a .xlsx file

2. Write a Python script that reads a text file, counts the frequency of each word, and outputs the top 5 most common words sorted in descending order.
File: Upload your solution as word_freq.py`}</pre>
                                    </div>
                                </>
                            ) : (
                                <>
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
                                    <div>
                                        <p className="text-[11px] font-black text-slate-400 uppercase tracking-widest mb-1.5">MCQ Example</p>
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
                                </>
                            )}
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
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                Extracted Preview — {uploadPreview.length} {exam.assessmentType === "CBP" ? "practical tasks" : "questions"} parsed
                            </p>
                            <span className="text-[10px] text-slate-400 italic">Click Edit on any task to adjust text or file requirement</span>
                        </div>
                        <div className="max-h-[500px] overflow-y-auto space-y-2 pr-1 scrollbar-thin">
                            {uploadPreview.map((q, i) => (
                                <div key={i} className="group relative p-4 bg-slate-50 hover:bg-white hover:shadow-md hover:shadow-slate-100 rounded-2xl border border-slate-100 transition-all duration-300">
                                    <div className="flex justify-between gap-4">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                                {q.questionType === "PRACTICAL" ? (
                                                    <span className="text-[9px] uppercase font-black tracking-widest text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                        <FlaskConical className="h-2.5 w-2.5 text-purple-600" /> Practical Task
                                                    </span>
                                                ) : (
                                                    <span className="text-[9px] uppercase font-black tracking-widest text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                        <CheckCircle2 className="h-2.5 w-2.5 text-blue-600" /> Multiple Choice
                                                    </span>
                                                )}
                                                {q.filePrompt && (
                                                    <span className="text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                        <FileUp className="h-2.5 w-2.5 text-amber-600" /> File: {q.filePrompt}
                                                    </span>
                                                )}
                                            </div>

                                            <RichContent html={`${i + 1}. ${q.body}`} className="text-xs font-bold text-slate-900 leading-snug" />

                                            {q.questionType !== "PRACTICAL" && q.options && q.options.length > 0 && (
                                                <div className="mt-2 grid sm:grid-cols-2 gap-x-4 gap-y-1">
                                                    {q.options.map(o => (
                                                        <div key={o.label} className={`flex items-start gap-2 text-[10px] font-medium ${o.isCorrect ? "text-emerald-600 font-black" : "text-slate-500"}`}>
                                                            <span className={`h-5 w-5 rounded flex items-center justify-center shrink-0 font-black text-[9px] ${o.isCorrect ? "bg-emerald-100" : "bg-white border border-slate-100"}`}>
                                                                {o.label}
                                                            </span>
                                                            <RichContent html={o.body} className="mt-0.5 leading-tight" />
                                                            {o.isCorrect && <CheckCircle2 className="h-2.5 w-2.5 ml-0.5 mt-1" />}
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        <div className="flex flex-col gap-1 shrink-0">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => {
                                                    setPreviewEditIndex(i);
                                                    setEditingQuestion('PREVIEW');
                                                }}
                                                className="h-7 px-3 rounded-lg font-black text-[9px] uppercase tracking-widest text-primary border-primary/20 hover:bg-primary/5"
                                            >
                                                Edit
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={() => {
                                                    const nl = [...uploadPreview];
                                                    nl.splice(i, 1);
                                                    setUploadPreview(nl);
                                                }}
                                                className="h-7 px-3 rounded-lg font-black text-[9px] uppercase tracking-widest text-rose-500 hover:bg-rose-50"
                                            >
                                                Remove
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Import / Add Actions */}
                        <div className="flex items-center gap-3 pt-2 flex-wrap">
                            {questions.length > 0 && (
                                <Button
                                    onClick={() => handleConfirmUpload("append")}
                                    disabled={isPending}
                                    variant="outline"
                                    className="border-primary text-primary hover:bg-primary/5 rounded-xl h-11 px-5 font-black uppercase tracking-widest text-xs flex-1 min-w-[200px]"
                                >
                                    {isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                                    + Add {uploadPreview.length} to Existing Questions
                                </Button>
                            )}
                            <Button
                                onClick={() => handleConfirmUpload("replace")}
                                disabled={isPending}
                                className="bg-slate-900 hover:bg-primary text-white rounded-xl h-11 px-5 font-black uppercase tracking-widest text-xs shadow-md shadow-slate-200 flex-1 min-w-[200px] active:scale-[0.98] transition-all"
                            >
                                {isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                                {questions.length > 0
                                    ? `Replace All with ${uploadPreview.length} Extracted Items`
                                    : `Import ${uploadPreview.length} Extracted Items`}
                            </Button>
                        </div>
                    </div>
                )}
            </Card>

            {/* Questions List */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest">
                        Questions ({questions.length})
                    </p>
                    {exam.status === "DRAFT" && (
                        <div className="flex items-center gap-2">
                            {questions.length > 0 && (
                                <Button
                                    onClick={() => setIsBulkEditing(true)}
                                    variant="outline"
                                    className="rounded-xl h-8 px-4 font-bold uppercase tracking-widest text-[11px] text-blue-600 border-blue-100 hover:bg-blue-50"
                                >
                                    <Edit3 className="h-3.5 w-3.5 mr-1.5" />
                                    Edit Questions
                                </Button>
                            )}
                            <Button onClick={() => setEditingQuestion("NEW")} variant="outline"
                                className="rounded-xl h-8 px-4 font-bold uppercase tracking-widest text-[11px]">
                                <PlusCircle className="h-3.5 w-3.5 mr-1.5" />
                                Add Question
                            </Button>
                        </div>
                    )}
                </div>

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
                                    <span className={`h-7 rounded-lg flex items-center justify-center shrink-0 font-black text-xs ${(q.questionType === "PRACTICAL" || examCat === "CBP")
                                        ? "px-2.5 bg-purple-100 text-purple-800"
                                        : "w-7 bg-primary/10 text-primary"
                                        }`}>
                                        {(q.questionType === "PRACTICAL" || examCat === "CBP") ? `Task ${index + 1}` : index + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 mb-2 flex-wrap">
                                            {(q.questionType === "PRACTICAL" || examCat === "CBP") ? (
                                                <span className="text-[10px] uppercase font-black tracking-widest text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                    <FlaskConical className="h-3 w-3 text-purple-600" /> Practical Task
                                                </span>
                                            ) : (
                                                <span className="text-[10px] uppercase font-black tracking-widest text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                    <CheckCircle2 className="h-3 w-3 text-blue-600" /> Multiple Choice
                                                </span>
                                            )}
                                            {(q.questionType === "PRACTICAL" || examCat === "CBP") && q.filePrompt && (
                                                <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                                                    <FileUp className="h-3 w-3 text-amber-600" /> File Submission
                                                </span>
                                            )}
                                            <span className="text-[11px] text-slate-400 font-bold ml-auto">
                                                {q.scoreValue.toFixed(2)} pts {(q.questionType === "PRACTICAL" || examCat === "CBP") ? "• Manual Grading" : "• Auto-Graded"}
                                            </span>
                                        </div>

                                        <RichContent html={q.body} className="text-sm font-bold text-slate-900 leading-snug" />

                                        {(q.questionType === "PRACTICAL" || examCat === "CBP") ? (
                                            <div className="mt-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
                                                {/* Student Answer & Submission Settings */}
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
                                                    <div className="flex items-center justify-between gap-4">
                                                        <div className="space-y-0.5">
                                                            <Label htmlFor={`require-file-${q.id}`} className="text-xs font-bold text-slate-700 cursor-pointer">
                                                                Prompt / Require File Submission
                                                            </Label>
                                                            <p className="text-[11px] text-slate-400">
                                                                Ask students to attach a working file (.xlsx, .docx, .py, .zip, max 10MB)
                                                            </p>
                                                        </div>
                                                        <div className="flex items-center gap-2 shrink-0">
                                                            {updatingPromptQId === q.id && (
                                                                <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600" />
                                                            )}
                                                            <Switch
                                                                id={`require-file-${q.id}`}
                                                                checked={Boolean(q.filePrompt)}
                                                                onCheckedChange={(checked) => handleToggleFilePrompt(q.id, q.filePrompt, checked)}
                                                                disabled={isPending || updatingPromptQId === q.id || exam.status !== "DRAFT"}
                                                            />
                                                        </div>
                                                    </div>

                                                    {Boolean(q.filePrompt) && (
                                                        <div className="space-y-1.5 pt-1">
                                                            <Label className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                                                                File Submission Instructions
                                                            </Label>
                                                            <Input
                                                                defaultValue={q.filePrompt || ""}
                                                                key={`file-prompt-${q.id}-${q.filePrompt}`}
                                                                onBlur={(e) => {
                                                                    if (e.target.value !== q.filePrompt) {
                                                                        handleSaveFilePromptText(q.id, e.target.value);
                                                                    }
                                                                }}
                                                                onKeyDown={(e) => {
                                                                    if (e.key === "Enter") {
                                                                        e.currentTarget.blur();
                                                                    }
                                                                }}
                                                                placeholder="e.g. Upload your completed spreadsheet as a .xlsx file"
                                                                className="bg-white rounded-xl text-xs h-9 text-slate-800"
                                                                disabled={isPending || updatingPromptQId === q.id || exam.status !== "DRAFT"}
                                                            />
                                                            {!exam.allowFileUpload && (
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
                                        ) : (
                                            <>
                                                <button
                                                    onClick={() => setExpandedQId(expandedQId === q.id ? null : q.id)}
                                                    className="flex items-center gap-1 text-[11px] text-primary font-black uppercase tracking-widest mt-2">
                                                    {expandedQId === q.id ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                                                    {expandedQId === q.id ? "Hide" : "View"} Options ({q.options.length})
                                                    {(() => {
                                                        const issue = getOptionIssue(q.options);
                                                        if (!issue) return null;
                                                        return (
                                                            <span className={`ml-2 normal-case tracking-normal font-bold px-2 py-0.5 rounded-full border ${issue.level === "error" ? "text-rose-700 bg-rose-50 border-rose-200" : "text-amber-700 bg-amber-50 border-amber-200"}`}>
                                                                ⚠ {issue.text}
                                                            </span>
                                                        );
                                                    })()}
                                                </button>

                                                {expandedQId === q.id && (
                                                    <div className="mt-2 space-y-1">
                                                        {q.options.map(opt => (
                                                            <div key={opt.id}
                                                                className={`flex items-start gap-2 text-[11px] font-medium rounded-lg px-2 py-1 ${opt.isCorrect ? "bg-emerald-50 text-emerald-700" : "text-slate-500"}`}>
                                                                <span className={`font-black text-[10px] h-5 w-5 rounded flex items-center justify-center shrink-0 mt-0.5 ${opt.isCorrect ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"}`}>
                                                                    {opt.label}
                                                                </span>
                                                                <RichContent html={opt.body} className="leading-relaxed" />
                                                                {opt.isCorrect && <CheckCircle2 className="h-3 w-3 ml-auto text-emerald-600 mt-0.5" />}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </>
                                        )}
                                    </div>
                                </div>

                                {exam.status === "DRAFT" && (
                                    <div className="flex flex-col gap-2 shrink-0">
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => setEditingQuestion(q)}
                                            className="h-8 rounded-xl font-bold text-[10px] uppercase tracking-widest border-slate-100 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-100 transition-all"
                                        >
                                            <Edit3 className="h-3 w-3 mr-1.5" /> Edit
                                        </Button>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => handleDeleteQuestion(q.id)}
                                            className="h-8 rounded-xl font-bold text-[10px] uppercase tracking-widest border-slate-100 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-100 transition-all"
                                        >
                                            <Trash2 className="h-3 w-3 mr-1.5" /> Delete
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </Card>
                    ))
                )}
            </div>
            {/* Confirm Modal */}
            <ConfirmModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                title={confirmModal.title}
                description={confirmModal.description}
                onConfirm={confirmModal.onConfirm}
                variant={confirmModal.variant}
                confirmText={confirmModal.confirmText}
                loading={isPending}
            />

            {editingExam && (
                <EditExamModal
                    isOpen={editingExam}
                    onClose={() => setEditingExam(false)}
                    exam={exam}
                    classes={classes || []}
                />
            )}

            {Boolean(editingQuestion) && (
                <QuestionModal
                    isOpen={!!editingQuestion}
                    onClose={() => setEditingQuestion(null)}
                    examId={exam.id}
                    examStatus={exam.status}
                    assessmentType={examCat}
                    allowFileUpload={exam.allowFileUpload}
                    existingQuestion={
                        editingQuestion === 'NEW' ? null :
                            editingQuestion === 'PREVIEW' ? (previewEditIndex !== null && uploadPreview ? uploadPreview[previewEditIndex] : null) :
                                editingQuestion
                    }
                    nextOrderIndex={questions.length + 1}
                    isPreview={editingQuestion === 'PREVIEW'}
                    onPreviewSave={editingQuestion === 'PREVIEW' ? handlePreviewSave : undefined}
                />
            )}

            {isBulkEditing && (
                <BulkEditModal
                    isOpen={isBulkEditing}
                    onClose={() => setIsBulkEditing(false)}
                    examId={exam.id}
                    initialQuestions={questions.map(q => ({
                        body: q.body,
                        questionType: q.questionType,
                        filePrompt: q.filePrompt,
                        options: (q.options || []).map(o => ({
                            label: o.label,
                            body: o.body,
                            isCorrect: o.isCorrect
                        }))
                    }))}
                />
            )}

            {showPdfExportModal && (
                <ExamPdfExportModal
                    isOpen={showPdfExportModal}
                    onClose={() => setShowPdfExportModal(false)}
                    exam={exam}
                    questionsOverride={questions}
                    schoolOverride={exam.school}
                />
            )}
        </div>
    );
}
