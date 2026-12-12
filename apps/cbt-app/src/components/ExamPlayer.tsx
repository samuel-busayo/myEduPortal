import { useState, useEffect, useRef, Component, useCallback, lazy, Suspense } from "react";
import {
  ChevronLeft, ChevronRight, Clock, Save, Monitor, CheckCircle2,
  AlertTriangle, Power, RefreshCw, FlaskConical,
  Eye, Layers, BookOpenCheck, Paperclip, Lock,
} from "lucide-react";
import { cbtDb } from "../lib/db";
import { SyncQueue } from "../lib/syncQueue";
import { ConnectivityStatus } from "./ConnectivityStatus";
import { logSecurityEvent } from "../lib/auth";
import { RichContent } from "./RichContent";
import { QuestionTileNavigator } from "./QuestionTileNavigator";

const PracticalSuite = lazy(() =>
  import("./practical/PracticalSuite").then((m) => ({ default: m.PracticalSuite }))
);

function PracticalLoadingFallback() {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center gap-3 bg-slate-50 text-slate-500">
      <div className="h-7 w-7 animate-spin rounded-full border-4 border-slate-200 border-t-primary" />
      <p className="text-xs font-bold uppercase tracking-widest">Loading Practical Workspace...</p>
    </div>
  );
}
import {
  closeWindowOrReturn,
  enterExamFullscreen,
  exitExamFullscreen,
  isBrowserFullscreenActive,
  isBrowserFullscreenSupported,
  isTauriRuntime,
} from "../lib/runtime";
import { getOptionDisplayLetter } from "../lib/examHelpers";

interface ExamPlayerProps {
  exam: any;
  questions: any[];
  student: any;
  onFinish: () => void;
  onAntiCheatChange?: (active: boolean) => void;
}

type AppState = "playing" | "confirming" | "submitting" | "result";

// ── Error Boundary ────────────────────────────────────────────────────────────
interface EBState { hasError: boolean; message: string }
class ExamErrorBoundary extends Component<{ onFinish: () => void; children: React.ReactNode }, EBState> {
  constructor(props: any) { super(props); this.state = { hasError: false, message: "" }; }
  static getDerivedStateFromError(error: any): EBState { return { hasError: true, message: String(error?.message || error) }; }
  componentDidCatch(error: any, info: any) { console.error("[ExamPlayer] Uncaught render error:", error, info); }
  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen flex flex-col items-center justify-center bg-slate-50 gap-6 p-8">
          <div className="bg-white rounded-[2rem] w-full max-w-md p-8 text-center shadow-xl border border-red-100 space-y-6">
            <div className="mx-auto h-16 w-16 bg-red-50 rounded-2xl flex items-center justify-center border-2 border-red-100 text-red-500">
              <AlertTriangle className="h-8 w-8" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800">Exam Load Error</h2>
              <p className="text-sm font-medium text-slate-500 mt-2 leading-relaxed">An unexpected error occurred. Your saved answers are safe.</p>
              {this.state.message && <p className="mt-3 text-[10px] font-mono text-red-400 bg-red-50 rounded-lg p-2 text-left break-all">{this.state.message}</p>}
            </div>
            <button onClick={this.props.onFinish} className="w-full h-12 bg-primary text-white font-black text-xs uppercase tracking-widest rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2">
              <RefreshCw className="h-4 w-4" /> Return to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function normaliseQuestions(raw: any[]): any[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((q) => ({
    ...q,
    options: Array.isArray(q.options) ? q.options.filter(Boolean) : [],
    questionType: q.questionType || "MCQ",
  }));
}

// ── Assessment type badge ─────────────────────────────────────────────────────
function AssessmentBadge({ type }: { type: string }) {
  const raw = (type || "CBT").toUpperCase();
  const isAssignment = raw.startsWith("ASSIGNMENT");
  const cat = raw.endsWith("_CBP") || raw === "CBP" ? "CBP" : raw.endsWith("_CBE") || raw === "CBE" ? "CBE" : "CBT";

  if (isAssignment) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-100 border border-emerald-200">
        <BookOpenCheck className="h-3 w-3 text-emerald-700" />
        <span className="text-[10px] font-black text-emerald-800 uppercase tracking-widest">Assignment • {cat}</span>
      </div>
    );
  }
  if (cat === "CBP") return (
    <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-violet-100 border border-violet-200">
      <FlaskConical className="h-3 w-3 text-violet-600" />
      <span className="text-[10px] font-black text-violet-700 uppercase tracking-widest">Practical (CBP)</span>
    </div>
  );
  if (cat === "CBE") return (
    <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-teal-100 border border-teal-200">
      <Layers className="h-3 w-3 text-teal-600" />
      <span className="text-[10px] font-black text-teal-700 uppercase tracking-widest">Combined (CBE)</span>
    </div>
  );
  return (
    <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-primary/10 border border-primary/20">
      <Monitor className="h-3 w-3 text-primary" />
      <span className="text-[10px] font-black text-primary uppercase tracking-widest">CBT</span>
    </div>
  );
}

// ── Work Preview Modal ────────────────────────────────────────────────────────
function WorkPreviewModal({
  practicalQuestions,
  workContent,
  onClose,
  onConfirmSubmit,
  onNavigateToTask,
  answeredMcq,
  totalMcq,
  assessmentType,
  allowFileUpload = false,
}: {
  practicalQuestions: any[];
  workContent: Record<string, string>;
  onClose: () => void;
  onConfirmSubmit: () => void;
  onNavigateToTask?: (idx: number) => void;
  answeredMcq: number;
  totalMcq: number;
  assessmentType: string;
  allowFileUpload?: boolean;
}) {
  void allowFileUpload;
  const [activePreview, setActivePreview] = useState<string | null>(null);
  const rawType = (assessmentType || "CBT").toUpperCase().trim();
  const isAssignment = rawType.startsWith("ASSIGNMENT");
  const isCbe = rawType.endsWith("_CBE") || rawType === "CBE" || rawType.includes("COMBINED");
  const isCbp = !isCbe && (
    rawType.endsWith("_CBP") || rawType === "CBP" || rawType.includes("CBP") ||
    rawType.includes("PRACTICAL") || rawType === "ASSIGNMENT" || (rawType.startsWith("ASSIGNMENT") && !rawType.endsWith("_CBT"))
  );
  const examCat = isCbe ? "CBE" : isCbp ? "CBP" : "CBT";

  const isTaskAttachmentMandated = (q: any) => {
    return Boolean(q.filePrompt && q.filePrompt.trim().length > 0);
  };

  const hasFileAttached = (qId: string) => {
    const c = workContent[qId] ?? "";
    if (!c) return false;
    try {
      const parsed = JSON.parse(c);
      return Boolean(
        parsed &&
        parsed.__multiTool &&
        parsed.fileAttachment &&
        parsed.fileAttachment.name &&
        (parsed.fileAttachment.dataUrl || parsed.fileAttachment.size > 0)
      );
    } catch {
      return false;
    }
  };

  const hasContent = (q: any) => {
    const qId = q.id;
    const c = workContent[qId] ?? "";
    if (!c || c === "[]" || c === "{}") return false;
    if (isTaskAttachmentMandated(q)) {
      return hasFileAttached(qId);
    }
    try {
      const parsed = JSON.parse(c);
      if (parsed.__multiTool) {
        return Boolean(
          (parsed.word && parsed.word.replace(/<[^>]*>/g, "").trim().length > 0) ||
          (parsed.spreadsheet && parsed.spreadsheet !== "{}" && parsed.spreadsheet !== "") ||
          (parsed.presentation && parsed.presentation !== "[]" && parsed.presentation !== "")
        );
      }
    } catch { }
    return true;
  };

  const getPreviewText = (q: any): string => {
    const qId = q.id;
    const isMandated = isTaskAttachmentMandated(q);
    const c = workContent[qId] ?? "";
    if (!c) return isMandated ? "No file attached yet" : "No work saved";
    try {
      const parsed = JSON.parse(c);
      if (parsed.__multiTool) {
        if (parsed.fileAttachment) {
          const sz = Math.round((parsed.fileAttachment.size || 0) / 1024);
          return `📎 Attached File: ${parsed.fileAttachment.name} (${sz} KB)`;
        }
        if (isMandated) {
          return "No file attached yet";
        }
        const parts: string[] = [];
        if (parsed.word && parsed.word.replace(/<[^>]*>/g, "").trim()) {
          const text = parsed.word.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().substring(0, 160);
          parts.push(`📄 Word: "${text}..."`);
        }
        if (parsed.spreadsheet && parsed.spreadsheet !== "{}") {
          try {
            const sheet = JSON.parse(parsed.spreadsheet);
            const count = Object.keys(sheet).filter((k: string) => sheet[k]?.trim()).length;
            parts.push(`📊 Spreadsheet: ${count} cell(s) configured`);
          } catch {
            parts.push("📊 Spreadsheet: Data configured");
          }
        }
        if (parsed.presentation && parsed.presentation !== "[]") {
          try {
            const slides = JSON.parse(parsed.presentation);
            parts.push(`🖥️ Presentation: ${slides.length} slide(s) prepared`);
          } catch {
            parts.push("🖥️ Presentation: Slides recorded");
          }
        }
        return parts.length > 0 ? parts.join("\n") : (isMandated ? "No file attached yet" : "Empty task");
      }
      if (Array.isArray(parsed)) {
        // Presentation slides
        return parsed.map((s: any, i: number) => `Slide ${i + 1}: ${s.title}\n${s.content}`).join("\n\n");
      }
      if (typeof parsed === "object") {
        // Spreadsheet
        const entries = Object.entries(parsed).slice(0, 20);
        return entries.map(([k, v]) => `${k}: ${v}`).join("  |  ");
      }
    } catch {
      // Word doc HTML
      return c.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().substring(0, 300);
    }
    return c.replace(/<[^>]*>/g, " ").trim().substring(0, 300);
  };

  const completedPractical = practicalQuestions.filter(q => hasContent(q)).length;
  const missingMandatedTasks = practicalQuestions.filter(q => isTaskAttachmentMandated(q) && !hasFileAttached(q.id));
  const hasMissingMandated = missingMandatedTasks.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-[2rem] w-full max-w-2xl mx-4 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-gradient-to-br from-slate-800 to-slate-900 p-6 text-white shrink-0">
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 bg-white/10 rounded-xl flex items-center justify-center">
              <Eye className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black">Pre-Submission Review</h2>
              <p className="text-xs text-white/60 font-medium">Review your work before final submission</p>
            </div>
          </div>
          {/* Summary */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            {(examCat === "CBT" || examCat === "CBE") && (
              <div className="bg-white/10 rounded-xl p-3">
                <p className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-1">{isAssignment ? "Assignment Answers" : "MCQ Answers"}</p>
                <p className="text-2xl font-black">{answeredMcq} <span className="text-sm font-bold text-white/60">/ {totalMcq}</span></p>
                <p className="text-[10px] text-white/50 mt-0.5">{totalMcq - answeredMcq} unanswered</p>
              </div>
            )}
            {(examCat === "CBP" || examCat === "CBE") && (
              <div className="bg-white/10 rounded-xl p-3">
                <p className="text-[10px] font-bold text-white/60 uppercase tracking-wider mb-1">Practical Tasks</p>
                <p className="text-2xl font-black">{completedPractical} <span className="text-sm font-bold text-white/60">/ {practicalQuestions.length}</span></p>
                <p className="text-[10px] text-white/50 mt-0.5">{practicalQuestions.length - completedPractical} with no work saved</p>
              </div>
            )}
          </div>

          {/* Mandatory File Attachment Warning Banner */}
          {hasMissingMandated && (
            <div className="mt-4 p-4 bg-red-500/20 border-2 border-red-400/50 rounded-2xl flex items-start gap-3 text-white">
              <AlertTriangle className="h-5 w-5 text-red-300 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-red-200">
                  Submission Blocked • Mandatory File Attachment Missing
                </p>
                <p className="text-xs text-white/90 font-medium mt-0.5 leading-relaxed">
                  Your examiner has mandated that a working file must be attached for:{" "}
                  <strong className="text-white underline font-bold">
                    {missingMandatedTasks.map((t) => `Task ${practicalQuestions.findIndex(pq => pq.id === t.id) + 1}`).join(", ")}
                  </strong>.
                  Please attach the required file(s) before submitting your assessment.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Task list */}
        {practicalQuestions.length > 0 && (
          <div className="flex-1 overflow-y-auto p-6 space-y-3">
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Practical Task Summary</p>
            {practicalQuestions.map((q, idx) => {
              const isMandated = isTaskAttachmentMandated(q);
              const fileAttached = hasFileAttached(q.id);
              const done = hasContent(q);
              const isMissingFile = isMandated && !fileAttached;
              const isOpen = activePreview === q.id;

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border-2 transition-all ${isMissingFile
                    ? "border-red-300 bg-red-50/90 shadow-sm"
                    : done
                      ? "border-emerald-200 bg-emerald-50"
                      : "border-amber-200 bg-amber-50"
                    }`}
                >
                  <div className="flex items-center gap-3 p-4 cursor-pointer" onClick={() => setActivePreview(isOpen ? null : q.id)}>
                    <div
                      className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${isMissingFile
                        ? "bg-red-500 text-white"
                        : done
                          ? "bg-emerald-500 text-white"
                          : "bg-amber-400 text-white"
                        }`}
                    >
                      {isMissingFile ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : done ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <span className="text-xs font-black">{idx + 1}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-xs font-black text-slate-700 uppercase tracking-wider">Task {idx + 1}</p>
                        {isMandated && (
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-purple-100 text-purple-700 border border-purple-200">
                            Attachment Mandated
                          </span>
                        )}
                      </div>
                      <div className="text-sm text-slate-600 line-clamp-1 mt-0.5">
                        <RichContent html={q.body} className="text-sm text-slate-600" />
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${isMissingFile
                          ? "bg-red-100 text-red-700 border border-red-200"
                          : done
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-700"
                          }`}
                      >
                        {isMandated
                          ? fileAttached
                            ? "File Attached"
                            : "File Required"
                          : done
                            ? "Work Saved"
                            : "No Work"}
                      </span>
                      <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${isOpen ? "rotate-90" : ""}`} />
                    </div>
                  </div>
                  {isOpen && (
                    <div className="px-4 pb-4 space-y-2">
                      <div className="bg-white rounded-xl p-3 border border-slate-100 max-h-32 overflow-y-auto">
                        <p className="text-xs font-mono text-slate-600 whitespace-pre-wrap break-words">{getPreviewText(q)}</p>
                      </div>
                      {isMissingFile && onNavigateToTask && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateToTask(idx);
                          }}
                          className="w-full h-9 bg-red-600 hover:bg-red-700 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-colors flex items-center justify-center gap-2 shadow-sm"
                        >
                          <Paperclip className="h-3.5 w-3.5" /> Attach File for Task {idx + 1} &rarr;
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t flex gap-3 shrink-0">
          <button onClick={onClose} className="flex-1 h-12 bg-white border-2 border-slate-200 text-slate-600 text-xs font-black uppercase tracking-widest rounded-xl hover:border-slate-300 transition-colors">
            ← Continue Working
          </button>
          {hasMissingMandated ? (
            <button
              type="button"
              onClick={() => {
                const firstIdx = practicalQuestions.findIndex(pq => pq.id === missingMandatedTasks[0].id);
                if (firstIdx >= 0 && onNavigateToTask) {
                  onNavigateToTask(firstIdx);
                } else {
                  alert(
                    `File Attachment Mandated:\n\nPlease attach your file for Task ${firstIdx + 1} before submitting.`
                  );
                }
              }}
              className="flex-1 h-12 bg-red-600 hover:bg-red-700 text-white text-xs font-black uppercase tracking-widest rounded-xl transition-colors shadow-lg shadow-red-200 flex items-center justify-center gap-2"
            >
              <Paperclip className="h-4 w-4" /> Attach File to Submit
            </button>
          ) : (
            <button onClick={onConfirmSubmit} className="flex-1 h-12 bg-red-600 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200 flex items-center justify-center gap-2">
              <CheckCircle2 className="h-4 w-4" /> Confirm Submit
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Inner Player ──────────────────────────────────────────────────────────────
function ExamPlayerInner({ exam, questions, student, onFinish, onAntiCheatChange }: ExamPlayerProps) {
  const safeQuestions = normaliseQuestions(questions);
  const rawType: string = (exam.assessmentType || "CBT").toUpperCase().trim();
  const hasPracticalQuestion = safeQuestions.some(q => (q.questionType || "").toUpperCase() === "PRACTICAL");
  const hasObjectiveQuestion = safeQuestions.some(q => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL");

  const isExplicitCbe = rawType.endsWith("_CBE") || rawType === "CBE" || rawType.includes("COMBINED");
  const isExplicitCbp = rawType.endsWith("_CBP") || rawType === "CBP" || rawType.includes("CBP") || rawType.includes("PRACTICAL") || rawType === "ASSIGNMENT" || (rawType.startsWith("ASSIGNMENT") && !rawType.endsWith("_CBT"));

  const isCbe = isExplicitCbe || (hasPracticalQuestion && hasObjectiveQuestion && !isExplicitCbp);
  const isCbp = !isCbe && (isExplicitCbp || (hasPracticalQuestion && !hasObjectiveQuestion));
  const examCat = isCbe ? "CBE" : isCbp ? "CBP" : "CBT";

  // In CBP exams, all questions are practical tasks
  const mcqQuestions = isCbp ? [] : safeQuestions.filter(q => (q.questionType || "MCQ").toUpperCase() !== "PRACTICAL");
  const practicalQuestions = isCbp ? safeQuestions : safeQuestions.filter(q => (q.questionType || "").toUpperCase() === "PRACTICAL");

  const isAssignment = rawType.startsWith("ASSIGNMENT");
  const assessmentType: string = exam.assessmentType || "CBT";
  const isFileUploadActive = Boolean(
    exam.allowFileUpload &&
    exam.allowFileUpload !== 0 &&
    (exam.allowFileUpload as any) !== "0" &&
    (exam.allowFileUpload as any) !== false &&
    (exam.allowFileUpload as any) !== "false"
  );

  // Shuffle MCQ if required
  const [activeMcqQuestions] = useState<any[]>(() => {
    if (!mcqQuestions.length) return [];
    if (exam.shuffleItems) {
      return shuffleArray(mcqQuestions).map(q => ({ ...q, options: shuffleArray(q.options) }));
    }
    return mcqQuestions;
  });

  const safeInitialIndex = Math.max(0, Math.min(exam.lastActiveIndex || 0, Math.max(0, activeMcqQuestions.length - 1)));

  const [currentIndex, setCurrentIndex] = useState<number>(safeInitialIndex);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [openAnswers, setOpenAnswers] = useState<Record<string, string>>({});
  const [workContent, setWorkContent] = useState<Record<string, string>>({});
  const [activePracticalIndex, setActivePracticalIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number>(
    exam.timeLeftSeconds != null && exam.timeLeftSeconds > 0
      ? exam.timeLeftSeconds
      : (exam.duration ?? 60) * 60
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [appState, setAppState] = useState<AppState>("playing");
  const [showExitModal, setShowExitModal] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [pendingCloudGrading, setPendingCloudGrading] = useState(false);
  const [result, setResult] = useState<{
    score: number;
    maxScore: number;
    percentage: number | null;
    cbtScore?: number;
    cbtMaxScore?: number;
    cbtPercentage?: number;
    practicalMaxScore?: number;
    totalMaxScore?: number;
    isCbe?: boolean;
  } | null>(null);
  const localTransitionKey = `cbe_trans_${student.id}_${exam.id}`;
  const isInitiallyTransitioned = Boolean(
    examCat === "CBP" ||
    exam.hasTransitionedToPractical ||
    (typeof window !== "undefined" && window.localStorage.getItem(localTransitionKey) === "true")
  );

  // CBE: which panel is active — "mcq" or "practical"
  const [activePanel, setActivePanel] = useState<"mcq" | "practical">(
    isInitiallyTransitioned ? "practical" : "mcq"
  );
  const [hasTransitionedToPractical, setHasTransitionedToPractical] = useState<boolean>(
    isInitiallyTransitioned
  );
  const hasTransitionedRef = useRef<boolean>(isInitiallyTransitioned);
  useEffect(() => {
    hasTransitionedRef.current = hasTransitionedToPractical;
  }, [hasTransitionedToPractical]);

  const [showIncompleteMcqModal, setShowIncompleteMcqModal] = useState<boolean>(false);
  const [showProceedPracticalModal, setShowProceedPracticalModal] = useState<boolean>(false);
  const [webAntiCheatLockReason, setWebAntiCheatLockReason] = useState<
    "fullscreen" | "focus" | null
  >(null);
  const [securityViolations, setSecurityViolations] = useState<number>(0);

  const startedAt = useRef(new Date().toISOString());
  const hasSubmitted = useRef(false);
  const currentIndexRef = useRef(currentIndex);
  const timeLeftRef = useRef(timeLeft);
  const antiCheatViolationsRef = useRef(0);
  const lastViolationAtRef = useRef(0);

  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { timeLeftRef.current = timeLeft; }, [timeLeft]);

  const currentQuestion = activeMcqQuestions[currentIndex] ?? null;

  // MCQ completion calculations
  const answeredMcqCount = activeMcqQuestions.filter(q => Boolean(answers[q.id])).length;
  const totalMcqCount = activeMcqQuestions.length;
  const isMcqFinished = totalMcqCount === 0 || answeredMcqCount >= totalMcqCount;

  // Anti-cheat status:
  // - CBP: Deactivated
  // - CBE: Active while in MCQ part, DEACTIVATED once in Practical part
  // - CBT: Active
  const isAntiCheatActive = examCat === "CBT" || (examCat === "CBE" && activePanel === "mcq" && !hasTransitionedToPractical);

  useEffect(() => {
    onAntiCheatChange?.(isAntiCheatActive);
  }, [isAntiCheatActive, onAntiCheatChange]);

  // ── KIOSK MODE ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isAntiCheatActive || appState === "result") {
      const exitKiosk = async () => {
        try {
          if (typeof window !== "undefined") {
            (window as any).AndroidAntiCheat?.setExamActive(false);
          }
          await exitExamFullscreen();
        } catch (e) { console.warn("[Kiosk Exit]", e); }
      };
      exitKiosk();
      return;
    }

    const enterKiosk = async () => {
      try {
        if (typeof window !== "undefined") {
          (window as any).AndroidAntiCheat?.setExamActive(true);
        }
        await enterExamFullscreen();
      } catch (e) { console.warn("[Kiosk Enter]", e); }
    };
    enterKiosk();

    return () => {
      const exit = async () => {
        try {
          if (typeof window !== "undefined") {
            (window as any).AndroidAntiCheat?.setExamActive(false);
          }
          await exitExamFullscreen();
        } catch { }
      };
      exit();
    };
  }, [isAntiCheatActive, appState]);

  // Web Browser Anti-Cheat Enforcement: monitor fullscreen exits & tab/window switching during CBT/CBE MCQ
  useEffect(() => {
    if (isTauriRuntime() || !isAntiCheatActive || appState !== "playing") {
      setWebAntiCheatLockReason(null);
      return;
    }

    const fsSupported = isBrowserFullscreenSupported();
    const recordViolation = (
      reason: "fullscreen" | "focus",
      action: string
    ) => {
      const now = Date.now();
      if (now - lastViolationAtRef.current < 800) {
        setWebAntiCheatLockReason((prev) => prev ?? reason);
        return;
      }
      lastViolationAtRef.current = now;
      antiCheatViolationsRef.current += 1;
      const count = antiCheatViolationsRef.current;
      setSecurityViolations(count);
      setWebAntiCheatLockReason(reason);
      void logSecurityEvent(student, action, {
        examId: exam.id,
        examTitle: exam.title,
        violations: count,
      });
    };

    // Give initial user-gesture fullscreen entry a brief settle grace window before locking
    const settleTimer = window.setTimeout(() => {
      if (fsSupported && !isBrowserFullscreenActive()) {
        setWebAntiCheatLockReason("fullscreen");
      }
    }, 350);

    const handleFullscreenChange = () => {
      if (isBrowserFullscreenActive()) {
        setWebAntiCheatLockReason((prev) => (prev === "fullscreen" ? null : prev));
        return;
      }
      recordViolation("fullscreen", "FULLSCREEN_EXITED_DURING_EXAM");
    };

    const handleVisibilityOrBlur = () => {
      if (typeof document !== "undefined" && document.hidden) {
        recordViolation("focus", "TAB_SWITCH_DURING_EXAM");
        return;
      }
      if (typeof document !== "undefined" && !document.hasFocus()) {
        recordViolation("focus", "WINDOW_BLUR_DURING_EXAM");
      }
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange as EventListener);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange as EventListener);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange as EventListener);
    document.addEventListener("visibilitychange", handleVisibilityOrBlur);
    window.addEventListener("blur", handleVisibilityOrBlur);

    return () => {
      window.clearTimeout(settleTimer);
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange as EventListener);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange as EventListener);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange as EventListener);
      document.removeEventListener("visibilitychange", handleVisibilityOrBlur);
      window.removeEventListener("blur", handleVisibilityOrBlur);
    };
  }, [appState, isAntiCheatActive, exam.id, exam.title, student]);

  const handleResumeWebFullscreenExam = async () => {
    const fsSupported = isBrowserFullscreenSupported();
    const entered = await enterExamFullscreen();
    if (!fsSupported || entered || isBrowserFullscreenActive()) {
      setWebAntiCheatLockReason(null);
    }
  };

  // Heartbeat — persist timer and transition state
  useEffect(() => {
    const hb = setInterval(() => {
      cbtDb.updateExamSession(
        student.id,
        exam.id,
        currentIndexRef.current,
        timeLeftRef.current,
        hasTransitionedRef.current ? 1 : 0
      );
    }, 5000);
    return () => clearInterval(hb);
  }, [exam.id, student.id]);

  // Load saved answers
  useEffect(() => {
    const load = async () => {
      try {
        const existing = await cbtDb.getSavedAnswers(student.id, exam.id);
        const mcqMap: Record<string, string> = {};
        const openMap: Record<string, string> = {};
        existing.forEach(row => {
          if (row.questionId && row.selectedOptionId) mcqMap[row.questionId] = row.selectedOptionId;
          if (row.questionId && row.openAnswer) openMap[row.questionId] = row.openAnswer;
        });
        setAnswers(mcqMap);
        setOpenAnswers(openMap);
        // Restore work content (stored in openAnswer as JSON for practical)
        const wc: Record<string, string> = {};
        practicalQuestions.forEach(q => {
          if (openMap[q.id]) wc[q.id] = openMap[q.id];
        });
        setWorkContent(wc);

        // If CBE: restore practical transition from DB or work presence
        if (isCbe) {
          const isTransitionedDb = await cbtDb.getPracticalTransition(student.id, exam.id);
          const isTransitionedLocal = typeof window !== "undefined" && window.localStorage.getItem(localTransitionKey) === "true";
          const hasPracticalWork = Object.values(wc).some(val => Boolean(val && val.trim() && val !== "{}" && val !== "[]"));

          if (isTransitionedDb || isTransitionedLocal || hasPracticalWork) {
            setHasTransitionedToPractical(true);
            hasTransitionedRef.current = true;
            setActivePanel("practical");
            if (typeof window !== "undefined") {
              window.localStorage.setItem(localTransitionKey, "true");
            }
            cbtDb.recordPracticalTransition(student.id, exam.id).catch(console.warn);
          }
        }
      } catch (e) { console.error("[ExamPlayer] Failed to load saved answers:", e); }
    };
    load();
  }, [exam.id, student.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Countdown timer
  useEffect(() => {
    if (appState !== "playing") return;
    if (timeLeft <= 0) { handleSubmit(false, false, true); return; }
    const t = setInterval(() => setTimeLeft(prev => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, appState]);

  const markTransitionedToPractical = useCallback(async () => {
    setHasTransitionedToPractical(true);
    hasTransitionedRef.current = true;
    setActivePanel("practical");
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(localTransitionKey, "true");
      }
      await cbtDb.recordPracticalTransition(student.id, exam.id);
    } catch (err) {
      console.warn("[ExamPlayer] Failed to record practical transition:", err);
    }
  }, [student.id, exam.id, localTransitionKey]);

  const handleSelectOption = async (optionId: string) => {
    if (!currentQuestion) return;
    if (examCat === "CBE" && (hasTransitionedToPractical || hasTransitionedRef.current)) {
      console.warn("[ExamPlayer] MCQ option selection blocked: practical section has started.");
      return;
    }
    setIsSyncing(true);
    const qId = currentQuestion.id;
    setAnswers(prev => ({ ...prev, [qId]: optionId }));
    try {
      await cbtDb.saveMcqAnswer(student.id, exam.id, qId, optionId);
    } catch (e) { console.error("[ExamPlayer] Auto-save MCQ failed:", e); }
    finally { setIsSyncing(false); }
  };

  const handleAttemptSwitchToPractical = () => {
    if (!isMcqFinished) {
      setShowIncompleteMcqModal(true);
      return;
    }
    if (!hasTransitionedToPractical) {
      setShowProceedPracticalModal(true);
      return;
    }
    setActivePanel("practical");
  };

  const handleConfirmProceedToPractical = () => {
    setShowProceedPracticalModal(false);
    markTransitionedToPractical();
  };

  const handleJumpToFirstUnanswered = () => {
    const firstUnansweredIndex = activeMcqQuestions.findIndex(q => !answers[q.id]);
    if (firstUnansweredIndex >= 0) {
      setCurrentIndex(firstUnansweredIndex);
    }
    setShowIncompleteMcqModal(false);
    setActivePanel("mcq");
  };

  const handleWorkChange = useCallback(async (questionId: string, content: string, _fileAttachment?: any) => {
    setWorkContent(prev => ({ ...prev, [questionId]: content }));
    try {
      await cbtDb.saveOpenAnswer(student.id, exam.id, questionId, content);
    } catch (e) { console.error("[ExamPlayer] Work auto-save failed:", e); }
  }, [exam.id, student.id]);

  const handleSubmit = async (forceClose = false, isAppExit = false, isTimeout = false) => {
    // Single point of truth: verify that if file attachment was mandated by examiner, a file is actually attached!
    if (!forceClose && !isAppExit && !isTimeout) {
      const missingTasks = practicalQuestions.filter((q) => {
        const isMandated = Boolean(q.filePrompt && q.filePrompt.trim().length > 0);
        if (!isMandated) return false;
        const c = workContent[q.id] || openAnswers[q.id] || "";
        if (!c) return true;
        try {
          const p = JSON.parse(c);
          const hasFile = Boolean(
            p &&
            p.__multiTool &&
            p.fileAttachment &&
            p.fileAttachment.name &&
            (p.fileAttachment.dataUrl || p.fileAttachment.size > 0)
          );
          return !hasFile;
        } catch {
          return true;
        }
      });

      if (missingTasks.length > 0) {
        const firstIdx = practicalQuestions.findIndex(pq => pq.id === missingTasks[0].id);
        const taskLabels = missingTasks
          .map(q => `Task ${practicalQuestions.findIndex(pq => pq.id === q.id) + 1}`)
          .join(", ");

        alert(
          `Cannot Submit Assessment:\n\nYour examiner has mandated that a working file must be attached for:\n${taskLabels}\n\nPlease attach your file before submitting.`
        );

        if (firstIdx >= 0) {
          setActivePracticalIndex(firstIdx);
        }
        if (examCat === "CBE") {
          setActivePanel("practical");
        }
        setShowPreview(false);
        setAppState("playing");
        return;
      }
    }

    if (hasSubmitted.current) return;
    hasSubmitted.current = true;
    setAppState("submitting");
    try {
      const allIds = new Set([...Object.keys(answers), ...Object.keys(openAnswers), ...Object.keys(workContent)]);
      const answerPayload = Array.from(allIds).map(qId => {
        const rawWork = workContent[qId] || openAnswers[qId] || null;
        let cleanedWork = rawWork;
        let fileUrl: string | null = null;
        let fileName: string | null = null;
        if (rawWork) {
          try {
            const p = JSON.parse(rawWork);
            if (p && p.__multiTool && p.fileAttachment) {
              fileUrl = p.fileAttachment.dataUrl || null;
              fileName = p.fileAttachment.name || null;
              // Strip duplicate multi-MB dataUrl from openAnswer JSON (cuts local & network size by 50%)
              if (fileUrl && fileUrl.startsWith("data:")) {
                cleanedWork = JSON.stringify({
                  ...p,
                  fileAttachment: {
                    ...p.fileAttachment,
                    dataUrl: "",
                  },
                });
              }
            }
          } catch { }
        }
        return {
          questionId: qId,
          selectedOptionId: answers[qId] || null,
          openAnswer: cleanedWork,
          fileUploadUrl: fileUrl,
          fileUploadName: fileName,
        };
      });

      const isCbp = examCat === "CBP";
      let graded: any = undefined;

      if (isTauriRuntime()) {
        if (!isCbp) {
          graded = await cbtDb.gradeExam(exam.id, answers);
          setResult({
            score: graded.score,
            maxScore: graded.maxScore,
            percentage: graded.percentage,
            cbtScore: graded.cbtScore,
            cbtMaxScore: graded.cbtMaxScore,
            cbtPercentage: graded.cbtPercentage,
            practicalMaxScore: graded.practicalMaxScore,
            totalMaxScore: graded.totalMaxScore,
            isCbe: graded.isCbe,
          });
        } else {
          setResult(null);
        }

        await SyncQueue.submitExam(
          exam.id, student.id, answerPayload, startedAt.current, graded,
          isAppExit ? "APP_EXIT" : isTimeout ? "TIMEOUT" : "NORMAL",
          assessmentType
        );
      } else {
        // Web Browser Mode: answer keys are kept strictly server-side; receive authoritative grading from server
        const syncOutcome = await SyncQueue.submitExam(
          exam.id, student.id, answerPayload, startedAt.current, undefined,
          isAppExit ? "APP_EXIT" : isTimeout ? "TIMEOUT" : "NORMAL",
          assessmentType
        );

        if (isCbp) {
          setPendingCloudGrading(false);
          setResult(null);
        } else if (syncOutcome.synced && syncOutcome.grading && syncOutcome.grading.score !== null) {
          setPendingCloudGrading(false);
          setResult({
            score: syncOutcome.grading.score,
            maxScore: syncOutcome.grading.maxScore ?? exam.totalScore ?? 100,
            percentage: syncOutcome.grading.percentage,
            cbtScore: syncOutcome.grading.cbtScore,
            cbtMaxScore: syncOutcome.grading.cbtMaxScore,
            cbtPercentage: syncOutcome.grading.cbtPercentage,
            practicalMaxScore: syncOutcome.grading.practicalMaxScore,
            totalMaxScore: syncOutcome.grading.totalMaxScore,
            isCbe: syncOutcome.grading.isCbe,
          });
        } else {
          setPendingCloudGrading(true);
          setResult(null);
        }
      }

      try {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(localTransitionKey);
        }
      } catch { }

      if (forceClose) { await closeWindowOrReturn("/student/cbt").catch(console.error); return; }
    } catch (e) {
      console.error("[ExamPlayer] Submission error:", e);
      if (isTauriRuntime()) {
        setResult({ score: 0, maxScore: exam.totalScore ?? 100, percentage: 0 });
      } else {
        setPendingCloudGrading(true);
        setResult(null);
      }
      if (forceClose) { await closeWindowOrReturn("/student/cbt").catch(console.error); return; }
    }
    setAppState("result");
  };

  const formatTime = (seconds: number) => {
    const s = Math.max(0, seconds);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return `${h > 0 ? h + ":" : ""}${m.toString().padStart(2, "0")}:${sec.toString().padStart(2, "0")}`;
  };

  const getGrade = (pct: number) => {
    if (pct >= 70) return { label: "PASS", color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200" };
    if (pct >= 50) return { label: "AVERAGE", color: "text-amber-600", bg: "bg-amber-50 border-amber-200" };
    return { label: "FAIL", color: "text-red-600", bg: "bg-red-50 border-red-200" };
  };

  // ── Guard: CBP with no practical questions ────────────────────────────────
  if (safeQuestions.length === 0) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 gap-6 p-8">
        <div className="bg-white rounded-[2rem] w-full max-w-md p-8 text-center shadow-xl border border-amber-100 space-y-6">
          <div className="mx-auto h-16 w-16 bg-amber-50 rounded-2xl flex items-center justify-center border-2 border-amber-100 text-amber-500">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-800">No Questions Found</h2>
            <p className="text-sm font-medium text-slate-500 mt-2 leading-relaxed">This exam has no questions loaded. Please sync again from the dashboard.</p>
          </div>
          <button onClick={onFinish} className="w-full h-12 bg-primary text-white font-black text-xs uppercase tracking-widest rounded-xl hover:opacity-90 transition-all">
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ── Result Screen ─────────────────────────────────────────────────────────
  if (appState === "result") {
    const isPracticalOnly = examCat === "CBP";
    const isCbe = examCat === "CBE";
    const isAssignment = rawType.startsWith("ASSIGNMENT");
    const cbtPct = isCbe ? (result?.cbtPercentage ?? result?.percentage ?? 0) : (result?.percentage ?? 0);
    const grade = result ? getGrade(cbtPct) : null;
    const completedTasksCount = practicalQuestions.filter(q => {
      const c = workContent[q.id];
      return c && c.trim() && c !== "{}" && c !== "[]";
    }).length;

    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-100/80 backdrop-blur-sm p-6 animate-in fade-in duration-500">
        <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md text-center border border-slate-100 overflow-y-auto flex flex-col" style={{ maxHeight: "88vh" }}>
          <div className="p-8 space-y-5 flex flex-col items-center">
            {/* Top Status Icon */}
            <div className={`h-16 w-16 rounded-full flex items-center justify-center border-4 ${isPracticalOnly
              ? "bg-violet-50 border-violet-200 text-violet-600"
              : isCbe
                ? "bg-teal-50 border-teal-200 text-teal-600"
                : grade?.bg ?? "bg-emerald-50 border-emerald-200 text-emerald-600"
              }`}>
              {isPracticalOnly ? (
                <FlaskConical className="h-8 w-8 text-violet-600" />
              ) : isCbe ? (
                <Layers className="h-8 w-8 text-teal-600" />
              ) : (
                <CheckCircle2 className={`h-8 w-8 ${grade?.color ?? "text-emerald-600"}`} />
              )}
            </div>

            {/* Title & Subject */}
            <div>
              <h1 className="text-xl font-black text-slate-800">
                {isPracticalOnly
                  ? (isAssignment ? "Practical Assignment Submitted!" : "Practical Exam Submitted!")
                  : isCbe
                    ? (isAssignment ? "Combined Assignment Submitted!" : "Combined Exam Submitted!")
                    : (isAssignment ? "Assignment Submitted!" : "Exam Submitted!")}
              </h1>
              <p className="text-slate-400 font-medium mt-1 text-sm">{exam.title} • {student.name}</p>
            </div>

            {/* ── CASE 1: CBP (Practical Only) ───────────────────────── */}
            {isPracticalOnly && (
              <div className="w-full rounded-2xl border-2 py-6 px-4 bg-violet-50 border-violet-200 text-center space-y-3">
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-violet-800 bg-violet-100 px-3 py-1 rounded-full border border-violet-200 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Awaiting Teacher Evaluation
                  </span>
                </div>
                <h3 className="text-base font-black text-violet-950 mt-1">Manual Grading Required</h3>
                <p className="text-xs text-violet-700 leading-relaxed max-w-xs mx-auto">
                  Your practical work across Word, Spreadsheet, and Slides has been securely submitted to your teacher for manual grading.
                </p>
                <div className="pt-2 border-t border-violet-200/60 mt-2 flex items-center justify-around text-xs text-violet-800 font-bold">
                  <span>Tasks Completed: {completedTasksCount} / {practicalQuestions.length}</span>
                  <span>Total Obtainable: {exam.totalScore ?? 100} pts</span>
                </div>
              </div>
            )}

            {/* ── CASE 2: CBE (Combined CBT + Practical) ─────────────── */}
            {isCbe && result && grade && (
              <div className="w-full space-y-3">
                {/* CBT (Objective) Part Grade Box */}
                <div className={`w-full rounded-2xl border-2 py-5 px-4 text-center ${grade.bg}`}>
                  <div className="flex items-center justify-center gap-1.5 mb-2">
                    <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-white/90 text-indigo-800 border border-indigo-200 shadow-xs flex items-center gap-1.5">
                      <Monitor className="h-3.5 w-3.5 text-indigo-600" /> CBT (Objective) Part Performance
                    </span>
                  </div>
                  <p className={`text-4xl font-black ${grade.color}`}>
                    {result.cbtScore ?? result.score} / {result.cbtMaxScore ?? result.maxScore}
                  </p>
                  <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest mt-0.5">
                    Score Obtained / Obtainable (CBT Part Only)
                  </p>
                  <p className={`text-5xl font-black mt-3 ${grade.color}`}>
                    {cbtPct}%
                  </p>
                  <p className="text-slate-500 font-bold text-[10px] uppercase tracking-widest mt-0.5">
                    CBT Part Score Percentage
                  </p>
                  <div className={`inline-flex items-center gap-2 mt-3 px-4 py-1.5 rounded-full border-2 bg-white/95 ${grade.color}`}>
                    <span className="text-xs font-black uppercase tracking-widest">
                      CBT Part Grade: {grade.label}
                    </span>
                  </div>
                </div>

                {/* Practical Section Callout */}
                <div className="w-full rounded-2xl border-2 border-violet-200 bg-violet-50/80 p-4 text-center space-y-1.5">
                  <div className="flex items-center justify-center gap-1.5">
                    <FlaskConical className="h-4 w-4 text-violet-600" />
                    <span className="text-xs font-black uppercase tracking-wider text-violet-900">
                      Practical Section · Pending Teacher Grading
                    </span>
                  </div>
                  <p className="text-xs text-violet-700 leading-relaxed">
                    Your practical tasks have been submitted. Your teacher will evaluate the practical tasks manually ({result.practicalMaxScore ?? Math.max(0, (exam.totalScore ?? 100) - (result.cbtMaxScore ?? 0))} pts obtainable) and award your final combined score.
                  </p>
                  <div className="pt-2 border-t border-violet-200/60 flex items-center justify-around text-[11px] font-bold text-violet-800">
                    <span>Tasks Completed: {completedTasksCount} / {practicalQuestions.length}</span>
                    <span>Combined Total: {result.totalMaxScore ?? exam.totalScore ?? 100} pts</span>
                  </div>
                </div>
              </div>
            )}

            {/* ── CASE 2.5: Web Offline Pending Cloud Grading ────────── */}
            {!isPracticalOnly && pendingCloudGrading && (
              <div className="w-full rounded-2xl border-2 py-6 px-4 bg-amber-50 border-amber-200 text-center space-y-3">
                <div className="flex items-center justify-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-3 py-1 rounded-full border border-amber-200 flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Saved Offline • Awaiting Server Sync
                  </span>
                </div>
                <h3 className="text-base font-black text-amber-950 mt-1">Submission Queued</h3>
                <p className="text-xs text-amber-800 leading-relaxed max-w-xs mx-auto">
                  Your assessment answers are safely stored in your browser vault and will be scored automatically once your connection resumes.
                </p>
              </div>
            )}

            {/* ── CASE 3: Pure CBT ──────────────────────────────────── */}
            {!isPracticalOnly && !isCbe && result && grade && (
              <div className={`w-full rounded-2xl border-2 py-6 px-4 ${grade.bg}`}>
                <p className={`text-4xl font-black ${grade.color}`}>{result.score} / {result.maxScore}</p>
                <p className="text-slate-500 font-bold text-xs mt-1 uppercase tracking-widest">Score Obtained / Score Obtainable</p>
                <p className={`text-5xl font-black mt-4 ${grade.color}`}>{result.percentage}%</p>
                <p className="text-slate-500 font-bold text-xs mt-1 uppercase tracking-widest">Score Percentage</p>
                <div className={`inline-flex items-center gap-2 mt-4 px-4 py-1.5 rounded-full border-2 ${grade.bg} ${grade.color}`}>
                  <span className="text-base font-black uppercase tracking-widest">{grade.label}</span>
                </div>
              </div>
            )}

            <p className="text-xs text-slate-400 font-medium leading-relaxed">Your answers have been stored and queued for school portal sync.</p>
            <button onClick={onFinish} className="btn-primary w-full">Back to Dashboard</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Submitting Screen ─────────────────────────────────────────────────────
  if (appState === "submitting") {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 gap-6">
        <div className="h-16 w-16 rounded-full border-4 border-primary border-t-transparent animate-spin" />
        <p className="text-primary font-black uppercase tracking-widest text-sm">Submitting your answers...</p>
      </div>
    );
  }

  // ── Main Exam Player ──────────────────────────────────────────────────────
  const totalAnswered = Object.keys(answers).length;
  const totalQuestions = safeQuestions.length;

  return (
    <div className="h-screen flex flex-col bg-slate-50 select-none">
      {/* Confirmation Modal */}
      {appState === "confirming" && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] p-8 max-w-sm w-full mx-4 text-center shadow-2xl space-y-6">
            <div className="h-16 w-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto">
              <AlertTriangle className="h-8 w-8 text-amber-500" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800">{isAssignment ? "Ready to Submit Assignment?" : "Ready to Submit?"}</h2>
              <p className="text-slate-400 font-medium mt-2 text-sm leading-relaxed">
                You answered <strong className="text-primary">{totalAnswered}</strong> of <strong className="text-primary">{totalQuestions}</strong> questions.
                <br />You cannot change your answers after submitting.
              </p>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setAppState("playing")} className="flex-1 h-11 sm:h-12 rounded-xl border-2 border-slate-200 text-slate-500 font-black text-xs sm:text-sm hover:border-slate-300 transition-colors">Go Back</button>
              <button onClick={() => handleSubmit(false)} className="flex-1 h-11 sm:h-12 rounded-xl bg-red-600 text-white font-black text-xs sm:text-sm hover:bg-red-700 transition-colors shadow-lg shadow-red-200">Yes, Submit</button>
            </div>
          </div>
        </div>
      )}

      {/* Work Preview Modal */}
      {showPreview && (
        <WorkPreviewModal
          practicalQuestions={practicalQuestions}
          workContent={workContent}
          onClose={() => setShowPreview(false)}
          onConfirmSubmit={() => { setShowPreview(false); handleSubmit(false); }}
          onNavigateToTask={(idx) => {
            if (examCat === "CBE" && !isMcqFinished) {
              setShowPreview(false);
              setShowIncompleteMcqModal(true);
              return;
            }
            setShowPreview(false);
            setActivePracticalIndex(idx);
            if (examCat === "CBE") {
              markTransitionedToPractical();
            }
          }}
          answeredMcq={answeredMcqCount}
          totalMcq={activeMcqQuestions.length}
          assessmentType={assessmentType}
          allowFileUpload={isFileUploadActive}
        />
      )}

      {/* Header */}
      <header data-tauri-drag-region className="h-12 sm:h-14 lg:h-16 bg-white border-b px-2.5 sm:px-6 flex items-center justify-between shrink-0 gap-2 sm:gap-4 safe-area-pl safe-area-pr safe-area-pt">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <AssessmentBadge type={assessmentType} />
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-black text-primary uppercase tracking-tight truncate max-w-[120px] sm:max-w-xs md:max-w-md">{exam.title}</h3>
            <p className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-widest truncate">{student.name} • {student.admissionNumber}</p>
          </div>
        </div>

        {/* CBE panel switcher */}
        {examCat === "CBE" && (
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 sm:p-1 rounded-lg sm:rounded-xl">
            <button
              type="button"
              onClick={() => setActivePanel("mcq")}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${activePanel === "mcq" ? "bg-primary text-white shadow-xs" : "text-slate-500 hover:text-primary"
                }`}
            >
              <Monitor className="h-3 w-3" />
              <span>MCQ {hasTransitionedToPractical ? "(Locked)" : ""}</span>
              {hasTransitionedToPractical && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
            </button>
            <button
              type="button"
              onClick={handleAttemptSwitchToPractical}
              className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-md sm:rounded-lg text-[9px] sm:text-[10px] font-black uppercase tracking-widest transition-all ${activePanel === "practical"
                ? "bg-violet-600 text-white shadow-xs"
                : !isMcqFinished
                  ? "text-slate-400 hover:bg-slate-200/50 cursor-pointer"
                  : "text-slate-600 hover:text-violet-600 font-bold"
                }`}
              title={
                !isMcqFinished
                  ? `Finish all MCQ questions first (${answeredMcqCount}/${totalMcqCount} answered)`
                  : "Switch to Practical Section"
              }
            >
              {!isMcqFinished ? (
                <Lock className="h-3 w-3 text-amber-500" />
              ) : (
                <FlaskConical className="h-3 w-3 text-violet-400" />
              )}
              <span>Practical</span>
              {!isMcqFinished && (
                <span className="text-[8px] sm:text-[9px] px-1 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
                  {answeredMcqCount}/{totalMcqCount}
                </span>
              )}
            </button>
          </div>
        )}

        {/* Anti-cheat status badge in header */}
        {!isAntiCheatActive ? (
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-[10px] font-black uppercase tracking-wider">Anti-Cheat: Off</span>
          </div>
        ) : (
          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 border border-slate-200 text-slate-600">
            <span className="h-2 w-2 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-[10px] font-black uppercase tracking-wider">Anti-Cheat: Active</span>
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          <ConnectivityStatus />
          <div className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-1 sm:py-2 rounded-xl sm:rounded-2xl border-2 transition-colors ${timeLeft < 300 ? "border-red-500 bg-red-50 text-red-600 animate-pulse" : "border-slate-100 bg-slate-50 text-slate-600"}`}>
            <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="text-xs sm:text-base lg:text-lg font-mono font-black tracking-tighter">{formatTime(timeLeft)}</span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Preview & Submit button — for CBP/CBE show preview first */}
          {(examCat === "CBP" || examCat === "CBE") ? (
            <button onClick={() => setShowPreview(true)}
              className="h-8 sm:h-9 lg:h-10 px-2.5 sm:px-5 bg-red-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-widest rounded-lg sm:rounded-xl hover:bg-red-700 transition-colors shadow-md shadow-red-200 flex items-center gap-1 sm:gap-2">
              <Eye className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> <span className="hidden sm:inline">Preview &</span> Submit
            </button>
          ) : (
            <button onClick={() => setAppState("confirming")}
              className="h-8 sm:h-9 lg:h-10 px-2.5 sm:px-5 bg-red-600 text-white text-[9px] sm:text-[10px] font-black uppercase tracking-widest rounded-lg sm:rounded-xl hover:bg-red-700 transition-colors shadow-md shadow-red-200">
              Submit Exam
            </button>
          )}

          <button onClick={() => setShowExitModal(true)} title="Save & Close"
            className="h-8 w-8 sm:h-9 sm:w-9 lg:h-10 lg:w-10 rounded-lg sm:rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 hover:bg-red-600 hover:text-white hover:border-red-600 transition-all">
            <Power className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </button>
        </div>
      </header>

      {/* Content Area */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* CBP: full practical suite */}
        {examCat === "CBP" && (
          <div className="flex-1 overflow-hidden">
            <Suspense fallback={<PracticalLoadingFallback />}>
              <PracticalSuite
                practicalQuestions={practicalQuestions}
                onWorkChange={handleWorkChange}
                workContent={workContent}
                activeQuestionIndex={activePracticalIndex}
                onQuestionChange={setActivePracticalIndex}
                isUrgent={timeLeft < 300}
                allowFileUpload={isFileUploadActive}
                onSubmit={() => handleSubmit(false)}
                onFinish={onFinish}
                studentName={student.name}
                examTitle={exam.title}
                scoreInfo={{
                  isCbp: true,
                  maxScore: exam.totalScore ?? 100,
                  tasksCompleted: practicalQuestions.filter(q => Boolean(workContent[q.id]?.trim())).length,
                  totalTasks: practicalQuestions.length,
                }}
              />
            </Suspense>
          </div>
        )}

        {/* CBT: MCQ only */}
        {examCat === "CBT" && (
          <>
            <main className="flex-1 overflow-auto p-3 sm:p-6 lg:p-10 safe-area-pl safe-area-pr">
              <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6 lg:space-y-8">
                {/* Responsive Question Navigator — wraps all tiles so every number stays visible without side scrolling */}
                <QuestionTileNavigator
                  questions={activeMcqQuestions}
                  currentIndex={currentIndex}
                  answers={answers}
                  onSelect={setCurrentIndex}
                />

                {currentQuestion ? (
                  <div className="space-y-4 sm:space-y-6 lg:space-y-8 animate-in fade-in slide-in-from-top-4 duration-500">
                    <div className="space-y-2 sm:space-y-3">
                      <span className="text-[9px] sm:text-[10px] font-black text-slate-400 uppercase tracking-[0.25em]">Question {currentIndex + 1} of {activeMcqQuestions.length}</span>
                      <RichContent html={currentQuestion.body ?? ""} className="text-base sm:text-xl lg:text-2xl font-medium leading-snug sm:leading-relaxed text-slate-800 max-h-[30vh] sm:max-h-[40vh] overflow-y-auto pr-2 sm:pr-4" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4">
                      {(Array.isArray(currentQuestion.options) ? currentQuestion.options : []).map((option: any, optionIndex: number) => (
                        <button key={option.id} onClick={() => handleSelectOption(option.id)}
                          className={`relative p-2.5 sm:p-4 rounded-xl sm:rounded-2xl border-2 text-left transition-all group ${answers[currentQuestion.id] === option.id
                            ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                            : "border-slate-100 bg-white hover:border-primary/20 hover:bg-slate-50"
                            }`}>
                          <div className="flex items-start gap-2.5 sm:gap-3">
                            <div className={`h-6 w-6 sm:h-7 sm:w-7 rounded-md sm:rounded-lg flex items-center justify-center shrink-0 border-2 font-black text-xs transition-colors ${answers[currentQuestion.id] === option.id
                              ? "bg-primary border-primary text-white"
                              : "bg-white border-slate-200 text-slate-400 group-hover:border-primary/30"
                              }`}>{getOptionDisplayLetter(optionIndex)}</div>
                            <RichContent html={option.body ?? ""} className="text-xs sm:text-sm font-semibold text-slate-700 pt-0.5" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center text-slate-400 py-12"><p className="font-bold">Question not available. Use the navigator above.</p></div>
                )}
              </div>
            </main>
            <footer className="h-11 sm:h-14 lg:h-16 bg-white border-t px-3 sm:px-8 flex items-center justify-between shrink-0 safe-area-pl safe-area-pr safe-area-pb">
              <button disabled={currentIndex === 0} onClick={() => setCurrentIndex(p => Math.max(0, p - 1))}
                className="flex items-center gap-1 sm:gap-2 text-[10px] sm:text-xs font-black text-slate-400 hover:text-primary transition-colors disabled:opacity-30 uppercase tracking-widest">
                <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" /> Previous
              </button>
              <div className="flex items-center gap-2">
                {isSyncing && <div className="flex items-center gap-1.5 text-[9px] sm:text-[10px] font-black text-emerald-500 uppercase tracking-widest animate-pulse"><Save className="h-3 w-3" /> Auto-saving</div>}
              </div>
              <button disabled={currentIndex === activeMcqQuestions.length - 1} onClick={() => setCurrentIndex(p => Math.min(activeMcqQuestions.length - 1, p + 1))}
                className="flex items-center gap-1 sm:gap-2 text-[10px] sm:text-xs font-black text-slate-400 hover:text-primary transition-colors disabled:opacity-30 uppercase tracking-widest">
                Next <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </button>
            </footer>
          </>
        )}

        {/* CBE: split or toggled view */}
        {examCat === "CBE" && (
          <div className="flex-1 overflow-hidden flex flex-col">
            {activePanel === "mcq" && (
              <>
                <main className="flex-1 overflow-auto p-8">
                  <div className="max-w-4xl mx-auto space-y-8">
                    {/* If transitioned to practical, show locked notice banner */}
                    {hasTransitionedToPractical && (
                      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                          <div>
                            <p className="text-xs font-black uppercase tracking-wider text-amber-950">
                              MCQ Section Completed & Locked
                            </p>
                            <p className="text-xs text-amber-800 font-medium mt-0.5">
                              You have finished the MCQ part and unlocked the Practical part with Anti-Cheat deactivated. MCQ answers are finalized and cannot be modified.
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActivePanel("practical")}
                          className="h-9 px-4 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shrink-0 transition-colors shadow-sm"
                        >
                          <span>Return to Practical</span> &rarr;
                        </button>
                      </div>
                    )}

                    <QuestionTileNavigator
                      questions={activeMcqQuestions}
                      currentIndex={currentIndex}
                      answers={answers}
                      onSelect={setCurrentIndex}
                      className="sm:pb-6"
                    />
                    {currentQuestion ? (
                      <div className="space-y-10 animate-in fade-in duration-300">
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Question {currentIndex + 1} of {activeMcqQuestions.length}</span>
                            {hasTransitionedToPractical && (
                              <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 border border-amber-200 flex items-center gap-1.5">
                                <Lock className="h-3 w-3" /> Answer Locked
                              </span>
                            )}
                          </div>
                          <RichContent html={currentQuestion.body ?? ""} className="text-xl font-medium leading-relaxed text-slate-800" />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {(Array.isArray(currentQuestion.options) ? currentQuestion.options : []).map((option: any, optionIndex: number) => (
                            <button
                              key={option.id}
                              disabled={hasTransitionedToPractical}
                              onClick={() => handleSelectOption(option.id)}
                              className={`relative p-4 rounded-2xl border-2 text-left transition-all group ${hasTransitionedToPractical ? "cursor-default opacity-80" : ""
                                } ${answers[currentQuestion.id] === option.id
                                  ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                                  : "border-slate-100 bg-white hover:border-primary/20 hover:bg-slate-50"
                                }`}
                            >
                              <div className="flex items-start gap-3">
                                <div className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 border-2 font-black text-xs ${answers[currentQuestion.id] === option.id
                                  ? "bg-primary border-primary text-white"
                                  : "bg-white border-slate-200 text-slate-400 group-hover:border-primary/30"
                                  }`}>{getOptionDisplayLetter(optionIndex)}</div>
                                <RichContent html={option.body ?? ""} className="text-sm font-semibold text-slate-700 pt-0.5" />
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="text-center text-slate-400 py-20"><p className="font-bold">Question not available.</p></div>
                    )}
                  </div>
                </main>
                <footer className="h-16 bg-white border-t px-8 flex items-center justify-between shrink-0">
                  <button disabled={currentIndex === 0} onClick={() => setCurrentIndex(p => Math.max(0, p - 1))}
                    className="flex items-center gap-2 text-xs font-black text-slate-400 hover:text-primary transition-colors disabled:opacity-30 uppercase tracking-widest">
                    <ChevronLeft className="h-5 w-5" /> Previous
                  </button>

                  <div className="flex items-center gap-3">
                    {isSyncing && <div className="flex items-center gap-2 text-[10px] font-black text-emerald-500 uppercase tracking-widest animate-pulse"><Save className="h-3 w-3" /> Auto-saving</div>}

                    {!hasTransitionedToPractical ? (
                      isMcqFinished ? (
                        <button
                          type="button"
                          onClick={handleAttemptSwitchToPractical}
                          className="h-10 px-5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-md shadow-violet-200 transition-all animate-pulse"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Finish MCQ & Proceed to Practical →</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          Answer all MCQs to unlock Practical ({answeredMcqCount}/{totalMcqCount})
                        </span>
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => setActivePanel("practical")}
                        className="h-10 px-5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-md transition-all"
                      >
                        <span>Return to Practical Part →</span>
                      </button>
                    )}
                  </div>

                  <button disabled={currentIndex === activeMcqQuestions.length - 1} onClick={() => setCurrentIndex(p => Math.min(activeMcqQuestions.length - 1, p + 1))}
                    className="flex items-center gap-2 text-xs font-black text-slate-400 hover:text-primary transition-colors disabled:opacity-30 uppercase tracking-widest">
                    Next <ChevronRight className="h-5 w-5" />
                  </button>
                </footer>
              </>
            )}
            {activePanel === "practical" && (
              <div className="flex-1 overflow-hidden">
                <Suspense fallback={<PracticalLoadingFallback />}>
                  <PracticalSuite
                    practicalQuestions={practicalQuestions}
                    onWorkChange={handleWorkChange}
                    workContent={workContent}
                    activeQuestionIndex={activePracticalIndex}
                    onQuestionChange={setActivePracticalIndex}
                    isUrgent={timeLeft < 300}
                    allowFileUpload={isFileUploadActive}
                    onSubmit={() => handleSubmit(false)}
                    onFinish={onFinish}
                    studentName={student.name}
                    examTitle={exam.title}
                    scoreInfo={{
                      isCbp: false,
                      isCbe: true,
                      score: result?.cbtScore ?? result?.score,
                      cbtMaxScore: result?.cbtMaxScore,
                      maxScore: exam.totalScore ?? 100,
                      percentage: result?.cbtPercentage,
                      gradeLabel: result ? getGrade(result?.cbtPercentage ?? 0).label : undefined,
                      tasksCompleted: practicalQuestions.filter(q => Boolean(workContent[q.id]?.trim())).length,
                      totalTasks: practicalQuestions.length,
                    }}
                  />
                </Suspense>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Incomplete MCQ Alert Modal */}
      {showIncompleteMcqModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl border border-slate-100 p-8 text-center space-y-5 animate-in zoom-in-95 duration-200">
            <div className="mx-auto w-16 h-16 bg-amber-50 rounded-2xl flex items-center justify-center border-2 border-amber-200 text-amber-600">
              <Lock className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-800">Finish MCQ Part First</h3>
              <p className="text-xs text-slate-500 font-medium mt-2 leading-relaxed">
                You must answer all <strong className="text-slate-800">{totalMcqCount}</strong> MCQ questions before you can switch to the Practical section.
              </p>
              <div className="mt-3 p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-xs font-bold">
                {answeredMcqCount} answered • {totalMcqCount - answeredMcqCount} remaining
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowIncompleteMcqModal(false)}
                className="flex-1 h-11 rounded-xl border border-slate-200 text-slate-600 font-bold text-xs uppercase tracking-wider hover:bg-slate-50 transition-colors"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleJumpToFirstUnanswered}
                className="flex-1 h-11 rounded-xl bg-primary text-white font-black text-xs uppercase tracking-wider hover:bg-primary/90 transition-colors shadow-md"
              >
                Go to Unanswered →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Web Anti-Cheat Fullscreen & Focus Lock Overlay */}
      {!isTauriRuntime() && appState === "playing" && isAntiCheatActive && webAntiCheatLockReason && (
        <div className="fixed inset-0 z-[120] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-[2rem] w-full max-w-md overflow-hidden shadow-2xl border border-red-200 p-7 sm:p-8 text-center space-y-5">
            <div className="mx-auto w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center border-2 border-red-200 text-red-600">
              <Lock className="h-8 w-8" />
            </div>
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10px] font-black uppercase tracking-widest">
                Anti-Cheat Enforcement Active
              </span>
              <h3 className="text-xl font-black text-slate-900">
                {webAntiCheatLockReason === "focus"
                  ? "Tab / Window Switch Detected"
                  : "Fullscreen Mode Required"}
              </h3>
              <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
                {webAntiCheatLockReason === "focus"
                  ? "Switching tabs or minimizing the browser is not allowed while a CBT exam is active. Return to fullscreen mode to continue your exam."
                  : "This assessment must remain in fullscreen mode so external tabs and windows stay locked while answering objective questions."}
              </p>
              {securityViolations > 0 && (
                <p className="text-[11px] font-bold text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">
                  Recorded Integrity Warnings: {securityViolations}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={handleResumeWebFullscreenExam}
              className="w-full h-12 bg-primary hover:opacity-95 text-white font-black text-xs uppercase tracking-widest rounded-xl shadow-lg transition-all flex items-center justify-center gap-2"
            >
              Return to Exam Fullscreen
            </button>
          </div>
        </div>
      )}

      {/* Confirmation to Proceed to Practical Modal */}
      {showProceedPracticalModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-md overflow-hidden shadow-2xl border border-slate-100 p-8 text-center space-y-5 animate-in zoom-in-95 duration-200">
            <div className="mx-auto w-16 h-16 bg-violet-50 rounded-2xl flex items-center justify-center border-2 border-violet-200 text-violet-600">
              <FlaskConical className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-xl font-black text-slate-800">Proceed to Practical Part?</h3>
              <p className="text-xs text-slate-500 font-medium mt-2 leading-relaxed">
                You have answered all <strong className="text-slate-800">{totalMcqCount}</strong> MCQ questions.
              </p>
              <div className="mt-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-left space-y-2 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Anti-Cheat will be deactivated</strong> so you can work with external files, applications, and practical tools.</span>
                </div>
                <div className="flex items-start gap-2">
                  <Lock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                  <span><strong>MCQ answers will be locked & finalized</strong> and cannot be altered once you enter the Practical section.</span>
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowProceedPracticalModal(false)}
                className="flex-1 h-12 rounded-xl border-2 border-slate-200 text-slate-600 font-black text-xs uppercase tracking-wider hover:bg-slate-50 transition-colors"
              >
                Review MCQ
              </button>
              <button
                type="button"
                onClick={handleConfirmProceedToPractical}
                className="flex-1 h-12 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-black text-xs uppercase tracking-wider transition-colors shadow-lg shadow-violet-200 flex items-center justify-center gap-1.5"
              >
                <span>Yes, Proceed to Practical</span> &rarr;
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit Modal */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="p-8 text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center border-2 border-red-100 text-red-500 mb-6 animate-pulse">
                <Power className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-black text-slate-800">
                {isAntiCheatActive ? "Anti-Cheat Warning" : "Exit Assessment"}
              </h3>
              <p className="text-sm font-medium text-slate-500 leading-relaxed px-2">
                {isAntiCheatActive
                  ? "Exiting during an active exam will automatically submit and grade your current progress."
                  : "Are you sure you want to exit? Your progress will be saved and submitted."}
              </p>
            </div>
            <div className="p-4 bg-slate-50 border-t flex gap-3">
              <button onClick={() => setShowExitModal(false)} className="flex-1 h-12 bg-white border-2 border-slate-200 text-slate-600 text-xs font-black uppercase tracking-widest rounded-xl hover:border-slate-300 transition-colors">
                No, Resume
              </button>
              <button onClick={async () => {
                setShowExitModal(false);
                if (isAntiCheatActive) {
                  await logSecurityEvent(student, "APP_CLOSED_DURING_EXAM", { examId: exam.id, examTitle: exam.title });
                }
                await handleSubmit(true, true);
              }} className="flex-1 h-12 bg-red-600 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200">
                Yes, Submit & Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Public export ─────────────────────────────────────────────────────────────
export function ExamPlayer(props: ExamPlayerProps) {
  return (
    <ExamErrorBoundary onFinish={props.onFinish}>
      <ExamPlayerInner {...props} />
    </ExamErrorBoundary>
  );
}
