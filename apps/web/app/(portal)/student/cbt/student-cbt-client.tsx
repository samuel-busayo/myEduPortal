"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
    Monitor, BookOpen, Clock, CheckCircle2, ChevronDown, ChevronUp,
    Calendar, AlertTriangle, Trophy, Target, BarChart3, Download
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ExamForStudent {
    id: string; title: string; duration: number; totalScore: number; passMark?: number | null;
    instructions?: string | null; startAt: string; endAt: string; status: string;
    subject: { name: string }; class: { name: string }; classArm?: { name: string } | null;
    _count: { questions: number };
    submission: SubmissionData | null;
    isUpcoming: boolean; isActive: boolean; isClosed: boolean;
}

interface SubmissionData {
    id: string; examId: string; score: number; percentage: number; grade: string;
    submittedAt: string;
    exam: {
        title: string; totalScore: number; passMark?: number | null;
        subject: { name: string };
        questions: { id: string; body: string; options: { id: string; label: string; body: string; isCorrect?: boolean }[] }[];
    };
    answers: {
        questionId: string;
        isCorrect: boolean | null;
        question: { id: string; body: string };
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

// ─── Components ───────────────────────────────────────────────────────────────

function ExamCard({ exam }: { exam: ExamForStudent }) {
    const [showInstructions, setShowInstructions] = useState(false);
    const countdown = getCountdown(exam.startAt);
    const hasSubmission = !!exam.submission;

    const timeBadge = exam.isUpcoming
        ? { label: countdown ? `Starts in ${countdown}` : "Upcoming", className: "text-blue-600 bg-blue-50 border-blue-100" }
        : exam.isActive
            ? { label: "Active Now", className: "text-emerald-600 bg-emerald-50 border-emerald-100" }
            : { label: "Closed", className: "text-slate-400 bg-slate-50 border-slate-100" };

    return (
        <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-4">
                <div className="flex items-start gap-4">
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 ${hasSubmission ? "bg-emerald-50 text-emerald-600" : "bg-primary/10 text-primary"}`}>
                        {hasSubmission ? <CheckCircle2 className="h-6 w-6" /> : <Monitor className="h-6 w-6" />}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                                <h3 className="text-base font-black text-slate-900 uppercase leading-tight">{exam.title}</h3>
                                <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                                    <BookOpen className="h-3 w-3 inline mr-1" />{exam.subject.name}
                                </p>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${timeBadge.className}`}>
                                    {timeBadge.label}
                                </span>
                                {hasSubmission && (
                                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border text-emerald-600 bg-emerald-50 border-emerald-100">
                                        Submitted
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-3 mt-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                                {exam._count.questions} Questions · {exam.duration} mins · {exam.totalScore} pts
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                                <Calendar className="h-3 w-3" />
                                {formatDateTime(exam.startAt)} – {formatDateTime(exam.endAt)}
                            </span>
                        </div>

                        {exam.instructions && (
                            <div className="mt-3">
                                <button
                                    onClick={() => setShowInstructions(v => !v)}
                                    className="flex items-center gap-1 text-[11px] text-primary font-black uppercase tracking-widest">
                                    {showInstructions ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                                    Instructions
                                </button>
                                {showInstructions && (
                                    <p className="mt-1.5 text-xs text-slate-600 font-medium leading-relaxed bg-slate-50 rounded-xl border border-slate-100 px-3 py-2">
                                        {exam.instructions}
                                    </p>
                                )}
                            </div>
                        )}

                        {/* CTA Banner — informational only, no action button */}
                        {!hasSubmission && (exam.isActive || exam.isUpcoming) && (
                            <div className="mt-3 flex items-start gap-2.5 p-3 bg-primary/5 rounded-xl border border-primary/10">
                                <AlertTriangle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                                <div>
                                    <p className="text-[11px] font-black text-slate-800 uppercase tracking-widest">
                                        Open the CBT Desktop App to sit this exam
                                    </p>
                                    <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                                        This exam is taken on the offline CBT application. Your results will appear here once synced.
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

function AnalyticsCard({ submission }: { submission: SubmissionData }) {
    const [expanded, setExpanded] = useState(false);
    const passed = (submission.percentage ?? 0) >= (submission.exam.passMark ?? 50);
    const correctCount = submission.answers.filter(a => a.isCorrect).length;
    const total = submission.answers.length;
    const isClosed = submission.exam.questions.length > 0;

    return (
        <Card className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-4">
                <div className="flex items-start gap-4">
                    <div className={`h-12 w-12 rounded-xl flex items-center justify-center shrink-0 font-black text-lg ${passed ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-500"}`}>
                        {submission.grade}
                    </div>
                    <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div>
                                <h3 className="text-base font-black text-slate-900 uppercase leading-tight">
                                    {submission.exam.title}
                                </h3>
                                <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                                    <BookOpen className="h-3 w-3 inline mr-1" />{submission.exam.subject.name}
                                </p>
                            </div>
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${passed ? "text-emerald-600 bg-emerald-50 border-emerald-100" : "text-rose-500 bg-rose-50 border-rose-100"}`}>
                                {passed ? "Pass" : "Fail"}
                            </span>
                        </div>

                        <div className="flex items-center gap-3 mt-2 flex-wrap">
                            <span className="text-[10px] font-black uppercase text-primary bg-primary/10 px-2 py-0.5 rounded-md">
                                {(submission.score ?? 0).toFixed(1)} / {submission.exam.totalScore} pts · {(submission.percentage ?? 0).toFixed(1)}%
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                                <CheckCircle2 className="h-3 w-3" />{correctCount}/{total} correct
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold uppercase flex items-center gap-1">
                                <Calendar className="h-3 w-3" />{formatDate(submission.submittedAt)}
                            </span>
                        </div>

                        {/* Expandable breakdown */}
                        <button
                            onClick={() => setExpanded(v => !v)}
                            className="flex items-center gap-1 text-[11px] text-primary font-black uppercase tracking-widest mt-2">
                            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            {expanded ? "Hide" : "View"} Breakdown
                        </button>

                        {expanded && (
                            <div className="mt-2 space-y-2">
                                {submission.answers.map((answer, i) => (
                                    <div key={answer.questionId}
                                        className={`p-3 rounded-xl border text-[11px] ${answer.isCorrect ? "bg-emerald-50 border-emerald-100" : "bg-rose-50 border-rose-100"}`}>
                                        <p className="font-bold text-slate-900 leading-snug">
                                            {i + 1}. {answer.question.body}
                                        </p>
                                        <div className="mt-1 flex items-center gap-2 flex-wrap">
                                            <span className={`font-black text-[10px] ${answer.isCorrect ? "text-emerald-600" : "text-rose-500"}`}>
                                                {answer.isCorrect ? "✓" : "✗"} Your answer:{" "}
                                                {answer.selectedOption
                                                    ? `${answer.selectedOption.label}. ${answer.selectedOption.body}`
                                                    : "Not answered"}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </Card>
    );
}

// ─── Main Client Component ────────────────────────────────────────────────────

export function StudentCBTClient({
    exams, submissions, studentName,
}: {
    exams: ExamForStudent[];
    submissions: SubmissionData[];
    studentName: string;
}) {
    const [tab, setTab] = useState<"exams" | "results">("exams");
    const upcomingExams = exams.filter(e => !e.isClosed || (e.isClosed && !e.submission));
    const allExams = exams;

    return (
        <div className="space-y-4">
            {/* Desktop App Download Banner */}
            <Card className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-950 text-white rounded-3xl border border-slate-800 p-5 relative overflow-hidden shadow-xl">
                <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-48 h-48 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
                <div className="flex items-center justify-between gap-4 flex-wrap relative z-10">
                    <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-primary font-black uppercase text-[10px] tracking-widest">
                            <Monitor className="h-4 w-4" /> CBT Desktop Client
                        </div>
                        <h2 className="text-lg font-black uppercase tracking-tight">Requires CBT Desktop Application</h2>
                        <p className="text-slate-300 text-xs max-w-xl leading-relaxed">
                            To sit scheduled exams offline and sync your results, please download and install the SchMgtPortal CBT App for Windows.
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button asChild size="sm" className="bg-white text-slate-900 hover:bg-slate-100 font-bold uppercase tracking-widest text-[10px] px-4 py-2 h-9 rounded-xl shadow-lg">
                            <a href="/downloads/schmgtportal-cbt-setup-x64-1.0.5.exe" download>
                                <Download className="h-3.5 w-3.5 mr-2" /> Download x64 (v1.0.5)
                            </a>
                        </Button>
                        <Button asChild size="sm" className="bg-slate-800 text-white hover:bg-slate-700 font-bold uppercase tracking-widest text-[10px] px-4 py-2 h-9 rounded-xl border border-slate-700 shadow-lg">
                            <a href="/downloads/schmgtportal-cbt-setup-x86-1.0.5.exe" download>
                                <Download className="h-3.5 w-3.5 mr-2" /> Download x86 (v1.0.5)
                            </a>
                        </Button>
                    </div>
                </div>
            </Card>

            {/* Tab Bar */}
            <div className="flex items-center bg-slate-100 rounded-xl p-1 w-fit gap-1">
                {(["exams", "results"] as const).map(t => (
                    <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={`px-4 h-8 rounded-lg text-[11px] font-black uppercase tracking-widest transition-all ${tab === t ? "bg-white shadow-sm text-slate-900" : "text-slate-400 hover:text-slate-600"}`}>
                        {t === "exams" ? "Upcoming Exams" : `CBT Exam Analytics${submissions.length > 0 ? ` (${submissions.length})` : ""}`}
                    </button>
                ))}
            </div>

            {/* Upcoming Exams Tab */}
            {tab === "exams" && (
                <div className="space-y-3">
                    {allExams.length === 0 ? (
                        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                            <div className="h-14 w-14 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                <Monitor className="h-7 w-7" />
                            </div>
                            <p className="text-slate-400 font-bold italic">No exams scheduled yet.</p>
                            <p className="text-slate-400 text-xs mt-1">Check back when your teacher publishes an exam.</p>
                        </div>
                    ) : (
                        allExams.map(exam => <ExamCard key={exam.id} exam={exam} />)
                    )}
                </div>
            )}

            {/* Analytics Tab */}
            {tab === "results" && (
                <div className="space-y-3">
                    {submissions.length === 0 ? (
                        <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-12 text-center">
                            <div className="h-14 w-14 bg-slate-100 text-slate-300 rounded-2xl flex items-center justify-center mx-auto mb-3">
                                <BarChart3 className="h-7 w-7" />
                            </div>
                            <p className="text-slate-400 font-bold italic">No results yet.</p>
                            <p className="text-slate-400 text-xs mt-1">
                                Your exam results will appear here after you complete a CBT exam on the desktop app.
                            </p>
                        </div>
                    ) : (
                        <>
                            {/* Summary stats */}
                            <div className="grid grid-cols-3 gap-3">
                                {[
                                    {
                                        label: "Exams Taken", value: submissions.length,
                                        icon: Trophy, color: "bg-primary/10 text-primary"
                                    },
                                    {
                                        label: "Avg Score",
                                        value: `${(submissions.reduce((a, s) => a + (s.percentage ?? 0), 0) / submissions.length).toFixed(1)}%`,
                                        icon: Target, color: "bg-blue-50 text-blue-600"
                                    },
                                    {
                                        label: "Passed",
                                        value: submissions.filter(s => (s.percentage ?? 0) >= (s.exam.passMark ?? 50)).length,
                                        icon: CheckCircle2, color: "bg-emerald-50 text-emerald-600"
                                    },
                                ].map(({ label, value, icon: Icon, color }) => (
                                    <Card key={label} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3 flex items-center gap-3">
                                        <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}>
                                            <Icon className="h-5 w-5" />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
                                            <p className="text-xl font-black text-slate-900">{value}</p>
                                        </div>
                                    </Card>
                                ))}
                            </div>
                            {submissions.map(sub => <AnalyticsCard key={sub.id} submission={sub} />)}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}
