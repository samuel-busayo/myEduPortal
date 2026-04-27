import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Clock, Save, Monitor } from "lucide-react";
import { cbtDb } from "../lib/db";
import { ConnectivityStatus } from "./ConnectivityStatus";

interface ExamPlayerProps {
  exam: any;
  questions: any[];
  student: any;
  onFinish: () => void;
}

export function ExamPlayer({ exam, questions, student, onFinish }: ExamPlayerProps) {
  const [currentIndex, setCurrentIndex] = useState(exam.lastActiveIndex || 0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timeLeft, setTimeLeft] = useState(exam.timeLeftSeconds !== null ? exam.timeLeftSeconds : exam.duration * 60);
  const [isSyncing, setIsSyncing] = useState(false);

  const currentQuestion = questions[currentIndex];

  // Atomic state persistence (Heartbeat) - Persists position and time
  useEffect(() => {
    const heartbeat = setInterval(() => {
        cbtDb.updateExamSession(exam.id, currentIndex, timeLeft);
    }, 5000);
    return () => clearInterval(heartbeat);
  }, [exam.id, currentIndex, timeLeft]);

  // Load existing answers from SQLite on mount (Resume support)
  useEffect(() => {
    const loadAnswers = async () => {
      const db = await cbtDb.getDb();
      const existing: any[] = await db.select(
        "SELECT questionId, selectedOptionId FROM answers WHERE examId = ?",
        [exam.id]
      );
      const answerMap: Record<string, string> = {};
      existing.forEach(row => {
        answerMap[row.questionId] = row.selectedOptionId;
      });
      setAnswers(answerMap);
    };
    loadAnswers();
  }, [exam.id]);

  // Timer Heartbeat
  useEffect(() => {
    if (timeLeft <= 0) {
        onFinish();
        return;
    }
    const timer = setInterval(() => {
      setTimeLeft((prev: number) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft, onFinish]);

  const handleSelectOption = async (optionId: string) => {
    setIsSyncing(true);
    const questionId = currentQuestion.id;
    
    setAnswers(prev => ({ ...prev, [questionId]: optionId }));

    try {
        const db = await cbtDb.getDb();
        await db.execute(
            "INSERT OR REPLACE INTO answers (examId, questionId, selectedOptionId) VALUES (?, ?, ?)",
            [exam.id, questionId, optionId]
        );
    } catch (e) {
        console.error("Auto-save failed:", e);
    } finally {
        setIsSyncing(false);
    }
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h > 0 ? h + ":" : ""}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="h-screen flex flex-col bg-slate-50 select-none">
      {/* Header */}
      <header className="h-20 bg-white border-b px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <div className="h-10 w-10 bg-primary/5 rounded-xl flex items-center justify-center">
            <Monitor className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-black text-primary uppercase tracking-tight">{exam.title}</h3>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{student.name} • {student.admissionNumber}</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
            <ConnectivityStatus />
            <div className={`flex items-center gap-3 px-6 py-2.5 rounded-2xl border-2 transition-colors ${
                timeLeft < 300 ? "border-red-500 bg-red-50 text-red-600 animate-pulse" : "border-slate-100 bg-slate-50 text-slate-600"
            }`}>
              <Clock className="h-5 w-5" />
              <span className="text-xl font-mono font-black tracking-tighter">{formatTime(timeLeft)}</span>
            </div>
        </div>

        <button 
          onClick={onFinish}
          className="h-11 px-6 bg-red-600 text-white text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-200"
        >
          Submit Exam
        </button>
      </header>

      {/* Main Player Area */}
      <main className="flex-1 overflow-auto p-8 sm:p-12">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="flex flex-wrap gap-2 justify-center pb-8 border-b border-slate-100">
            {questions.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentIndex(idx)}
                className={`h-9 w-9 rounded-lg text-[11px] font-black transition-all ${
                  currentIndex === idx 
                    ? "bg-primary text-white scale-110 shadow-lg" 
                    : answers[questions[idx].id] 
                      ? "bg-emerald-500 text-white" 
                      : "bg-white border text-slate-400 hover:border-primary"
                }`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <div className="space-y-12 animate-in fade-in slide-in-from-top-4 duration-500">
            <div className="space-y-4">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Question {currentIndex + 1} of {questions.length}</span>
              <div 
                className="text-2xl font-medium leading-relaxed text-slate-800"
                dangerouslySetInnerHTML={{ __html: currentQuestion.body }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {currentQuestion.options.map((option: any) => (
                <button
                  key={option.id}
                  onClick={() => handleSelectOption(option.id)}
                  className={`relative p-6 rounded-3xl border-2 text-left transition-all group ${
                    answers[currentQuestion.id] === option.id
                      ? "border-primary bg-primary/5 ring-4 ring-primary/5"
                      : "border-slate-100 bg-white hover:border-primary/20 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 border-2 font-black text-xs transition-colors ${
                      answers[currentQuestion.id] === option.id
                        ? "bg-primary border-primary text-white"
                        : "bg-white border-slate-200 text-slate-400 group-hover:border-primary/30"
                    }`}>
                      {option.label}
                    </div>
                    <div 
                        className="text-base font-semibold text-slate-700 pt-0.5"
                        dangerouslySetInnerHTML={{ __html: option.body }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>

      {/* Footer Navigation */}
      <footer className="h-20 bg-white border-t px-8 flex items-center justify-between shrink-0">
        <button 
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((prev: number) => prev - 1)}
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
          disabled={currentIndex === questions.length - 1}
          onClick={() => setCurrentIndex((prev: number) => prev + 1)}
          className="flex items-center gap-2 text-xs font-black text-slate-400 hover:text-primary transition-colors disabled:opacity-30 uppercase tracking-widest"
        >
          Next Question <ChevronRight className="h-5 w-5" />
        </button>
      </footer>
    </div>
  );
}
