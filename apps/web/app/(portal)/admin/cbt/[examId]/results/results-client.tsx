"use client";

import { useState, useTransition, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Download, Trophy, Target, Users, CheckCircle2, XCircle,
    BarChart3, ArrowLeft, ChevronDown, ChevronUp, RotateCcw,
    Eye, Clock, Award, X, FileEdit, CheckCircle, AlertTriangle, AlertCircle, Layers, Loader2
} from "lucide-react";
import { toast } from "sonner";
import { resetStudentAttempt, resetBulkAttempts, gradeExamSubmission, rejectPracticalSubmission, getSubmissionScriptDetail } from "@/app/actions/cbt";
import { ConfirmModal } from "@/components/modals/confirm-modal";
import { PracticalSubmissionViewer } from "@/components/cbt/practical-submission-viewer";
import { RichContent } from "@/components/editor/rich-content";
import { resolveAssessmentCategory, isPracticalAnswerItem } from "@/lib/cbt-category";
import { formatStudentListName, formatStudentFullName, cn } from "@/lib/utils";

interface Student {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    middleName?: string | null;
    classArm?: { id: string; name: string } | null;
}

interface Answer {
    id: string;
    questionId: string;
    selectedOptionId?: string | null;
    isCorrect?: boolean | null;
    openAnswer?: string | null;
    fileUploadUrl?: string | null;
    fileUploadName?: string | null;
    hasOpenAnswer?: boolean;
    hasFileUpload?: boolean;
    question?: {
        id: string;
        body: string;
        questionType: string;
        scoreValue: number;
        filePrompt?: string | null;
        orderIndex: number;
    };
    selectedOption?: {
        id: string;
        label: string;
        body: string;
    } | null;
}

interface Submission {
    id: string;
    score: number | null;
    percentage: number | null;
    grade: string | null;
    submittedAt: string | null;
    status: string;
    syncStatus?: string | null;
    submissionMethod?: string | null;
    rejectionReason?: string | null;
    rejectedAt?: string | null;
    rejectedBy?: string | null;
    student: Student;
    answers?: Answer[];
    scriptDetailsLoaded?: boolean;
}

interface Stats {
    total: number;
    ungraded?: number;
    graded?: number;
    passed: number;
    failed: number;
    avgScore: number;
    highestScore: number;
    lowestScore: number;
}

interface Exam {
    id: string;
    title: string;
    totalScore: number;
    passMark?: number | null;
    duration: number;
    assessmentType?: string | null;
    allowFileUpload?: boolean | null;
    subject: { name: string };
    class: { name: string };
    classArm?: { name: string } | null;
    questions?: { id: string; questionType?: string; scoreValue?: number }[];
    _count: { questions: number };
}

const GRADE_COLORS: Record<string, string> = {
    A: "text-emerald-600 bg-emerald-50 border-emerald-100",
    B: "text-blue-600 bg-blue-50 border-blue-100",
    C: "text-amber-600 bg-amber-50 border-amber-100",
    D: "text-orange-600 bg-orange-50 border-orange-100",
    E: "text-rose-500 bg-rose-50 border-rose-100",
    F: "text-slate-500 bg-slate-50 border-slate-100",
};

export function ResultsClient({
    exam,
    submissions: initialSubmissions,
    stats,
    role,
    examIdForBack,
}: {
    exam: Exam;
    submissions: Submission[];
    stats: Stats;
    role: string;
    examIdForBack?: string;
}) {
    const examCategory = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
        questions: exam.questions,
        answers: initialSubmissions.flatMap((s: any) => s.answers || []),
    });
    const isCbe = examCategory === "CBE";
    const isCbp = examCategory === "CBP";
    const isCbt = examCategory === "CBT";
    const hasManualGrading = isCbp || isCbe;

    const router = useRouter();
    const [submissions, setSubmissions] = useState<Submission[]>(initialSubmissions);
    const [sortBy, setSortBy] = useState<"score" | "name" | "grade" | "status">(hasManualGrading ? "status" : "score");
    const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
    const [isExporting, setIsExporting] = useState(false);
    const [isPending, startTransition] = useTransition();

    // Precompute true objective Part 1 denominator from exam questions when available
    const configuredMcqTotal = (exam.questions || [])
        .filter(q => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL")
        .reduce((acc, q) => acc + (q.scoreValue || 0), 0);

    // Helper: Compute objective score metrics for CBE coursework
    const getSubObjMetrics = (s: Submission) => {
        const objectiveAnswers = (s.answers || []).filter(
            a => !isPracticalAnswerItem(a)
        );
        let objScore = 0;
        let answeredObjTotal = 0;
        for (const ans of objectiveAnswers) {
            const val = ans.question?.scoreValue ?? (exam.totalScore / ((s.answers || []).length || 1));
            answeredObjTotal += val;
            if (ans.isCorrect) objScore += val;
        }
        const objTotal = configuredMcqTotal > 0 ? configuredMcqTotal : answeredObjTotal;
        return { objScore, objTotal };
    };

    // Helper: Resolve effective score for any submission
    const getSubScore = (s: Submission): number => {
        if (s.score !== null && s.score !== undefined) return s.score;
        if (isCbt && s.answers && s.answers.length > 0) {
            return s.answers.reduce((acc, a) => acc + (a.isCorrect ? (a.question?.scoreValue ?? 0) : 0), 0);
        }
        return 0;
    };

    // Helper: Resolve effective percentage for any submission
    const getSubPercentage = (s: Submission, score: number): number => {
        if (s.percentage !== null && s.percentage !== undefined) return s.percentage;
        if (isCbt && exam.totalScore > 0) {
            return parseFloat(((score / exam.totalScore) * 100).toFixed(1));
        }
        return 0;
    };

    // Sync state if props change
    useEffect(() => {
        setSubmissions(initialSubmissions);
    }, [initialSubmissions]);

    // Review & Grading Modal state
    const [gradingSubmission, setGradingSubmission] = useState<Submission | null>(null);

    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        title: string;
        description: string;
        onConfirm: () => void;
        variant: "default" | "destructive";
        confirmText: string;
    }>({
        isOpen: false,
        title: "",
        description: "",
        onConfirm: () => { },
        variant: "default",
        confirmText: "Confirm"
    });

    const uniqueArms = Array.from(new Set(submissions.map(s => s.student.classArm?.name || "Unassigned"))).sort();
    const [selectedArm, setSelectedArm] = useState<string>("All Arms");
    const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

    const filteredSubmissions = selectedArm === "All Arms"
        ? submissions
        : submissions.filter(s => (s.student.classArm?.name || "Unassigned") === selectedArm);

    const selectedArmId =
        selectedArm === "All Arms"
            ? null
            : selectedArm === "Unassigned"
                ? "__UNASSIGNED__"
                : submissions.find(s => s.student.classArm?.name === selectedArm)?.student.classArm?.id || null;

    const filteredIdSet = new Set(filteredSubmissions.map(s => s.id));
    const selectedInView = Array.from(selectedIds).filter(id => filteredIdSet.has(id));
    const allFilteredSelected = filteredSubmissions.length > 0 && selectedInView.length === filteredSubmissions.length;

    const toggleSelectAllFiltered = () => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (allFilteredSelected) {
                filteredSubmissions.forEach(s => next.delete(s.id));
            } else {
                filteredSubmissions.forEach(s => next.add(s.id));
            }
            return next;
        });
    };

    const toggleSelectOne = (submissionId: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(submissionId)) next.delete(submissionId);
            else next.add(submissionId);
            return next;
        });
    };

    const sorted = [...filteredSubmissions].sort((a, b) => {
        let cmp = 0;
        if (sortBy === "status") {
            if (hasManualGrading) {
                const aUngraded = a.status !== "GRADED" || a.score === null || (isCbe && a.percentage === null);
                const bUngraded = b.status !== "GRADED" || b.score === null || (isCbe && b.percentage === null);
                if (aUngraded && !bUngraded) cmp = -1;
                else if (!aUngraded && bUngraded) cmp = 1;
                else cmp = (b.score ?? 0) - (a.score ?? 0);
            } else {
                cmp = getSubScore(b) - getSubScore(a);
            }
        } else if (sortBy === "score") {
            cmp = getSubScore(a) - getSubScore(b);
        } else if (sortBy === "name") {
            cmp = `${a.student.lastName}${a.student.firstName}`.localeCompare(`${b.student.lastName}${b.student.firstName}`);
        } else if (sortBy === "grade") {
            cmp = (a.grade || "Z").localeCompare(b.grade || "Z");
        }
        return sortDir === "desc" ? -cmp : cmp;
    });

    const handleSort = (col: "score" | "name" | "grade" | "status") => {
        if (sortBy === col) setSortDir(d => d === "asc" ? "desc" : "asc");
        else { setSortBy(col); setSortDir("desc"); }
    };

    const SortIcon = ({ col }: { col: string }) => {
        if (sortBy !== col) return null;
        return sortDir === "desc" ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />;
    };

    const handleExportCSV = async () => {
        setIsExporting(true);
        try {
            let query = `?examId=${exam.id}`;
            if (selectedArm !== "All Arms" && selectedArm !== "Unassigned") {
                const armId = submissions.find(s => s.student.classArm?.name === selectedArm)?.student.classArm?.id;
                if (armId) query += `&classArmId=${armId}`;
            }

            const res = await fetch(`/api/cbt/export${query}`, { method: "GET" });
            if (!res.ok) throw new Error("Export failed");
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            const armSuffix = selectedArm === "All Arms" ? "" : `_${selectedArm.replace(/\s+/g, "")}`;
            a.download = `${exam.title.replace(/\s+/g, "_")}${armSuffix}_results.csv`;
            a.click();
            URL.revokeObjectURL(url);
            toast.success("Results exported.");
        } catch {
            toast.error("Failed to export results.");
        } finally {
            setIsExporting(false);
        }
    };

    const handleReset = (submissionId: string) => {
        setConfirmModal({
            isOpen: true,
            title: "Reset Exam Take",
            description: "Are you sure you want to completely erase this student's submission? They will have to retake the exam from scratch.",
            variant: "destructive",
            confirmText: "Reset",
            onConfirm: () => {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                startTransition(async () => {
                    const res = await resetStudentAttempt(submissionId);
                    if (res.success) {
                        setSubmissions(prev => prev.filter(s => s.id !== submissionId));
                        setSelectedIds(prev => {
                            const next = new Set(prev);
                            next.delete(submissionId);
                            return next;
                        });
                        toast.success("Student attempt wiped successfully!");
                    } else {
                        toast.error(res.error || "Failed to reset attempt.");
                    }
                });
            }
        });
    };

    const assessmentFormatLabel = isCbe ? "CBE Combined" : isCbp ? "CBP Practical" : "CBT Objective";
    const assessmentKindLabel = (exam.assessmentType || "").toUpperCase().startsWith("ASSIGNMENT")
        ? "Assignment"
        : "Assessment";

    const executeBulkReset = (params: {
        mode: "SELECTED" | "ARM" | "ALL";
        title: string;
        description: string;
        confirmText: string;
        submissionIds?: string[];
        classArmId?: string | null;
    }) => {
        setConfirmModal({
            isOpen: true,
            title: params.title,
            description: params.description,
            variant: "destructive",
            confirmText: params.confirmText,
            onConfirm: () => {
                setConfirmModal(prev => ({ ...prev, isOpen: false }));
                startTransition(async () => {
                    const res = await resetBulkAttempts({
                        examId: exam.id,
                        mode: params.mode,
                        submissionIds: params.submissionIds,
                        classArmId: params.classArmId,
                    });
                    if (res.success) {
                        const deletedSet = new Set(res.deletedIds);
                        setSubmissions(prev => prev.filter(s => !deletedSet.has(s.id)));
                        setSelectedIds(prev => {
                            const next = new Set(prev);
                            res.deletedIds.forEach(id => next.delete(id));
                            return next;
                        });
                        toast.success(`${res.resetCount} candidate attempt(s) reset successfully! Students can now retake.`);
                        router.refresh();
                    } else {
                        toast.error(res.error || "Failed to reset attempts.");
                    }
                });
            },
        });
    };

    const handleResetSelected = () => {
        if (selectedInView.length === 0) return;
        executeBulkReset({
            mode: "SELECTED",
            submissionIds: selectedInView,
            title: `Reset ${selectedInView.length} Selected Attempt(s)`,
            description: `Permanently erase ${selectedInView.length} selected submission(s) for this ${assessmentFormatLabel} ${assessmentKindLabel.toLowerCase()}? All selected students will be able to retake from scratch.`,
            confirmText: `Reset Selected (${selectedInView.length})`,
        });
    };

    const handleResetAll = (scope: "ARM" | "ALL") => {
        const count = scope === "ARM" ? filteredSubmissions.length : submissions.length;
        if (count === 0) return;
        const scopeLabel = scope === "ARM" ? `${selectedArm} (${count})` : `All Candidates (${count})`;
        executeBulkReset({
            mode: scope,
            classArmId: scope === "ARM" ? selectedArmId : null,
            title: scope === "ARM" ? `Reset All Attempts in ${selectedArm}` : "Reset All Student Attempts",
            description: `Are you sure you want to wipe ${scopeLabel} attempt(s) for "${exam.title}" (${assessmentFormatLabel} ${assessmentKindLabel})? Every affected student's script and score will be removed so they can retake from scratch.`,
            confirmText: scope === "ARM" ? `Reset ${selectedArm} (${count})` : `Reset All (${count})`,
        });
    };

    const passMark = exam.passMark ?? 50;

    let localStats: any;
    if (hasManualGrading) {
        const gradedList = filteredSubmissions.filter(s => s.status === "GRADED" && s.score !== null && (isCbe ? s.percentage !== null : true));
        const ungradedList = filteredSubmissions.filter(s => s.status !== "GRADED" || s.score === null || (isCbe && s.percentage === null));
        const scores = gradedList.map(s => s.score ?? 0);
        localStats = {
            total: filteredSubmissions.length,
            ungraded: ungradedList.length,
            graded: gradedList.length,
            passed: gradedList.filter(s => (s.percentage ?? 0) >= passMark).length,
            failed: gradedList.filter(s => (s.percentage ?? 0) < passMark).length,
            avgScore: scores.length
                ? parseFloat((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1))
                : 0,
            highestScore: scores.length ? Math.max(...scores) : 0,
            lowestScore: scores.length ? Math.min(...scores) : 0,
        };
    } else {
        const scores = filteredSubmissions.map(s => getSubScore(s));
        const passedCount = filteredSubmissions.filter(s => getSubPercentage(s, getSubScore(s)) >= passMark).length;
        localStats = {
            total: filteredSubmissions.length,
            ungraded: 0,
            graded: filteredSubmissions.length,
            passed: passedCount,
            failed: filteredSubmissions.length - passedCount,
            avgScore: scores.length
                ? parseFloat((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1))
                : 0,
            highestScore: scores.length ? Math.max(...scores) : 0,
            lowestScore: scores.length ? Math.min(...scores) : 0,
        };
    }

    const handleScriptLoaded = (subId: string, loadedAnswers: Answer[]) => {
        setSubmissions(prev => prev.map(s => (
            s.id === subId ? { ...s, answers: loadedAnswers, scriptDetailsLoaded: true } : s
        )));
        setGradingSubmission(prev => (
            prev && prev.id === subId ? { ...prev, answers: loadedAnswers, scriptDetailsLoaded: true } : prev
        ));
    };

    const handleGradeSaved = (subId: string, score: number, percentage: number, grade: string) => {
        setSubmissions(prev => prev.map(s => {
            if (s.id === subId) {
                return {
                    ...s,
                    score,
                    percentage,
                    grade,
                    status: "GRADED",
                    rejectionReason: null,
                    rejectedAt: null,
                    rejectedBy: null,
                };
            }
            return s;
        }));
    };

    const handleRejected = (subId: string, reason: string, rejectedBy: string) => {
        setSubmissions(prev => prev.map(s => {
            if (s.id === subId) {
                return {
                    ...s,
                    score: null,
                    percentage: null,
                    grade: null,
                    status: "IN_PROGRESS",
                    submittedAt: null as any,
                    rejectionReason: reason,
                    rejectedAt: new Date().toISOString(),
                    rejectedBy: rejectedBy,
                    answers: [],
                    scriptDetailsLoaded: true,
                };
            }
            return s;
        }));
    };

    return (
        <div className="space-y-6">
            {/* Executive Hero Banner */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div className="space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            {exam.assessmentType || "CBT Assessment"} · Results
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                            {exam.subject.name} • {exam.class.name}{exam.classArm ? ` (${exam.classArm.name})` : ""}
                        </span>
                    </div>
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight">
                        {exam.title}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-600 font-medium">
                        Total {exam.totalScore} marks • Pass threshold: {passMark}% • {exam._count.questions} questions/tasks configured
                    </p>
                </div>
                <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                    <Button
                        variant="outline"
                        onClick={() => router.back()}
                        className="h-10 px-4 rounded-xl border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                    >
                        <ArrowLeft className="h-3.5 w-3.5 mr-1.5" /> Back to Assessment
                    </Button>
                    {submissions.length > 0 && (
                        <>
                            {selectedArm !== "All Arms" && filteredSubmissions.length > 0 && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => handleResetAll("ARM")}
                                    disabled={isPending}
                                    className="rounded-xl h-10 px-4 font-bold text-xs border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100"
                                >
                                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                                    Reset {selectedArm} ({filteredSubmissions.length})
                                </Button>
                            )}
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleResetAll("ALL")}
                                disabled={isPending}
                                className="rounded-xl h-10 px-4 font-bold text-xs border-rose-300 text-rose-700 hover:bg-rose-50"
                            >
                                <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                                Reset All ({submissions.length})
                            </Button>
                            <Button
                                onClick={handleExportCSV}
                                disabled={isExporting}
                                className="bg-primary hover:bg-primary/90 text-white rounded-xl h-10 px-5 font-bold text-xs shadow-sm"
                            >
                                <Download className="h-3.5 w-3.5 mr-1.5" />
                                {isExporting ? "Exporting..." : "Export CSV"}
                            </Button>
                        </>
                    )}
                </div>
            </div>

            {/* Tabs for Class Arms */}
            {uniqueArms.length > 0 && (
                <div className="flex items-center gap-1.5 bg-primary/[0.06] border border-primary/15 p-1 rounded-xl overflow-x-auto hide-scrollbar self-start">
                    <button
                        onClick={() => setSelectedArm("All Arms")}
                        className={cn(
                            "shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all",
                            selectedArm === "All Arms"
                                ? "bg-primary text-white shadow-sm"
                                : "text-slate-700 hover:text-primary hover:bg-white/80"
                        )}
                    >
                        All Arms ({submissions.length})
                    </button>
                    {uniqueArms.map(arm => {
                        const count = submissions.filter(s => (s.student.classArm?.name || "Unassigned") === arm).length;
                        return (
                            <button
                                key={arm}
                                onClick={() => setSelectedArm(arm)}
                                className={cn(
                                    "shrink-0 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all",
                                    selectedArm === arm
                                        ? "bg-primary text-white shadow-sm"
                                        : "text-slate-700 hover:text-primary hover:bg-white/80"
                                )}
                            >
                                {arm} ({count})
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Semantic Stats Row */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {(hasManualGrading ? [
                    { label: "Submitted", value: localStats.total, border: "border-t-primary", text: "text-primary" },
                    { label: "Ungraded", value: localStats.ungraded, border: "border-t-amber-500", text: "text-amber-700" },
                    { label: "Graded", value: localStats.graded, border: "border-t-indigo-600", text: "text-indigo-700" },
                    { label: "Passed", value: localStats.passed, border: "border-t-emerald-600", text: "text-emerald-700" },
                    { label: "Failed", value: localStats.failed, border: "border-t-rose-500", text: "text-rose-700" },
                    { label: "Avg Score", value: `${localStats.avgScore.toFixed(1)}%`, border: "border-t-sky-600", text: "text-sky-800" },
                ] : [
                    { label: "Submitted", value: localStats.total, border: "border-t-primary", text: "text-primary" },
                    { label: "Passed", value: localStats.passed, border: "border-t-emerald-600", text: "text-emerald-700" },
                    { label: "Failed", value: localStats.failed, border: "border-t-rose-500", text: "text-rose-700" },
                    { label: "Avg Score", value: `${localStats.avgScore.toFixed(1)}%`, border: "border-t-sky-600", text: "text-sky-800" },
                    { label: "Highest", value: `${localStats.highestScore.toFixed(1)}`, border: "border-t-indigo-600", text: "text-indigo-800" },
                    { label: "Lowest", value: `${localStats.lowestScore.toFixed(1)}`, border: "border-t-slate-500", text: "text-slate-800" },
                ]).map(({ label, value, border, text }) => (
                    <div key={label} className={cn("bg-white rounded-2xl border border-slate-200 shadow-sm p-4 border-t-4", border)}>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
                        <p className={cn("text-2xl sm:text-3xl font-black mt-1 tabular-nums", text)}>{value}</p>
                    </div>
                ))}
            </div>

            {/* Results Cards (Mobile) & Table (Desktop) */}
            {filteredSubmissions.length === 0 ? (
                <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-10 text-center">
                    <p className="text-sm font-bold text-slate-700">No synced submissions yet</p>
                    <p className="text-xs text-slate-500 mt-1">Results appear here after students complete the assessment and sync.</p>
                </div>
            ) : (
                <Card className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                    {/* Bulk Selection Toolbar */}
                    <div className="px-4 py-3 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
                        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={allFilteredSelected}
                                onChange={toggleSelectAllFiltered}
                                className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                            />
                            <span>
                                {selectedInView.length > 0
                                    ? `${selectedInView.length} of ${filteredSubmissions.length} selected`
                                    : `Select All (${filteredSubmissions.length})`}
                            </span>
                        </label>
                        {selectedInView.length > 0 && (
                            <div className="flex items-center gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setSelectedIds(new Set())}
                                    disabled={isPending}
                                    className="h-8 px-3 rounded-lg text-xs font-bold"
                                >
                                    Clear
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleResetSelected}
                                    disabled={isPending}
                                    className="h-8 px-3.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs"
                                >
                                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                                    Reset Selected ({selectedInView.length})
                                </Button>
                            </div>
                        )}
                    </div>

                    {/* Mobile Cards View */}
                    <div className="md:hidden divide-y divide-slate-100">
                        {sorted.map((sub, idx) => {
                            const isSelected = selectedIds.has(sub.id);
                            const isRejected = hasManualGrading && !!sub.rejectionReason && !sub.submittedAt;
                            const isGraded = hasManualGrading
                                ? (!isRejected && sub.status === "GRADED" && sub.score !== null && (isCbe ? sub.percentage !== null : true))
                                : (sub.score !== null || !!sub.submittedAt || sub.syncStatus === "SYNCED");
                            const subScore = getSubScore(sub);
                            const subPercentage = getSubPercentage(sub, subScore);
                            const passed = isGraded && subPercentage >= passMark;
                            const subGrade = sub.grade || (subPercentage >= 75 ? "A" : subPercentage >= 65 ? "B" : subPercentage >= 55 ? "C" : subPercentage >= 45 ? "D" : subPercentage >= 40 ? "E" : "F");
                            const objMetrics = isCbe ? getSubObjMetrics(sub) : null;
                            const studentFullName = formatStudentFullName(sub.student.lastName, sub.student.firstName, sub.student.middleName);

                            return (
                                <div key={sub.id} className={cn("p-4 space-y-3 transition-colors", isSelected && "bg-rose-50/40")}>
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-start gap-2.5 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={isSelected}
                                                onChange={() => toggleSelectOne(sub.id)}
                                                aria-label={`Select ${studentFullName}`}
                                                className="mt-1 h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30 cursor-pointer accent-primary shrink-0"
                                            />
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                                                    <p
                                                        title={studentFullName}
                                                        className="font-bold text-slate-900 text-sm leading-tight truncate"
                                                    >
                                                        {formatStudentListName(sub.student.lastName, sub.student.firstName, sub.student.middleName)}
                                                    </p>
                                                </div>
                                                <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mt-0.5">
                                                    {sub.student.admissionNumber || "—"} · Arm: {sub.student.classArm?.name || "—"}
                                                </p>
                                            </div>
                                        </div>
                                        {isRejected ? (
                                            <span className="shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border text-rose-700 bg-rose-50 border-rose-200">
                                                Rejected
                                            </span>
                                        ) : isGraded ? (
                                            <span className={cn("shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border", passed ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-rose-700 bg-rose-50 border-rose-200")}>
                                                {passed ? "Pass" : "Fail"} ({subGrade})
                                            </span>
                                        ) : (
                                            <span className="shrink-0 text-[10px] font-bold uppercase px-2 py-0.5 rounded-md border text-amber-700 bg-amber-50 border-amber-200">
                                                Pending Review
                                            </span>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                                        <div>
                                            <p className="text-[10px] font-bold uppercase text-slate-500">Score</p>
                                            <p className="text-xs font-black text-slate-900 tabular-nums mt-0.5">
                                                {isGraded
                                                    ? `${subScore.toFixed(1)} / ${exam.totalScore}`
                                                    : isCbe && objMetrics
                                                        ? `${objMetrics.objScore.toFixed(1)}/${objMetrics.objTotal.toFixed(1)} Obj`
                                                        : "Pending"}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold uppercase text-slate-500">Percentage</p>
                                            <p className="text-xs font-black text-slate-900 tabular-nums mt-0.5">
                                                {isGraded ? `${subPercentage.toFixed(1)}%` : "—"}
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-center justify-between gap-2 pt-1">
                                        <Button
                                            onClick={() => setGradingSubmission(sub)}
                                            variant="outline"
                                            size="sm"
                                            className={`flex-1 h-9 text-xs font-bold rounded-xl ${hasManualGrading && !isRejected && !isGraded
                                                ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600"
                                                : "bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-200"
                                                }`}
                                        >
                                            <Eye className="h-3.5 w-3.5 mr-1.5" />
                                            {hasManualGrading
                                                ? (isRejected ? "Review Rejection" : !isGraded ? (isCbe ? "Grade Practical" : "Grade Now") : "Review")
                                                : "Review Script"}
                                        </Button>
                                        <Button
                                            onClick={() => handleReset(sub.id)}
                                            disabled={isPending}
                                            variant="outline"
                                            size="sm"
                                            className="h-9 px-3 text-xs font-bold text-rose-600 border-rose-200 hover:bg-rose-50 rounded-xl shrink-0"
                                            title="Reset Attempt"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {/* Desktop Table View */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-primary/[0.05] border-b border-primary/15 text-xs font-bold uppercase tracking-wider text-primary">
                                    <th className="px-3 py-3.5 w-10 text-center">
                                        <input
                                            type="checkbox"
                                            checked={allFilteredSelected}
                                            onChange={toggleSelectAllFiltered}
                                            aria-label="Select all visible candidates"
                                            className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                                        />
                                    </th>
                                    <th className="text-left px-4 py-3.5 w-10">#</th>
                                    <th
                                        className="text-left px-4 py-3.5 cursor-pointer hover:underline"
                                        onClick={() => handleSort("name")}>
                                        <span className="flex items-center gap-1">Student <SortIcon col="name" /></span>
                                    </th>
                                    <th className="text-left px-4 py-3.5">Adm. No.</th>
                                    <th className="text-center px-4 py-3.5">Arm</th>
                                    {hasManualGrading && (
                                        <th
                                            className="text-center px-4 py-3.5 cursor-pointer hover:underline"
                                            onClick={() => handleSort("status")}>
                                            <span className="flex items-center justify-center gap-1">Grading Status <SortIcon col="status" /></span>
                                        </th>
                                    )}
                                    <th
                                        className="text-center px-4 py-3.5 cursor-pointer hover:underline"
                                        onClick={() => handleSort("score")}>
                                        <span className="flex items-center justify-center gap-1">Score <SortIcon col="score" /></span>
                                    </th>
                                    <th className="text-center px-4 py-3.5">%</th>
                                    <th className="text-center px-4 py-3.5">Outcome</th>
                                    <th className="text-right px-4 py-3.5">Submitted</th>
                                    <th className="text-center px-4 py-3.5">
                                        {hasManualGrading ? "Review & Grade" : "Review"}
                                    </th>
                                    <th className="text-center px-4 py-3.5">Reset</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {sorted.map((sub, idx) => {
                                    const isSelected = selectedIds.has(sub.id);
                                    const isRejected = hasManualGrading && !!sub.rejectionReason && !sub.submittedAt;
                                    const isGraded = hasManualGrading
                                        ? (!isRejected && sub.status === "GRADED" && sub.score !== null && (isCbe ? sub.percentage !== null : true))
                                        : (sub.score !== null || !!sub.submittedAt || sub.syncStatus === "SYNCED");
                                    const subScore = getSubScore(sub);
                                    const subPercentage = getSubPercentage(sub, subScore);
                                    const passed = isGraded && subPercentage >= passMark;
                                    const subGrade = sub.grade || (subPercentage >= 75 ? "A" : subPercentage >= 65 ? "B" : subPercentage >= 55 ? "C" : subPercentage >= 45 ? "D" : subPercentage >= 40 ? "E" : "F");
                                    const objMetrics = isCbe ? getSubObjMetrics(sub) : null;
                                    const studentFullName = formatStudentFullName(sub.student.lastName, sub.student.firstName, sub.student.middleName);

                                    return (
                                        <tr key={sub.id} className={cn("hover:bg-primary/[0.02] transition-colors group", isSelected && "bg-rose-50/40")}>
                                            <td className="px-3 py-3.5 text-center">
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    onChange={() => toggleSelectOne(sub.id)}
                                                    aria-label={`Select ${studentFullName}`}
                                                    className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/30 cursor-pointer accent-primary"
                                                />
                                            </td>
                                            <td className="px-4 py-3.5 text-xs font-bold text-slate-400">{idx + 1}</td>
                                            <td className="px-4 py-3.5">
                                                <p
                                                    title={studentFullName}
                                                    className="font-bold text-slate-900 text-sm leading-tight group-hover:text-primary transition-colors truncate max-w-[220px]"
                                                >
                                                    {formatStudentListName(sub.student.lastName, sub.student.firstName, sub.student.middleName)}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-[11px] font-bold text-slate-400 uppercase tracking-widest">
                                                {sub.student.admissionNumber || "—"}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="text-[10px] font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                                                    {sub.student.classArm?.name || "—"}
                                                </span>
                                            </td>

                                            {/* Grading Status Badge: Only for CBP / CBE */}
                                            {hasManualGrading && (
                                                <td className="px-4 py-3 text-center">
                                                    {isRejected ? (
                                                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-md border text-rose-700 bg-rose-50 border-rose-300 animate-pulse">
                                                            <AlertTriangle className="h-3 w-3 text-rose-600" /> Rejected · Retake Pending
                                                        </span>
                                                    ) : isGraded ? (
                                                        <span className="inline-flex items-center gap-1 text-xs font-bold uppercase px-2.5 py-0.5 rounded-md border text-emerald-700 bg-emerald-50 border-emerald-200">
                                                            <CheckCircle className="h-3.5 w-3.5" /> Graded
                                                        </span>
                                                    ) : isCbe ? (
                                                        <span className="inline-flex items-center gap-1 text-xs font-bold uppercase px-2.5 py-0.5 rounded-md border text-amber-700 bg-amber-50 border-amber-200 animate-pulse">
                                                            <Clock className="h-3.5 w-3.5" /> Practical Ungraded
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 text-xs font-bold uppercase px-2.5 py-0.5 rounded-md border text-amber-700 bg-amber-50 border-amber-200 animate-pulse">
                                                            <Clock className="h-3.5 w-3.5" /> Ungraded
                                                        </span>
                                                    )}
                                                </td>
                                            )}

                                            {/* Score */}
                                            <td className="px-4 py-3 text-center">
                                                {isRejected ? (
                                                    <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                                                        Retake Pending
                                                    </span>
                                                ) : isGraded ? (
                                                    <>
                                                        <span className="font-black text-slate-900">{subScore.toFixed(1)}</span>
                                                        <span className="text-xs text-slate-500 font-bold">/{exam.totalScore}</span>
                                                    </>
                                                ) : isCbe && objMetrics ? (
                                                    <div className="flex flex-col items-center">
                                                        <span className="text-xs font-bold text-slate-800">
                                                            {objMetrics.objScore.toFixed(1)} <span className="text-xs font-normal text-slate-500">/ {objMetrics.objTotal.toFixed(1)} (Obj)</span>
                                                        </span>
                                                        <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 mt-0.5">
                                                            Practical Pending
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                                        Pending Review
                                                    </span>
                                                )}
                                            </td>

                                            {/* Percentage */}
                                            <td className="px-4 py-3 text-center font-black text-slate-800 text-sm">
                                                {isGraded ? `${subPercentage.toFixed(1)}%` : "—"}
                                            </td>

                                            {/* Outcome */}
                                            <td className="px-4 py-3 text-center">
                                                {isRejected ? (
                                                    <span className="text-xs font-bold uppercase px-2 py-0.5 rounded-md border text-rose-700 bg-rose-50 border-rose-200">
                                                        Rejected
                                                    </span>
                                                ) : isGraded ? (
                                                    <span className={cn("text-xs font-bold uppercase px-2.5 py-0.5 rounded-md border", passed ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-rose-700 bg-rose-50 border-rose-200")}>
                                                        {passed ? "Pass" : "Fail"} {subGrade ? `(${subGrade})` : ""}
                                                    </span>
                                                ) : (
                                                    <span className="text-xs font-bold text-slate-500 uppercase">
                                                        Awaiting
                                                    </span>
                                                )}
                                            </td>

                                            {/* Submitted Time */}
                                            <td className="px-4 py-3 text-right text-[10px] text-slate-400 font-bold">
                                                {sub.submittedAt ? (
                                                    new Date(sub.submittedAt).toLocaleString("en-GB", {
                                                        day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit"
                                                    })
                                                ) : sub.rejectedAt ? (
                                                    <span className="text-rose-500 font-bold">Rejected {new Date(sub.rejectedAt).toLocaleDateString("en-GB")}</span>
                                                ) : "—"}
                                            </td>

                                            {/* Review Button */}
                                            <td className="px-4 py-3 text-center">
                                                <Button
                                                    onClick={() => setGradingSubmission(sub)}
                                                    variant="outline"
                                                    className={`h-7 px-3 text-[10px] font-black uppercase tracking-wider rounded-lg transition-all ${hasManualGrading
                                                        ? isRejected
                                                            ? "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-300"
                                                            : !isGraded
                                                                ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-600 shadow-xs"
                                                                : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                                                        : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                                                        }`}
                                                >
                                                    <Eye className="h-3 w-3 mr-1" />
                                                    {hasManualGrading
                                                        ? (isRejected ? "Review Rejection" : !isGraded ? (isCbe ? "Grade Practical" : "Grade Now") : "Review")
                                                        : "Review"}
                                                </Button>
                                            </td>

                                            {/* Reset Action */}
                                            <td className="px-4 py-3 text-center">
                                                <Button
                                                    onClick={() => handleReset(sub.id)}
                                                    disabled={isPending}
                                                    variant="ghost"
                                                    className="h-7 w-7 p-0 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg">
                                                    <RotateCcw className="h-3.5 w-3.5" />
                                                </Button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {/* Review & Grade Modal */}
            {gradingSubmission && (
                <ReviewAndGradeModal
                    isOpen={!!gradingSubmission}
                    onClose={() => setGradingSubmission(null)}
                    submission={gradingSubmission}
                    exam={exam}
                    hasManualGrading={hasManualGrading}
                    isCbt={isCbt}
                    isCbe={isCbe}
                    isCbp={isCbp}
                    onGradeSaved={handleGradeSaved}
                    onRejected={handleRejected}
                    onScriptLoaded={handleScriptLoaded}
                />
            )}

            <ConfirmModal
                isOpen={confirmModal.isOpen}
                onClose={() => setConfirmModal(prev => ({ ...prev, isOpen: false }))}
                onConfirm={confirmModal.onConfirm}
                title={confirmModal.title}
                description={confirmModal.description}
                variant={confirmModal.variant}
                confirmText={confirmModal.confirmText}
                loading={isPending}
            />
        </div>
    );
}

// ── Review & Grade Modal Component ───────────────────────────────────────────
function ReviewAndGradeModal({
    isOpen,
    onClose,
    submission,
    exam,
    hasManualGrading = false,
    isCbt = true,
    isCbe: propIsCbe,
    isCbp: propIsCbp,
    onGradeSaved,
    onRejected,
    onScriptLoaded,
}: {
    isOpen: boolean;
    onClose: () => void;
    submission: Submission;
    exam: Exam;
    hasManualGrading?: boolean;
    isCbt?: boolean;
    isCbe?: boolean;
    isCbp?: boolean;
    onGradeSaved: (subId: string, score: number, percentage: number, grade: string) => void;
    onRejected?: (subId: string, reason: string, rejectedBy: string) => void;
    onScriptLoaded?: (subId: string, answers: Answer[]) => void;
}) {
    const examCat = resolveAssessmentCategory({
        assessmentType: exam?.assessmentType,
        allowFileUpload: exam?.allowFileUpload,
        questions: exam?.questions,
        answers: submission?.answers,
    });
    const isCbe = propIsCbe ?? (examCat === "CBE");
    const isCbp = propIsCbp ?? (examCat === "CBP");
    const effectiveIsCbt = !isCbe && !isCbp;

    const [isLoadingScript, setIsLoadingScript] = useState(false);

    // Lazy-load practical script content for THIS single student when modal opens
    useEffect(() => {
        if (!isOpen || !submission?.id || submission.scriptDetailsLoaded) return;
        const needsPracticalFetch =
            isCbp ||
            isCbe ||
            (submission.answers || []).some(a => isPracticalAnswerItem(a));
        if (!needsPracticalFetch) return;

        let cancelled = false;
        setIsLoadingScript(true);
        getSubmissionScriptDetail(submission.id)
            .then(res => {
                if (!cancelled && res.success && res.answers) {
                    onScriptLoaded?.(submission.id, res.answers as Answer[]);
                }
            })
            .finally(() => {
                if (!cancelled) setIsLoadingScript(false);
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen, submission?.id, submission?.scriptDetailsLoaded, isCbp, isCbe]);

    // Split answers for CBE dual-engine evaluation
    const objectiveAnswers = (submission?.answers || []).filter(
        a => !isPracticalAnswerItem(a)
    );
    const practicalAnswers = (submission?.answers || []).filter(
        a => isPracticalAnswerItem(a)
    );

    const configuredMcqTotal = (exam?.questions || [])
        .filter(q => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL")
        .reduce((acc, q) => acc + (q.scoreValue || 0), 0);

    let autoObjScore = 0;
    let answeredObjTotal = 0;
    for (const ans of objectiveAnswers) {
        const val = ans.question?.scoreValue ?? (exam.totalScore / ((submission?.answers || []).length || 1));
        answeredObjTotal += val;
        if (ans.isCorrect) autoObjScore += val;
    }
    autoObjScore = parseFloat(autoObjScore.toFixed(2));
    const autoObjTotal = parseFloat((configuredMcqTotal > 0 ? configuredMcqTotal : answeredObjTotal).toFixed(2));
    const practicalObtainable = Math.max(0, parseFloat((exam.totalScore - autoObjTotal).toFixed(2)));

    const [practicalScoreInput, setPracticalScoreInput] = useState<string>("");
    const [overrideTotal, setOverrideTotal] = useState<boolean>(false);
    const [scoreInput, setScoreInput] = useState<string>("");
    const [isSaving, setIsSaving] = useState(false);
    const [isRejecting, setIsRejecting] = useState(false);
    const [showRejectDialog, setShowRejectDialog] = useState(false);
    const [rejectionReasonInput, setRejectionReasonInput] = useState("");

    useEffect(() => {
        if (submission) {
            if (isCbe) {
                if (submission.status === "GRADED" && submission.score !== null && submission.percentage !== null) {
                    const existingPractical = Math.max(0, parseFloat((submission.score - autoObjScore).toFixed(2)));
                    setPracticalScoreInput(String(existingPractical));
                    setScoreInput(String(submission.score));
                } else {
                    setPracticalScoreInput("");
                    setScoreInput(String(autoObjScore));
                }
            } else {
                setScoreInput(submission.score !== null && submission.score !== undefined ? String(submission.score) : "");
            }
        }
    }, [submission, isCbe, autoObjScore]);

    if (!isOpen || !submission) return null;

    let finalCombinedScore = 0;
    if (isCbe) {
        if (overrideTotal) {
            finalCombinedScore = parseFloat(scoreInput) || 0;
        } else {
            const practicalPart = parseFloat(practicalScoreInput) || 0;
            finalCombinedScore = parseFloat((autoObjScore + practicalPart).toFixed(2));
        }
    } else {
        finalCombinedScore = parseFloat(scoreInput) || 0;
    }
    finalCombinedScore = Math.max(0, Math.min(finalCombinedScore, exam.totalScore));

    const computedPercentage = exam.totalScore > 0 ? parseFloat(((finalCombinedScore / exam.totalScore) * 100).toFixed(1)) : 0;
    const computedGrade = computedPercentage >= 75 ? "A" : computedPercentage >= 65 ? "B" : computedPercentage >= 55 ? "C" : computedPercentage >= 45 ? "D" : computedPercentage >= 40 ? "E" : "F";

    const subScore = submission.score !== null && submission.score !== undefined
        ? submission.score
        : (effectiveIsCbt && submission.answers && submission.answers.length > 0)
            ? submission.answers.reduce((acc, a) => acc + (a.isCorrect ? (a.question?.scoreValue ?? 0) : 0), 0)
            : finalCombinedScore;
    const subPercentage = submission.percentage !== null && submission.percentage !== undefined
        ? submission.percentage
        : exam.totalScore > 0 ? parseFloat(((subScore / exam.totalScore) * 100).toFixed(1)) : 0;
    const subGrade = submission.grade || (subPercentage >= 75 ? "A" : subPercentage >= 65 ? "B" : subPercentage >= 55 ? "C" : subPercentage >= 45 ? "D" : subPercentage >= 40 ? "E" : "F");
    const passed = subPercentage >= (exam.passMark ?? 50);

    const isRejected = hasManualGrading && !!submission.rejectionReason && !submission.submittedAt;
    const isGraded = hasManualGrading
        ? (!isRejected && submission.status === "GRADED" && submission.score !== null && (isCbe ? submission.percentage !== null : true))
        : (submission.score !== null || !!submission.submittedAt);

    const handleSaveGrade = async () => {
        if (isCbe && !overrideTotal) {
            const practicalVal = parseFloat(practicalScoreInput);
            if (isNaN(practicalVal) || practicalVal < 0 || practicalVal > practicalObtainable) {
                toast.error(`Please enter a valid practical score between 0 and ${practicalObtainable} pts.`);
                return;
            }
        } else {
            if (isNaN(finalCombinedScore) || finalCombinedScore < 0 || finalCombinedScore > exam.totalScore) {
                toast.error(`Please enter a valid score between 0 and ${exam.totalScore}`);
                return;
            }
        }

        setIsSaving(true);
        try {
            const res = await gradeExamSubmission({
                submissionId: submission.id,
                score: finalCombinedScore,
            });

            if (res.success) {
                toast.success(isCbe
                    ? `Combined exam graded! Obj (${autoObjScore.toFixed(1)}) + Practical (${(parseFloat(practicalScoreInput) || 0).toFixed(1)}) = ${finalCombinedScore.toFixed(1)}/${exam.totalScore} pts.`
                    : "Submission graded and analytics automatically updated across board!"
                );
                onGradeSaved(submission.id, res.score!, res.percentage!, res.grade!);
                onClose();
            } else {
                toast.error(res.error || "Failed to grade submission.");
            }
        } catch {
            toast.error("An error occurred while saving the grade.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleRejectConfirm = async () => {
        if (!rejectionReasonInput.trim()) {
            toast.error("Please enter a clear reason for rejecting the submission.");
            return;
        }

        setIsRejecting(true);
        try {
            const res = await rejectPracticalSubmission({
                submissionId: submission.id,
                reason: rejectionReasonInput.trim(),
            });

            if (res.success) {
                toast.success("Practical submission rejected. Assessment has been reset for student retake!");
                if (onRejected) {
                    onRejected(submission.id, res.reason!, res.rejectedBy!);
                }
                setShowRejectDialog(false);
                onClose();
            } else {
                toast.error(res.error || "Failed to reject submission.");
            }
        } catch {
            toast.error("An error occurred while rejecting the submission.");
        } finally {
            setIsRejecting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200 relative">
                {/* Modal Header */}
                <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-4 bg-slate-50/50">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-slate-900 text-white">
                                {exam.assessmentType || "CBT"}
                            </span>
                            {effectiveIsCbt ? (
                                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-emerald-700 bg-emerald-50 border-emerald-200 flex items-center gap-1">
                                    <CheckCircle className="h-3 w-3" /> Auto-Graded
                                </span>
                            ) : (
                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${isRejected
                                    ? "text-rose-700 bg-rose-50 border-rose-300 animate-pulse"
                                    : isGraded
                                        ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                        : "text-amber-700 bg-amber-50 border-amber-200 animate-pulse"
                                    }`}>
                                    {isRejected
                                        ? "Rejected · Retake Pending"
                                        : isGraded
                                            ? "Graded Submission"
                                            : isCbe
                                                ? "Practical Ungraded · Awaiting Review"
                                                : "Ungraded Submission"}
                                </span>
                            )}
                        </div>
                        <h2 className="text-lg font-black text-slate-900 uppercase tracking-tight">
                            {submission.student.lastName}, {submission.student.firstName}
                        </h2>
                        <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">
                            Adm: {submission.student.admissionNumber || "—"} · Arm: {submission.student.classArm?.name || "—"} · Exam: {exam.title}
                            {effectiveIsCbt && ` · Score: ${subScore.toFixed(1)}/${exam.totalScore} (${subPercentage.toFixed(1)}%)`}
                        </p>
                    </div>

                    <button
                        onClick={onClose}
                        className="h-8 w-8 rounded-full bg-white border border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Modal Body: Scrollable Question & Student Work */}
                <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-6">
                    {/* Previous / Active Rejection Notice (Practical Only) */}
                    {hasManualGrading && submission.rejectionReason && (
                        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-xs text-rose-900 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                                <span className="font-black uppercase tracking-wider text-[11px] text-rose-800 flex items-center gap-1.5">
                                    <AlertTriangle className="h-3.5 w-3.5 text-rose-600" /> Practical Submission Feedback & Rejection Details
                                </span>
                                {submission.rejectedAt && (
                                    <span className="text-[10px] font-bold text-rose-500">
                                        {new Date(submission.rejectedAt).toLocaleString("en-GB")}
                                    </span>
                                )}
                            </div>
                            <p className="text-rose-800 font-medium leading-relaxed bg-white/80 p-2.5 rounded-xl border border-rose-100 mt-1">
                                <span className="font-black block uppercase text-[10px] text-rose-700">Reason Provided:</span>
                                "{submission.rejectionReason}"
                            </p>
                            <p className="text-[10px] text-rose-600 font-semibold pt-0.5">
                                Rejection recorded by: {submission.rejectedBy || "Examiner"} · Student assessment has been reset for retake.
                            </p>
                        </div>
                    )}

                    {effectiveIsCbt ? (
                        <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 text-xs text-emerald-900">
                            <p className="font-bold uppercase tracking-wider text-[11px] text-emerald-800 flex items-center gap-1.5 mb-1">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Objective CBT Assessment (Auto-Graded)
                            </p>
                            <p className="text-emerald-700/90 leading-relaxed">
                                All multiple-choice questions are automatically evaluated and scored upon submission. Review student selections and answers below.
                            </p>
                        </div>
                    ) : isCbe ? (
                        <div className="bg-indigo-50/70 border border-indigo-200 rounded-2xl p-5 space-y-3">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                <span className="font-black uppercase tracking-wider text-xs text-indigo-950 flex items-center gap-2">
                                    <Layers className="h-4 w-4 text-indigo-600" /> Combined Examination (CBE Dual-Engine Scoring)
                                </span>
                                <span className="text-xs font-bold text-indigo-700 bg-white px-2.5 py-1 rounded-md border border-indigo-200">
                                    Part 1 MCQ + Part 2 Practical
                                </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="bg-white rounded-xl border border-indigo-100 p-3.5 shadow-xs">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Part 1: Objective CBT</span>
                                        <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">Auto-Graded</span>
                                    </div>
                                    <div className="text-lg font-black text-slate-900">
                                        {autoObjScore.toFixed(1)} <span className="text-xs text-slate-500 font-bold">/ {autoObjTotal.toFixed(1)} pts</span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-0.5 font-medium">Scored from {objectiveAnswers.length} objective questions</p>
                                </div>
                                <div className="bg-white/95 rounded-xl border border-purple-200 p-3 shadow-2xs">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-[10px] font-black uppercase text-purple-600">Part 2: Practical CBP</span>
                                        <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded font-bold ${isGraded ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800 animate-pulse"
                                            }`}>
                                            {isGraded ? "Evaluated" : "Manual Grading"}
                                        </span>
                                    </div>
                                    <div className="text-base font-black text-purple-700">
                                        {practicalScoreInput !== "" ? (parseFloat(practicalScoreInput) || 0).toFixed(1) : "—"} <span className="text-xs text-slate-400 font-bold">/ {practicalObtainable.toFixed(1)} pts</span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-0.5 font-medium">{practicalAnswers.length} practical tasks to evaluate below</p>
                                </div>
                                <div className="bg-white/95 rounded-xl border border-indigo-200 p-3 shadow-2xs">
                                    <div className="flex items-center justify-between mb-1">
                                        <span className="text-[10px] font-black uppercase text-slate-400">Total Combined Score</span>
                                        <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 font-bold">
                                            {computedPercentage.toFixed(1)}% ({computedGrade})
                                        </span>
                                    </div>
                                    <div className="text-base font-black text-slate-900">
                                        {finalCombinedScore.toFixed(1)} <span className="text-xs text-slate-400 font-bold">/ {exam.totalScore} pts</span>
                                    </div>
                                    <p className="text-[10px] text-slate-500 mt-0.5 font-medium">
                                        Obj ({autoObjScore.toFixed(1)}) + Pract ({(parseFloat(practicalScoreInput) || 0).toFixed(1)})
                                    </p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="bg-blue-50/70 border border-blue-200/80 rounded-2xl p-4 text-xs text-blue-900">
                            <p className="font-bold uppercase tracking-wider text-[11px] text-blue-800 flex items-center gap-1.5 mb-1">
                                <Eye className="h-3.5 w-3.5" /> Read-Only Student Work Inspection
                            </p>
                            <p className="text-blue-700/90 leading-relaxed">
                                Review the student's work in each format used (Word processor, Spreadsheet, Presentation slides, or Attached file).
                                Award a score below based on the task accuracy and practical performance, or reject the submission with feedback to reset the attempt for retake.
                            </p>
                        </div>
                    )}

                    {isLoadingScript ? (
                        <div className="p-12 flex flex-col items-center justify-center gap-3 bg-slate-50 rounded-2xl border border-slate-200">
                            <Loader2 className="h-7 w-7 animate-spin text-primary" />
                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                Loading candidate practical script &amp; attachments...
                            </p>
                        </div>
                    ) : submission.answers && submission.answers.length > 0 ? (
                        <div className="space-y-6">
                            {submission.answers.map((ans, idx) => {
                                const isPractical = isPracticalAnswerItem(ans);
                                return (
                                    <div key={ans.id || idx} className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
                                        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                                            <div className="flex items-center gap-2">
                                                <span className={`h-6 w-6 rounded-md flex items-center justify-center font-black text-xs ${isPractical || isCbp ? "bg-purple-100 text-purple-800" : "bg-primary/10 text-primary"
                                                    }`}>
                                                    {idx + 1}
                                                </span>
                                                <span className="text-xs font-black uppercase text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md">
                                                    {isPractical || isCbp ? `Task ${idx + 1}` : `Question ${idx + 1}`}
                                                </span>
                                                <span className="text-xs font-bold text-slate-500">
                                                    {ans.question?.questionType || (isPractical || isCbp ? "PRACTICAL" : "MCQ")}
                                                </span>
                                            </div>
                                            <span className="text-[11px] font-bold text-slate-500 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
                                                {ans.question?.scoreValue ?? "—"} pts
                                            </span>
                                        </div>

                                        {isPractical ? (
                                            <PracticalSubmissionViewer
                                                openAnswer={ans.openAnswer}
                                                fileUploadUrl={ans.fileUploadUrl}
                                                fileUploadName={ans.fileUploadName}
                                                questionBody={ans.question?.body}
                                                scoreValue={ans.question?.scoreValue}
                                                filePrompt={ans.question?.filePrompt}
                                            />
                                        ) : (
                                            <div className="space-y-2 text-xs">
                                                <RichContent html={ans.question?.body || ""} className="font-bold text-slate-800" />
                                                <div className={`p-3 rounded-xl border flex items-center justify-between ${ans.isCorrect ? "bg-emerald-50/40 border-emerald-200" : "bg-rose-50/40 border-rose-200"
                                                    }`}>
                                                    <div>
                                                        <span className="text-slate-400 font-bold block text-[10px] uppercase">Selected Option:</span>
                                                        <div className="font-semibold text-slate-700 flex items-center gap-1.5 mt-0.5">
                                                            {ans.selectedOption ? (
                                                                <>
                                                                    <span>({ans.selectedOption.label})</span>
                                                                    <RichContent html={ans.selectedOption.body} className="inline-block" />
                                                                </>
                                                            ) : "Unanswered"}
                                                        </div>
                                                    </div>
                                                    <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-md border ${ans.isCorrect
                                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                                        : "bg-rose-50 text-rose-600 border border-rose-200"
                                                        }`}>
                                                        {ans.isCorrect ? "Correct" : "Incorrect"}
                                                    </span>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="p-12 text-center text-slate-400 text-xs italic bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                            {isRejected
                                ? "Answers cleared. Assessment has been reset for the student to retake."
                                : "No answer records attached to this submission."}
                        </div>
                    )}
                </div>

                {/* Modal Footer */}
                {effectiveIsCbt ? (
                    <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-4 flex-wrap">
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5">Final CBT Score</span>
                                <span className="text-base font-black text-slate-900">{subScore.toFixed(1)} <span className="text-xs text-slate-400 font-bold">/ {exam.totalScore} pts</span></span>
                            </div>
                            <div className="border-l border-slate-200 pl-4">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5">Percentage</span>
                                <span className="text-base font-black text-slate-900">{subPercentage.toFixed(1)}%</span>
                            </div>
                            <div className="border-l border-slate-200 pl-4">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5">Outcome</span>
                                <span className={`text-xs font-black uppercase px-2.5 py-0.5 rounded-lg border ${passed ? "text-emerald-700 bg-emerald-50 border-emerald-200" : "text-rose-600 bg-rose-50 border-rose-200"}`}>
                                    {passed ? "PASSED" : "FAILED"} {subGrade ? `(${subGrade})` : ""}
                                </span>
                            </div>
                        </div>
                        <Button
                            variant="outline"
                            onClick={onClose}
                            className="h-10 text-xs font-bold uppercase rounded-xl px-6 bg-white hover:bg-slate-100"
                        >
                            Close
                        </Button>
                    </div>
                ) : isCbe ? (
                    <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-4 flex-wrap">
                            {!overrideTotal ? (
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-wider text-purple-700 block mb-1">
                                        Award Part 2 Practical Score (Max {practicalObtainable} pts)
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min="0"
                                            max={practicalObtainable}
                                            step="0.5"
                                            value={practicalScoreInput}
                                            onChange={e => setPracticalScoreInput(e.target.value)}
                                            placeholder="Practical Score"
                                            className="h-10 w-32 px-3 border border-purple-300 rounded-xl text-base font-black focus:outline-hidden focus:ring-2 focus:ring-purple-500 bg-white"
                                        />
                                        <span className="text-xs font-bold text-slate-400">/ {practicalObtainable} pts</span>
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-500 block mb-1">
                                        Override Total Combined Score (Max {exam.totalScore} pts)
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="number"
                                            min="0"
                                            max={exam.totalScore}
                                            step="0.5"
                                            value={scoreInput}
                                            onChange={e => setScoreInput(e.target.value)}
                                            placeholder="Total Score"
                                            className="h-10 w-32 px-3 border border-slate-300 rounded-xl text-base font-black focus:outline-hidden focus:ring-2 focus:ring-primary bg-white"
                                        />
                                        <span className="text-xs font-bold text-slate-400">/ {exam.totalScore} pts</span>
                                    </div>
                                </div>
                            )}

                            <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
                                <div>
                                    <span className="text-[10px] font-black uppercase text-slate-400 block">Calculation</span>
                                    <span className="text-xs font-bold text-slate-700">
                                        Obj ({autoObjScore.toFixed(1)}) + Pract ({(parseFloat(practicalScoreInput) || 0).toFixed(1)}) = <span className="font-black text-slate-900">{finalCombinedScore.toFixed(1)}</span>
                                    </span>
                                </div>
                                <div className="text-center ml-2">
                                    <span className="text-[10px] font-black uppercase text-slate-400 block">Grade</span>
                                    <span className="text-base font-black text-primary px-2 py-0.5 rounded-lg bg-primary/10 border border-primary/20">
                                        {computedGrade} ({computedPercentage.toFixed(1)}%)
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setOverrideTotal(!overrideTotal)}
                                    className="text-[10px] text-slate-400 hover:text-slate-600 underline font-semibold ml-1"
                                >
                                    {overrideTotal ? "Use Practical Input" : "Override Total"}
                                </button>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Reject for Retake Button */}
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowRejectDialog(true)}
                                disabled={isSaving || isRejecting}
                                className="h-10 text-xs font-black uppercase tracking-wider px-3.5 rounded-xl border-rose-300 text-rose-700 hover:bg-rose-50 hover:text-rose-800 transition-all flex items-center gap-1.5"
                            >
                                <AlertTriangle className="h-4 w-4 text-rose-600" />
                                Reject Practical
                            </Button>
                            <Button
                                variant="outline"
                                onClick={onClose}
                                disabled={isSaving || isRejecting}
                                className="h-10 text-xs font-bold uppercase rounded-xl"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleSaveGrade}
                                disabled={isSaving || isRejecting}
                                className="h-10 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black uppercase tracking-wider px-5 rounded-xl shadow-md transition-all flex items-center gap-1.5"
                            >
                                <CheckCircle className="h-3.5 w-3.5" />
                                {isSaving ? "Saving Grade..." : "Save Grade & Publish"}
                            </Button>
                        </div>
                    </div>
                ) : (
                    <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-4 flex-wrap">
                        <div className="flex items-center gap-4 flex-wrap">
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                    Awarded Score (Max {exam.totalScore} pts)
                                </label>
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        min="0"
                                        max={exam.totalScore}
                                        step="0.5"
                                        value={scoreInput}
                                        onChange={e => setScoreInput(e.target.value)}
                                        placeholder="Score"
                                        className="h-10 w-28 px-3 border border-slate-300 rounded-xl text-base font-black focus:outline-hidden focus:ring-2 focus:ring-primary bg-white"
                                    />
                                    <span className="text-xs font-bold text-slate-400">/ {exam.totalScore}</span>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 border-l border-slate-200 pl-4">
                                <div className="text-center">
                                    <span className="text-[10px] font-black uppercase text-slate-400 block">Percentage</span>
                                    <span className="text-base font-black text-slate-900">
                                        {isNaN(computedPercentage) ? "0.0" : computedPercentage.toFixed(1)}%
                                    </span>
                                </div>
                                <div className="text-center ml-2">
                                    <span className="text-[10px] font-black uppercase text-slate-400 block">Grade</span>
                                    <span className="text-base font-black text-primary px-2.5 py-0.5 rounded-lg bg-primary/10 border border-primary/20">
                                        {computedGrade}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            {/* Reject for Retake Button */}
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setShowRejectDialog(true)}
                                disabled={isSaving || isRejecting}
                                className="h-10 text-xs font-black uppercase tracking-wider px-3.5 rounded-xl border-rose-300 text-rose-700 hover:bg-rose-50 hover:text-rose-800 transition-all flex items-center gap-1.5"
                            >
                                <AlertTriangle className="h-4 w-4 text-rose-600" />
                                Reject for Retake
                            </Button>
                            <Button
                                variant="outline"
                                onClick={onClose}
                                disabled={isSaving || isRejecting}
                                className="h-10 text-xs font-bold uppercase rounded-xl"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleSaveGrade}
                                disabled={isSaving || isRejecting}
                                className="h-10 bg-slate-900 hover:bg-primary text-white text-xs font-black uppercase tracking-wider px-5 rounded-xl shadow-md transition-all"
                            >
                                {isSaving ? "Saving Grade..." : "Save Grade & Publish"}
                            </Button>
                        </div>
                    </div>
                )}

                {/* Rejection Prompt & Reason Input Overlay Dialog */}
                {showRejectDialog && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150">
                        <div className="bg-white rounded-3xl border border-rose-200 shadow-2xl w-full max-w-lg p-5 sm:p-6 space-y-4 animate-in zoom-in-95 duration-150">
                            <div className="flex items-start gap-3">
                                <div className="h-10 w-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                                    <AlertTriangle className="h-5 w-5" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <h3 className="text-base font-black text-slate-900 uppercase tracking-tight">
                                        Reject Practical for Retake
                                    </h3>
                                    <p className="text-xs text-slate-500 font-medium mt-0.5">
                                        This resets {submission.student.firstName}'s assessment, clears current answers, and notifies the student to retake with your feedback.
                                    </p>
                                </div>
                            </div>

                            {/* Preset chips */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                                    Quick Feedback Presets
                                </label>
                                <div className="flex flex-wrap gap-1.5">
                                    {[
                                        "Incomplete practical submission",
                                        "Wrong document / empty file attached",
                                        "Practical instructions were not followed",
                                        "Corrupted file or unreadable work",
                                        "Plagiarism / unoriginal work detected",
                                    ].map((preset) => (
                                        <button
                                            key={preset}
                                            type="button"
                                            onClick={() => setRejectionReasonInput(preset)}
                                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 border border-slate-200 transition-colors"
                                        >
                                            {preset}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Reason Textarea */}
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black uppercase tracking-wider text-slate-600 block">
                                    Rejection Reason & Student Instructions <span className="text-rose-600">*</span>
                                </label>
                                <textarea
                                    rows={4}
                                    value={rejectionReasonInput}
                                    onChange={(e) => setRejectionReasonInput(e.target.value)}
                                    placeholder="Detail specifically what was rejected and what corrections the student needs to make for the retake..."
                                    className="w-full text-xs font-medium p-3 rounded-xl border border-slate-200 focus:border-rose-400 focus:ring-2 focus:ring-rose-200 focus:outline-hidden"
                                />
                                <p className="text-[10px] text-slate-400">
                                    The student will receive this exact feedback inside their Assignment Hub.
                                </p>
                            </div>

                            {/* Dialog Actions */}
                            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => {
                                        setShowRejectDialog(false);
                                        setRejectionReasonInput("");
                                    }}
                                    disabled={isRejecting}
                                    className="h-9 text-xs font-bold uppercase rounded-xl"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="button"
                                    onClick={handleRejectConfirm}
                                    disabled={isRejecting || !rejectionReasonInput.trim()}
                                    className="h-9 bg-rose-600 hover:bg-rose-700 text-white text-xs font-black uppercase tracking-wider px-4 rounded-xl shadow-md transition-all flex items-center gap-1.5"
                                >
                                    {isRejecting ? "Resetting Attempt..." : "Confirm Rejection & Reset"}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

