import { useState, useCallback } from "react";
import {
  CheckCircle2, AlertCircle, Clock, FileText, Table2,
  Presentation, Paperclip, Lock, Send, ShieldAlert, ShieldCheck,
  X, ChevronRight, Home, Award,
} from "lucide-react";
import type { IntegrityReport } from "./hooks/useIntegrity";
import { parseTaskWork } from "./types/common";

// ── Types ─────────────────────────────────────────────────────────────────────

interface TaskSummary {
  questionId: string;
  taskNumber: number;
  body: string;
  answer: string;
  scoreValue: number;
}

interface SubmissionSummaryProps {
  tasks: TaskSummary[];
  integrityReport?: IntegrityReport;
  onSubmit: () => Promise<void>;
  onCancel: () => void;
  studentName?: string;
  examTitle?: string;
  timeRemaining?: number; // seconds
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function detectContent(answer: string) {
  try {
    const w = parseTaskWork(answer);
    return {
      word: !!(w.word && w.word.replace(/<[^>]*>/g, "").trim().length > 3),
      sheet: !!(w.spreadsheet && w.spreadsheet.length > 5 && w.spreadsheet !== "{}"),
      pres: !!(w.presentation && w.presentation.length > 5 && w.presentation !== "[]"),
      file: !!w.fileAttachment,
    };
  } catch { return { word: false, sheet: false, pres: false, file: false }; }
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

const RISK_STYLES = {
  low: { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-800", icon: ShieldCheck, label: "Low Risk" },
  medium: { bg: "bg-amber-50", border: "border-amber-200", text: "text-amber-800", icon: ShieldAlert, label: "Medium Risk" },
  high: { bg: "bg-red-50", border: "border-red-200", text: "text-red-800", icon: ShieldAlert, label: "High Risk" },
};

// ── SubmissionSummary ─────────────────────────────────────────────────────────

export function SubmissionSummary({
  tasks,
  integrityReport,
  onSubmit,
  onCancel,
  studentName = "Student",
  examTitle = "Practical Examination",
  timeRemaining,
}: SubmissionSummaryProps) {
  const [stage, setStage] = useState<"review" | "confirm" | "submitting" | "submitted">("review");
  const [confirmText, setConfirmText] = useState("");
  const [error, setError] = useState<string | null>(null);

  const summaries = tasks.map(t => ({ ...t, content: detectContent(t.answer) }));
  const totalTasks = tasks.length;
  const attemptedCount = summaries.filter(s => s.content.word || s.content.sheet || s.content.pres || s.content.file).length;
  const unattempted = summaries.filter(s => !s.content.word && !s.content.sheet && !s.content.pres && !s.content.file);

  const integrity = integrityReport?.summary;
  const riskLevel = integrity?.riskLevel ?? "low";
  const riskStyle = RISK_STYLES[riskLevel];
  const RiskIcon = riskStyle.icon;

  const handleSubmit = useCallback(async () => {
    setStage("submitting");
    setError(null);
    try {
      await onSubmit();
      setStage("submitted");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed. Please try again.");
      setStage("confirm");
    }
  }, [onSubmit]);

  // ── SUBMITTED ──────────────────────────────────────────────────────────────
  if (stage === "submitted") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/95 backdrop-blur-sm">
        <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full mx-4 p-8 text-center space-y-5">
          <div className="h-20 w-20 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
            <CheckCircle2 className="h-10 w-10 text-emerald-600" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-900">Submitted!</h2>
            <p className="text-slate-500 mt-1.5 text-sm leading-relaxed">
              Your exam has been successfully submitted.<br />
              <strong className="text-slate-700">{studentName}</strong> — {examTitle}
            </p>
          </div>
          <div className="bg-slate-50 rounded-2xl p-4 text-left space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 font-medium">Tasks attempted</span>
              <span className="font-black text-slate-800">{attemptedCount}/{totalTasks}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-slate-500 font-medium">Submitted at</span>
              <span className="font-black text-slate-800">{new Date().toLocaleTimeString()}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-800 font-bold">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            Your answers have been securely synced to the school portal.
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full h-11 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Home className="h-4 w-4" /> Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ── SUBMITTING ─────────────────────────────────────────────────────────────
  if (stage === "submitting") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/95 backdrop-blur-sm">
        <div className="bg-white rounded-3xl shadow-2xl p-8 text-center space-y-4">
          <div className="h-16 w-16 rounded-full border-4 border-blue-200 border-t-blue-600 animate-spin mx-auto" />
          <p className="text-lg font-black text-slate-800">Submitting your exam…</p>
          <p className="text-sm text-slate-400">Please wait. Do not close this window.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-900/90 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full mx-auto overflow-hidden flex flex-col max-h-[92vh]">

        {/* Header */}
        <div className="px-7 pt-7 pb-5 border-b border-slate-100 shrink-0">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                {stage === "confirm" ? "Final Confirmation" : "Submission Review"}
              </p>
              <h2 className="text-xl font-black text-slate-900 mt-0.5">{examTitle}</h2>
              <p className="text-sm text-slate-500 font-medium">{studentName}</p>
            </div>
            {timeRemaining !== undefined && (
              <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-black ${
                timeRemaining < 300 ? "bg-red-50 border-red-200 text-red-700" : "bg-slate-50 border-slate-200 text-slate-700"
              }`}>
                <Clock className="h-4 w-4" />
                {formatTime(timeRemaining)} left
              </div>
            )}
          </div>

          {/* Completion bar */}
          <div className="mt-4">
            <div className="flex justify-between text-xs font-bold text-slate-400 mb-1">
              <span>Task completion</span>
              <span>{attemptedCount}/{totalTasks} attempted</span>
            </div>
            <div className="bg-slate-100 rounded-full h-2 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all"
                style={{ width: `${totalTasks > 0 ? (attemptedCount / totalTasks) * 100 : 0}%` }} />
            </div>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-7 py-5 space-y-5">

          {/* REVIEW STAGE */}
          {stage === "review" && (<>

            {/* Task completion table */}
            <div>
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-2.5">Task Status</h3>
              <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
                {summaries.map(s => {
                  const hasAny = s.content.word || s.content.sheet || s.content.pres || s.content.file;
                  return (
                    <div key={s.questionId} className={`flex items-center gap-3 px-4 py-3 ${hasAny ? "bg-white" : "bg-red-50/30"}`}>
                      {hasAny
                        ? <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />
                        : <AlertCircle className="h-5 w-5 text-red-400 shrink-0" />}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-slate-800">Task {s.taskNumber}</p>
                        <p className="text-xs text-slate-400 truncate" dangerouslySetInnerHTML={{ __html: s.body.replace(/<[^>]*>/g, "").slice(0, 80) + "…" }} />
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {s.content.word && <span className="h-5 px-1.5 bg-blue-100 text-blue-700 rounded text-[9px] font-black flex items-center gap-0.5"><FileText className="h-2.5 w-2.5" /></span>}
                        {s.content.sheet && <span className="h-5 px-1.5 bg-emerald-100 text-emerald-700 rounded text-[9px] font-black flex items-center gap-0.5"><Table2 className="h-2.5 w-2.5" /></span>}
                        {s.content.pres && <span className="h-5 px-1.5 bg-orange-100 text-orange-700 rounded text-[9px] font-black flex items-center gap-0.5"><Presentation className="h-2.5 w-2.5" /></span>}
                        {s.content.file && <span className="h-5 px-1.5 bg-purple-100 text-purple-700 rounded text-[9px] font-black flex items-center gap-0.5"><Paperclip className="h-2.5 w-2.5" /></span>}
                        {!hasAny && <span className="text-[10px] font-black text-red-500">EMPTY</span>}
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 shrink-0">{s.scoreValue} mk</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Unattempted warning */}
            {unattempted.length > 0 && (
              <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3.5 text-sm">
                <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-black text-amber-900">
                    {unattempted.length} task{unattempted.length > 1 ? "s" : ""} appear{unattempted.length === 1 ? "s" : ""} to have no answer
                  </p>
                  <p className="text-amber-700 mt-0.5 text-xs leading-relaxed">
                    Tasks {unattempted.map(u => u.taskNumber).join(", ")} have no recorded work.
                    If this is intentional, you may still submit.
                  </p>
                </div>
              </div>
            )}

            {/* Integrity report */}
            {integrity && (
              <div className={`border rounded-2xl px-4 py-4 ${riskStyle.bg} ${riskStyle.border}`}>
                <div className="flex items-center gap-2 mb-3">
                  <RiskIcon className={`h-5 w-5 ${riskStyle.text}`} />
                  <p className={`text-sm font-black ${riskStyle.text}`}>
                    Integrity Report — {riskStyle.label}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-xs">
                  {[
                    ["Copy events", integrity.copyCount],
                    ["Cut events", integrity.cutCount],
                    ["Paste events", integrity.pasteCount],
                    ["Tab/Window switches", integrity.tabBlurCount + integrity.windowBlurCount],
                    ["Print attempts", integrity.printCount],
                    ["Screenshot attempts", integrity.screenshotAttempts],
                    ["DevTools opens", integrity.devtoolsOpenCount],
                  ].map(([label, val]) => (
                    <div key={label as string} className={`flex justify-between py-0.5 ${Number(val) > 0 ? riskStyle.text : "text-slate-400"}`}>
                      <span className="font-medium">{label}</span>
                      <span className="font-black">{val}</span>
                    </div>
                  ))}
                </div>
                <p className={`text-[10px] mt-3 font-bold ${riskStyle.text} opacity-70`}>
                  This report is included automatically with your submission.
                </p>
              </div>
            )}
          </>)}

          {/* CONFIRM STAGE */}
          {stage === "confirm" && (<>
            <div className="text-center space-y-4 py-2">
              <div className="h-16 w-16 rounded-full bg-amber-100 flex items-center justify-center mx-auto">
                <Send className="h-8 w-8 text-amber-600" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-800">Ready to submit?</h3>
                <p className="text-sm text-slate-500 mt-1 leading-relaxed max-w-sm mx-auto">
                  Once submitted, <strong>your answers will be locked</strong> and you will
                  not be able to make further changes.
                </p>
              </div>
            </div>

            {unattempted.length > 0 && (
              <div className="flex items-start gap-3 bg-red-50 border border-red-200 rounded-2xl px-4 py-3">
                <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                <p className="text-sm text-red-800">
                  <strong>{unattempted.length} task{unattempted.length > 1 ? "s" : ""} have no answer</strong> (Task{" "}
                  {unattempted.map(u => u.taskNumber).join(", ")}). You will receive zero marks for these.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-xs font-black text-slate-500 uppercase tracking-widest">
                Type <span className="text-slate-900">SUBMIT</span> to confirm
              </label>
              <input
                autoFocus
                type="text"
                value={confirmText}
                onChange={e => setConfirmText(e.target.value)}
                placeholder="Type SUBMIT"
                className="w-full h-11 border-2 border-slate-200 focus:border-blue-500 rounded-xl px-4 text-sm font-bold outline-none transition-colors"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {error}
              </div>
            )}
          </>)}
        </div>

        {/* Footer actions */}
        <div className="px-7 py-5 border-t border-slate-100 flex items-center justify-between shrink-0 gap-3">
          {stage === "review" && (<>
            <button type="button" onClick={onCancel}
              className="h-11 px-5 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 flex items-center gap-2">
              <X className="h-4 w-4" /> Back to Exam
            </button>
            <button type="button" onClick={() => setStage("confirm")}
              className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-black flex items-center gap-2 shadow-md">
              Review & Submit <ChevronRight className="h-4 w-4" />
            </button>
          </>)}

          {stage === "confirm" && (<>
            <button type="button" onClick={() => { setStage("review"); setConfirmText(""); setError(null); }}
              className="h-11 px-5 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50">
              Go Back
            </button>
            <button type="button"
              disabled={confirmText.trim().toUpperCase() !== "SUBMIT"}
              onClick={handleSubmit}
              className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-black flex items-center gap-2 shadow-md transition-all">
              <Lock className="h-4 w-4" /> Confirm & Submit
            </button>
          </>)}
        </div>
      </div>
    </div>
  );
}

// ── ExamLock — overlays the app after submission ──────────────────────────────

interface ExamLockProps {
  studentName: string;
  examTitle: string;
  submittedAt: Date;
  onReturnToDashboard?: () => void;
  scoreInfo?: {
    score?: number;
    maxScore?: number;
    cbtMaxScore?: number;
    percentage?: number;
    gradeLabel?: string;
    isCbp?: boolean;
    isCbe?: boolean;
    tasksCompleted?: number;
    totalTasks?: number;
  };
}

export function ExamLock({ studentName, examTitle, submittedAt, onReturnToDashboard, scoreInfo }: ExamLockProps) {
  const isCbe = Boolean(scoreInfo?.isCbe);
  const isPracticalOnly = Boolean(scoreInfo?.isCbp) || !isCbe;
  const hasObjectiveScore = isCbe && scoreInfo?.score !== undefined && scoreInfo?.score !== null;

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 select-none overflow-y-auto">
      <div className="max-w-md w-full space-y-6 my-auto animate-in fade-in zoom-in-95 duration-300">
        <div className="h-20 w-20 rounded-3xl bg-emerald-500/10 border-2 border-emerald-500/40 flex items-center justify-center mx-auto shadow-xl shadow-emerald-950/40">
          <CheckCircle2 className="h-10 w-10 text-emerald-400" />
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Exam Submitted Successfully</h1>
          <p className="text-slate-400 mt-1.5 text-xs sm:text-sm font-medium">
            <strong className="text-slate-100">{studentName}</strong> — {examTitle}
          </p>
        </div>

        {/* ── Submission Details ── */}
        <div className="bg-slate-900/90 rounded-2xl border border-slate-800 p-5 text-xs sm:text-sm space-y-3 shadow-xl">
          <div className="flex justify-between items-center pb-2 border-b border-slate-800">
            <span className="text-slate-400 font-medium">Portal Sync Status</span>
            <span className="font-black text-emerald-400 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              Synced to School Portal
            </span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-slate-400 font-medium">Submitted at</span>
            <span className="font-bold text-white font-mono">{submittedAt.toLocaleTimeString()}</span>
          </div>

          <div className="flex justify-between items-center">
            <span className="text-slate-400 font-medium">Date</span>
            <span className="font-bold text-white">{submittedAt.toLocaleDateString()}</span>
          </div>

          {/* ── Practical Work Info ── */}
          {scoreInfo?.tasksCompleted !== undefined && scoreInfo.totalTasks !== undefined && (
            <div className="flex justify-between items-center pt-2 border-t border-slate-800">
              <span className="text-slate-400 font-medium">Practical Tasks Done</span>
              <span className="font-black text-indigo-400">
                {scoreInfo.tasksCompleted} of {scoreInfo.totalTasks} Tasks
              </span>
            </div>
          )}

          {/* ── CBE: Objective Part Score Display ── */}
          {hasObjectiveScore && (
            <div className="mt-3 pt-3 border-t border-slate-800 text-center space-y-2">
              <div className="flex items-center justify-center gap-1.5 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <Award className="h-3.5 w-3.5 text-amber-400" /> Objective (CBT) Part Score
              </div>
              <div className="text-3xl font-black text-white">
                {scoreInfo.score} <span className="text-base text-slate-400 font-bold">/ {scoreInfo.cbtMaxScore ?? scoreInfo.maxScore}</span>
              </div>
              {scoreInfo.percentage !== undefined && (
                <div className="text-emerald-400 font-black text-lg">
                  {scoreInfo.percentage}%
                  {scoreInfo.gradeLabel && (
                    <span className="ml-2 px-2.5 py-0.5 rounded-full text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {scoreInfo.gradeLabel}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ── CBE: Practical Section Callout ── */}
          {isCbe && (
            <div className="mt-2 pt-2 border-t border-slate-800 text-left bg-amber-950/30 border border-amber-800/40 rounded-xl p-3 text-[11px] text-amber-200 leading-relaxed">
              <span className="font-black uppercase tracking-wider block text-amber-300 mb-0.5">
                Practical Section · Pending Teacher Grading
              </span>
              The practical portion of this combined exam will be evaluated manually by your examiner on the web portal. Your overall combined grade will be awarded after practical evaluation.
            </div>
          )}

          {/* ── Pure CBP: Evaluation Notice for Practical Exams ── */}
          {isPracticalOnly && (
            <div className="mt-2 pt-2 border-t border-slate-800 text-left bg-violet-950/30 border border-violet-800/40 rounded-xl p-3 text-[11px] text-violet-200 leading-relaxed">
              <span className="font-black uppercase tracking-wider block text-violet-300 mb-0.5">
                Manual Examiner Grading Required
              </span>
              Practical assessments are not automatically scored. Your practical work (documents, sheets, slides, and attachments) has been safely transmitted to your examiner for manual grading.
            </div>
          )}
        </div>

        {/* ── Cloud Delivery Notice ── */}
        <div className="bg-emerald-950/30 border border-emerald-700/40 rounded-2xl p-4 text-xs text-emerald-300 font-medium leading-relaxed flex items-start gap-3 text-left">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-emerald-200">Delivered to Examiner</p>
            <p className="text-[11px] text-emerald-300/90 mt-0.5">
              Your results and working files are available on the school web portal. You do not need to wait for physical collection.
            </p>
          </div>
        </div>

        {/* ── Action Button: Return to Dashboard ── */}
        {onReturnToDashboard ? (
          <button
            type="button"
            onClick={onReturnToDashboard}
            className="w-full h-12 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-xl shadow-emerald-950/50 transition-all hover:scale-[1.02] cursor-pointer"
          >
            <Home className="h-4 w-4" /> Return to Dashboard
          </button>
        ) : (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full h-12 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Home className="h-4 w-4" /> Return to Dashboard
          </button>
        )}
      </div>
    </div>
  );
}
