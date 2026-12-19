"use client";

import { useState, useMemo, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Monitor,
    BookOpen,
    Clock,
    CheckCircle2,
    ChevronDown,
    ChevronUp,
    Calendar,
    AlertTriangle,
    Trophy,
    Target,
    BarChart3,
    Download,
    BookOpenCheck,
    Search,
    Filter,
    Award,
    ArrowRight,
    ArrowLeft,
    CheckCircle,
    XCircle,
    HelpCircle,
    FileText,
    RotateCcw,
    Smartphone,
    GraduationCap,
    Loader2,
} from "lucide-react";
import { PracticalSubmissionViewer } from "@/components/cbt/practical-submission-viewer";
import { RichContent } from "@/components/editor/rich-content";
import { CbtInstallGuideModal } from "@/components/cbt/cbt-install-guide-modal";
import { UNIPORT_RELEASE } from "@/lib/uniport-releases";
import { CBT_RELEASE } from "@/lib/cbt-releases";
import {
    getAssessmentWindowState,
    isPracticalAnswerItem,
    resolveAssessmentCategory,
} from "@/lib/cbt-category";
import { getSubmissionScriptDetail } from "@/app/actions/cbt";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ExamForStudent {
    id: string;
    title: string;
    assessmentType?: string | null;
    allowFileUpload?: boolean | null;
    duration: number;
    totalScore: number;
    passMark?: number | null;
    instructions?: string | null;
    startAt: string;
    endAt: string;
    status: string;
    subject: { name: string };
    class: { name: string };
    classArm?: { name: string } | null;
    _count: { questions: number };
    submission: SubmissionData | null;
    isUpcoming: boolean;
    isActive: boolean;
    isClosed: boolean;
}

export interface SubmissionData {
    id: string;
    examId: string;
    score: number | null;
    percentage: number | null;
    grade: string | null;
    status: string;
    submittedAt: string | null;
    rejectionReason?: string | null;
    rejectedAt?: string | null;
    rejectedBy?: string | null;
    exam: {
        title: string;
        totalScore: number;
        passMark?: number | null;
        assessmentType?: string | null;
        allowFileUpload?: boolean | null;
        subject: { name: string };
        questions: {
            id: string;
            body: string;
            questionType?: string;
            scoreValue?: number;
            options: { id: string; label: string; body: string; isCorrect?: boolean }[];
        }[];
    };
    answers: {
        id?: string;
        questionId: string;
        isCorrect: boolean | null;
        openAnswer?: string | null;
        fileUploadUrl?: string | null;
        fileUploadName?: string | null;
        hasOpenAnswer?: boolean;
        hasFileUpload?: boolean;
        question: {
            id: string;
            body: string;
            questionType?: string;
            scoreValue?: number;
            filePrompt?: string | null;
        };
        selectedOption: { id: string; label: string; body: string } | null;
    }[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(d: string | null | undefined) {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function formatDateTime(d: string | null | undefined) {
    if (!d) return "—";
    return new Date(d).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function getCountdown(startAt: string, nowMs: number = Date.now()) {
    const diff = new Date(startAt).getTime() - nowMs;
    if (diff <= 0) return null;
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    if (h > 24) return `${Math.floor(h / 24)}d away`;
    if (h > 0) return `${h}h ${m}m`;
    return `${Math.max(1, m)}m away`;
}

function getDueCountdown(endAt: string, nowMs: number = Date.now()) {
    const diff = new Date(endAt).getTime() - nowMs;
    if (diff <= 0) return "Window Closed";
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    if (h > 24) return `Due in ${Math.floor(h / 24)}d`;
    if (h > 0) return `Due in ${h}h ${m}m`;
    return `Due in ${Math.max(1, m)}m`;
}

// ─── Grading & Result Rules Engine ───────────────────────────────────────────

export function computeSubmissionMetrics(submission: SubmissionData) {
    const examType = resolveAssessmentCategory({
        assessmentType: submission.exam?.assessmentType || (submission.exam as any)?.category,
        allowFileUpload: submission.exam?.allowFileUpload,
        questions: submission.exam?.questions,
        answers: submission.answers,
    });
    const answers = submission.answers || [];
    const practicalAnswers = answers.filter((a) => isPracticalAnswerItem(a));
    const objectiveAnswers = answers.filter((a) => !isPracticalAnswerItem(a));

    const isManuallyGraded =
        submission.status === "GRADED" &&
        submission.score !== null &&
        submission.score !== undefined &&
        (examType === "CBE" ? submission.percentage !== null : true);

    // Auto-calculate objective score
    const configuredMcqTotal = (submission.exam?.questions || [])
        .filter((q) => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL")
        .reduce((acc, q) => acc + (q.scoreValue || 0), 0);

    let autoObjScore = 0;
    let answeredObjTotal = 0;
    for (const ans of objectiveAnswers) {
        const val =
            ans.question?.scoreValue ??
            submission.exam.totalScore / (objectiveAnswers.length || 1);
        answeredObjTotal += val;
        if (ans.isCorrect) autoObjScore += val;
    }
    let autoObjTotal = configuredMcqTotal > 0 ? configuredMcqTotal : answeredObjTotal;
    if (examType === "CBT" && autoObjTotal === 0) {
        autoObjTotal = submission.exam.totalScore || 100;
    }

    const autoObjPercentage = autoObjTotal > 0 ? (autoObjScore / autoObjTotal) * 100 : 0;
    const objCorrectCount = objectiveAnswers.filter((a) => a.isCorrect).length;

    const totalExamScore = submission.exam?.totalScore || 100;
    const practicalTotalScore =
        totalExamScore > autoObjTotal
            ? totalExamScore - autoObjTotal
            : practicalAnswers.reduce((acc, p) => acc + (p.question?.scoreValue || 0), 0) ||
            totalExamScore / 2;

    let effectiveScore = 0;
    let effectivePercentage = 0;

    if (examType === "CBT") {
        effectiveScore =
            submission.score !== null && submission.score !== undefined
                ? submission.score
                : autoObjScore;
        effectivePercentage =
            submission.percentage !== null && submission.percentage !== undefined
                ? submission.percentage
                : totalExamScore > 0
                    ? (effectiveScore / totalExamScore) * 100
                    : autoObjPercentage;
    } else if (examType === "CBP") {
        if (isManuallyGraded) {
            effectiveScore = submission.score ?? 0;
            effectivePercentage =
                submission.percentage ??
                (totalExamScore > 0 ? (effectiveScore / totalExamScore) * 100 : 0);
        } else {
            effectiveScore = 0;
            effectivePercentage = 0;
        }
    } else {
        // CBE
        if (isManuallyGraded) {
            effectiveScore = submission.score ?? autoObjScore;
            effectivePercentage =
                submission.percentage ??
                (totalExamScore > 0
                    ? (effectiveScore / totalExamScore) * 100
                    : autoObjPercentage);
        } else {
            effectiveScore = autoObjScore;
            effectivePercentage = autoObjPercentage;
        }
    }

    const passMark = submission.exam?.passMark ?? 50;
    const isPassed = effectivePercentage >= passMark;

    const getGradeLetter = (pct: number) => {
        if (pct >= 75) return "A";
        if (pct >= 65) return "B";
        if (pct >= 50) return "C";
        if (pct >= 45) return "D";
        if (pct >= 40) return "E";
        return "F";
    };

    const gradeLetter = submission.grade || getGradeLetter(effectivePercentage);

    return {
        examType,
        isManuallyGraded,
        objectiveAnswers,
        practicalAnswers,
        autoObjScore,
        autoObjTotal,
        autoObjPercentage,
        objCorrectCount,
        practicalTotalScore,
        effectiveScore,
        effectivePercentage,
        isPassed,
        gradeLetter,
        passMark,
    };
}

// ─── Components ───────────────────────────────────────────────────────────────

function AssignmentCard({
    assignment,
    nowMs,
    onViewResult,
}: {
    assignment: ExamForStudent;
    nowMs: number;
    onViewResult: () => void;
}) {
    const [showInstructions, setShowInstructions] = useState(false);
    const isRejected =
        !!assignment.submission?.rejectionReason && !assignment.submission.submittedAt;
    const hasSubmission = !!assignment.submission && !isRejected;
    const examCat = resolveAssessmentCategory({
        assessmentType: assignment.assessmentType,
        allowFileUpload: assignment.allowFileUpload,
    });
    const isCbe = examCat === "CBE";
    const isCbp = examCat === "CBP";
    const winState = getAssessmentWindowState(assignment, nowMs);
    const countdown = getCountdown(assignment.startAt, nowMs);
    const dueLabel = getDueCountdown(assignment.endAt, nowMs);
    const isUpcoming = winState.isUpcoming;
    const isPastDue = winState.isClosed || dueLabel === "Window Closed";

    return (
        <Card
            className={cn(
                "bg-white rounded-2xl border border-slate-200 border-t-4 shadow-sm hover:shadow-md transition-all overflow-hidden group flex flex-col justify-between",
                isRejected
                    ? "border-t-rose-600"
                    : hasSubmission
                        ? "border-t-emerald-600"
                        : "border-t-emerald-500",
                showInstructions && "lg:col-span-2"
            )}
        >
            <div className="p-4 sm:p-5 space-y-3.5">
                <div className="flex items-start gap-3.5">
                    <div
                        className={cn(
                            "h-11 w-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs transition-transform group-hover:scale-105",
                            isRejected
                                ? "bg-rose-50 text-rose-700 border border-rose-300"
                                : hasSubmission
                                    ? "bg-emerald-600 text-white"
                                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        )}
                    >
                        {isRejected ? (
                            <AlertTriangle className="h-5 w-5 text-rose-600" />
                        ) : hasSubmission ? (
                            <CheckCircle2 className="h-5 w-5" />
                        ) : (
                            <BookOpenCheck className="h-5 w-5" />
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                                        {assignment.assessmentType || "ASSIGNMENT"}
                                    </span>
                                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                                        <BookOpen className="h-3.5 w-3.5 text-emerald-600" />
                                        {assignment.subject.name}
                                    </span>
                                </div>
                                <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug">
                                    {assignment.title}
                                </h3>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                                {isRejected ? (
                                    <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg border text-rose-700 bg-rose-50 border-rose-300 animate-pulse flex items-center gap-1">
                                        <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                                        Rejected · Retake Required
                                    </span>
                                ) : hasSubmission ? (
                                    <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg border text-emerald-700 bg-emerald-50 border-emerald-200 flex items-center gap-1">
                                        <CheckCircle className="h-3.5 w-3.5" />
                                        {(() => {
                                            const m = computeSubmissionMetrics(
                                                assignment.submission!
                                            );
                                            if (m.examType === "CBP") {
                                                return m.isManuallyGraded
                                                    ? `Graded · ${m.effectiveScore.toFixed(0)}/${assignment.totalScore} pts`
                                                    : "Submitted · Pending Review";
                                            }
                                            if (m.examType === "CBE") {
                                                return m.isManuallyGraded
                                                    ? `Graded · ${m.effectiveScore.toFixed(0)}/${assignment.totalScore} pts`
                                                    : `CBT ${m.autoObjScore.toFixed(0)}/${m.autoObjTotal.toFixed(0)} pts (Practical Pending)`;
                                            }
                                            return `Scored · ${m.effectiveScore.toFixed(0)}/${assignment.totalScore} pts`;
                                        })()}
                                    </span>
                                ) : isUpcoming ? (
                                    <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg border text-blue-700 bg-blue-50 border-blue-200 flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5" />
                                        {countdown ? `Starts in ${countdown}` : "Scheduled"}
                                    </span>
                                ) : (
                                    <span
                                        className={cn(
                                            "text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg border flex items-center gap-1",
                                            isPastDue
                                                ? "text-rose-700 bg-rose-50 border-rose-200"
                                                : "text-amber-800 bg-amber-50 border-amber-200"
                                        )}
                                    >
                                        <Clock className="h-3.5 w-3.5" />
                                        {dueLabel}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 mt-2.5 flex-wrap text-xs">
                            <span className="font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                                {assignment._count.questions}{" "}
                                {isCbp ? "Tasks" : isCbe ? "Items" : "Questions"} ·{" "}
                                {assignment.totalScore} Marks
                            </span>
                            <span className="text-slate-700 font-semibold flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                                {isUpcoming
                                    ? `Opens ${formatDateTime(assignment.startAt)}`
                                    : `${formatDateTime(assignment.startAt)} – ${formatDateTime(assignment.endAt)}`}
                            </span>
                        </div>

                        {/* Prominent Rejection Alert Callout Banner */}
                        {isRejected && (
                            <div className="mt-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-950 space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-xs font-black uppercase text-rose-900 flex items-center gap-1.5">
                                        <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                                        Practical Submission Returned for Retake
                                    </span>
                                    {assignment.submission?.rejectedAt && (
                                        <span className="text-[11px] font-bold text-rose-700 bg-white px-2 py-0.5 rounded-md border border-rose-200">
                                            {formatDateTime(assignment.submission.rejectedAt)}
                                        </span>
                                    )}
                                </div>
                                <div className="p-2.5 rounded-xl bg-white border border-rose-200 text-xs text-rose-900 font-medium leading-relaxed">
                                    <span className="font-bold block uppercase text-[10px] text-rose-700 mb-0.5">
                                        Teacher Feedback:
                                    </span>
                                    &ldquo;{assignment.submission?.rejectionReason}&rdquo;
                                </div>
                            </div>
                        )}

                        {assignment.instructions && (
                            <div className="mt-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowInstructions((v) => !v)}
                                    className="flex items-center gap-1 text-xs text-emerald-700 hover:text-emerald-800 font-bold transition-colors"
                                >
                                    {showInstructions ? (
                                        <ChevronUp className="h-3.5 w-3.5" />
                                    ) : (
                                        <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                    {showInstructions
                                        ? "Hide Assignment Brief"
                                        : "Read Assignment Instructions"}
                                </button>
                                {showInstructions && (
                                    <div className="mt-2 text-xs text-slate-800 font-medium leading-relaxed bg-emerald-50/50 rounded-xl border border-emerald-200 p-3">
                                        {assignment.instructions}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="px-4 sm:px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                    {hasSubmission
                        ? "Completed & synced to your academic record"
                        : isRejected
                            ? "Open CBT app to redo & resubmit"
                            : isUpcoming
                                ? `Scheduled · Opens ${formatDateTime(assignment.startAt)}`
                                : isPastDue
                                    ? "Submission window has closed"
                                    : "Complete on the CBT player before deadline"}
                </span>
                {hasSubmission ? (
                    <button
                        type="button"
                        onClick={onViewResult}
                        className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800"
                    >
                        View Breakdown <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                ) : isUpcoming && !isRejected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 cursor-not-allowed">
                        <Clock className="h-3 w-3" /> Not Yet Open
                    </span>
                ) : (
                    (!isPastDue || isRejected) && (
                        <a
                            href="/cbt-app/index.html?sso=1"
                            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800"
                        >
                            {isRejected ? "Retake on Web CBT" : "Open Web CBT"} <ArrowRight className="h-3.5 w-3.5" />
                        </a>
                    )
                )}
            </div>
        </Card>
    );
}

function ExamCard({
    exam,
    nowMs,
    onViewResult,
}: {
    exam: ExamForStudent;
    nowMs: number;
    onViewResult: () => void;
}) {
    const [showInstructions, setShowInstructions] = useState(false);
    const winState = getAssessmentWindowState(exam, nowMs);
    const isUpcoming = winState.isUpcoming;
    const isActive = winState.isLive;
    const isClosed = winState.isClosed;
    const countdown = getCountdown(exam.startAt, nowMs);
    const isRejected = !!exam.submission?.rejectionReason && !exam.submission.submittedAt;
    const hasSubmission = !!exam.submission && !isRejected;
    const examCat = resolveAssessmentCategory({
        assessmentType: exam.assessmentType,
        allowFileUpload: exam.allowFileUpload,
    });
    const isCbe = examCat === "CBE";
    const isCbp = examCat === "CBP";

    const timeBadge = isUpcoming
        ? {
            label: countdown ? `Starts in ${countdown}` : "Upcoming",
            className: "text-blue-700 bg-blue-50 border-blue-200",
        }
        : isActive
            ? {
                label: "Live Now",
                className: "text-emerald-700 bg-emerald-50 border-emerald-200 animate-pulse",
            }
            : {
                label: "Window Closed",
                className: "text-slate-700 bg-slate-100 border-slate-200",
            };

    return (
        <Card
            className={cn(
                "bg-white rounded-2xl border border-slate-200 border-t-4 shadow-sm hover:shadow-md transition-all overflow-hidden group flex flex-col justify-between",
                isRejected
                    ? "border-t-rose-600"
                    : hasSubmission
                        ? "border-t-emerald-600"
                        : "border-t-indigo-600",
                showInstructions && "lg:col-span-2"
            )}
        >
            <div className="p-4 sm:p-5 space-y-3.5">
                <div className="flex items-start gap-3.5">
                    <div
                        className={cn(
                            "h-11 w-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs transition-transform group-hover:scale-105",
                            isRejected
                                ? "bg-rose-50 text-rose-700 border border-rose-300"
                                : hasSubmission
                                    ? "bg-emerald-600 text-white"
                                    : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                        )}
                    >
                        {isRejected ? (
                            <AlertTriangle className="h-5 w-5 text-rose-600" />
                        ) : hasSubmission ? (
                            <CheckCircle2 className="h-5 w-5" />
                        ) : (
                            <Monitor className="h-5 w-5" />
                        )}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="min-w-0">
                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200">
                                        {exam.assessmentType || "CBT EXAM"}
                                    </span>
                                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                                        <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                                        {exam.subject.name}
                                    </span>
                                </div>
                                <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug">
                                    {exam.title}
                                </h3>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                    className={cn(
                                        "text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg border",
                                        timeBadge.className
                                    )}
                                >
                                    {timeBadge.label}
                                </span>
                                {isRejected ? (
                                    <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg border text-rose-700 bg-rose-50 border-rose-300 animate-pulse flex items-center gap-1">
                                        <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                                        Retake Required
                                    </span>
                                ) : hasSubmission ? (
                                    <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-lg border text-emerald-700 bg-emerald-50 border-emerald-200 flex items-center gap-1">
                                        <CheckCircle className="h-3.5 w-3.5" />
                                        {(() => {
                                            const m = computeSubmissionMetrics(exam.submission!);
                                            if (m.examType === "CBP") {
                                                return m.isManuallyGraded
                                                    ? `Graded · ${m.effectiveScore.toFixed(0)}/${exam.totalScore} pts`
                                                    : "Submitted · Pending Review";
                                            }
                                            if (m.examType === "CBE") {
                                                return m.isManuallyGraded
                                                    ? `Graded · ${m.effectiveScore.toFixed(0)}/${exam.totalScore} pts`
                                                    : `CBT ${m.autoObjScore.toFixed(0)}/${m.autoObjTotal.toFixed(0)} pts (Practical Pending)`;
                                            }
                                            return `Scored · ${m.effectiveScore.toFixed(0)}/${exam.totalScore} pts`;
                                        })()}
                                    </span>
                                ) : null}
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 mt-2.5 flex-wrap text-xs">
                            <span className="font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2.5 py-0.5 rounded-md">
                                {exam._count.questions}{" "}
                                {isCbp ? "Tasks" : isCbe ? "Items" : "Questions"} · {exam.duration}{" "}
                                mins · {exam.totalScore} pts
                            </span>
                            <span className="text-slate-700 font-semibold flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-indigo-600" />
                                {formatDateTime(exam.startAt)} – {formatDateTime(exam.endAt)}
                            </span>
                        </div>

                        {isRejected && (
                            <div className="mt-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-950 space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                    <span className="text-xs font-black uppercase text-rose-900 flex items-center gap-1.5">
                                        <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                                        Practical Submission Returned for Retake
                                    </span>
                                    {exam.submission?.rejectedAt && (
                                        <span className="text-[11px] font-bold text-rose-700 bg-white px-2 py-0.5 rounded-md border border-rose-200">
                                            {formatDateTime(exam.submission.rejectedAt)}
                                        </span>
                                    )}
                                </div>
                                <div className="p-2.5 rounded-xl bg-white border border-rose-200 text-xs text-rose-900 font-medium leading-relaxed">
                                    <span className="font-bold block uppercase text-[10px] text-rose-700 mb-0.5">
                                        Examiner Feedback:
                                    </span>
                                    &ldquo;{exam.submission?.rejectionReason}&rdquo;
                                </div>
                            </div>
                        )}

                        {exam.instructions && (
                            <div className="mt-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowInstructions((v) => !v)}
                                    className="flex items-center gap-1 text-xs text-indigo-700 hover:text-indigo-800 font-bold transition-colors"
                                >
                                    {showInstructions ? (
                                        <ChevronUp className="h-3.5 w-3.5" />
                                    ) : (
                                        <ChevronDown className="h-3.5 w-3.5" />
                                    )}
                                    {showInstructions ? "Hide Instructions" : "Exam Instructions"}
                                </button>
                                {showInstructions && (
                                    <p className="mt-2 text-xs text-slate-800 font-medium leading-relaxed bg-indigo-50/40 rounded-xl border border-indigo-200 p-3">
                                        {exam.instructions}
                                    </p>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="px-4 sm:px-5 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                    {hasSubmission
                        ? "Completed & synced from CBT examination player"
                        : isRejected
                            ? "Open CBT app to retake & resubmit"
                            : isUpcoming
                                ? `Scheduled · Opens ${formatDateTime(exam.startAt)}`
                                : isClosed
                                    ? "Examination window has closed"
                                    : "Sit this exam on the SchMgtPortal CBT App"}
                </span>
                {hasSubmission ? (
                    <button
                        type="button"
                        onClick={onViewResult}
                        className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-800"
                    >
                        View Breakdown <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                ) : isUpcoming && !isRejected ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 cursor-not-allowed">
                        <Clock className="h-3 w-3" /> Not Yet Open
                    </span>
                ) : (
                    (!isClosed || isRejected) && (
                        <a
                            href="/cbt-app/index.html?sso=1"
                            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:text-indigo-800"
                        >
                            {isRejected ? "Retake on Web CBT" : "Sit in Web CBT"} <ArrowRight className="h-3.5 w-3.5" />
                        </a>
                    )
                )}
            </div>
        </Card>
    );
}

function ObjectiveAnswerItem({
    answer,
    index,
    examQuestions,
}: {
    answer: SubmissionData["answers"][number];
    index: number;
    examQuestions?: SubmissionData["exam"]["questions"];
}) {
    const parentQuestion = examQuestions?.find((q) => q.id === answer.questionId);
    const correctOption = parentQuestion?.options?.find((o) => o.isCorrect);

    return (
        <div
            className={cn(
                "p-3.5 rounded-xl border text-xs",
                answer.isCorrect
                    ? "bg-emerald-50/70 border-emerald-200"
                    : "bg-rose-50/70 border-rose-200"
            )}
        >
            <div className="flex items-start gap-2">
                <span className="font-black text-slate-700 shrink-0">{index + 1}.</span>
                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                        <RichContent
                            html={answer.question?.body || parentQuestion?.body || "Question body"}
                            className="font-bold text-slate-900 leading-snug"
                        />
                        {answer.question?.scoreValue !== undefined && (
                            <span className="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded shrink-0">
                                {answer.isCorrect
                                    ? `${answer.question.scoreValue} pts`
                                    : `0 / ${answer.question.scoreValue} pts`}
                            </span>
                        )}
                    </div>
                    <div className="mt-2 flex items-center gap-3 flex-wrap">
                        <span
                            className={cn(
                                "font-bold text-xs flex items-center gap-1",
                                answer.isCorrect ? "text-emerald-800" : "text-rose-700"
                            )}
                        >
                            {answer.isCorrect ? (
                                <CheckCircle className="h-3.5 w-3.5" />
                            ) : (
                                <XCircle className="h-3.5 w-3.5" />
                            )}
                            Your response:{" "}
                            <span className="font-semibold text-slate-900">
                                {answer.selectedOption
                                    ? `(${answer.selectedOption.label}) ${answer.selectedOption.body}`
                                    : "Unanswered"}
                            </span>
                        </span>
                        {!answer.isCorrect && correctOption && (
                            <span className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                                Correct:{" "}
                                <span className="font-semibold">
                                    ({correctOption.label}) {correctOption.body}
                                </span>
                            </span>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

function PracticalAnswerItem({
    answer,
    index,
    isGraded,
}: {
    answer: SubmissionData["answers"][number];
    index: number;
    isGraded: boolean;
}) {
    return (
        <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                <span className="font-black text-slate-900 text-xs uppercase flex items-center gap-1">
                    Task {index + 1} · Practical Submission
                </span>
                <div className="flex items-center gap-2">
                    <span
                        className={cn(
                            "text-[11px] font-bold px-2.5 py-0.5 rounded-md border",
                            isGraded
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                        )}
                    >
                        {isGraded ? "Graded" : "Awaiting Review"}
                    </span>
                    {answer.question?.scoreValue !== undefined && (
                        <span className="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded-md">
                            {answer.question.scoreValue} pts
                        </span>
                    )}
                </div>
            </div>
            <PracticalSubmissionViewer
                openAnswer={answer.openAnswer}
                fileUploadUrl={answer.fileUploadUrl}
                fileUploadName={answer.fileUploadName}
                questionBody={answer.question?.body}
                scoreValue={answer.question?.scoreValue}
                filePrompt={answer.question?.filePrompt}
            />
        </div>
    );
}

function AnalyticsCard({
    submission: initialSubmission,
    themeColor = "indigo",
    defaultExpanded = false,
}: {
    submission: SubmissionData;
    themeColor?: "emerald" | "indigo";
    defaultExpanded?: boolean;
}) {
    const [expanded, setExpanded] = useState(defaultExpanded);
    const [submission, setSubmission] = useState<SubmissionData>(initialSubmission);
    const [detailsLoaded, setDetailsLoaded] = useState(false);
    const [loadingScript, setLoadingScript] = useState(false);

    useEffect(() => {
        setSubmission(initialSubmission);
        setDetailsLoaded(false);
    }, [initialSubmission]);

    const isRejected = !!submission.rejectionReason && !submission.submittedAt;
    const m = computeSubmissionMetrics(submission);

    useEffect(() => {
        if (!expanded || detailsLoaded) return;
        const needsPractical =
            m.examType === "CBP" ||
            m.examType === "CBE" ||
            (submission.answers || []).some((a) => isPracticalAnswerItem(a));
        if (!needsPractical) return;

        let cancelled = false;
        setLoadingScript(true);
        getSubmissionScriptDetail(submission.id)
            .then((res) => {
                if (!cancelled && res.success && res.answers) {
                    setSubmission((prev) => ({
                        ...prev,
                        answers: res.answers as SubmissionData["answers"],
                    }));
                    setDetailsLoaded(true);
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingScript(false);
            });

        return () => {
            cancelled = true;
        };
    }, [expanded, detailsLoaded, m.examType, submission.id, submission.answers]);

    const accentBg =
        themeColor === "emerald"
            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
            : "bg-indigo-50 text-indigo-800 border-indigo-200";

    return (
        <Card
            className={cn(
                "bg-white rounded-2xl border border-slate-200 border-t-4 shadow-sm hover:shadow-md transition-all overflow-hidden",
                themeColor === "emerald" ? "border-t-emerald-600" : "border-t-indigo-600"
            )}
        >
            <div className="p-4 sm:p-5">
                <div className="flex items-start gap-3.5 sm:gap-4">
                    {/* AVATAR DISPLAY */}
                    {isRejected ? (
                        <div className="h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 font-black text-lg shadow-xs bg-rose-50 text-rose-700 border border-rose-300">
                            <AlertTriangle className="h-6 w-6 text-rose-600" />
                        </div>
                    ) : m.examType === "CBT" ? (
                        <div
                            className={cn(
                                "h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 font-black text-lg shadow-xs border",
                                m.isPassed
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-rose-50 text-rose-700 border-rose-200"
                            )}
                        >
                            {m.gradeLetter}
                        </div>
                    ) : m.examType === "CBP" ? (
                        <div
                            className={cn(
                                "h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 font-black text-lg shadow-xs border",
                                !m.isManuallyGraded
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : m.isPassed
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-rose-50 text-rose-700 border-rose-200"
                            )}
                        >
                            {!m.isManuallyGraded ? (
                                <Clock className="h-6 w-6 text-amber-600" />
                            ) : (
                                m.gradeLetter
                            )}
                        </div>
                    ) : (
                        /* CBE: Combined Examination */
                        <div
                            className={cn(
                                "h-12 w-12 rounded-2xl flex flex-col items-center justify-center shrink-0 shadow-xs border",
                                m.isManuallyGraded
                                    ? m.isPassed
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-rose-50 text-rose-700 border-rose-200"
                                    : "bg-indigo-50 text-indigo-700 border-indigo-200"
                            )}
                        >
                            {m.isManuallyGraded ? (
                                <span className="font-black text-lg">{m.gradeLetter}</span>
                            ) : (
                                <>
                                    <span className="font-black text-xs leading-none">CBE</span>
                                    <span className="text-[10px] font-bold text-indigo-600 uppercase mt-0.5">
                                        Dual
                                    </span>
                                </>
                            )}
                        </div>
                    )}

                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-200">
                                        {m.examType === "CBT"
                                            ? "CBT (Objective)"
                                            : m.examType === "CBP"
                                                ? "CBP (Practical)"
                                                : "CBE (Combined)"}
                                    </span>
                                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                                        <BookOpen className="h-3.5 w-3.5 text-primary" />
                                        {submission.exam.subject.name}
                                    </span>
                                </div>
                                <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug">
                                    {submission.exam.title}
                                </h3>
                            </div>

                            {isRejected ? (
                                <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg border flex items-center gap-1 text-rose-700 bg-rose-50 border-rose-300">
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    Rejected · Retake Required
                                </span>
                            ) : m.examType === "CBT" ? (
                                <span
                                    className={cn(
                                        "text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg border flex items-center gap-1",
                                        m.isPassed
                                            ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                            : "text-rose-700 bg-rose-50 border-rose-200"
                                    )}
                                >
                                    {m.isPassed ? (
                                        <CheckCircle className="h-3.5 w-3.5" />
                                    ) : (
                                        <XCircle className="h-3.5 w-3.5" />
                                    )}
                                    {m.isPassed ? "Pass" : "Fail"}
                                </span>
                            ) : m.examType === "CBP" ? (
                                <span
                                    className={cn(
                                        "text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg border flex items-center gap-1",
                                        !m.isManuallyGraded
                                            ? "text-amber-800 bg-amber-50 border-amber-200"
                                            : m.isPassed
                                                ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                                : "text-rose-700 bg-rose-50 border-rose-200"
                                    )}
                                >
                                    {!m.isManuallyGraded ? (
                                        <>
                                            <Clock className="h-3.5 w-3.5" />
                                            Pending Teacher Review
                                        </>
                                    ) : (
                                        <>
                                            <CheckCircle className="h-3.5 w-3.5" />
                                            Graded · {m.isPassed ? "Pass" : "Fail"}
                                        </>
                                    )}
                                </span>
                            ) : m.isManuallyGraded ? (
                                <span
                                    className={cn(
                                        "text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg border flex items-center gap-1",
                                        m.isPassed
                                            ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                            : "text-rose-700 bg-rose-50 border-rose-200"
                                    )}
                                >
                                    <CheckCircle className="h-3.5 w-3.5" />
                                    Graded (CBE) · {m.isPassed ? "Pass" : "Fail"}
                                </span>
                            ) : (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg border text-indigo-700 bg-indigo-50 border-indigo-200 flex items-center gap-1">
                                        <Monitor className="h-3.5 w-3.5" />
                                        CBT Auto-Graded
                                    </span>
                                    <span className="text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg border text-amber-800 bg-amber-50 border-amber-200 flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5" />
                                        Practical Pending
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* SCORE PILLS & SUMMARY STATS */}
                        <div className="flex items-center gap-2.5 mt-3 flex-wrap text-xs">
                            {isRejected ? (
                                <>
                                    <span className="font-bold px-2.5 py-1 rounded-md border text-rose-700 bg-rose-50 border-rose-200 flex items-center gap-1">
                                        <RotateCcw className="h-3 w-3 text-rose-600" /> Reset for
                                        Retake
                                    </span>
                                    <span className="text-slate-700 font-semibold">
                                        Previous attempt cleared
                                    </span>
                                </>
                            ) : m.examType === "CBT" ? (
                                <>
                                    <span
                                        className={cn(
                                            "font-black px-2.5 py-1 rounded-md border",
                                            accentBg
                                        )}
                                    >
                                        {m.effectiveScore.toFixed(1)} /{" "}
                                        {submission.exam.totalScore} pts ·{" "}
                                        {m.effectivePercentage.toFixed(1)}%
                                    </span>
                                    <span className="text-slate-700 font-bold flex items-center gap-1">
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                        {m.objCorrectCount}/{m.objectiveAnswers.length} correct
                                    </span>
                                </>
                            ) : m.examType === "CBP" ? (
                                m.isManuallyGraded ? (
                                    <>
                                        <span
                                            className={cn(
                                                "font-black px-2.5 py-1 rounded-md border",
                                                accentBg
                                            )}
                                        >
                                            {m.effectiveScore.toFixed(1)} /{" "}
                                            {submission.exam.totalScore} pts ·{" "}
                                            {m.effectivePercentage.toFixed(1)}%
                                        </span>
                                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                                            <CheckCircle className="h-3.5 w-3.5" /> Graded by
                                            Teacher
                                        </span>
                                    </>
                                ) : (
                                    <span className="font-bold px-2.5 py-1 rounded-md border text-amber-800 bg-amber-50 border-amber-200 flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5" /> Pending Teacher Grading ·{" "}
                                        {submission.exam.totalScore} pts
                                    </span>
                                )
                            ) : m.isManuallyGraded ? (
                                <>
                                    <span
                                        className={cn(
                                            "font-black px-2.5 py-1 rounded-md border",
                                            accentBg
                                        )}
                                    >
                                        Total: {m.effectiveScore.toFixed(1)} /{" "}
                                        {submission.exam.totalScore} pts ·{" "}
                                        {m.effectivePercentage.toFixed(1)}%
                                    </span>
                                    <span className="font-bold px-2.5 py-1 rounded-md border text-indigo-800 bg-indigo-50 border-indigo-200">
                                        CBT: {m.autoObjScore.toFixed(1)}/{m.autoObjTotal.toFixed(0)}{" "}
                                        pts
                                    </span>
                                    <span className="font-bold px-2.5 py-1 rounded-md border text-emerald-800 bg-emerald-50 border-emerald-200">
                                        Practical: {(m.effectiveScore - m.autoObjScore).toFixed(1)}{" "}
                                        pts
                                    </span>
                                </>
                            ) : (
                                <>
                                    <span className="font-bold px-2.5 py-1 rounded-md border text-indigo-800 bg-indigo-50 border-indigo-200 flex items-center gap-1">
                                        <Monitor className="h-3.5 w-3.5 text-indigo-600" />
                                        CBT (Auto): {m.autoObjScore.toFixed(1)} /{" "}
                                        {m.autoObjTotal.toFixed(0)} pts (
                                        {m.autoObjPercentage.toFixed(0)}%)
                                    </span>
                                    <span className="font-bold px-2.5 py-1 rounded-md border text-amber-800 bg-amber-50 border-amber-200 flex items-center gap-1">
                                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                                        Practical: Pending Teacher Review
                                    </span>
                                </>
                            )}

                            <span className="text-slate-600 font-semibold flex items-center gap-1 ml-auto">
                                <Calendar className="h-3.5 w-3.5" />
                                {submission.submittedAt
                                    ? formatDate(submission.submittedAt)
                                    : submission.rejectedAt
                                        ? `Rejected ${formatDate(submission.rejectedAt)}`
                                        : "—"}
                            </span>
                        </div>

                        {/* EXPANDABLE BREAKDOWN */}
                        <div className="mt-3 pt-3 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setExpanded((v) => !v)}
                                className={cn(
                                    "flex items-center gap-1.5 text-xs font-bold transition-colors",
                                    themeColor === "emerald"
                                        ? "text-emerald-700 hover:text-emerald-800"
                                        : "text-indigo-700 hover:text-indigo-800"
                                )}
                            >
                                {expanded ? (
                                    <ChevronUp className="h-4 w-4" />
                                ) : (
                                    <ChevronDown className="h-4 w-4" />
                                )}
                                {expanded
                                    ? "Hide Candidate Script & Breakdown"
                                    : "Inspect Candidate Script & Question Breakdown"}
                            </button>

                            {expanded && (
                                <div className="mt-3.5 space-y-3">
                                    {loadingScript ? (
                                        <div className="p-8 flex flex-col items-center justify-center gap-2.5 bg-slate-50 rounded-2xl border border-slate-200">
                                            <Loader2 className="h-6 w-6 animate-spin text-primary" />
                                            <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                                                Loading practical submission &amp; attachments...
                                            </p>
                                        </div>
                                    ) : submission.answers.length === 0 ? (
                                        <p className="text-xs text-slate-600 italic">
                                            No individual question breakdown recorded.
                                        </p>
                                    ) : m.examType === "CBE" ? (
                                        <div className="space-y-4">
                                            <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/30 space-y-3">
                                                <div className="flex items-center justify-between gap-2 border-b border-indigo-200/60 pb-2 flex-wrap">
                                                    <span className="font-black text-indigo-950 text-xs uppercase flex items-center gap-1.5">
                                                        <Monitor className="h-4 w-4 text-indigo-600" />
                                                        Part 1: CBT Objective Questions (Auto-Graded)
                                                    </span>
                                                    <span className="text-[11px] font-bold text-indigo-800 bg-white border border-indigo-200 px-2.5 py-0.5 rounded-md">
                                                        {m.objCorrectCount}/
                                                        {m.objectiveAnswers.length} Correct ·{" "}
                                                        {m.autoObjScore.toFixed(1)} /{" "}
                                                        {m.autoObjTotal.toFixed(0)} pts
                                                    </span>
                                                </div>
                                                <div className="space-y-2.5">
                                                    {m.objectiveAnswers.map((answer, i) => (
                                                        <ObjectiveAnswerItem
                                                            key={answer.questionId || i}
                                                            answer={answer}
                                                            index={i}
                                                            examQuestions={
                                                                submission.exam.questions
                                                            }
                                                        />
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/30 space-y-3">
                                                <div className="flex items-center justify-between gap-2 border-b border-amber-200/60 pb-2 flex-wrap">
                                                    <span className="font-black text-amber-950 text-xs uppercase flex items-center gap-1.5">
                                                        <FileText className="h-4 w-4 text-amber-600" />
                                                        Part 2: CBP Practical Tasks (Manual Grading)
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            "text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-md border flex items-center gap-1",
                                                            m.isManuallyGraded
                                                                ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                                                                : "bg-amber-100 text-amber-800 border-amber-300"
                                                        )}
                                                    >
                                                        {m.isManuallyGraded ? (
                                                            <CheckCircle className="h-3 w-3" />
                                                        ) : (
                                                            <Clock className="h-3 w-3" />
                                                        )}
                                                        {m.isManuallyGraded
                                                            ? "Graded by Teacher"
                                                            : "Awaiting Teacher Review"}
                                                    </span>
                                                </div>
                                                <div className="space-y-3">
                                                    {m.practicalAnswers.map((answer, i) => (
                                                        <PracticalAnswerItem
                                                            key={answer.questionId || i}
                                                            answer={answer}
                                                            index={i}
                                                            isGraded={m.isManuallyGraded}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        submission.answers.map((answer, i) => {
                                            const isPractical = isPracticalAnswerItem(answer);
                                            if (isPractical) {
                                                return (
                                                    <PracticalAnswerItem
                                                        key={answer.questionId || i}
                                                        answer={answer}
                                                        index={i}
                                                        isGraded={m.isManuallyGraded}
                                                    />
                                                );
                                            }
                                            return (
                                                <ObjectiveAnswerItem
                                                    key={answer.questionId || i}
                                                    answer={answer}
                                                    index={i}
                                                    examQuestions={submission.exam.questions}
                                                />
                                            );
                                        })
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </Card>
    );
}

// ─── Main Client Component ────────────────────────────────────────────────────

export function StudentCBTClient({
    exams,
    submissions,
    studentName,
    className,
    schoolName,
}: {
    exams: ExamForStudent[];
    submissions: SubmissionData[];
    studentName: string;
    className?: string;
    schoolName?: string;
}) {
    const searchParams = useSearchParams();

    const isAssignment = (itemType?: string | null) => {
        const t = (itemType || "CBT").toUpperCase();
        return t === "ASSIGNMENT" || t.startsWith("ASSIGNMENT");
    };

    const assignments = useMemo(() => {
        return exams.filter((e) => isAssignment(e.assessmentType));
    }, [exams]);

    const testExams = useMemo(() => {
        return exams.filter((e) => !isAssignment(e.assessmentType));
    }, [exams]);

    const assignmentSubmissions = useMemo(() => {
        return submissions.filter((s) => isAssignment((s.exam as any)?.assessmentType));
    }, [submissions]);

    const testExamSubmissions = useMemo(() => {
        return submissions.filter((s) => !isAssignment((s.exam as any)?.assessmentType));
    }, [submissions]);

    const [activeHub, setActiveHub] = useState<"assignments" | "tests" | "all-results">(
        () => {
            const h = searchParams.get("hub")?.toLowerCase();
            if (h === "all-results" || h === "unified") return "all-results";
            if (h === "exam" || h === "test" || h === "tests") return "tests";
            if (h === "assignment" || h === "assignments") return "assignments";
            return assignments.length > 0 && testExams.length === 0
                ? "assignments"
                : testExams.length > 0 && assignments.length === 0
                    ? "tests"
                    : "assignments";
        }
    );
    const [activeSubTab, setActiveSubTab] = useState<"list" | "results">(() => {
        const t = searchParams.get("tab")?.toLowerCase();
        if (t === "results") return "results";
        return "list";
    });
    const [focusedSubmissionId, setFocusedSubmissionId] = useState<string | null>(null);
    const [nowTick, setNowTick] = useState<number>(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNowTick(Date.now()), 15_000);
        return () => clearInterval(timer);
    }, []);

    // Search and filter state
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "SUBMITTED">("ALL");
    const [unifiedTypeFilter, setUnifiedTypeFilter] = useState<
        "ALL" | "ASSIGNMENTS" | "TESTS"
    >("ALL");

    const switchHub = (
        hub: "assignments" | "tests" | "all-results",
        subTab: "list" | "results" = "list",
        focusSubId: string | null = null
    ) => {
        setActiveHub(hub);
        setActiveSubTab(subTab);
        setFocusedSubmissionId(focusSubId);
        if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            url.searchParams.set("hub", hub);
            url.searchParams.set("tab", subTab);
            window.history.replaceState(null, "", url.toString());
        }
    };

    // Filtered lists
    const filteredAssignments = useMemo(() => {
        return assignments.filter((item) => {
            const matchesSearch =
                !searchQuery ||
                item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.subject.name.toLowerCase().includes(searchQuery.toLowerCase());
            if (!matchesSearch) return false;
            if (statusFilter === "PENDING") return !item.submission;
            if (statusFilter === "SUBMITTED") return !!item.submission;
            return true;
        });
    }, [assignments, searchQuery, statusFilter]);

    const filteredTestExams = useMemo(() => {
        return testExams.filter((item) => {
            const matchesSearch =
                !searchQuery ||
                item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.subject.name.toLowerCase().includes(searchQuery.toLowerCase());
            if (!matchesSearch) return false;
            if (statusFilter === "PENDING") return !item.submission;
            if (statusFilter === "SUBMITTED") return !!item.submission;
            return true;
        });
    }, [testExams, searchQuery, statusFilter]);

    const filteredUnifiedSubmissions = useMemo(() => {
        return submissions.filter((sub) => {
            const isAssn = isAssignment((sub.exam as any)?.assessmentType);
            if (unifiedTypeFilter === "ASSIGNMENTS" && !isAssn) return false;
            if (unifiedTypeFilter === "TESTS" && isAssn) return false;
            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                if (
                    !sub.exam.title.toLowerCase().includes(q) &&
                    !sub.exam.subject.name.toLowerCase().includes(q)
                ) {
                    return false;
                }
            }
            return true;
        });
    }, [submissions, unifiedTypeFilter, searchQuery]);

    // Metrics for Assignment Hub
    const assignmentStats = useMemo(() => {
        const total = assignments.length;
        const submitted = assignments.filter((a) => !!a.submission).length;
        const pending = total - submitted;
        const avgScore =
            assignmentSubmissions.length > 0
                ? assignmentSubmissions.reduce((acc, s) => {
                    const m = computeSubmissionMetrics(s);
                    return acc + m.effectivePercentage;
                }, 0) / assignmentSubmissions.length
                : 0;
        return { total, submitted, pending, avgScore };
    }, [assignments, assignmentSubmissions]);

    // Metrics for Test/Exam Hub
    const testStats = useMemo(() => {
        const total = testExams.length;
        const completed = testExamSubmissions.length;
        const passedCount = testExamSubmissions.filter((s) => {
            const m = computeSubmissionMetrics(s);
            return m.isPassed;
        }).length;
        const passRate = completed > 0 ? (passedCount / completed) * 100 : 0;
        const avgScore =
            completed > 0
                ? testExamSubmissions.reduce((acc, s) => {
                    const m = computeSubmissionMetrics(s);
                    return acc + m.effectivePercentage;
                }, 0) / completed
                : 0;
        return { total, completed, passRate, avgScore };
    }, [testExams, testExamSubmissions]);

    // Metrics for Unified Analytics
    const unifiedStats = useMemo(() => {
        const totalCompleted = submissions.length;
        const passedCount = submissions.filter((s) => {
            const m = computeSubmissionMetrics(s);
            return m.isPassed;
        }).length;
        const passRate = totalCompleted > 0 ? (passedCount / totalCompleted) * 100 : 0;
        const avgScore =
            totalCompleted > 0
                ? submissions.reduce((acc, s) => {
                    const m = computeSubmissionMetrics(s);
                    return acc + m.effectivePercentage;
                }, 0) / totalCompleted
                : 0;
        const highestPct =
            totalCompleted > 0
                ? Math.max(
                    ...submissions.map(
                        (s) => computeSubmissionMetrics(s).effectivePercentage
                    )
                )
                : 0;
        return { totalCompleted, passedCount, passRate, avgScore, highestPct };
    }, [submissions]);

    return (
        <div className="space-y-6">
            {/* ─── HERO PAGE HEADER ───────────────────────────────────────────── */}
            <div className="rounded-3xl bg-white shadow-sm p-5 sm:p-7 border-2 border-primary ring-2 ring-primary/15 ring-offset-2 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wider uppercase bg-primary/10 text-primary border border-primary/20">
                            <GraduationCap className="h-3.5 w-3.5" /> Assessment &amp; CBT Hub
                        </span>
                        {className && (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                {className}
                            </span>
                        )}
                    </div>
                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                        Coursework &amp; Examination Portal
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-700 font-medium leading-relaxed max-w-2xl">
                        Access class assignments, track upcoming CBT test windows, and inspect detailed question-by-question grading for{" "}
                        <span className="font-bold text-slate-900">{studentName}</span>
                        {schoolName ? (
                            <>
                                {" "}
                                at <span className="font-bold text-primary">{schoolName}</span>
                            </>
                        ) : null}
                        .
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <Button
                        type="button"
                        onClick={() =>
                            activeHub === "all-results"
                                ? switchHub("assignments", "list")
                                : switchHub("all-results", "results")
                        }
                        variant={activeHub === "all-results" ? "default" : "outline"}
                        className={cn(
                            "h-10 px-4 rounded-xl text-xs font-bold gap-2 transition-all",
                            activeHub === "all-results"
                                ? "bg-primary text-white shadow-sm"
                                : "bg-white hover:bg-primary/5 text-primary border-primary/30"
                        )}
                    >
                        <BarChart3 className="h-4 w-4" />
                        Unified Result Analytics ({submissions.length})
                    </Button>

                    <Button
                        asChild
                        variant="outline"
                        className="h-10 px-4 rounded-xl text-xs font-bold gap-1.5 border-slate-200 text-slate-700 hover:bg-slate-50"
                    >
                        <Link href="/student">
                            <ArrowLeft className="h-4 w-4" /> Dashboard
                        </Link>
                    </Button>
                </div>
            </div>

            {/* ─── TWO DISTINCT SUB-HUB CARDS ─────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                {/* CARD 1: ASSIGNMENT HUB */}
                <div
                    onClick={() =>
                        switchHub(
                            "assignments",
                            activeHub === "assignments" ? activeSubTab : "list"
                        )
                    }
                    className={cn(
                        "cursor-pointer relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-all border border-t-4 border-t-emerald-600",
                        activeHub === "assignments"
                            ? "bg-white border-emerald-500 shadow-lg ring-2 ring-emerald-500/15"
                            : "bg-white border-slate-200 hover:border-emerald-300 hover:shadow-md"
                    )}
                >
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                            <div
                                className={cn(
                                    "h-11 w-11 rounded-2xl flex items-center justify-center font-black transition-colors",
                                    activeHub === "assignments"
                                        ? "bg-emerald-600 text-white shadow-sm"
                                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                )}
                            >
                                <BookOpenCheck className="h-5 w-5" />
                            </div>
                            <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                                    Coursework Hub
                                </span>
                                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight mt-0.5">
                                    Assignment Hub
                                </h2>
                                <p className="text-xs text-slate-700 font-medium">
                                    Homework, Classwork &amp; Practical Tasks
                                </p>
                            </div>
                        </div>

                        {activeHub === "assignments" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white shadow-xs">
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                                Active
                            </span>
                        ) : (
                            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                                Open <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                        )}
                    </div>

                    {/* Live Assignment Metrics */}
                    <div className="grid grid-cols-4 gap-2 py-3 border-y border-emerald-100 mb-4 bg-emerald-50/40 rounded-xl px-3">
                        <div className="text-center">
                            <p className="text-[11px] font-bold text-slate-700 uppercase">
                                Total
                            </p>
                            <p className="text-lg font-black text-slate-900">
                                {assignmentStats.total}
                            </p>
                        </div>
                        <div className="text-center">
                            <p className="text-[11px] font-bold text-emerald-700 uppercase">
                                Submitted
                            </p>
                            <p className="text-lg font-black text-emerald-800">
                                {assignmentStats.submitted}
                            </p>
                        </div>
                        <div className="text-center">
                            <p className="text-[11px] font-bold text-amber-700 uppercase">
                                Pending
                            </p>
                            <p className="text-lg font-black text-amber-800">
                                {assignmentStats.pending}
                            </p>
                        </div>
                        <div className="text-center">
                            <p className="text-[11px] font-bold text-slate-700 uppercase">
                                Avg Score
                            </p>
                            <p className="text-lg font-black text-slate-900">
                                {assignmentStats.avgScore.toFixed(0)}%
                            </p>
                        </div>
                    </div>

                    {/* In-Card Sub-Tabs */}
                    <div
                        className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => switchHub("assignments", "list")}
                            className={cn(
                                "flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                                activeHub === "assignments" && activeSubTab === "list"
                                    ? "bg-emerald-600 text-white shadow-xs"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                            )}
                        >
                            <BookOpenCheck className="h-3.5 w-3.5" />
                            Assignments ({assignments.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => switchHub("assignments", "results")}
                            className={cn(
                                "flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                                activeHub === "assignments" && activeSubTab === "results"
                                    ? "bg-emerald-600 text-white shadow-xs"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                            )}
                        >
                            <BarChart3 className="h-3.5 w-3.5" />
                            Results ({assignmentSubmissions.length})
                        </button>
                    </div>
                </div>

                {/* CARD 2: TEST & EXAM HUB */}
                <div
                    onClick={() =>
                        switchHub("tests", activeHub === "tests" ? activeSubTab : "list")
                    }
                    className={cn(
                        "cursor-pointer relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-all border border-t-4 border-t-indigo-600",
                        activeHub === "tests"
                            ? "bg-white border-indigo-500 shadow-lg ring-2 ring-indigo-500/15"
                            : "bg-white border-slate-200 hover:border-indigo-300 hover:shadow-md"
                    )}
                >
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                            <div
                                className={cn(
                                    "h-11 w-11 rounded-2xl flex items-center justify-center font-black transition-colors",
                                    activeHub === "tests"
                                        ? "bg-indigo-600 text-white shadow-sm"
                                        : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                )}
                            >
                                <Monitor className="h-5 w-5" />
                            </div>
                            <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-100/80 px-2 py-0.5 rounded-md">
                                    Examination Hub
                                </span>
                                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight mt-0.5">
                                    Test / Exam Hub
                                </h2>
                                <p className="text-xs text-slate-700 font-medium">
                                    CBT, CBP &amp; Scheduled Examinations
                                </p>
                            </div>
                        </div>

                        {activeHub === "tests" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-600 text-white shadow-xs">
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                                Active
                            </span>
                        ) : (
                            <span className="text-xs font-bold text-indigo-700 flex items-center gap-1">
                                Open <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                        )}
                    </div>

                    {/* Live Test/Exam Metrics */}
                    <div className="grid grid-cols-4 gap-2 py-3 border-y border-indigo-100 mb-4 bg-indigo-50/40 rounded-xl px-3">
                        <div className="text-center">
                            <p className="text-[11px] font-bold text-slate-700 uppercase">
                                Scheduled
                            </p>
                            <p className="text-lg font-black text-slate-900">
                                {testStats.total}
                            </p>
                        </div>
                        <div className="text-center">
                            <p className="text-[11px] font-bold text-indigo-700 uppercase">
                                Completed
                            </p>
                            <p className="text-lg font-black text-indigo-800">
                                {testStats.completed}
                            </p>
                        </div>
                        <div className="text-center">
                            <p className="text-[11px] font-bold text-emerald-700 uppercase">
                                Pass Rate
                            </p>
                            <p className="text-lg font-black text-emerald-800">
                                {testStats.passRate.toFixed(0)}%
                            </p>
                        </div>
                        <div className="text-center">
                            <p className="text-[11px] font-bold text-slate-700 uppercase">
                                Avg Score
                            </p>
                            <p className="text-lg font-black text-slate-900">
                                {testStats.avgScore.toFixed(0)}%
                            </p>
                        </div>
                    </div>

                    {/* In-Card Sub-Tabs */}
                    <div
                        className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-1"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            onClick={() => switchHub("tests", "list")}
                            className={cn(
                                "flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                                activeHub === "tests" && activeSubTab === "list"
                                    ? "bg-indigo-600 text-white shadow-xs"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                            )}
                        >
                            <Monitor className="h-3.5 w-3.5" />
                            Tests &amp; Exams ({testExams.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => switchHub("tests", "results")}
                            className={cn(
                                "flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5",
                                activeHub === "tests" && activeSubTab === "results"
                                    ? "bg-indigo-600 text-white shadow-xs"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                            )}
                        >
                            <BarChart3 className="h-3.5 w-3.5" />
                            Results ({testExamSubmissions.length})
                        </button>
                    </div>
                </div>
            </div>

            {/* ─── FILTER & SEARCH BAR ────────────────────────────────────────── */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
                    <Input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                            activeHub === "assignments"
                                ? "Search assignments by title or subject..."
                                : activeHub === "tests"
                                    ? "Search tests and examinations by title or subject..."
                                    : "Search all graded assessments by title or subject..."
                        }
                        className="pl-10 h-10 rounded-xl bg-white border-slate-200 text-xs sm:text-sm font-medium text-slate-900"
                    />
                </div>

                {activeHub === "all-results" ? (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1 shrink-0">
                            <Filter className="h-3.5 w-3.5" /> Type:
                        </span>
                        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
                            {(
                                [
                                    { key: "ALL", label: "All" },
                                    { key: "ASSIGNMENTS", label: "Assignments" },
                                    { key: "TESTS", label: "Tests & Exams" },
                                ] as const
                            ).map((t) => (
                                <button
                                    key={t.key}
                                    type="button"
                                    onClick={() => setUnifiedTypeFilter(t.key)}
                                    className={cn(
                                        "flex-1 sm:flex-initial px-3 py-1 text-xs font-bold rounded-lg transition-all",
                                        unifiedTypeFilter === t.key
                                            ? "bg-primary text-white shadow-xs"
                                            : "text-slate-700 hover:text-slate-900"
                                    )}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1 shrink-0">
                            <Filter className="h-3.5 w-3.5" /> Status:
                        </span>
                        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full sm:w-auto">
                            {(["ALL", "PENDING", "SUBMITTED"] as const).map((status) => (
                                <button
                                    key={status}
                                    type="button"
                                    onClick={() => setStatusFilter(status)}
                                    className={cn(
                                        "flex-1 sm:flex-initial px-3 py-1 text-xs font-bold rounded-lg transition-all",
                                        statusFilter === status
                                            ? "bg-white text-slate-900 shadow-xs"
                                            : "text-slate-700 hover:text-slate-900"
                                    )}
                                >
                                    {status === "ALL"
                                        ? "All"
                                        : status === "PENDING"
                                            ? "Pending"
                                            : "Submitted"}
                                </button>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* ─── ACTIVE SUB-HUB VIEW: ASSIGNMENT HUB ───────────────────────── */}
            {activeHub === "assignments" && (
                <div className="space-y-4 animate-in fade-in duration-300">
                    {activeSubTab === "list" && (
                        <div>
                            {filteredAssignments.length === 0 ? (
                                <div className="bg-white border-2 border-dashed border-emerald-200 rounded-3xl p-12 text-center">
                                    <div className="h-14 w-14 bg-emerald-50 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-emerald-200">
                                        <BookOpenCheck className="h-7 w-7" />
                                    </div>
                                    <h4 className="text-base font-black text-slate-900">
                                        No Assignments Found
                                    </h4>
                                    <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-sm mx-auto">
                                        {searchQuery || statusFilter !== "ALL"
                                            ? "Try resetting your search query or status filter."
                                            : "You do not have any assignments scheduled for your class arm right now."}
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                                    {filteredAssignments.map((assignment) => (
                                        <AssignmentCard
                                            key={assignment.id}
                                            assignment={assignment}
                                            nowMs={nowTick}
                                            onViewResult={() =>
                                                switchHub(
                                                    "assignments",
                                                    "results",
                                                    assignment.submission?.id || null
                                                )
                                            }
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {activeSubTab === "results" && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
                                        <Trophy className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                            Assignments Submitted
                                        </p>
                                        <p className="text-2xl font-black text-slate-900">
                                            {assignmentSubmissions.length}
                                        </p>
                                    </div>
                                </div>

                                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-teal-600 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-11 w-11 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0 border border-teal-200">
                                        <Target className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                            Average Score
                                        </p>
                                        <p className="text-2xl font-black text-slate-900">
                                            {assignmentStats.avgScore.toFixed(1)}%
                                        </p>
                                    </div>
                                </div>

                                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-11 w-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 border border-primary/20">
                                        <CheckCircle2 className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                            Passing Submissions
                                        </p>
                                        <p className="text-2xl font-black text-slate-900">
                                            {
                                                assignmentSubmissions.filter(
                                                    (s) =>
                                                        computeSubmissionMetrics(s).isPassed
                                                ).length
                                            }
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {assignmentSubmissions.length === 0 ? (
                                <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                                    <div className="h-14 w-14 bg-slate-100 text-slate-500 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                        <BarChart3 className="h-7 w-7" />
                                    </div>
                                    <p className="text-slate-900 font-bold text-base">
                                        No assignment results recorded yet
                                    </p>
                                    <p className="text-slate-600 text-xs sm:text-sm mt-1">
                                        Once you complete and submit an assignment, your grades and
                                        question feedback will appear here.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-3.5">
                                    {assignmentSubmissions.map((sub) => (
                                        <AnalyticsCard
                                            key={sub.id}
                                            submission={sub}
                                            themeColor="emerald"
                                            defaultExpanded={focusedSubmissionId === sub.id}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ─── ACTIVE SUB-HUB VIEW: TEST & EXAM HUB ───────────────────────── */}
            {activeHub === "tests" && (
                <div className="space-y-4 animate-in fade-in duration-300">
                    {/* CBT Desktop Application Banner */}
                    <Card className="bg-slate-900 text-white rounded-3xl border border-indigo-900/40 p-5 sm:p-6 relative overflow-hidden shadow-md">
                        <div className="flex items-center justify-between gap-4 flex-wrap relative z-10">
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 text-indigo-300 font-bold uppercase text-[11px] tracking-wider">
                                    <Monitor className="h-4 w-4" /> Official Examination Clients
                                </div>
                                <h2 className="text-lg sm:text-xl font-black tracking-tight">
                                    Web CBT Player (v{CBT_RELEASE.version}) &amp; SchMgt UniPort (v{UNIPORT_RELEASE.version})
                                </h2>
                                <p className="text-slate-300 text-xs sm:text-sm max-w-2xl leading-relaxed">
                                    Launch the Web CBT Player right in your browser with automatic sign-in, or
                                    download <strong className="text-white">SchMgt UniPort</strong> (which replaces the standalone CBT App from v{CBT_RELEASE.version} onward) for offline Windows &amp; Android exams.
                                </p>
                            </div>
                            <div className="flex items-center gap-2.5 flex-wrap">
                                <Button
                                    asChild
                                    size="sm"
                                    className="bg-emerald-400 text-slate-950 hover:bg-emerald-300 font-black uppercase tracking-wider text-[11px] px-4 py-2.5 h-10 rounded-xl shadow-sm"
                                >
                                    <a href="/cbt-app/index.html?sso=1">
                                        <Monitor className="h-3.5 w-3.5 mr-2" /> Launch Web CBT Player
                                    </a>
                                </Button>
                                <Button
                                    asChild
                                    size="sm"
                                    className="bg-white text-slate-900 hover:bg-slate-100 font-bold uppercase tracking-wider text-[11px] px-4 py-2.5 h-10 rounded-xl shadow-sm"
                                >
                                    <a
                                        href={UNIPORT_RELEASE.downloads.x64}
                                        download
                                    >
                                        <Download className="h-3.5 w-3.5 mr-2" /> UniPort Win x64
                                        (v{UNIPORT_RELEASE.version})
                                    </a>
                                </Button>
                                <Button
                                    asChild
                                    size="sm"
                                    className="bg-indigo-900/80 text-white hover:bg-indigo-800 font-bold uppercase tracking-wider text-[11px] px-4 py-2.5 h-10 rounded-xl border border-indigo-700/60 shadow-sm"
                                >
                                    <a
                                        href={UNIPORT_RELEASE.downloads.x86}
                                        download
                                    >
                                        <Download className="h-3.5 w-3.5 mr-2" /> UniPort Win x86
                                        (v{UNIPORT_RELEASE.version})
                                    </a>
                                </Button>
                                <Button
                                    asChild
                                    size="sm"
                                    className="bg-emerald-600 text-white hover:bg-emerald-700 font-bold uppercase tracking-wider text-[11px] px-4 py-2.5 h-10 rounded-xl shadow-sm"
                                >
                                    <a
                                        href={UNIPORT_RELEASE.downloads.android}
                                        download
                                    >
                                        <Smartphone className="h-3.5 w-3.5 mr-2" /> UniPort Android APK
                                    </a>
                                </Button>
                                <CbtInstallGuideModal>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        className="bg-white/10 text-white hover:bg-white/20 border-white/20 font-bold text-[11px] px-3.5 py-2.5 h-10 rounded-xl"
                                    >
                                        <HelpCircle className="h-3.5 w-3.5 mr-1.5 text-indigo-300" />{" "}
                                        Install Guide
                                    </Button>
                                </CbtInstallGuideModal>
                            </div>
                        </div>
                    </Card>

                    {/* View: My Tests & Exams (Same 2-Column Grid as Assignment Hub) */}
                    {activeSubTab === "list" && (
                        <div>
                            {filteredTestExams.length === 0 ? (
                                <div className="bg-white border-2 border-dashed border-indigo-200 rounded-3xl p-12 text-center">
                                    <div className="h-14 w-14 bg-indigo-50 text-indigo-700 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-indigo-200">
                                        <Monitor className="h-7 w-7" />
                                    </div>
                                    <h4 className="text-base font-black text-slate-900">
                                        No Tests or Exams Scheduled
                                    </h4>
                                    <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-sm mx-auto">
                                        {searchQuery || statusFilter !== "ALL"
                                            ? "Try resetting your search query or status filter."
                                            : "Check back when your teachers publish the upcoming exam timetable."}
                                    </p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                                    {filteredTestExams.map((exam) => (
                                        <ExamCard
                                            key={exam.id}
                                            exam={exam}
                                            nowMs={nowTick}
                                            onViewResult={() =>
                                                switchHub(
                                                    "tests",
                                                    "results",
                                                    exam.submission?.id || null
                                                )
                                            }
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {/* View: Test & Exam Results Analytics */}
                    {activeSubTab === "results" && (
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-11 w-11 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0 border border-indigo-200">
                                        <Trophy className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                            Exams Completed
                                        </p>
                                        <p className="text-2xl font-black text-slate-900">
                                            {testStats.completed}
                                        </p>
                                    </div>
                                </div>

                                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-blue-600 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-11 w-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 border border-blue-200">
                                        <Target className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                            Average Score
                                        </p>
                                        <p className="text-2xl font-black text-slate-900">
                                            {testStats.avgScore.toFixed(1)}%
                                        </p>
                                    </div>
                                </div>

                                <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200">
                                        <CheckCircle2 className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <p className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">
                                            Pass Rate
                                        </p>
                                        <p className="text-2xl font-black text-slate-900">
                                            {testStats.passRate.toFixed(0)}%
                                        </p>
                                    </div>
                                </div>
                            </div>

                            {testExamSubmissions.length === 0 ? (
                                <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                                    <div className="h-14 w-14 bg-slate-100 text-slate-500 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                        <BarChart3 className="h-7 w-7" />
                                    </div>
                                    <p className="text-slate-900 font-bold text-base">
                                        No examination results yet
                                    </p>
                                    <p className="text-slate-600 text-xs sm:text-sm mt-1">
                                        Your examination scores will appear here after you complete
                                        your tests on the CBT desktop or Android app.
                                    </p>
                                </div>
                            ) : (
                                <div className="space-y-3.5">
                                    {testExamSubmissions.map((sub) => (
                                        <AnalyticsCard
                                            key={sub.id}
                                            submission={sub}
                                            themeColor="indigo"
                                            defaultExpanded={focusedSubmissionId === sub.id}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ─── ACTIVE SUB-HUB VIEW: UNIFIED RESULT ANALYTICS ──────────────── */}
            {activeHub === "all-results" && (
                <div className="space-y-4 animate-in fade-in duration-300">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-primary p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
                                Total Completed
                            </p>
                            <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1 tabular-nums">
                                {unifiedStats.totalCompleted}
                            </p>
                            <p className="text-xs font-semibold text-primary mt-1">
                                Assignments &amp; Exams
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-indigo-600 p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
                                Overall Mean Score
                            </p>
                            <p className="text-2xl sm:text-3xl font-black text-indigo-900 mt-1 tabular-nums">
                                {unifiedStats.avgScore.toFixed(1)}%
                            </p>
                            <p className="text-xs font-semibold text-slate-700 mt-1">
                                Combined average
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-emerald-600 p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                                Overall Pass Rate
                            </p>
                            <p className="text-2xl sm:text-3xl font-black text-emerald-900 mt-1 tabular-nums">
                                {unifiedStats.passRate.toFixed(0)}%
                            </p>
                            <p className="text-xs font-semibold text-slate-700 mt-1">
                                {unifiedStats.passedCount} passed assessments
                            </p>
                        </div>

                        <div className="bg-white rounded-2xl border border-slate-200 border-t-4 border-t-amber-500 p-4 shadow-sm">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                                Best Performance
                            </p>
                            <p className="text-2xl sm:text-3xl font-black text-amber-900 mt-1 tabular-nums">
                                {unifiedStats.highestPct.toFixed(1)}%
                            </p>
                            <p className="text-xs font-semibold text-slate-700 mt-1">
                                Highest recorded percentage
                            </p>
                        </div>
                    </div>

                    {filteredUnifiedSubmissions.length === 0 ? (
                        <div className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                            <div className="h-14 w-14 bg-slate-100 text-slate-500 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                <Award className="h-7 w-7" />
                            </div>
                            <p className="text-slate-900 font-bold text-base">
                                No matching assessment results
                            </p>
                            <p className="text-slate-600 text-xs sm:text-sm mt-1">
                                Complete an assignment or CBT examination to view unified
                                performance analytics here.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-3.5">
                            {filteredUnifiedSubmissions.map((sub) => {
                                const isAssn = isAssignment(
                                    (sub.exam as any)?.assessmentType
                                );
                                return (
                                    <AnalyticsCard
                                        key={sub.id}
                                        submission={sub}
                                        themeColor={isAssn ? "emerald" : "indigo"}
                                    />
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
