import { useState, useMemo } from "react";
import {
  CheckCircle2, XCircle, AlertCircle, ChevronDown, ChevronUp,
  Star, MessageSquare, Target, Zap, Download, BarChart3,
  FileText, Table2, Presentation, Paperclip, Eye, EyeOff,
} from "lucide-react";
import { RichContent } from "../RichContent";
import { parseTaskWork } from "./types/common";
import type { TaskWorkItem } from "./types/common";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface RubricCriterion {
  id: string;
  label: string;
  marks: number;
  keywords?: string[];
}

export interface PracticalQuestion {
  id: string;
  body: string;
  scoreValue: number;
  filePrompt?: string | null;
  rubric?: RubricCriterion[];
}

export interface TaskGrade {
  questionId: string;
  score: number;
  feedback: string;
  criteriaChecked: Record<string, boolean>;
  flagged: boolean;
}

export interface PracticalGraderProps {
  questions: PracticalQuestion[];
  answers: Record<string, string>;  // questionId → serialized TaskWorkItem JSON
  grades: Record<string, TaskGrade>;
  onGradeChange: (questionId: string, grade: TaskGrade) => void;
  studentName?: string;
  examTitle?: string;
  readOnly?: boolean;
}

// ── Keyword detection ─────────────────────────────────────────────────────────

function detectKeywords(text: string, keywords: string[]): { found: string[]; missing: string[] } {
  const lower = text.toLowerCase();
  const found: string[] = [];
  const missing: string[] = [];
  for (const kw of keywords) {
    (lower.includes(kw.toLowerCase()) ? found : missing).push(kw);
  }
  return { found, missing };
}

function extractPlainText(serialized: string): string {
  if (!serialized) return "";
  try {
    const work: TaskWorkItem = parseTaskWork(serialized);
    const parts: string[] = [];
    if (work.word) parts.push(work.word.replace(/<[^>]*>/g, " "));
    if (work.spreadsheet) {
      try {
        const ss = JSON.parse(work.spreadsheet);
        if (ss?.sheets) {
          for (const sheet of ss.sheets) {
            parts.push(Object.values(sheet.cells as Record<string, { v: string }>).map(c => c.v).join(" "));
          }
        } else {
          parts.push(Object.values(ss as Record<string, string>).join(" "));
        }
      } catch { /* ignore */ }
    }
    if (work.presentation) {
      try {
        const pres = JSON.parse(work.presentation);
        const slides = pres?.slides ?? (Array.isArray(pres) ? pres : []);
        for (const slide of slides) {
          if (slide.elements) parts.push(slide.elements.map((e: { content: string }) => e.content).join(" "));
          else if (slide.title) parts.push(`${slide.title} ${slide.content || ""}`);
        }
      } catch { /* ignore */ }
    }
    return parts.join(" ").replace(/\s+/g, " ").trim();
  } catch { return serialized.replace(/<[^>]*>/g, " "); }
}

function hasWorkContent(serialized: string): { word: boolean; sheet: boolean; pres: boolean; file: boolean } {
  if (!serialized) return { word: false, sheet: false, pres: false, file: false };
  try {
    const w = parseTaskWork(serialized);
    return {
      word: !!(w.word && w.word.replace(/<[^>]*>/g, "").trim().length > 3),
      sheet: !!(w.spreadsheet && w.spreadsheet !== "{}" && w.spreadsheet.length > 5),
      pres: !!(w.presentation && w.presentation !== "[]" && w.presentation.length > 5),
      file: !!(w.fileAttachment),
    };
  } catch { return { word: false, sheet: false, pres: false, file: false }; }
}

// ── Score colour ──────────────────────────────────────────────────────────────

function scoreColor(pct: number) {
  if (pct >= 75) return { bg: "bg-emerald-100", text: "text-emerald-800", border: "border-emerald-300" };
  if (pct >= 50) return { bg: "bg-amber-100", text: "text-amber-800", border: "border-amber-300" };
  return { bg: "bg-red-100", text: "text-red-700", border: "border-red-300" };
}

// ── Grade Summary Pill ────────────────────────────────────────────────────────

function GradeBadge({ score, max }: { score: number; max: number }) {
  const pct = max > 0 ? Math.round((score / max) * 100) : 0;
  const { bg, text, border } = scoreColor(pct);
  return (
    <div className={`flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-xs font-black ${bg} ${text} ${border}`}>
      <Star className="h-3 w-3" />
      {score}/{max}
      <span className="opacity-60">({pct}%)</span>
    </div>
  );
}

// ── Single Task Grader Panel ──────────────────────────────────────────────────

function TaskGraderPanel({
  question, answer, grade, onChange, index,
}: {
  question: PracticalQuestion;
  answer: string;
  grade: TaskGrade;
  onChange: (g: TaskGrade) => void;
  index: number;
}) {
  const [expanded, setExpanded] = useState(index === 0);
  const [showAnswer, setShowAnswer] = useState(false);

  const plain = useMemo(() => extractPlainText(answer), [answer]);
  const workFlags = useMemo(() => hasWorkContent(answer), [answer]);

  const rubric = question.rubric ?? [];
  const autoScore = rubric.reduce((sum, c) => sum + (grade.criteriaChecked[c.id] ? c.marks : 0), 0);

  // Keyword analysis across all rubric criteria
  const allKeywords = rubric.flatMap(c => c.keywords ?? []);
  const { found: foundKw, missing: missingKw } = detectKeywords(plain, allKeywords);

  const updateScore = (score: number) => onChange({ ...grade, score: Math.max(0, Math.min(question.scoreValue, score)) });
  const toggleCriterion = (id: string, _marks: number, checked: boolean) => {
    const newChecked = { ...grade.criteriaChecked, [id]: checked };
    const newScore = rubric.reduce((sum, c) => sum + (newChecked[c.id] ? c.marks : 0), 0);
    onChange({ ...grade, criteriaChecked: newChecked, score: newScore });
  };
  const pct = question.scoreValue > 0 ? Math.round((grade.score / question.scoreValue) * 100) : 0;
  const { bg, text, border } = scoreColor(pct);

  return (
    <div className={`border rounded-2xl overflow-hidden transition-all ${grade.flagged ? "border-red-300 shadow-red-100 shadow-md" : "border-slate-200"}`}>
      {/* Header */}
      <button type="button" onClick={() => setExpanded(v => !v)}
        className={`w-full flex items-center justify-between px-5 py-3 text-left transition-all ${
          expanded ? "bg-slate-50 border-b border-slate-200" : "bg-white hover:bg-slate-50"
        }`}>
        <div className="flex items-center gap-3 flex-wrap">
          <div className={`h-7 w-7 rounded-xl flex items-center justify-center text-xs font-black text-white ${
            grade.score > 0 ? "bg-emerald-600" : "bg-slate-400"
          }`}>
            {index + 1}
          </div>
          <span className="text-sm font-black text-slate-800">Task {index + 1}</span>
          <GradeBadge score={grade.score} max={question.scoreValue} />
          {grade.flagged && (
            <span className="px-2 py-0.5 bg-red-100 border border-red-200 text-red-700 rounded-full text-[10px] font-black uppercase">
              ⚑ Flagged
            </span>
          )}

          {/* Work content indicators */}
          <div className="flex items-center gap-1">
            {workFlags.word && <span title="Word work present" className="h-5 px-1.5 bg-blue-100 text-blue-700 rounded text-[9px] font-black flex items-center gap-0.5"><FileText className="h-2.5 w-2.5" /> DOC</span>}
            {workFlags.sheet && <span title="Spreadsheet work present" className="h-5 px-1.5 bg-emerald-100 text-emerald-700 rounded text-[9px] font-black flex items-center gap-0.5"><Table2 className="h-2.5 w-2.5" /> XLS</span>}
            {workFlags.pres && <span title="Presentation work present" className="h-5 px-1.5 bg-orange-100 text-orange-700 rounded text-[9px] font-black flex items-center gap-0.5"><Presentation className="h-2.5 w-2.5" /> PPT</span>}
            {workFlags.file && <span title="File uploaded" className="h-5 px-1.5 bg-purple-100 text-purple-700 rounded text-[9px] font-black flex items-center gap-0.5"><Paperclip className="h-2.5 w-2.5" /> FILE</span>}
            {!workFlags.word && !workFlags.sheet && !workFlags.pres && !workFlags.file && (
              <span className="h-5 px-1.5 bg-slate-100 text-slate-500 rounded text-[9px] font-black">EMPTY</span>
            )}
          </div>
        </div>
        {expanded ? <ChevronUp className="h-4 w-4 text-slate-400 shrink-0" /> : <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />}
      </button>

      {expanded && (
        <div className="p-5 space-y-5 bg-white">
          {/* Question body */}
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-sm text-amber-950">
            <p className="text-[10px] font-black text-amber-700 uppercase tracking-widest mb-1.5">Task Question</p>
            <RichContent html={question.body} className="text-sm text-amber-950 break-words leading-relaxed" />
          </div>

          {/* Keyword hints */}
          {allKeywords.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-amber-500" /> Auto-Keyword Detection
              </p>
              <div className="flex flex-wrap gap-1.5">
                {foundKw.map(kw => (
                  <span key={kw} className="px-2 py-0.5 bg-emerald-100 border border-emerald-300 text-emerald-800 rounded-full text-[11px] font-bold flex items-center gap-1">
                    <CheckCircle2 className="h-3 w-3" /> {kw}
                  </span>
                ))}
                {missingKw.map(kw => (
                  <span key={kw} className="px-2 py-0.5 bg-red-50 border border-red-200 text-red-700 rounded-full text-[11px] font-bold flex items-center gap-1 opacity-70">
                    <XCircle className="h-3 w-3" /> {kw}
                  </span>
                ))}
              </div>
              {foundKw.length > 0 && (
                <p className="text-[10px] text-emerald-700 font-bold">
                  {foundKw.length}/{allKeywords.length} keywords detected in student answer
                </p>
              )}
            </div>
          )}

          {/* Rubric criteria */}
          {rubric.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5 text-blue-500" /> Marking Rubric
                </p>
                <button type="button" onClick={() => {
                  const allChecked = rubric.every(c => grade.criteriaChecked[c.id]);
                  const newChecked = rubric.reduce((acc, c) => ({ ...acc, [c.id]: !allChecked }), {});
                  const newScore = allChecked ? 0 : rubric.reduce((s, c) => s + c.marks, 0);
                  onChange({ ...grade, criteriaChecked: newChecked, score: Math.min(question.scoreValue, newScore) });
                }}
                  className="text-[10px] font-bold text-blue-600 hover:underline">
                  {rubric.every(c => grade.criteriaChecked[c.id]) ? "Uncheck All" : "Check All"}
                </button>
              </div>
              <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                {rubric.map(c => {
                  const { found } = detectKeywords(plain, c.keywords ?? []);
                  const hasHit = found.length > 0;
                  return (
                    <label key={c.id} className={`flex items-start gap-3 px-4 py-3 cursor-pointer transition-colors ${
                      grade.criteriaChecked[c.id] ? "bg-emerald-50/60" : "bg-white hover:bg-slate-50"
                    }`}>
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-600 shrink-0"
                        checked={!!grade.criteriaChecked[c.id]}
                        onChange={e => toggleCriterion(c.id, c.marks, e.target.checked)} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-slate-800">{c.label}</span>
                          <span className="text-[10px] font-black text-slate-400">{c.marks} mk{c.marks !== 1 ? "s" : ""}</span>
                          {hasHit && (
                            <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-700 rounded text-[9px] font-black">
                              KEYWORD FOUND
                            </span>
                          )}
                        </div>
                        {c.keywords && c.keywords.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {c.keywords.map(kw => (
                              <span key={kw} className={`text-[9px] font-bold px-1 py-0.5 rounded ${
                                found.includes(kw) ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                              }`}>
                                {kw}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className={`shrink-0 text-xs font-black px-2 py-0.5 rounded-full ${
                        grade.criteriaChecked[c.id] ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500"
                      }`}>
                        {grade.criteriaChecked[c.id] ? `+${c.marks}` : "—"}
                      </span>
                    </label>
                  );
                })}
              </div>
              {rubric.length > 0 && (
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs text-slate-500 font-medium">Rubric total: {autoScore}/{rubric.reduce((s, c) => s + c.marks, 0)}</span>
                  <button type="button" onClick={() => updateScore(autoScore)}
                    className="text-[10px] font-bold text-blue-600 hover:underline">
                    Apply rubric score
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Manual score */}
          <div className="flex items-center gap-4 flex-wrap">
            <div>
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1.5">Manual Score Override</p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={question.scoreValue}
                  value={grade.score}
                  onChange={e => updateScore(Number(e.target.value))}
                  className={`h-10 w-20 text-center rounded-xl border-2 text-lg font-black outline-none transition-all ${bg} ${text} ${border}`}
                />
                <span className="text-slate-400 font-black text-sm">/ {question.scoreValue}</span>
                <div className={`h-10 px-4 rounded-xl border flex items-center font-black text-sm ${bg} ${text} ${border}`}>
                  {pct}%
                </div>
              </div>
            </div>

            {/* Quick-score buttons */}
            <div className="flex flex-col gap-1">
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Quick Set</p>
              <div className="flex gap-1">
                {[0, 25, 50, 75, 100].map(p => (
                  <button key={p} type="button"
                    onClick={() => updateScore(Math.round((p / 100) * question.scoreValue))}
                    className={`h-7 px-2.5 rounded text-[10px] font-black border transition-all ${
                      pct === p ? "bg-blue-600 text-white border-blue-600" : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-blue-50"
                    }`}>
                    {p}%
                  </button>
                ))}
              </div>
            </div>

            {/* Flag */}
            <div className="flex flex-col gap-1 ml-auto">
              <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Flag</p>
              <button type="button"
                onClick={() => onChange({ ...grade, flagged: !grade.flagged })}
                className={`h-8 px-3 rounded-lg border text-xs font-black flex items-center gap-1.5 transition-all ${
                  grade.flagged ? "bg-red-100 border-red-300 text-red-700" : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-red-50"
                }`}>
                <AlertCircle className="h-3.5 w-3.5" />
                {grade.flagged ? "Flagged — Click to Unflag" : "Flag for Review"}
              </button>
            </div>
          </div>

          {/* Feedback */}
          <div>
            <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest flex items-center gap-1.5 mb-1.5">
              <MessageSquare className="h-3.5 w-3.5 text-blue-500" /> Examiner Feedback / Comments
            </label>
            <textarea
              className="w-full h-24 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-blue-400 resize-none leading-relaxed"
              placeholder="Enter specific feedback, corrections, or notes for this task…"
              value={grade.feedback}
              onChange={e => onChange({ ...grade, feedback: e.target.value })}
            />
          </div>

          {/* Student answer preview toggle */}
          <div>
            <button type="button" onClick={() => setShowAnswer(v => !v)}
              className="flex items-center gap-2 text-xs font-bold text-blue-600 hover:underline">
              {showAnswer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {showAnswer ? "Hide Student Answer" : "Preview Student Answer Text"}
            </button>
            {showAnswer && (
              <div className="mt-2 bg-slate-50 border border-slate-200 rounded-xl p-3 max-h-40 overflow-y-auto">
                <p className="text-xs text-slate-600 leading-relaxed font-mono whitespace-pre-wrap break-words">
                  {plain || <span className="italic text-slate-400">No answer content detected</span>}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main PracticalGrader ──────────────────────────────────────────────────────

export function PracticalGrader({
  questions,
  answers,
  grades,
  onGradeChange,
  studentName = "Student",
  examTitle = "Practical Examination",
  readOnly: _readOnly = false,
}: PracticalGraderProps) {
  const [activeView, setActiveView] = useState<"grading" | "summary" | "chart">("grading");

  const totalMarks = questions.reduce((s, q) => s + q.scoreValue, 0);
  const totalScored = questions.reduce((s, q) => s + (grades[q.id]?.score ?? 0), 0);
  const gradedCount = questions.filter(q => (grades[q.id]?.score ?? 0) > 0 || (grades[q.id]?.feedback ?? "").length > 0).length;
  const flaggedCount = questions.filter(q => grades[q.id]?.flagged).length;
  const overallPct = totalMarks > 0 ? Math.round((totalScored / totalMarks) * 100) : 0;
  const { bg: overallBg, text: overallText, border: overallBorder } = scoreColor(overallPct);

  const exportGradeSheet = () => {
    const lines = [
      `GRADE SHEET — ${examTitle}`,
      `Student: ${studentName}`,
      `Date: ${new Date().toLocaleDateString()}`,
      "",
      `Total: ${totalScored}/${totalMarks} (${overallPct}%)`,
      "",
      "TASK BREAKDOWN:",
      ...questions.map((q, i) => {
        const g = grades[q.id];
        return [
          `Task ${i + 1} — ${g?.score ?? 0}/${q.scoreValue} marks`,
          g?.feedback ? `  Feedback: ${g.feedback}` : "",
          g?.flagged ? "  ⚑ FLAGGED FOR REVIEW" : "",
        ].filter(Boolean).join("\n");
      }),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `grade-sheet-${studentName.replace(/\s/g, "_")}.txt`;
    a.click(); URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* ── Header ── */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 shrink-0">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Examiner Panel</p>
            <h2 className="text-lg font-black text-slate-900">{examTitle}</h2>
            <p className="text-sm text-slate-500 font-medium">Student: <strong className="text-slate-800">{studentName}</strong></p>
          </div>

          {/* Overall score badge */}
          <div className={`flex flex-col items-center px-6 py-3 rounded-2xl border-2 ${overallBg} ${overallBorder}`}>
            <span className={`text-3xl font-black ${overallText}`}>{overallPct}%</span>
            <span className={`text-xs font-bold ${overallText} opacity-70`}>{totalScored}/{totalMarks} marks</span>
            {flaggedCount > 0 && (
              <span className="text-[10px] text-red-600 font-black mt-0.5">⚑ {flaggedCount} flagged</span>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-3 bg-slate-100 rounded-full h-2 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all"
            style={{ width: `${overallPct}%` }} />
        </div>

        {/* View tabs + actions */}
        <div className="flex items-center justify-between mt-3 flex-wrap gap-2">
          <div className="flex items-center gap-1 bg-slate-100 rounded-xl p-1">
            {(["grading", "summary", "chart"] as const).map(v => (
              <button key={v} type="button" onClick={() => setActiveView(v)}
                className={`px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                  activeView === v ? "bg-white shadow-sm text-slate-800" : "text-slate-500 hover:text-slate-700"
                }`}>
                {v === "grading" ? "Grade Tasks" : v === "summary" ? "Summary" : "Score Chart"}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-bold">{gradedCount}/{questions.length} tasks graded</span>
            <button type="button" onClick={exportGradeSheet}
              className="h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" /> Export Grade Sheet
            </button>
          </div>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="flex-1 overflow-y-auto p-6">

        {/* GRADING VIEW */}
        {activeView === "grading" && (
          <div className="space-y-4 max-w-4xl mx-auto">
            {questions.map((q, i) => (
              <TaskGraderPanel
                key={q.id}
                question={q}
                answer={answers[q.id] ?? ""}
                grade={grades[q.id] ?? { questionId: q.id, score: 0, feedback: "", criteriaChecked: {}, flagged: false }}
                onChange={g => onGradeChange(q.id, g)}
                index={i}
              />
            ))}
          </div>
        )}

        {/* SUMMARY VIEW */}
        {activeView === "summary" && (
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">Task</th>
                    <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">Max</th>
                    <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">Score</th>
                    <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">%</th>
                    <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">Feedback</th>
                    <th className="px-5 py-3 text-[10px] font-black text-slate-500 uppercase tracking-widest text-center">Flag</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {questions.map((q, i) => {
                    const g = grades[q.id];
                    const score = g?.score ?? 0;
                    const pct = q.scoreValue > 0 ? Math.round((score / q.scoreValue) * 100) : 0;
                    const { text, bg } = scoreColor(pct);
                    return (
                      <tr key={q.id} className="hover:bg-slate-50">
                        <td className="px-5 py-3">
                          <span className="font-bold text-slate-800">Task {i + 1}</span>
                        </td>
                        <td className="px-5 py-3 text-center font-bold text-slate-500">{q.scoreValue}</td>
                        <td className="px-5 py-3 text-center">
                          <span className={`px-2 py-0.5 rounded-full font-black text-xs ${bg} ${text}`}>{score}</span>
                        </td>
                        <td className="px-5 py-3 text-center">
                          <div className="flex items-center gap-1.5 justify-center">
                            <div className="w-16 bg-slate-100 rounded-full h-1.5">
                              <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
                            </div>
                            <span className={`text-xs font-bold ${text}`}>{pct}%</span>
                          </div>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-500 max-w-[200px] truncate">
                          {g?.feedback || <span className="italic opacity-50">No feedback</span>}
                        </td>
                        <td className="px-5 py-3 text-center">
                          {g?.flagged ? <span className="text-red-500 font-black">⚑</span> : <span className="text-slate-300">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 border-t-2 border-slate-200">
                    <td className="px-5 py-3 font-black text-slate-800">TOTAL</td>
                    <td className="px-5 py-3 text-center font-black text-slate-800">{totalMarks}</td>
                    <td className="px-5 py-3 text-center">
                      <span className={`px-3 py-1 rounded-full font-black text-sm ${overallBg} ${overallText}`}>{totalScored}</span>
                    </td>
                    <td className="px-5 py-3 text-center font-black text-slate-800">{overallPct}%</td>
                    <td colSpan={2} className="px-5 py-3 text-xs text-slate-400">
                      {flaggedCount > 0 ? `${flaggedCount} task(s) flagged for review` : "No flags"}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* CHART VIEW */}
        {activeView === "chart" && (
          <div className="max-w-2xl mx-auto">
            <div className="bg-white border border-slate-200 rounded-2xl p-6">
              <p className="text-sm font-black text-slate-700 uppercase tracking-wider flex items-center gap-2 mb-6">
                <BarChart3 className="h-5 w-5 text-blue-500" /> Score Distribution by Task
              </p>
              <div className="flex items-end gap-4 h-48">
                {questions.map((q, i) => {
                  const score = grades[q.id]?.score ?? 0;
                  const pct = q.scoreValue > 0 ? (score / q.scoreValue) * 100 : 0;
                  const { bg: colBg } = scoreColor(pct);
                  return (
                    <div key={q.id} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <span className="text-xs font-black text-slate-600">{score}/{q.scoreValue}</span>
                      <div className={`w-full rounded-t-lg ${colBg} border border-slate-200 transition-all flex items-end justify-center pb-1`}
                        style={{ height: `${Math.max(8, pct)}%` }}>
                        <span className="text-[9px] font-black text-slate-600">{Math.round(pct)}%</span>
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 text-center">T{i + 1}</span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-6 flex items-center gap-4 justify-center text-xs font-bold">
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-emerald-100 border border-emerald-300" /> ≥75% Pass</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-100 border border-amber-300" /> 50–74% Average</span>
                <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-red-100 border border-red-300" /> &lt;50% Fail</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
