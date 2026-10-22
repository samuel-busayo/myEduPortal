"use client";

import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Monitor, BookOpen, Clock, CheckCircle2, ChevronDown, ChevronUp,
    Calendar, AlertTriangle, Trophy, Target, BarChart3, Download,
    BookOpenCheck, Search, Filter, Sparkles, Award, Layers, ArrowRight,
    CheckCircle, XCircle, HelpCircle, FileText
} from "lucide-react";
import { PracticalSubmissionViewer } from "@/components/cbt/practical-submission-viewer";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ExamForStudent {
    id: string;
    title: string;
    assessmentType?: string | null;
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
    submittedAt: string;
    exam: {
        title: string;
        totalScore: number;
        passMark?: number | null;
        assessmentType?: string | null;
        subject: { name: string };
        questions: { id: string; body: string; options: { id: string; label: string; body: string; isCorrect?: boolean }[] }[];
    };
    answers: {
        questionId: string;
        isCorrect: boolean | null;
        openAnswer?: string | null;
        fileUploadUrl?: string | null;
        fileUploadName?: string | null;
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

function formatDate(d: string) {
    return new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTime(d: string) {
    return new Date(d).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function getCountdown(startAt: string) {
    const diff = new Date(startAt).getTime() - Date.now();
    if (diff <= 0) return null;
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    if (h > 24) return `${Math.floor(h / 24)}d away`;
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m away`;
}

function getDueCountdown(endAt: string) {
    const diff = new Date(endAt).getTime() - Date.now();
    if (diff <= 0) return "Past Due";
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    if (h > 24) return `Due in ${Math.floor(h / 24)}d`;
    if (h > 0) return `Due in ${h}h ${m}m`;
    return `Due in ${m}m`;
}

// ─── Components ───────────────────────────────────────────────────────────────

function AssignmentCard({ assignment }: { assignment: ExamForStudent }) {
    const [showInstructions, setShowInstructions] = useState(false);
    const hasSubmission = !!assignment.submission;
    const dueLabel = getDueCountdown(assignment.endAt);
    const isPastDue = dueLabel === "Past Due";

    return (
        <Card className="bg-white rounded-2xl border border-emerald-100/80 shadow-sm hover:shadow-md transition-all overflow-hidden group">
            <div className="p-4 sm:p-5">
                <div className="flex items-start gap-3.5 sm:gap-4">
                    <div className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-105 ${
                        hasSubmission
                            ? "bg-emerald-500 text-white"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    }`}>
                        {hasSubmission ? <CheckCircle2 className="h-6 w-6" /> : <BookOpenCheck className="h-6 w-6" />}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-200">
                                        ASSIGNMENT
                                    </span>
                                    <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                        <BookOpen className="h-3 w-3 text-emerald-600" />
                                        {assignment.subject.name}
                                    </span>
                                </div>
                                <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug">
                                    {assignment.title}
                                </h3>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                                {hasSubmission ? (
                                    <span className="text-[11px] font-black uppercase px-2.5 py-1 rounded-lg border text-emerald-700 bg-emerald-50 border-emerald-200 flex items-center gap-1">
                                        <CheckCircle className="h-3.5 w-3.5" />
                                        {assignment.submission?.score !== null && assignment.submission?.score !== undefined
                                            ? `Submitted · ${(assignment.submission.score).toFixed(0)}/${assignment.totalScore} pts`
                                            : "Submitted · Ungraded"}
                                    </span>
                                ) : (
                                    <span className={`text-[11px] font-black uppercase px-2.5 py-1 rounded-lg border flex items-center gap-1 ${
                                        isPastDue
                                            ? "text-rose-600 bg-rose-50 border-rose-200"
                                            : "text-amber-700 bg-amber-50 border-amber-200"
                                    }`}>
                                        <Clock className="h-3.5 w-3.5" />
                                        {dueLabel}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3 mt-3 flex-wrap text-[11px]">
                            <span className="font-bold text-emerald-800 bg-emerald-50/80 border border-emerald-100 px-2.5 py-1 rounded-md">
                                {assignment._count.questions} Tasks / Questions · {assignment.totalScore} Marks
                            </span>
                            <span className="text-slate-500 font-semibold flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                Due by {formatDateTime(assignment.endAt)}
                            </span>
                        </div>

                        {assignment.instructions && (
                            <div className="mt-3">
                                <button
                                    onClick={() => setShowInstructions(v => !v)}
                                    className="flex items-center gap-1 text-[11px] text-emerald-700 hover:text-emerald-800 font-black uppercase tracking-wider transition-colors">
                                    {showInstructions ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                    {showInstructions ? "Hide Assignment Brief" : "Read Assignment Instructions"}
                                </button>
                                {showInstructions && (
                                    <div className="mt-2 text-xs text-slate-700 font-medium leading-relaxed bg-emerald-50/40 rounded-xl border border-emerald-100 p-3">
                                        {assignment.instructions}
                                    </div>
                                )}
                            </div>
                        )}

                        {!hasSubmission && (
                            <div className="mt-3 flex items-start gap-2.5 p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-600 text-xs">
                                <HelpCircle className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                                <div>
                                    <p className="font-bold text-slate-800">Complete and submit before deadline</p>
                                    <p className="text-[11px] text-slate-500 mt-0.5">
                                        Review the questions with your subject teacher or complete the online response to submit your coursework.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Card>
    );
}

function ExamCard({ exam }: { exam: ExamForStudent }) {
    const [showInstructions, setShowInstructions] = useState(false);
    const countdown = getCountdown(exam.startAt);
    const hasSubmission = !!exam.submission;

    const timeBadge = exam.isUpcoming
        ? { label: countdown ? `Starts in ${countdown}` : "Upcoming", className: "text-blue-700 bg-blue-50 border-blue-200" }
        : exam.isActive
            ? { label: "Active Now", className: "text-emerald-700 bg-emerald-50 border-emerald-200 animate-pulse" }
            : { label: "Closed", className: "text-slate-500 bg-slate-100 border-slate-200" };

    return (
        <Card className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden group">
            <div className="p-4 sm:p-5">
                <div className="flex items-start gap-3.5 sm:gap-4">
                    <div className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm transition-transform group-hover:scale-105 ${
                        hasSubmission
                            ? "bg-emerald-500 text-white"
                            : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                    }`}>
                        {hasSubmission ? <CheckCircle2 className="h-6 w-6" /> : <Monitor className="h-6 w-6" />}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 border border-indigo-200">
                                        {exam.assessmentType || "CBT EXAM"}
                                    </span>
                                    <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                                        <BookOpen className="h-3 w-3 text-indigo-600" />
                                        {exam.subject.name}
                                    </span>
                                </div>
                                <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug">
                                    {exam.title}
                                </h3>
                            </div>

                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-[11px] font-black uppercase px-2.5 py-1 rounded-lg border ${timeBadge.className}`}>
                                    {timeBadge.label}
                                </span>
                                {hasSubmission && (
                                    <span className="text-[11px] font-black uppercase px-2.5 py-1 rounded-lg border text-emerald-700 bg-emerald-50 border-emerald-200 flex items-center gap-1">
                                        <CheckCircle className="h-3.5 w-3.5" />
                                        {exam.submission?.score !== null && exam.submission?.score !== undefined
                                            ? `Submitted · ${(exam.submission.score).toFixed(0)}/${exam.totalScore} pts`
                                            : "Submitted · Ungraded"}
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3 mt-3 flex-wrap text-[11px]">
                            <span className="font-bold text-indigo-800 bg-indigo-50/80 border border-indigo-100 px-2.5 py-1 rounded-md">
                                {exam._count.questions} Questions · {exam.duration} mins · {exam.totalScore} pts
                            </span>
                            <span className="text-slate-500 font-semibold flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                                {formatDateTime(exam.startAt)} – {formatDateTime(exam.endAt)}
                            </span>
                        </div>

                        {exam.instructions && (
                            <div className="mt-3">
                                <button
                                    onClick={() => setShowInstructions(v => !v)}
                                    className="flex items-center gap-1 text-[11px] text-indigo-700 hover:text-indigo-800 font-black uppercase tracking-wider transition-colors">
                                    {showInstructions ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                    {showInstructions ? "Hide Instructions" : "Exam Instructions"}
                                </button>
                                {showInstructions && (
                                    <p className="mt-2 text-xs text-slate-700 font-medium leading-relaxed bg-slate-50 rounded-xl border border-slate-200 p-3">
                                        {exam.instructions}
                                    </p>
                                )}
                            </div>
                        )}

                        {!hasSubmission && (exam.isActive || exam.isUpcoming) && (
                            <div className="mt-3 flex items-start gap-2.5 p-3.5 bg-indigo-50/60 rounded-xl border border-indigo-100 text-slate-700">
                                <AlertTriangle className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-xs font-black text-slate-900 uppercase tracking-wider">
                                        Open the CBT Desktop Application to Sit this Exam
                                    </p>
                                    <p className="text-[11px] text-slate-600 font-medium mt-0.5">
                                        This exam is taken on the secure offline CBT desktop application. Once you submit, your score and detailed answers will sync here instantly.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Card>
    );
}

function AnalyticsCard({
    submission,
    themeColor = "indigo"
}: {
    submission: SubmissionData;
    themeColor?: "emerald" | "indigo";
}) {
    const [expanded, setExpanded] = useState(false);
    const isGraded = submission.status === "GRADED" && submission.score !== null && submission.score !== undefined;
    const passed = isGraded && (submission.percentage ?? 0) >= (submission.exam.passMark ?? 50);
    const correctCount = submission.answers.filter(a => a.isCorrect).length;
    const total = submission.answers.length;

    const accentBg = themeColor === "emerald" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-indigo-50 text-indigo-700 border-indigo-200";

    return (
        <Card className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all overflow-hidden">
            <div className="p-4 sm:p-5">
                <div className="flex items-start gap-3.5 sm:gap-4">
                    <div className={`h-12 w-12 rounded-2xl flex items-center justify-center shrink-0 font-black text-lg shadow-sm ${
                        !isGraded
                            ? "bg-amber-50 text-amber-600 border border-amber-200"
                            : passed
                            ? "bg-emerald-50 text-emerald-600 border border-emerald-200"
                            : "bg-rose-50 text-rose-600 border border-rose-200"
                    }`}>
                        {!isGraded ? <Clock className="h-6 w-6 text-amber-600" /> : (submission.grade || "A")}
                    </div>

                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                                <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-snug">
                                    {submission.exam.title}
                                </h3>
                                <p className="text-xs text-slate-500 font-bold uppercase tracking-wider mt-0.5 flex items-center gap-1">
                                    <BookOpen className="h-3 w-3 text-slate-400" />
                                    {submission.exam.subject.name}
                                </p>
                            </div>

                            <span className={`text-[11px] font-black uppercase px-2.5 py-1 rounded-lg border flex items-center gap-1 ${
                                !isGraded
                                    ? "text-amber-700 bg-amber-50 border-amber-200 animate-pulse"
                                    : passed
                                    ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                                    : "text-rose-600 bg-rose-50 border-rose-200"
                            }`}>
                                {!isGraded ? (
                                    <>
                                        <Clock className="h-3.5 w-3.5" />
                                        Ungraded · Pending Review
                                    </>
                                ) : (
                                    passed ? "Pass" : "Fail"
                                )}
                            </span>
                        </div>

                        <div className="flex items-center gap-3 mt-3 flex-wrap text-[11px]">
                            {isGraded ? (
                                <span className={`font-black px-2.5 py-1 rounded-md border ${accentBg}`}>
                                    {(submission.score ?? 0).toFixed(1)} / {submission.exam.totalScore} pts · {(submission.percentage ?? 0).toFixed(1)}%
                                </span>
                            ) : (
                                <span className="font-black px-2.5 py-1 rounded-md border text-amber-800 bg-amber-50 border-amber-200">
                                    Pending Teacher Grading · {submission.exam.totalScore} pts
                                </span>
                            )}
                            {isGraded && (
                                <span className="text-slate-500 font-bold flex items-center gap-1">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                    {correctCount}/{total} correct
                                </span>
                            )}
                            <span className="text-slate-400 font-semibold flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                {formatDate(submission.submittedAt)}
                            </span>
                        </div>

                        {/* Expandable breakdown */}
                        <div className="mt-3">
                            <button
                                onClick={() => setExpanded(v => !v)}
                                className={`flex items-center gap-1 text-[11px] font-black uppercase tracking-wider transition-colors ${
                                    themeColor === "emerald" ? "text-emerald-700 hover:text-emerald-800" : "text-indigo-700 hover:text-indigo-800"
                                }`}>
                                {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                                {expanded ? "Hide Detailed Breakdown" : "Review Questions & Answers"}
                            </button>

                            {expanded && (
                                <div className="mt-3 space-y-3">
                                    {submission.answers.length === 0 ? (
                                        <p className="text-xs text-slate-400 italic">No question breakdown recorded.</p>
                                    ) : (
                                        submission.answers.map((answer, i) => {
                                            const isPractical = (answer.question?.questionType || "").toUpperCase() === "PRACTICAL" || !!answer.openAnswer || !!answer.fileUploadUrl;
                                            
                                            if (isPractical) {
                                                return (
                                                    <div key={answer.questionId || i} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
                                                        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                                                            <span className="font-black text-slate-800 text-xs uppercase flex items-center gap-1">
                                                                Task {i + 1} · Practical Submission
                                                            </span>
                                                            {answer.question?.scoreValue !== undefined && (
                                                                <span className="text-[10px] font-bold text-slate-500 bg-white border border-slate-200 px-2 py-0.5 rounded">
                                                                    {answer.question.scoreValue} pts
                                                                </span>
                                                            )}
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

                                            return (
                                                <div
                                                    key={answer.questionId || i}
                                                    className={`p-3.5 rounded-xl border text-xs ${
                                                        answer.isCorrect
                                                            ? "bg-emerald-50/70 border-emerald-200"
                                                            : "bg-rose-50/70 border-rose-200"
                                                    }`}>
                                                    <div className="flex items-start gap-2">
                                                        <span className="font-black text-slate-500 shrink-0">{i + 1}.</span>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="font-bold text-slate-900 leading-snug">
                                                                {answer.question?.body || "Question body"}
                                                            </p>
                                                            <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                                                                <span className={`font-black text-[11px] flex items-center gap-1 ${
                                                                    answer.isCorrect ? "text-emerald-700" : "text-rose-600"
                                                                }`}>
                                                                    {answer.isCorrect ? <CheckCircle className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                                                                    Your response:{" "}
                                                                    <span className="font-semibold text-slate-800">
                                                                        {answer.selectedOption
                                                                            ? `(${answer.selectedOption.label}) ${answer.selectedOption.body}`
                                                                            : "Unanswered"}
                                                                    </span>
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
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
}: {
    exams: ExamForStudent[];
    submissions: SubmissionData[];
    studentName: string;
}) {
    // Partition assessments into assignments and testExams
    const assignments = useMemo(() => {
        return exams.filter(e => (e.assessmentType || "CBT").toUpperCase() === "ASSIGNMENT");
    }, [exams]);

    const testExams = useMemo(() => {
        return exams.filter(e => (e.assessmentType || "CBT").toUpperCase() !== "ASSIGNMENT");
    }, [exams]);

    const assignmentSubmissions = useMemo(() => {
        return submissions.filter(s => ((s.exam as any)?.assessmentType || "CBT").toUpperCase() === "ASSIGNMENT");
    }, [submissions]);

    const testExamSubmissions = useMemo(() => {
        return submissions.filter(s => ((s.exam as any)?.assessmentType || "CBT").toUpperCase() !== "ASSIGNMENT");
    }, [submissions]);

    // Active sub-hub and in-card subtab state
    const [activeHub, setActiveHub] = useState<"assignments" | "tests">("assignments");
    const [activeSubTab, setActiveSubTab] = useState<"list" | "results">("list");

    // Search and filter state
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "SUBMITTED">("ALL");

    const switchHub = (hub: "assignments" | "tests", subTab: "list" | "results" = "list") => {
        setActiveHub(hub);
        setActiveSubTab(subTab);
        if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            url.searchParams.set("hub", hub);
            url.searchParams.set("tab", subTab);
            window.history.replaceState(null, "", url.toString());
        }
    };

    // Filtered lists
    const filteredAssignments = useMemo(() => {
        return assignments.filter(item => {
            const matchesSearch = !searchQuery ||
                item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.subject.name.toLowerCase().includes(searchQuery.toLowerCase());
            if (!matchesSearch) return false;
            if (statusFilter === "PENDING") return !item.submission;
            if (statusFilter === "SUBMITTED") return !!item.submission;
            return true;
        });
    }, [assignments, searchQuery, statusFilter]);

    const filteredTestExams = useMemo(() => {
        return testExams.filter(item => {
            const matchesSearch = !searchQuery ||
                item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                item.subject.name.toLowerCase().includes(searchQuery.toLowerCase());
            if (!matchesSearch) return false;
            if (statusFilter === "PENDING") return !item.submission;
            if (statusFilter === "SUBMITTED") return !!item.submission;
            return true;
        });
    }, [testExams, searchQuery, statusFilter]);

    // Metrics for Assignment Hub
    const assignmentStats = useMemo(() => {
        const total = assignments.length;
        const submitted = assignments.filter(a => !!a.submission).length;
        const pending = total - submitted;
        const avgScore = assignmentSubmissions.length > 0
            ? assignmentSubmissions.reduce((acc, s) => acc + (s.percentage ?? 0), 0) / assignmentSubmissions.length
            : 0;
        return { total, submitted, pending, avgScore };
    }, [assignments, assignmentSubmissions]);

    // Metrics for Test/Exam Hub
    const testStats = useMemo(() => {
        const total = testExams.length;
        const completed = testExamSubmissions.length;
        const passedCount = testExamSubmissions.filter(s => (s.percentage ?? 0) >= (s.exam.passMark ?? 50)).length;
        const passRate = completed > 0 ? (passedCount / completed) * 100 : 0;
        const avgScore = completed > 0
            ? testExamSubmissions.reduce((acc, s) => acc + (s.percentage ?? 0), 0) / completed
            : 0;
        return { total, completed, passRate, avgScore };
    }, [testExams, testExamSubmissions]);

    return (
        <div className="space-y-6">
            {/* ─── TWO DISTINCT CARD MODALS (SUB-HUBS) ────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
                {/* CARD MODAL 1: ASSIGNMENT HUB */}
                <div
                    onClick={() => switchHub("assignments", activeHub === "assignments" ? activeSubTab : "list")}
                    className={`cursor-pointer relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-all border-2 ${
                        activeHub === "assignments"
                            ? "bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/50 border-emerald-500 shadow-xl shadow-emerald-500/10 ring-4 ring-emerald-500/10"
                            : "bg-white border-slate-200/90 hover:border-emerald-300 hover:shadow-lg opacity-85 hover:opacity-100"
                    }`}>
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                            <div className={`h-12 w-12 rounded-2xl flex items-center justify-center font-black transition-colors ${
                                activeHub === "assignments"
                                    ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30"
                                    : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}>
                                <BookOpenCheck className="h-6 w-6" />
                            </div>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md">
                                    Sub-Hub 1
                                </span>
                                <h2 className="text-xl font-black text-slate-900 tracking-tight">Assignment Hub</h2>
                                <p className="text-xs text-slate-500 font-medium">Homework, Coursework & Tasks</p>
                            </div>
                        </div>

                        {activeHub === "assignments" ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-600 text-white shadow-sm">
                                <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                                Active Hub
                            </span>
                        ) : (
                            <span className="text-xs font-bold text-slate-400 group-hover:text-emerald-600 flex items-center gap-1">
                                Open Hub <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                        )}
                    </div>

                    {/* Live Assignment Metrics */}
                    <div className="grid grid-cols-4 gap-2 py-3 border-y border-emerald-100/80 mb-4 bg-emerald-50/40 rounded-xl px-3">
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total</p>
                            <p className="text-lg font-black text-slate-800">{assignmentStats.total}</p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Submitted</p>
                            <p className="text-lg font-black text-emerald-700">{assignmentStats.submitted}</p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider">Pending</p>
                            <p className="text-lg font-black text-amber-700">{assignmentStats.pending}</p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avg Score</p>
                            <p className="text-lg font-black text-slate-800">{assignmentStats.avgScore.toFixed(0)}%</p>
                        </div>
                    </div>

                    {/* In-Card Sub-Tabs */}
                    <div className="flex items-center gap-2 pt-1" onClick={e => e.stopPropagation()}>
                        <button
                            onClick={() => switchHub("assignments", "list")}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                activeHub === "assignments" && activeSubTab === "list"
                                    ? "bg-emerald-600 text-white shadow-sm"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                            }`}>
                            <BookOpenCheck className="h-3.5 w-3.5" />
                            My Assignments ({assignments.length})
                        </button>
                        <button
                            onClick={() => switchHub("assignments", "results")}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                activeHub === "assignments" && activeSubTab === "results"
                                    ? "bg-emerald-600 text-white shadow-sm"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                            }`}>
                            <BarChart3 className="h-3.5 w-3.5" />
                            Assignment Analytics ({assignmentSubmissions.length})
                        </button>
                    </div>
                </div>

                {/* CARD MODAL 2: TEST & EXAM HUB */}
                <div
                    onClick={() => switchHub("tests", activeHub === "tests" ? activeSubTab : "list")}
                    className={`cursor-pointer relative overflow-hidden rounded-3xl p-5 sm:p-6 transition-all border-2 ${
                        activeHub === "tests"
                            ? "bg-gradient-to-br from-indigo-50/80 via-white to-blue-50/50 border-indigo-500 shadow-xl shadow-indigo-500/10 ring-4 ring-indigo-500/10"
                            : "bg-white border-slate-200/90 hover:border-indigo-300 hover:shadow-lg opacity-85 hover:opacity-100"
                    }`}>
                    <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3">
                            <div className={`h-12 w-12 rounded-2xl flex items-center justify-center font-black transition-colors ${
                                activeHub === "tests"
                                    ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/30"
                                    : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                            }`}>
                                <Monitor className="h-6 w-6" />
                            </div>
                            <div>
                                <span className="text-[10px] font-black uppercase tracking-widest text-indigo-700 bg-indigo-100/80 px-2 py-0.5 rounded-md">
                                    Sub-Hub 2
                                </span>
                                <h2 className="text-xl font-black text-slate-900 tracking-tight">Test / Exam Hub</h2>
                                <p className="text-xs text-slate-500 font-medium">CBT, CBP & Scheduled Examinations</p>
                            </div>
                        </div>

                        {activeHub === "tests" ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-indigo-600 text-white shadow-sm">
                                <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
                                Active Hub
                            </span>
                        ) : (
                            <span className="text-xs font-bold text-slate-400 group-hover:text-indigo-600 flex items-center gap-1">
                                Open Hub <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                        )}
                    </div>

                    {/* Live Test/Exam Metrics */}
                    <div className="grid grid-cols-4 gap-2 py-3 border-y border-indigo-100/80 mb-4 bg-indigo-50/40 rounded-xl px-3">
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Scheduled</p>
                            <p className="text-lg font-black text-slate-800">{testStats.total}</p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider">Completed</p>
                            <p className="text-lg font-black text-indigo-700">{testStats.completed}</p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">Pass Rate</p>
                            <p className="text-lg font-black text-emerald-700">{testStats.passRate.toFixed(0)}%</p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Avg Score</p>
                            <p className="text-lg font-black text-slate-800">{testStats.avgScore.toFixed(0)}%</p>
                        </div>
                    </div>

                    {/* In-Card Sub-Tabs */}
                    <div className="flex items-center gap-2 pt-1" onClick={e => e.stopPropagation()}>
                        <button
                            onClick={() => switchHub("tests", "list")}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                activeHub === "tests" && activeSubTab === "list"
                                    ? "bg-indigo-600 text-white shadow-sm"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                            }`}>
                            <Monitor className="h-3.5 w-3.5" />
                            My Tests & Exams ({testExams.length})
                        </button>
                        <button
                            onClick={() => switchHub("tests", "results")}
                            className={`flex-1 py-2 px-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 ${
                                activeHub === "tests" && activeSubTab === "results"
                                    ? "bg-indigo-600 text-white shadow-sm"
                                    : "bg-slate-100 hover:bg-slate-200 text-slate-700"
                            }`}>
                            <BarChart3 className="h-3.5 w-3.5" />
                            Test Analytics ({testExamSubmissions.length})
                        </button>
                    </div>
                </div>
            </div>

            {/* ─── FAST IN-MEMORY FILTER & SEARCH BAR ───────────────────────── */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-sm flex flex-col sm:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <Input
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        placeholder={
                            activeHub === "assignments"
                                ? "Search assignments by title or subject..."
                                : "Search tests and examinations by title or subject..."
                        }
                        className="pl-10 h-10 rounded-xl bg-slate-50/70 border-slate-200 text-xs font-medium"
                    />
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1 shrink-0">
                        <Filter className="h-3.5 w-3.5" /> Filter:
                    </span>
                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                        {(["ALL", "PENDING", "SUBMITTED"] as const).map(status => (
                            <button
                                key={status}
                                onClick={() => setStatusFilter(status)}
                                className={`px-3 py-1 text-xs font-black uppercase tracking-wider rounded-lg transition-all ${
                                    statusFilter === status
                                        ? "bg-white text-slate-900 shadow-sm"
                                        : "text-slate-500 hover:text-slate-800"
                                }`}>
                                {status === "ALL" ? "All" : status === "PENDING" ? "Pending" : "Submitted"}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* ─── ACTIVE SUB-HUB VIEW: ASSIGNMENT HUB ───────────────────────── */}
            {activeHub === "assignments" && (
                <div className="space-y-4 animate-in fade-in duration-300">
                    {/* View: My Assignments */}
                    {activeSubTab === "list" && (
                        <div className="space-y-3">
                            {filteredAssignments.length === 0 ? (
                                <div className="bg-emerald-50/30 border-2 border-dashed border-emerald-200 rounded-3xl p-12 text-center">
                                    <div className="h-14 w-14 bg-emerald-100/70 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                        <BookOpenCheck className="h-7 w-7" />
                                    </div>
                                    <h4 className="text-base font-black text-slate-800">No Assignments Found</h4>
                                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                                        {searchQuery || statusFilter !== "ALL"
                                            ? "Try resetting your search query or status filter."
                                            : "You do not have any assignments assigned to your class arm at this moment."}
                                    </p>
                                </div>
                            ) : (
                                filteredAssignments.map(assignment => (
                                    <AssignmentCard key={assignment.id} assignment={assignment} />
                                ))
                            )}
                        </div>
                    )}

                    {/* View: Assignment Results Analytics */}
                    {activeSubTab === "results" && (
                        <div className="space-y-4">
                            {/* Top Summary Cards */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <Card className="bg-white rounded-2xl border border-emerald-100 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                        <Trophy className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Assignments Graded</p>
                                        <p className="text-2xl font-black text-slate-900">{assignmentSubmissions.length}</p>
                                    </div>
                                </Card>

                                <Card className="bg-white rounded-2xl border border-emerald-100 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-12 w-12 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                                        <Target className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Average Score</p>
                                        <p className="text-2xl font-black text-slate-900">{assignmentStats.avgScore.toFixed(1)}%</p>
                                    </div>
                                </Card>

                                <Card className="bg-white rounded-2xl border border-emerald-100 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                        <CheckCircle2 className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Passing Submissions</p>
                                        <p className="text-2xl font-black text-slate-900">
                                            {assignmentSubmissions.filter(s => (s.percentage ?? 0) >= (s.exam.passMark ?? 50)).length}
                                        </p>
                                    </div>
                                </Card>
                            </div>

                            {assignmentSubmissions.length === 0 ? (
                                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                                    <div className="h-14 w-14 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                        <BarChart3 className="h-7 w-7" />
                                    </div>
                                    <p className="text-slate-500 font-bold">No assignment results recorded yet.</p>
                                    <p className="text-slate-400 text-xs mt-1">Once you complete and submit an assignment, your grades and feedback will display here.</p>
                                </div>
                            ) : (
                                assignmentSubmissions.map(sub => (
                                    <AnalyticsCard key={sub.id} submission={sub} themeColor="emerald" />
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}

            {/* ─── ACTIVE SUB-HUB VIEW: TEST & EXAM HUB ───────────────────────── */}
            {activeHub === "tests" && (
                <div className="space-y-4 animate-in fade-in duration-300">
                    {/* CBT Desktop Application Banner */}
                    <Card className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl border border-indigo-900/40 p-5 sm:p-6 relative overflow-hidden shadow-xl">
                        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-56 h-56 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
                        <div className="flex items-center justify-between gap-4 flex-wrap relative z-10">
                            <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 text-indigo-400 font-black uppercase text-[10px] tracking-widest">
                                    <Monitor className="h-4 w-4" /> Official Examination Client
                                </div>
                                <h2 className="text-lg sm:text-xl font-black uppercase tracking-tight">Requires CBT Desktop Application</h2>
                                <p className="text-slate-300 text-xs max-w-xl leading-relaxed">
                                    To sit scheduled exams offline and sync your grades securely, download and install the official SchMgtPortal CBT App for Windows.
                                </p>
                            </div>
                            <div className="flex items-center gap-2.5">
                                <Button asChild size="sm" className="bg-white text-slate-900 hover:bg-slate-100 font-bold uppercase tracking-wider text-[11px] px-4 py-2.5 h-10 rounded-xl shadow-lg">
                                    <a href="/downloads/schmgtportal-cbt-setup-x64-1.2.0.exe" download>
                                        <Download className="h-3.5 w-3.5 mr-2" /> Download x64 (v1.2.0)
                                    </a>
                                </Button>
                                <Button asChild size="sm" className="bg-indigo-900/80 text-white hover:bg-indigo-800 font-bold uppercase tracking-wider text-[11px] px-4 py-2.5 h-10 rounded-xl border border-indigo-700/60 shadow-lg">
                                    <a href="/downloads/schmgtportal-cbt-setup-x86-1.2.0.exe" download>
                                        <Download className="h-3.5 w-3.5 mr-2" /> Download x86 (v1.2.0)
                                    </a>
                                </Button>
                            </div>
                        </div>
                    </Card>

                    {/* View: My Tests & Exams */}
                    {activeSubTab === "list" && (
                        <div className="space-y-3">
                            {filteredTestExams.length === 0 ? (
                                <div className="bg-indigo-50/30 border-2 border-dashed border-indigo-200 rounded-3xl p-12 text-center">
                                    <div className="h-14 w-14 bg-indigo-100/70 text-indigo-700 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                        <Monitor className="h-7 w-7" />
                                    </div>
                                    <h4 className="text-base font-black text-slate-800">No Tests or Exams Scheduled</h4>
                                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                                        {searchQuery || statusFilter !== "ALL"
                                            ? "Try resetting your search query or status filter."
                                            : "Check back when your teachers publish the upcoming exam timetable."}
                                    </p>
                                </div>
                            ) : (
                                filteredTestExams.map(exam => (
                                    <ExamCard key={exam.id} exam={exam} />
                                ))
                            )}
                        </div>
                    )}

                    {/* View: Test & Exam Results Analytics */}
                    {activeSubTab === "results" && (
                        <div className="space-y-4">
                            {/* Summary stats */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <Card className="bg-white rounded-2xl border border-indigo-100 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-12 w-12 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center shrink-0">
                                        <Trophy className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Exams Completed</p>
                                        <p className="text-2xl font-black text-slate-900">{testStats.completed}</p>
                                    </div>
                                </Card>

                                <Card className="bg-white rounded-2xl border border-indigo-100 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-12 w-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                                        <Target className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Average Score</p>
                                        <p className="text-2xl font-black text-slate-900">{testStats.avgScore.toFixed(1)}%</p>
                                    </div>
                                </Card>

                                <Card className="bg-white rounded-2xl border border-indigo-100 p-4 flex items-center gap-3.5 shadow-sm">
                                    <div className="h-12 w-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                        <CheckCircle2 className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Pass Rate</p>
                                        <p className="text-2xl font-black text-slate-900">{testStats.passRate.toFixed(0)}%</p>
                                    </div>
                                </Card>
                            </div>

                            {testExamSubmissions.length === 0 ? (
                                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                                    <div className="h-14 w-14 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                        <BarChart3 className="h-7 w-7" />
                                    </div>
                                    <p className="text-slate-500 font-bold">No examination results yet.</p>
                                    <p className="text-slate-400 text-xs mt-1">
                                        Your examination scores will appear here after you complete your tests on the CBT desktop app.
                                    </p>
                                </div>
                            ) : (
                                testExamSubmissions.map(sub => (
                                    <AnalyticsCard key={sub.id} submission={sub} themeColor="indigo" />
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
