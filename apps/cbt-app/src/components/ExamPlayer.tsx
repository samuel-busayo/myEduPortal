import { useState, useEffect, useRef, Component } from "react";
import { ChevronLeft, ChevronRight, Clock, Save, Monitor, CheckCircle2, AlertTriangle, Power, RefreshCw, FlaskConical, FileUp } from "lucide-react";
import { cbtDb } from "../lib/db";
import { SyncQueue } from "../lib/syncQueue";
import { ConnectivityStatus } from "./ConnectivityStatus";
import { logSecurityEvent } from "../lib/auth";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { RichContent } from "./RichContent";

interface ExamPlayerProps {
  exam: any;
  questions: any[];
  student: any;
  onFinish: () => void;
}

type AppState = "playing" | "confirming" | "submitting" | "result";

// ── Error Boundary ───────────────────────────────────────────────────────────
// Catches any uncaught render/lifecycle error inside ExamPlayer and shows a
// recovery screen instead of a blank white page.
interface EBState { hasError: boolean; message: string }
class ExamErrorBoundary extends Component<{ onFinish: () => void; children: React.ReactNode }, EBState> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(error: any): EBState {
    return { hasError: true, message: String(error?.message || error) };
  }
  componentDidCatch(error: any, info: any) {
    console.error("[ExamPlayer] Uncaught render error:", error, info);
  }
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
              <p className="text-sm font-medium text-slate-500 mt-2 leading-relaxed">
                An unexpected error occurred while loading the exam. Your saved answers are safe.
              </p>
              {this.state.message && (
                <p className="mt-3 text-[10px] font-mono text-red-400 bg-red-50 rounded-lg p-2 text-left break-all">
                  {this.state.message}
                </p>
              )}
            </div>
            <button
              onClick={this.props.onFinish}
              className="w-full h-12 bg-primary text-white font-black text-xs uppercase tracking-widest rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2"
            >
              <RefreshCw className="h-4 w-4" /> Return to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** Normalise a raw question list from SQLite — guards against null options. */
function normaliseQuestions(raw: any[]): any[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((q) => ({
    ...q,
    // options can come back as a null or non-array if JSON.parse failed upstream
    options: Array.isArray(q.options) ? q.options.filter(Boolean) : [],
  }));
}

// ── Inner Player (rendered inside the error boundary) ────────────────────────
function ExamPlayerInner({ exam, questions, student, onFinish }: ExamPlayerProps) {
  const safeQuestions = normaliseQuestions(questions);

  // Shuffle if required — done once in lazy initialiser
  const [activeQuestions] = useState<any[]>(() => {
    if (!safeQuestions.length) return [];
    if (exam.shuffleItems) {
      return shuffleArray(safeQuestions).map((q) => ({
        ...q,
        options: shuffleArray(q.options),
      }));
    }
    return safeQuestions;
  });

  // Clamp lastActiveIndex to valid range — prevents out-of-bounds crash
  const safeInitialIndex = Math.max(
    0,
    Math.min(exam.lastActiveIndex || 0, Math.max(0, activeQuestions.length - 1))
  );

  const [currentIndex, setCurrentIndex] = useState<number>(safeInitialIndex);
  const [answers, setAnswers] = useState<Record<string, string>>({}); // MCQ: questionId -> optionId
  const [openAnswers, setOpenAnswers] = useState<Record<string, string>>({}); // PRACTICAL: questionId -> text
  const [timeLeft, setTimeLeft] = useState<number>(
    exam.timeLeftSeconds != null && exam.timeLeftSeconds > 0
      ? exam.timeLeftSeconds
      : (exam.duration ?? 60) * 60
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [appState, setAppState] = useState<AppState>("playing");
  const [showExitModal, setShowExitModal] = useState(false);
  const [result, setResult] = useState<{ score: number; maxScore: number; percentage: number } | null>(null);
  const startedAt = useRef(new Date().toISOString());
  const hasSubmitted = useRef(false); // guard against double-submit

  // Refs to keep track of current state without re-triggering useEffect
  const currentIndexRef = useRef(currentIndex);
  const timeLeftRef = useRef(timeLeft);

  useEffect(() => {
    currentIndexRef.current = currentIndex;
  }, [currentIndex]);

  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  // Safe current question — never undefined
  const currentQuestion = activeQuestions[currentIndex] ?? null;

  // ── KIOSK MODE ───────────────────────────────────────────────────────────
  useEffect(() => {
    const enterKiosk = async () => {
      try {
        const win = getCurrentWindow();
        await win.setFullscreen(true);
        await win.setAlwaysOnTop(true);
        await win.setResizable(false);
        await win.setSkipTaskbar(true);
        await win.setDecorations(false);
      } catch (e) {
        console.warn("[Kiosk] Could not enter kiosk mode:", e);
      }
    };
    enterKiosk();
    return () => {
      const exitKiosk = async () => {
        try {
          const win = getCurrentWindow();
          await win.setFullscreen(false);
          await win.setAlwaysOnTop(false);
          await win.setResizable(true);
          await win.setSkipTaskbar(false);
          await win.setDecorations(true);
        } catch (e) {
          console.warn("[Kiosk] Could not exit kiosk mode:", e);
        }
      };
      exitKiosk();
    };
  }, []);

  // Release kiosk when result screen appears
  useEffect(() => {
    if (appState !== "result") return;
    const releaseKiosk = async () => {
      try {
        const win = getCurrentWindow();
        await win.setFullscreen(false);
        await win.setAlwaysOnTop(false);
        await win.setResizable(true);
        await win.setSkipTaskbar(false);
        await win.setDecorations(true);
      } catch (e) {
        console.warn("[Kiosk] Could not release kiosk on result:", e);
      }
    };
    releaseKiosk();
  }, [appState]);

  // Heartbeat — saves position & time every 5s
  useEffect(() => {
    const heartbeat = setInterval(() => {
      cbtDb.updateExamSession(student.id, exam.id, currentIndexRef.current, timeLeftRef.current);
    }, 5000);
    return () => clearInterval(heartbeat);
  }, [exam.id, student.id]);

  // Load saved answers on mount (resume support)
  useEffect(() => {
    const loadAnswers = async () => {
      try {
        const db = await cbtDb.getDb();
        const existing: any[] = await db.select(
          "SELECT questionId, selectedOptionId, openAnswer FROM answers WHERE examId = ? AND studentId = ?",
          [exam.id, student.id]
        );
        const mcqMap: Record<string, string> = {};
        const openMap: Record<string, string> = {};
        existing.forEach((row) => {
          if (row.questionId && row.selectedOptionId) mcqMap[row.questionId] = row.selectedOptionId;
          if (row.questionId && row.openAnswer) openMap[row.questionId] = row.openAnswer;
        });
        setAnswers(mcqMap);
        setOpenAnswers(openMap);
      } catch (e) {
        console.error("[ExamPlayer] Failed to load saved answers:", e);
        // Non-fatal — student just starts fresh
      }
    };
    loadAnswers();
  }, [exam.id, student.id]);

  // Countdown timer — auto-submit when time is up
  useEffect(() => {
    if (appState !== "playing") return;
    if (timeLeft <= 0) {
      handleSubmit(false, false, true);
      return;
    }
    const timer = setInterval(() => setTimeLeft((prev) => Math.max(0, prev - 1)), 1000);
    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, appState]);

  const handleSelectOption = async (optionId: string) => {
    if (!currentQuestion) return;
    setIsSyncing(true);
    const questionId = currentQuestion.id;
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
    try {
      const db = await cbtDb.getDb();
      await db.execute(
        "INSERT OR REPLACE INTO answers (studentId, examId, questionId, selectedOptionId) VALUES (?, ?, ?, ?)",
        [student.id, exam.id, questionId, optionId]
      );
    } catch (e) {
      console.error("[ExamPlayer] Auto-save failed:", e);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleOpenAnswer = async (text: string) => {
    if (!currentQuestion) return;
    const questionId = currentQuestion.id;
    setOpenAnswers((prev) => ({ ...prev, [questionId]: text }));
    try {
      const db = await cbtDb.getDb();
      await db.execute(
        "INSERT OR REPLACE INTO answers (studentId, examId, questionId, openAnswer) VALUES (?, ?, ?, ?)",
        [student.id, exam.id, questionId, text]
      );
    } catch (e) {
      console.error("[ExamPlayer] Open answer auto-save failed:", e);
    }
  };

  const handleSubmit = async (
    forceClose: boolean = false,
    isAppExit: boolean = false,
    isTimeout: boolean = false
  ) => {
    // Guard: never submit twice (timer + button race condition)
    if (hasSubmitted.current) return;
    hasSubmitted.current = true;

    setAppState("submitting");
    try {
      // Build unified payload: MCQ answers + practical open answers
      const allQuestionIds = new Set([...Object.keys(answers), ...Object.keys(openAnswers)]);
      const answerPayload = Array.from(allQuestionIds).map((questionId) => ({
        questionId,
        selectedOptionId: answers[questionId] || null,
        openAnswer: openAnswers[questionId] || null,
      }));

      const graded = await cbtDb.gradeExam(exam.id, answers);

      await SyncQueue.submitExam(
        exam.id,
        student.id,
        answerPayload,
        startedAt.current,
        graded,
        isAppExit ? "APP_EXIT" : isTimeout ? "TIMEOUT" : "NORMAL"
      );

      setResult({ score: graded.score, maxScore: graded.maxScore, percentage: graded.percentage });

      if (forceClose) {
        getCurrentWindow().close().catch(console.error);
        return;
      }
    } catch (e) {
      console.error("[ExamPlayer] Submission error:", e);
      setResult({ score: 0, maxScore: exam.totalScore ?? 100, percentage: 0 });
      if (forceClose) {
        getCurrentWindow().close().catch(console.error);
        return;
      }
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

  // ── Guard: no questions loaded ────────────────────────────────────────────
  if (activeQuestions.length === 0) {
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-50 gap-6 p-8">
        <div className="bg-white rounded-[2rem] w-full max-w-md p-8 text-center shadow-xl border border-amber-100 space-y-6">
          <div className="mx-auto h-16 w-16 bg-amber-50 rounded-2xl flex items-center justify-center border-2 border-amber-100 text-amber-500">
            <AlertTriangle className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-800">No Questions Found</h2>
            <p className="text-sm font-medium text-slate-500 mt-2 leading-relaxed">
              This exam has no questions loaded. Please sync the exam again from the dashboard.
            </p>
          </div>
          <button
            onClick={onFinish}
            className="w-full h-12 bg-primary text-white font-black text-xs uppercase tracking-widest rounded-xl hover:opacity-90 transition-all"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  // ── Result Screen ─────────────────────────────────────────────────────────
  if (appState === "result" && result) {
    const grade = getGrade(result.percentage);
    return (
      <div className="h-screen flex flex-col items-center justify-center bg-slate-100/80 backdrop-blur-sm p-6 animate-in fade-in duration-500">
        <div
          className="bg-white rounded-[2rem] shadow-2xl w-full max-w-md text-center border border-slate-100 overflow-y-auto flex flex-col"
          style={{ maxHeight: "75vh" }}
        >
          <div className="p-8 space-y-5 flex flex-col items-center">
            <div className={`h-16 w-16 rounded-full flex items-center justify-center border-4 ${grade.bg}`}>
              <CheckCircle2 className={`h-8 w-8 ${grade.color}`} />
            </div>
            <div>
              <h1 className="text-xl font-black text-slate-800">Exam Submitted!</h1>
              <p className="text-slate-400 font-medium mt-1 text-sm">{exam.title} • {student.name}</p>
            </div>
            <div className={`w-full rounded-2xl border-2 py-6 px-4 ${grade.bg}`}>
              <p className={`text-4xl font-black ${grade.color}`}>
                {result.score} / {result.maxScore}
              </p>
              <p className="text-slate-500 font-bold text-xs mt-1 uppercase tracking-widest">Score Obtained / Score Obtainable</p>
              <p className={`text-5xl font-black mt-4 ${grade.color}`}>{result.percentage}%</p>
              <p className="text-slate-500 font-bold text-xs mt-1 uppercase tracking-widest">Score Percentage</p>
              <div className={`inline-flex items-center gap-2 mt-4 px-4 py-1.5 rounded-full border-2 ${grade.bg} ${grade.color}`}>
                <span className="text-base font-black uppercase tracking-widest">{grade.label}</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 font-medium leading-relaxed">
              Your results have been submitted to the school portal. Your teacher can now see your score.
            </p>
            <button onClick={onFinish} className="btn-primary w-full">
              Back to Dashboard
            </button>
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
              <h2 className="text-xl font-black text-slate-800">Ready to Submit?</h2>
              <p className="text-slate-400 font-medium mt-2 text-sm leading-relaxed">
                You answered <strong className="text-primary">{Object.keys(answers).length + Object.keys(openAnswers).length}</strong> of{" "}
                <strong className="text-primary">{activeQuestions.length}</strong> questions.<br />
                You cannot change your answers after submitting.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setAppState("playing")}
                className="flex-1 h-12 rounded-xl border-2 border-slate-200 text-slate-500 font-black text-sm hover:border-slate-300 transition-colors"
              >
                Go Back
              </button>
              <button
                onClick={() => handleSubmit(false)}
                className="flex-1 h-12 rounded-xl bg-red-600 text-white font-black text-sm hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
              >
                Yes, Submit
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header data-tauri-drag-region className="h-20 bg-white border-b px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 bg-primary/5 rounded-xl flex items-center justify-center">
            <Monitor className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-black text-primary uppercase tracking-tight">{exam.title}</h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              {student.name} • {student.admissionNumber}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <ConnectivityStatus />
          <div className={`flex items-center gap-3 px-6 py-2.5 rounded-2xl border-2 transition-colors ${
            timeLeft < 300
              ? "border-red-500 bg-red-50 text-red-600 animate-pulse"
              : "border-slate-100 bg-slate-50 text-slate-600"
          }`}>
            <Clock className="h-5 w-5" />
            <span className="text-xl font-mono font-black tracking-tighter">{formatTime(timeLeft)}</span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setAppState("confirming")}
            className="h-11 px-6 bg-red-600 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
          >
            Submit Exam
          </button>
          <button
            onClick={() => setShowExitModal(true)}
            title="Save Progress & Close"
            className="h-11 w-11 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 hover:bg-red-600 hover:text-white hover:border-red-600 transition-all"
          >
            <Power className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Question Area */}
      <main className="flex-1 overflow-auto p-8 sm:p-12">
        <div className="max-w-4xl mx-auto space-y-8">

          {/* Question Navigator */}
          <div className="flex flex-wrap gap-2 justify-center pb-8 border-b border-slate-100">
            {activeQuestions.map((q, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentIndex(idx)}
                className={`h-9 w-9 rounded-lg text-[11px] font-black transition-all ${
                  currentIndex === idx
                    ? "bg-primary text-white scale-110 shadow-lg"
                    : (answers[q.id] || openAnswers[q.id])
                    ? "bg-emerald-500 text-white"
                    : "bg-white border text-slate-400 hover:border-primary"
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          {/* Question + Options */}
          {currentQuestion ? (
            <div className="space-y-12 animate-in fade-in slide-in-from-top-4 duration-500">
              <div className="space-y-4">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">
                  Question {currentIndex + 1} of {activeQuestions.length}
                </span>
                <RichContent
                  html={currentQuestion.body ?? ""}
                  className="text-xl sm:text-2xl font-medium leading-relaxed text-slate-800 max-h-[40vh] overflow-y-auto pr-4"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(Array.isArray(currentQuestion.options) ? currentQuestion.options : []).map((option: any) => (
                  <button
                    key={option.id}
                    onClick={() => handleSelectOption(option.id)}
                    className={`relative p-4 rounded-2xl border-2 text-left transition-all group ${
                      answers[currentQuestion.id] === option.id
                        ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                        : "border-slate-100 bg-white hover:border-primary/20 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 border-2 font-black text-xs transition-colors ${
                        answers[currentQuestion.id] === option.id
                          ? "bg-primary border-primary text-white"
                          : "bg-white border-slate-200 text-slate-400 group-hover:border-primary/30"
                      }`}>
                        {option.label}
                      </div>
                      <RichContent
                        html={option.body ?? ""}
                        className="text-sm font-semibold text-slate-700 pt-0.5"
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            // Fallback for an out-of-range index — should never happen after clamping
            <div className="text-center text-slate-400 py-20">
              <p className="font-bold">Question not available. Use the navigator above.</p>
            </div>
          )}
        </div>
      </main>

      {/* Footer Navigation */}
      <footer className="h-20 bg-white border-t px-8 flex items-center justify-between shrink-0">
        <button
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
          className="flex items-center gap-2 text-xs font-black text-slate-400 hover:text-primary transition-colors disabled:opacity-30 uppercase tracking-widest"
        >
          <ChevronLeft className="h-5 w-5" /> Previous
        </button>

        <div className="flex items-center gap-2">
          {isSyncing && (
            <div className="flex items-center gap-2 text-[10px] font-black text-emerald-500 uppercase tracking-widest animate-pulse">
              <Save className="h-3 w-3" /> Auto-saving to Secure Vault
            </div>
          )}
        </div>

        <button
          disabled={currentIndex === activeQuestions.length - 1}
          onClick={() => setCurrentIndex((prev) => Math.min(activeQuestions.length - 1, prev + 1))}
          className="flex items-center gap-2 text-xs font-black text-slate-400 hover:text-primary transition-colors disabled:opacity-30 uppercase tracking-widest"
        >
          Next Question <ChevronRight className="h-5 w-5" />
        </button>
      </footer>

      {/* Exit Modal */}
      {showExitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-[2rem] w-full max-w-sm overflow-hidden shadow-2xl shadow-red-900/10 border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="p-8 text-center space-y-4">
              <div className="mx-auto w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center border-2 border-red-100 text-red-500 mb-6 animate-pulse">
                <Power className="h-8 w-8" />
              </div>
              <h3 className="text-xl font-black text-slate-800">Anti-Cheat Warning</h3>
              <p className="text-sm font-medium text-slate-500 leading-relaxed px-2">
                Exiting the portal during an active exam will automatically submit and grade your current progress. Do you want to submit and exit?
              </p>
            </div>
            <div className="p-4 bg-slate-50 border-t flex gap-3">
              <button
                onClick={() => setShowExitModal(false)}
                className="flex-1 h-12 bg-white border-2 border-slate-200 text-slate-600 text-xs font-black uppercase tracking-widest rounded-xl hover:border-slate-300 hover:bg-slate-100 transition-colors"
              >
                No, Resume
              </button>
              <button
                onClick={async () => {
                  setShowExitModal(false);
                  await logSecurityEvent(student, "APP_CLOSED_DURING_EXAM", { examId: exam.id, examTitle: exam.title });
                  await handleSubmit(true, true);
                }}
                className="flex-1 h-12 bg-red-600 text-white text-xs font-black uppercase tracking-widest rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
              >
                Yes, Submit & Exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Public export: wraps the player in the error boundary ────────────────────
export function ExamPlayer(props: ExamPlayerProps) {
  return (
    <ExamErrorBoundary onFinish={props.onFinish}>
      <ExamPlayerInner {...props} />
    </ExamErrorBoundary>
  );
}
