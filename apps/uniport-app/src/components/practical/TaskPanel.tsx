import { RichContent } from "../RichContent";

import type { PracticalQuestion, TaskWorkItem } from "./types/common";

// ── Task Panel (left sidebar navigator) ──────────────────────────────────────

interface TaskPanelProps {
  questions: PracticalQuestion[];
  activeIndex: number;
  taskWorks: Record<string, TaskWorkItem>;
  onSelect: (idx: number) => void;
}

export function TaskPanel({ questions, activeIndex, taskWorks, onSelect }: TaskPanelProps) {
  const isQuestionAttachmentMandated = (q: PracticalQuestion) =>
    Boolean(q.filePrompt && q.filePrompt.trim().length > 0);

  const hasWork = (q: PracticalQuestion) => {
    const w = taskWorks[q.id];
    if (!w) return false;
    if (isQuestionAttachmentMandated(q)) {
      return Boolean(w.fileAttachment && w.fileAttachment.name);
    }
    if (w.word && w.word.replace(/<[^>]*>/g, "").trim().length > 0) return true;
    if (w.spreadsheet && w.spreadsheet !== "{}" && w.spreadsheet !== "") return true;
    if (w.presentation && w.presentation !== "[]" && w.presentation !== "") return true;
    return false;
  };

  return (
    <div className="w-56 bg-slate-900 text-white flex flex-col border-r border-slate-700 shrink-0 select-none">
      <div className="p-4 border-b border-slate-800">
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Task Navigation</p>
        <p className="text-xs font-bold text-slate-300 mt-0.5">
          {questions.length} Practical Task{questions.length !== 1 ? "s" : ""}
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {questions.map((q, idx) => {
          const isMandated = isQuestionAttachmentMandated(q);
          const isDone = hasWork(q);
          const isSelected = activeIndex === idx;
          const w = taskWorks[q.id];

          return (
            <button
              key={q.id}
              type="button"
              onClick={() => onSelect(idx)}
              className={`w-full text-left p-3 rounded-xl transition-all border ${
                isSelected
                  ? "bg-primary text-white border-primary shadow-lg ring-2 ring-primary/30"
                  : "hover:bg-slate-800/80 text-slate-300 border-transparent"
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-black uppercase tracking-wider">Task {idx + 1}</span>
                {isDone ? (
                  <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400/50" />
                ) : isMandated ? (
                  <span className="h-2 w-2 rounded-full bg-red-400 shadow-sm shadow-red-400/50 animate-pulse" title="File attachment required" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-amber-400/40" />
                )}
              </div>

              <div className="text-[11px] leading-snug opacity-90 line-clamp-2 break-words">
                <RichContent html={q.body} className="text-[11px] leading-snug break-words" />
              </div>

              <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-white/10 text-[9px] opacity-70">
                <span>{q.scoreValue} marks</span>
                <div className="flex items-center gap-1">
                  {!isMandated && w?.word && <span className="text-blue-300 font-bold">DOC</span>}
                  {!isMandated && w?.spreadsheet && <span className="text-emerald-300 font-bold">XLS</span>}
                  {!isMandated && w?.presentation && <span className="text-orange-300 font-bold">PPT</span>}
                  {isMandated && (
                    w?.fileAttachment ? (
                      <span className="text-purple-300 font-bold">FILE ✓</span>
                    ) : (
                      <span className="text-red-400 font-bold uppercase text-[8px] px-1 bg-red-500/20 rounded">FILE REQ</span>
                    )
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
