"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    Building2,
    Lock,
    FileQuestion,
    BarChart3,
    Clock,
    CheckCircle2,
    XCircle,
    Award,
    Users,
    Shuffle,
    Paperclip,
    Search,
    Download,
    Eye,
    X,
    ExternalLink,
    AlertTriangle,
    TrendingUp,
    Layers,
    Loader2,
} from "lucide-react";
import { getSubmissionScriptDetail } from "@/app/actions/cbt";
import { isPracticalAnswerItem } from "@/lib/cbt-category";
import { RichContent } from "@/components/editor/rich-content";
import { PracticalSubmissionViewer } from "@/components/cbt/practical-submission-viewer";
import { ExamPdfExportModal, type ExamPaperSchoolInfo } from "@/components/cbt/exam-pdf-export-modal";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FileText } from "lucide-react";

interface OptionItem {
    id: string;
    label: string;
    body: string;
    imageUrl: string | null;
    isCorrect: boolean;
    selectedCount: number;
    selectedPct: number;
}

interface QuestionItem {
    id: string;
    number: number;
    orderIndex: number;
    body: string;
    imageUrl: string | null;
    questionType: string;
    scoreValue: number;
    filePrompt: string | null;
    attemptsCount: number;
    correctCount: number;
    incorrectCount: number;
    unansweredCount: number;
    facilityRate: number | null;
    difficulty: string;
    options: OptionItem[];
}

interface SubmissionAnswer {
    id: string;
    questionId: string;
    orderIndex: number;
    questionBody: string;
    questionType: string;
    scoreValue: number;
    filePrompt: string | null;
    selectedOptionId: string | null;
    selectedOptionLabel: string | null;
    selectedOptionBody: string | null;
    isCorrect: boolean | null;
    openAnswer: string | null;
    fileUploadUrl: string | null;
    fileUploadName: string | null;
    hasOpenAnswer?: boolean;
    hasFileUpload?: boolean;
}

interface SubmissionItem {
    id: string;
    student: {
        id: string;
        admissionNumber: string;
        firstName: string;
        lastName: string;
        gender: string;
        armName: string;
    };
    score: number | null;
    percentage: number | null;
    grade: string;
    status: string;
    submissionMethod: string;
    rejectionReason: string | null;
    startedAt: string | null;
    submittedAt: string | null;
    answers: SubmissionAnswer[];
}

interface Props {
    exam: {
        id: string;
        title: string;
        status: string;
        category: string;
        assessmentType: string;
        allowFileUpload: boolean;
        shuffleItems: boolean;
        instructions: string | null;
        totalScore: number;
        passMark: number;
        duration: number;
        startAt: string | null;
        endAt: string | null;
        createdAt: string;
        campusId: string;
        campusName: string;
        school?: ExamPaperSchoolInfo | null;
        subjectName: string;
        className: string;
        targetArmsLabel: string;
        creatorName: string;
        creatorEmail: string;
        creatorRole: string;
    };
    questions: QuestionItem[];
    submissions: SubmissionItem[];
    stats: {
        totalSubmissions: number;
        gradedCount: number;
        ungradedCount: number;
        meanScore: number;
        meanPercentage: number;
        medianPercentage: number;
        stdDevPercentage: number;
        highestScore: number;
        highestPercentage: number;
        lowestScore: number;
        lowestPercentage: number;
        passMark: number;
        passCount: number;
        failCount: number;
        passRate: number;
        normalCount: number;
        timeoutCount: number;
        appExitCount: number;
        rejectedCount: number;
        gradeBands: {
            band: string;
            remark: string;
            count: number;
            share: number;
            color: string;
        }[];
        armBreakdown: {
            armName: string;
            count: number;
            meanPercentage: number;
            passRate: number;
            highestPercentage: number;
            lowestPercentage: number;
        }[];
    };
    initialTab: "questions" | "analytics";
}

export function ExamInspectorClient({
    exam,
    questions,
    submissions,
    stats,
    initialTab,
}: Props) {
    const [activeTab, setActiveTab] = useState<"questions" | "analytics">(initialTab);
    const [studentSearch, setStudentSearch] = useState("");
    const [selectedArm, setSelectedArm] = useState("ALL");
    const [inspectingSubmission, setInspectingSubmission] = useState<SubmissionItem | null>(null);
    const [loadingScript, setLoadingScript] = useState(false);
    const [loadedScriptsCache, setLoadedScriptsCache] = useState<Record<string, SubmissionAnswer[]>>({});
    const [showPdfExportModal, setShowPdfExportModal] = useState(false);

    useEffect(() => {
        if (!inspectingSubmission) return;
        const subId = inspectingSubmission.id;
        if (loadedScriptsCache[subId]) return;
        const needsFetch = inspectingSubmission.answers.some((a) => isPracticalAnswerItem(a));
        if (!needsFetch) return;

        let cancelled = false;
        setLoadingScript(true);
        getSubmissionScriptDetail(subId)
            .then((res) => {
                if (!cancelled && res.success && res.answers) {
                    const mapped: SubmissionAnswer[] = res.answers.map((a: any) => ({
                        id: a.id,
                        questionId: a.questionId,
                        orderIndex: a.question?.orderIndex ?? 0,
                        questionBody: a.question?.body || "",
                        questionType: a.question?.questionType || "MCQ",
                        scoreValue: a.question?.scoreValue ?? 0,
                        filePrompt: a.question?.filePrompt || null,
                        selectedOptionId: a.selectedOptionId || null,
                        selectedOptionLabel: a.selectedOption?.label || null,
                        selectedOptionBody: a.selectedOption?.body || null,
                        isCorrect: a.isCorrect,
                        openAnswer: a.openAnswer || null,
                        fileUploadUrl: a.fileUploadUrl || null,
                        fileUploadName: a.fileUploadName || null,
                        hasOpenAnswer: a.hasOpenAnswer,
                        hasFileUpload: a.hasFileUpload,
                    }));
                    setLoadedScriptsCache((prev) => ({ ...prev, [subId]: mapped }));
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingScript(false);
            });

        return () => {
            cancelled = true;
        };
    }, [inspectingSubmission, loadedScriptsCache]);

    const uniqueArms = useMemo(() => {
        const set = new Set<string>();
        submissions.forEach((s) => set.add(s.student.armName || "General"));
        return Array.from(set).sort();
    }, [submissions]);

    const filteredSubmissions = useMemo(() => {
        return submissions.filter((s) => {
            if (selectedArm !== "ALL" && s.student.armName !== selectedArm) return false;
            if (studentSearch.trim()) {
                const q = studentSearch.toLowerCase();
                const fullName = `${s.student.lastName} ${s.student.firstName} ${s.student.admissionNumber}`.toLowerCase();
                if (!fullName.includes(q)) return false;
            }
            return true;
        });
    }, [submissions, selectedArm, studentSearch]);

    const exportResultsCsv = () => {
        const headers = [
            "Rank",
            "Student Name",
            "Admission Number",
            "Arm",
            "Score",
            "Total Score",
            "Percentage (%)",
            "Grade",
            "Result",
            "Status",
            "Submission Method",
            "Submitted At",
        ];
        const rows = filteredSubmissions.map((s, idx) => [
            String(idx + 1),
            `${s.student.lastName}, ${s.student.firstName}`,
            s.student.admissionNumber,
            s.student.armName,
            s.score !== null ? String(s.score) : "Pending",
            String(exam.totalScore),
            s.percentage !== null ? `${s.percentage}%` : "Pending",
            s.grade,
            s.percentage !== null
                ? s.percentage >= exam.passMark
                    ? "PASS"
                    : "FAIL"
                : "PENDING",
            s.status,
            s.submissionMethod,
            s.submittedAt ? new Date(s.submittedAt).toLocaleString() : "—",
        ]);
        const csvContent = [headers, ...rows]
            .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
            .join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${exam.campusName}_${exam.title}_Results_ReadOnly.csv`.replace(/\s+/g, "_");
        link.click();
        URL.revokeObjectURL(url);
    };

    const barColorClass = (color: string) => {
        switch (color) {
            case "emerald":
                return "bg-emerald-500";
            case "blue":
                return "bg-blue-500";
            case "indigo":
                return "bg-indigo-500";
            case "amber":
                return "bg-amber-500";
            case "orange":
                return "bg-orange-500";
            default:
                return "bg-rose-500";
        }
    };

    const difficultyBadge = (diff: string) => {
        if (diff === "Easy") return "bg-emerald-50 text-emerald-700 border-emerald-200";
        if (diff === "Moderate") return "bg-blue-50 text-blue-700 border-blue-200";
        if (diff === "Challenging") return "bg-rose-50 text-rose-700 border-rose-200";
        return "bg-purple-50 text-purple-700 border-purple-200";
    };

    return (
        <div className="space-y-6 animate-in fade-in duration-500 pb-14">
            {/* Back Link */}
            <div className="flex items-center justify-between">
                <Link
                    href="/director/exams"
                    className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-600 hover:text-indigo-600 transition-colors"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to Cross-Campus Exams Hub
                </Link>
                <div className="flex items-center gap-2 flex-wrap">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={questions.length === 0}
                        onClick={() => setShowPdfExportModal(true)}
                        className="h-8 px-3 rounded-full border-indigo-200 bg-indigo-50/70 hover:bg-indigo-100 text-indigo-700 text-[11px] font-black uppercase tracking-wider"
                    >
                        <FileText className="h-3.5 w-3.5 mr-1.5" /> Export Exam PDF
                    </Button>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-black uppercase tracking-wider">
                        <Lock className="h-3 w-3" /> Read-Only Director Audit
                    </span>
                </div>
            </div>

            {/* Exam Metadata Banner */}
            <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-black">
                                <Building2 className="h-3.5 w-3.5" /> {exam.campusName}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-black">
                                {exam.category}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-black">
                                {exam.status}
                            </span>
                            {exam.shuffleItems && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-[11px] font-bold">
                                    <Shuffle className="h-3 w-3" /> Shuffled Questions
                                </span>
                            )}
                            {exam.allowFileUpload && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 text-[11px] font-bold">
                                    <Paperclip className="h-3 w-3" /> File Uploads Enabled
                                </span>
                            )}
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                            {exam.title}
                        </h1>
                        <p className="text-sm font-semibold text-slate-500 mt-1">
                            <span className="text-slate-800 font-bold">{exam.subjectName}</span> • {exam.className} ({exam.targetArmsLabel}) • Authored by{" "}
                            <span className="text-slate-800 font-bold">{exam.creatorName}</span> ({exam.creatorEmail})
                        </p>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
                        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-2.5 text-center">
                            <p className="text-[10px] font-bold uppercase text-slate-400">Questions</p>
                            <p className="text-lg font-black text-slate-900">{questions.length}</p>
                        </div>
                        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-2.5 text-center">
                            <p className="text-[10px] font-bold uppercase text-slate-400">Total Score</p>
                            <p className="text-lg font-black text-slate-900">{exam.totalScore}</p>
                        </div>
                        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-2.5 text-center">
                            <p className="text-[10px] font-bold uppercase text-slate-400">Duration</p>
                            <p className="text-lg font-black text-slate-900">{exam.duration}m</p>
                        </div>
                        <div className="bg-slate-50 border border-slate-200/80 rounded-2xl px-4 py-2.5 text-center">
                            <p className="text-[10px] font-bold uppercase text-slate-400">Pass Mark</p>
                            <p className="text-lg font-black text-emerald-700">{exam.passMark}%</p>
                        </div>
                    </div>
                </div>

                {/* Window & Instructions */}
                <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                    <span>
                        <strong className="text-slate-700">Created:</strong>{" "}
                        {new Date(exam.createdAt).toLocaleString()}
                    </span>
                    {exam.startAt && (
                        <span>
                            <strong className="text-slate-700">Starts:</strong>{" "}
                            {new Date(exam.startAt).toLocaleString()}
                        </span>
                    )}
                    {exam.endAt && (
                        <span>
                            <strong className="text-slate-700">Ends:</strong>{" "}
                            {new Date(exam.endAt).toLocaleString()}
                        </span>
                    )}
                    <span>
                        <strong className="text-slate-700">Assessment Type:</strong>{" "}
                        {exam.assessmentType}
                    </span>
                </div>

                {exam.instructions && (
                    <div className="mt-4 bg-indigo-50/50 border border-indigo-100 rounded-2xl p-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-indigo-700 mb-1.5">
                            Candidate Instructions
                        </p>
                        <RichContent html={exam.instructions} className="text-xs text-slate-700" />
                    </div>
                )}
            </div>

            {/* Tab Switcher */}
            <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 w-fit shadow-sm">
                <button
                    type="button"
                    onClick={() => setActiveTab("questions")}
                    className={cn(
                        "inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all",
                        activeTab === "questions"
                            ? "bg-slate-900 text-white shadow-sm"
                            : "text-slate-600 hover:bg-slate-100"
                    )}
                >
                    <FileQuestion className="h-4 w-4" />
                    Question Paper &amp; Answer Key ({questions.length})
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab("analytics")}
                    className={cn(
                        "inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-black transition-all",
                        activeTab === "analytics"
                            ? "bg-indigo-600 text-white shadow-sm"
                            : "text-slate-600 hover:bg-slate-100"
                    )}
                >
                    <BarChart3 className="h-4 w-4" />
                    Results Analytics &amp; Statistical Breakdown ({stats.totalSubmissions})
                </button>
            </div>

            {/* TAB 1: QUESTION PAPER & ANSWER KEY */}
            {activeTab === "questions" && (
                <div className="space-y-4">
                    {questions.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-slate-200 p-14 text-center">
                            <FileQuestion className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                            <p className="font-bold text-slate-700">No questions have been added to this examination yet.</p>
                        </div>
                    ) : (
                        questions.map((q) => (
                            <div
                                key={q.id}
                                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                                    <div className="flex items-center gap-2">
                                        <span className="h-7 px-3 rounded-lg bg-slate-900 text-white text-xs font-black inline-flex items-center">
                                            Question {q.number}
                                        </span>
                                        <span
                                            className={cn(
                                                "px-2.5 py-1 rounded-lg text-[10px] font-black uppercase border",
                                                q.questionType === "PRACTICAL"
                                                    ? "bg-purple-50 text-purple-700 border-purple-200"
                                                    : "bg-sky-50 text-sky-700 border-sky-200"
                                            )}
                                        >
                                            {q.questionType === "PRACTICAL" ? "Practical / Theory" : "Multiple Choice (MCQ)"}
                                        </span>
                                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold">
                                            {q.scoreValue} Mark{q.scoreValue !== 1 ? "s" : ""}
                                        </span>
                                    </div>

                                    {stats.totalSubmissions > 0 && (
                                        <div className="flex items-center gap-2">
                                            {q.facilityRate !== null && (
                                                <span className="text-xs font-bold text-slate-600">
                                                    Facility Index: <strong className="text-indigo-700">{q.facilityRate}%</strong> ({q.correctCount}/{stats.totalSubmissions} correct)
                                                </span>
                                            )}
                                            <span
                                                className={cn(
                                                    "px-2.5 py-0.5 rounded-full text-[10px] font-black border",
                                                    difficultyBadge(q.difficulty)
                                                )}
                                            >
                                                {q.difficulty}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Question Stem */}
                                <div className="text-slate-900 text-sm leading-relaxed">
                                    <RichContent html={q.body} />
                                </div>

                                {q.imageUrl && (
                                    <div className="mt-2">
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img
                                            src={q.imageUrl}
                                            alt={`Question ${q.number} diagram`}
                                            className="max-h-72 rounded-xl border border-slate-200 object-contain"
                                        />
                                    </div>
                                )}

                                {q.filePrompt && (
                                    <div className="bg-purple-50/70 border border-purple-200 rounded-xl p-3 text-xs text-purple-900">
                                        <strong className="font-black uppercase tracking-wider block text-[10px] mb-1">
                                            Submission Deliverable / File Prompt:
                                        </strong>
                                        {q.filePrompt}
                                    </div>
                                )}

                                {/* Options Grid for MCQ */}
                                {q.options.length > 0 && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                                        {q.options.map((opt) => (
                                            <div
                                                key={opt.id}
                                                className={cn(
                                                    "rounded-xl border p-3.5 flex items-start justify-between gap-3",
                                                    opt.isCorrect
                                                        ? "bg-emerald-50/70 border-emerald-300 ring-1 ring-emerald-300/60"
                                                        : "bg-slate-50/60 border-slate-200"
                                                )}
                                            >
                                                <div className="flex items-start gap-2.5 min-w-0">
                                                    <span
                                                        className={cn(
                                                            "h-6 w-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0",
                                                            opt.isCorrect
                                                                ? "bg-emerald-600 text-white"
                                                                : "bg-white border border-slate-300 text-slate-700"
                                                        )}
                                                    >
                                                        {opt.label}
                                                    </span>
                                                    <div className="min-w-0 text-xs text-slate-800">
                                                        <RichContent html={opt.body} />
                                                        {opt.imageUrl && (
                                                            /* eslint-disable-next-line @next/next/no-img-element */
                                                            <img
                                                                src={opt.imageUrl}
                                                                alt={`Option ${opt.label}`}
                                                                className="mt-2 max-h-36 rounded-lg border border-slate-200"
                                                            />
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="flex flex-col items-end shrink-0 gap-1">
                                                    {opt.isCorrect && (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black">
                                                            <CheckCircle2 className="h-3 w-3" /> Answer Key
                                                        </span>
                                                    )}
                                                    {stats.totalSubmissions > 0 && (
                                                        <span className="text-[10px] font-bold text-slate-500">
                                                            {opt.selectedCount} picked ({opt.selectedPct}%)
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            )}

            {/* TAB 2: RESULTS ANALYTICS & STATISTICAL BREAKDOWN */}
            {activeTab === "analytics" && (
                <div className="space-y-6">
                    {/* Descriptive Statistics Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Scripts Submitted</p>
                            <p className="text-2xl font-black text-slate-900 mt-1">{stats.totalSubmissions}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {stats.gradedCount} graded • {stats.ungradedCount} pending
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600">Mean Score</p>
                            <p className="text-2xl font-black text-indigo-700 mt-1">{stats.meanPercentage}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {stats.meanScore} / {exam.totalScore} marks
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">Median &amp; Std Dev</p>
                            <p className="text-2xl font-black text-slate-900 mt-1">{stats.medianPercentage}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                σ = ±{stats.stdDevPercentage}% spread
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Pass Rate</p>
                            <p className="text-2xl font-black text-emerald-600 mt-1">{stats.passRate}%</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                {stats.passCount} Pass / {stats.failCount} Fail (≥{stats.passMark}%)
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-amber-600">Score Range</p>
                            <p className="text-xl font-black text-slate-900 mt-1">
                                {stats.lowestPercentage}% – {stats.highestPercentage}%
                            </p>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                                Raw: {stats.lowestScore} to {stats.highestScore}
                            </p>
                        </div>
                        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                            <p className="text-[10px] font-black uppercase tracking-widest text-purple-600">Submission Mode</p>
                            <p className="text-xs font-bold text-slate-800 mt-1.5">
                                Normal: {stats.normalCount} • Timeout: {stats.timeoutCount}
                            </p>
                            <p className="text-[11px] text-slate-500 mt-1">
                                App Exit: {stats.appExitCount} • Rejected: {stats.rejectedCount}
                            </p>
                        </div>
                    </div>

                    {/* Grade Distribution + Per-Arm Comparison */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Grade Bands */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-4">
                                <TrendingUp className="h-4 w-4 text-indigo-600" /> Grade Distribution Breakdown
                            </h3>
                            <div className="space-y-3.5">
                                {stats.gradeBands.map((b) => (
                                    <div key={b.band}>
                                        <div className="flex items-center justify-between text-xs mb-1">
                                            <span className="font-bold text-slate-800">
                                                {b.band} <span className="text-slate-400 font-medium">({b.remark})</span>
                                            </span>
                                            <span className="font-black text-slate-900">
                                                {b.count} student{b.count !== 1 ? "s" : ""} ({b.share}%)
                                            </span>
                                        </div>
                                        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                            <div
                                                className={cn("h-full rounded-full transition-all", barColorClass(b.color))}
                                                style={{ width: `${Math.min(100, b.share)}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Class Arm Statistical Comparison */}
                        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 flex items-center gap-2 mb-4">
                                <Layers className="h-4 w-4 text-indigo-600" /> Performance by Class Arm
                            </h3>
                            {stats.armBreakdown.length === 0 ? (
                                <p className="text-xs text-slate-400 py-8 text-center">
                                    No graded scripts available yet to compare arms.
                                </p>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead>
                                            <tr className="border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                                <th className="py-2.5">Arm</th>
                                                <th className="py-2.5 text-center">Graded</th>
                                                <th className="py-2.5 text-center">Mean %</th>
                                                <th className="py-2.5 text-center">Pass Rate</th>
                                                <th className="py-2.5 text-right">Range</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {stats.armBreakdown.map((arm) => (
                                                <tr key={arm.armName}>
                                                    <td className="py-3 font-black text-slate-800">{arm.armName}</td>
                                                    <td className="py-3 text-center font-bold text-slate-600">{arm.count}</td>
                                                    <td className="py-3 text-center font-black text-indigo-700">
                                                        {arm.meanPercentage}%
                                                    </td>
                                                    <td className="py-3 text-center">
                                                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]">
                                                            {arm.passRate}%
                                                        </span>
                                                    </td>
                                                    <td className="py-3 text-right font-semibold text-slate-500">
                                                        {arm.lowestPercentage}% – {arm.highestPercentage}%
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Item-by-Item Question Facility & Distractor Analysis */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                        <div className="mb-4">
                            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                                Item-by-Item Question Facility &amp; Distractor Analysis
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Identifies which questions students mastered vs struggled with across submitted scripts.
                            </p>
                        </div>

                        {questions.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-6">No questions authored.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-400">
                                            <th className="py-2.5 pr-3">Q#</th>
                                            <th className="py-2.5 pr-3">Type</th>
                                            <th className="py-2.5 pr-3 text-center">Marks</th>
                                            <th className="py-2.5 pr-3 text-center">Attempted</th>
                                            <th className="py-2.5 pr-3 text-center">Correct</th>
                                            <th className="py-2.5 pr-3 text-center">Wrong / Skipped</th>
                                            <th className="py-2.5 pr-3 text-center">Facility %</th>
                                            <th className="py-2.5 pr-3 text-center">Difficulty</th>
                                            <th className="py-2.5">Option Distractor Split</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {questions.map((q) => (
                                            <tr key={q.id} className="hover:bg-slate-50/60">
                                                <td className="py-3 pr-3 font-black text-slate-900">Q{q.number}</td>
                                                <td className="py-3 pr-3 font-bold text-slate-600">{q.questionType}</td>
                                                <td className="py-3 pr-3 text-center font-bold">{q.scoreValue}</td>
                                                <td className="py-3 pr-3 text-center font-semibold text-slate-700">
                                                    {q.attemptsCount}/{stats.totalSubmissions}
                                                </td>
                                                <td className="py-3 pr-3 text-center font-bold text-emerald-700">
                                                    {q.questionType === "PRACTICAL" ? "—" : q.correctCount}
                                                </td>
                                                <td className="py-3 pr-3 text-center font-semibold text-rose-600">
                                                    {q.questionType === "PRACTICAL"
                                                        ? `${q.unansweredCount} skipped`
                                                        : `${q.incorrectCount} / ${q.unansweredCount}`}
                                                </td>
                                                <td className="py-3 pr-3 text-center font-black text-indigo-700">
                                                    {q.facilityRate !== null ? `${q.facilityRate}%` : "Manual"}
                                                </td>
                                                <td className="py-3 pr-3 text-center">
                                                    <span
                                                        className={cn(
                                                            "px-2 py-0.5 rounded-full text-[10px] font-black border",
                                                            difficultyBadge(q.difficulty)
                                                        )}
                                                    >
                                                        {q.difficulty}
                                                    </span>
                                                </td>
                                                <td className="py-3">
                                                    {q.options.length > 0 ? (
                                                        <div className="flex flex-wrap gap-1.5">
                                                            {q.options.map((o) => (
                                                                <span
                                                                    key={o.id}
                                                                    className={cn(
                                                                        "px-2 py-0.5 rounded-md text-[10px] font-bold border",
                                                                        o.isCorrect
                                                                            ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                                                                            : "bg-slate-50 text-slate-600 border-slate-200"
                                                                    )}
                                                                >
                                                                    {o.label}: {o.selectedPct}%
                                                                </span>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-400">Open / File Upload</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Read-Only Student Submissions Leaderboard */}
                    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-black uppercase tracking-wider text-slate-900">
                                    Candidate Results &amp; Script Inspector (Read-Only)
                                </h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Showing {filteredSubmissions.length} candidate script{filteredSubmissions.length !== 1 ? "s" : ""}
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <select
                                    value={selectedArm}
                                    onChange={(e) => setSelectedArm(e.target.value)}
                                    className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700"
                                >
                                    <option value="ALL">All Arms</option>
                                    {uniqueArms.map((a) => (
                                        <option key={a} value={a}>
                                            {a}
                                        </option>
                                    ))}
                                </select>
                                <div className="relative w-56">
                                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                        value={studentSearch}
                                        onChange={(e) => setStudentSearch(e.target.value)}
                                        placeholder="Search student or ID..."
                                        className="pl-8 h-9 rounded-xl text-xs"
                                    />
                                </div>
                                <Button
                                    onClick={exportResultsCsv}
                                    variant="outline"
                                    size="sm"
                                    className="rounded-xl text-xs font-bold gap-1.5"
                                >
                                    <Download className="h-3.5 w-3.5" /> Export CSV
                                </Button>
                            </div>
                        </div>

                        {filteredSubmissions.length === 0 ? (
                            <div className="p-12 text-center text-xs text-slate-400 font-semibold">
                                No candidate submissions match your current filter.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="bg-slate-50/80 border-b border-slate-200 text-[10px] font-black uppercase tracking-widest text-slate-500">
                                            <th className="py-3 px-4">Rank</th>
                                            <th className="py-3 px-4">Candidate</th>
                                            <th className="py-3 px-4">Arm</th>
                                            <th className="py-3 px-4 text-center">Score</th>
                                            <th className="py-3 px-4 text-center">Percentage</th>
                                            <th className="py-3 px-4 text-center">Grade</th>
                                            <th className="py-3 px-4 text-center">Mode / Status</th>
                                            <th className="py-3 px-4 text-right">Script</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {filteredSubmissions.map((s, idx) => {
                                            const passed = (s.percentage ?? 0) >= exam.passMark;
                                            return (
                                                <tr key={s.id} className="hover:bg-slate-50/60">
                                                    <td className="py-3.5 px-4 font-black text-slate-500">#{idx + 1}</td>
                                                    <td className="py-3.5 px-4">
                                                        <p className="font-black text-slate-900">
                                                            {s.student.lastName}, {s.student.firstName}
                                                        </p>
                                                        <p className="text-[11px] text-slate-400 font-mono">
                                                            {s.student.admissionNumber}
                                                        </p>
                                                    </td>
                                                    <td className="py-3.5 px-4 font-bold text-slate-700">
                                                        {s.student.armName}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-black text-slate-900">
                                                        {s.score !== null ? `${s.score} / ${exam.totalScore}` : "Pending"}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        {s.percentage !== null ? (
                                                            <span
                                                                className={cn(
                                                                    "px-2.5 py-0.5 rounded-full font-black text-[11px]",
                                                                    passed
                                                                        ? "bg-emerald-50 text-emerald-700"
                                                                        : "bg-rose-50 text-rose-700"
                                                                )}
                                                            >
                                                                {s.percentage}%
                                                            </span>
                                                        ) : (
                                                            <span className="text-slate-400 font-semibold">—</span>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center font-black text-slate-800">
                                                        {s.grade}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-center">
                                                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-bold">
                                                            {s.submissionMethod} • {s.status}
                                                        </span>
                                                        {s.rejectionReason && (
                                                            <p className="text-[10px] text-rose-600 font-bold mt-0.5">
                                                                Rejected: {s.rejectionReason}
                                                            </p>
                                                        )}
                                                    </td>
                                                    <td className="py-3.5 px-4 text-right">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => setInspectingSubmission(s)}
                                                            className="rounded-xl text-xs font-bold gap-1.5"
                                                        >
                                                            <Eye className="h-3.5 w-3.5 text-indigo-600" /> View Script
                                                        </Button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Read-Only Student Script Modal */}
            {inspectingSubmission && (
                <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
                    <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
                        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-amber-300">
                                    <Lock className="h-3 w-3" /> Read-Only Candidate Script
                                </div>
                                <h3 className="text-base font-black mt-0.5">
                                    {inspectingSubmission.student.lastName}, {inspectingSubmission.student.firstName} ({inspectingSubmission.student.admissionNumber})
                                </h3>
                                <p className="text-xs text-slate-300">
                                    Score: {inspectingSubmission.score ?? "Pending"} / {exam.totalScore} •{" "}
                                    {inspectingSubmission.percentage !== null ? `${inspectingSubmission.percentage}%` : "Awaiting Grading"} • Grade{" "}
                                    {inspectingSubmission.grade}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setInspectingSubmission(null)}
                                className="h-9 w-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
                            {loadingScript ? (
                                <div className="py-16 flex flex-col items-center justify-center gap-3">
                                    <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
                                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                                        Loading candidate practical script &amp; attachments...
                                    </p>
                                </div>
                            ) : (loadedScriptsCache[inspectingSubmission.id] || inspectingSubmission.answers).length === 0 ? (
                                <p className="text-center text-sm text-slate-400 py-10">
                                    No individual item responses recorded on this submission.
                                </p>
                            ) : (
                                (loadedScriptsCache[inspectingSubmission.id] || inspectingSubmission.answers).map((ans, i) => {
                                    const isPractical = isPracticalAnswerItem(ans);

                                    return (
                                        <div
                                            key={ans.id || i}
                                            className="rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 bg-white shadow-xs"
                                        >
                                            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                                                <div className="flex items-center gap-2">
                                                    <span
                                                        className={cn(
                                                            "h-6 w-6 rounded-md flex items-center justify-center font-black text-xs",
                                                            isPractical
                                                                ? "bg-purple-100 text-purple-800"
                                                                : "bg-indigo-100 text-indigo-800"
                                                        )}
                                                    >
                                                        {i + 1}
                                                    </span>
                                                    <span className="text-xs font-black uppercase text-slate-900 bg-slate-100 px-2.5 py-1 rounded-md">
                                                        {isPractical ? `Task ${i + 1}` : `Question ${i + 1}`}
                                                    </span>
                                                    <span className="text-[11px] font-bold text-slate-500">
                                                        {isPractical ? "PRACTICAL" : ans.questionType || "MCQ"}
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] font-bold text-slate-600 bg-slate-50 border border-slate-200 px-2.5 py-0.5 rounded-md">
                                                        {ans.scoreValue} Marks
                                                    </span>
                                                    {!isPractical && (
                                                        <span
                                                            className={cn(
                                                                "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black",
                                                                ans.isCorrect
                                                                    ? "bg-emerald-100 text-emerald-800"
                                                                    : "bg-rose-100 text-rose-800"
                                                            )}
                                                        >
                                                            {ans.isCorrect ? (
                                                                <>
                                                                    <CheckCircle2 className="h-3 w-3" /> Correct
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <XCircle className="h-3 w-3" /> Incorrect
                                                                </>
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {isPractical ? (
                                                <PracticalSubmissionViewer
                                                    openAnswer={ans.openAnswer}
                                                    fileUploadUrl={ans.fileUploadUrl}
                                                    fileUploadName={ans.fileUploadName}
                                                    questionBody={ans.questionBody}
                                                    scoreValue={ans.scoreValue}
                                                    filePrompt={ans.filePrompt}
                                                />
                                            ) : (
                                                <div className="space-y-2.5">
                                                    <div className="text-xs sm:text-sm text-slate-800">
                                                        <RichContent html={ans.questionBody} />
                                                    </div>

                                                    <div
                                                        className={cn(
                                                            "rounded-xl border p-3 text-xs flex items-center justify-between gap-2",
                                                            ans.isCorrect
                                                                ? "bg-emerald-50/40 border-emerald-200"
                                                                : "bg-rose-50/40 border-rose-200"
                                                        )}
                                                    >
                                                        <div>
                                                            <span className="font-black text-indigo-700 mr-2">
                                                                {ans.selectedOptionLabel
                                                                    ? `Selected Option ${ans.selectedOptionLabel}:`
                                                                    : "No Option Selected"}
                                                            </span>
                                                            {ans.selectedOptionBody && (
                                                                <RichContent html={ans.selectedOptionBody} className="inline" />
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>
                </div>
            )}

            <ExamPdfExportModal
                isOpen={showPdfExportModal}
                onClose={() => setShowPdfExportModal(false)}
                exam={exam}
                questionsOverride={questions}
                schoolOverride={exam.school}
            />
        </div>
    );
}

