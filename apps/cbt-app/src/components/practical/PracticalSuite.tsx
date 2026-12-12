import { useState, useEffect, useMemo, useCallback, lazy, Suspense } from "react";
import {
  FileText, Table2, Presentation, Paperclip,
  ChevronDown, ChevronUp, FlaskConical, AlertTriangle, Send,
} from "lucide-react";
import { RichContent } from "../RichContent";

// ── Submodules ───────────────────────────────────────────────────────────────
const WordProcessor = lazy(() =>
  import("./WordProcessor").then((m) => ({ default: m.WordProcessor }))
);
const SpreadsheetApp = lazy(() =>
  import("./SpreadsheetApp").then((m) => ({ default: m.SpreadsheetApp }))
);
const PresentationApp = lazy(() =>
  import("./PresentationApp").then((m) => ({ default: m.PresentationApp }))
);

function PracticalToolFallback() {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center gap-2.5 bg-slate-50 text-slate-500">
      <div className="h-6 w-6 animate-spin rounded-full border-4 border-slate-200 border-t-primary" />
      <p className="text-xs font-semibold uppercase tracking-widest">Opening Workspace Tool...</p>
    </div>
  );
}
import { FileAttachmentSuite } from "./FileAttachmentSuite";
import { TaskPanel } from "./TaskPanel";
import { useDebounce } from "./hooks/useDebounce";
import { useIntegrity } from "./hooks/useIntegrity";
import { SubmissionSummary, ExamLock } from "./SubmissionSummary";

// ── Types ────────────────────────────────────────────────────────────────────
import type {
  AppModule, PracticalSuiteProps, TaskWorkItem, AttachedFile,
} from "./types/common";
import { parseTaskWork, serializeTaskWork } from "./types/common";

// ── Re-exports for backwards compatibility ───────────────────────────────────
export type { AppModule, PracticalSuiteProps, TaskWorkItem, AttachedFile };
export type { PracticalQuestion } from "./types/common";
export { parseTaskWork, serializeTaskWork };

// ── Main Export ──────────────────────────────────────────────────────────────

export function PracticalSuite({
  practicalQuestions,
  onWorkChange,
  workContent,
  activeQuestionIndex,
  onQuestionChange,
  isUrgent,
  allowFileUpload = false,
  readOnly = false,
  onSubmit,
  onFinish,
  studentName = "Student",
  examTitle = "Practical Examination",
  scoreInfo,
}: PracticalSuiteProps) {
  void allowFileUpload;
  // Current practical question
  const currentQuestion = practicalQuestions[activeQuestionIndex] ?? null;

  // File Submission Mode:
  // - When File submission is required by examiner for this specific practical task (task has non-empty filePrompt):
  //   In-app Practical Suite is DEACTIVATED for this task, and FileAttachmentSuite is shown.
  // - When File submission is NOT required by examiner for this specific practical task:
  //   In-app Practical Suite (Word, Spreadsheet, Presentation) is ACTIVATED.
  const isTaskAttachmentMode = Boolean(
    currentQuestion && Boolean(currentQuestion.filePrompt && currentQuestion.filePrompt.trim().length > 0)
  );

  // Active module selector
  const [activeModule, setActiveModule] = useState<AppModule>(isTaskAttachmentMode ? "attachment" : "word");
  const [isQuestionExpanded, setIsQuestionExpanded] = useState<boolean>(false);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [showSubmitSummary, setShowSubmitSummary] = useState(false);
  const [submittedAt, setSubmittedAt] = useState<Date | null>(null);

  // ── Integrity monitoring ────────────────────────────────────────────────────
  const { getReport } = useIntegrity({ enabled: !readOnly });

  // ── Debounced save ─────────────────────────────────────────────────────────
  const { debounced: debouncedWorkChange, flush: flushSave } = useDebounce(
    (questionId: string, content: string, fileAttachment?: AttachedFile | null) => {
      onWorkChange(questionId, content, fileAttachment);
      setSaveStatus("saved");
      setTimeout(() => setSaveStatus("idle"), 2000);
    },
    1500
  );

  // When task or mode changes
  useEffect(() => {
    if (isTaskAttachmentMode) {
      setActiveModule("attachment");
    } else {
      setActiveModule(prev => (prev === "attachment" ? "word" : prev));
    }
  }, [activeQuestionIndex, isTaskAttachmentMode]);

  // Flush pending saves on question change
  useEffect(() => {
    flushSave();
  }, [activeQuestionIndex, flushSave]);

  // Parse all tasks into multi-tool items
  const taskWorks = useMemo(() => {
    const map: Record<string, TaskWorkItem> = {};
    for (const q of practicalQuestions) {
      map[q.id] = parseTaskWork(workContent[q.id] ?? "");
    }
    return map;
  }, [practicalQuestions, workContent]);

  const currentTaskWork = currentQuestion ? taskWorks[currentQuestion.id] ?? {} : {};

  // ── Tool content change handlers ───────────────────────────────────────────
  const handleToolWorkChange = useCallback(
    (tool: "word" | "spreadsheet" | "presentation", val: string) => {
      if (!currentQuestion || readOnly) return;
      const updated: TaskWorkItem = {
        ...taskWorks[currentQuestion.id],
        [tool]: val,
      };
      const serialized = serializeTaskWork(updated);
      setSaveStatus("saving");
      debouncedWorkChange(currentQuestion.id, serialized, updated.fileAttachment);
    },
    [currentQuestion, taskWorks, debouncedWorkChange, readOnly]
  );

  const handleFileAttach = useCallback(
    (file: AttachedFile) => {
      if (!currentQuestion || readOnly) return;
      const updated: TaskWorkItem = {
        ...taskWorks[currentQuestion.id],
        fileAttachment: file,
      };
      const serialized = serializeTaskWork(updated);
      // File attachments save immediately (no debounce)
      onWorkChange(currentQuestion.id, serialized, file);
    },
    [currentQuestion, taskWorks, onWorkChange, readOnly]
  );

  const handleFileRemove = useCallback(() => {
    if (!currentQuestion || readOnly) return;
    const updated: TaskWorkItem = {
      ...taskWorks[currentQuestion.id],
      fileAttachment: null,
    };
    const serialized = serializeTaskWork(updated);
    onWorkChange(currentQuestion.id, serialized, null);
  }, [currentQuestion, taskWorks, onWorkChange, readOnly]);

  // ── Content indicators ─────────────────────────────────────────────────────
  const hasWord = Boolean(currentTaskWork.word && currentTaskWork.word.replace(/<[^>]*>/g, "").trim().length > 0);
  const hasSpreadsheet = Boolean(currentTaskWork.spreadsheet && currentTaskWork.spreadsheet !== "{}");
  const hasPresentation = Boolean(currentTaskWork.presentation && currentTaskWork.presentation !== "[]");
  const hasAttachment = Boolean(currentTaskWork.fileAttachment);

  // ── Module definitions ─────────────────────────────────────────────────────
  const modules = isTaskAttachmentMode
    ? [
        {
          key: "attachment" as AppModule,
          label: "Attach File",
          icon: Paperclip,
          activeCls: "bg-purple-600 text-white shadow-md shadow-purple-600/30",
          hasContent: hasAttachment,
        },
      ]
    : [
        {
          key: "word" as AppModule,
          label: "Word Processor",
          icon: FileText,
          activeCls: "bg-blue-600 text-white shadow-md shadow-blue-600/30",
          hasContent: hasWord,
        },
        {
          key: "spreadsheet" as AppModule,
          label: "Spreadsheet",
          icon: Table2,
          activeCls: "bg-emerald-600 text-white shadow-md shadow-emerald-600/30",
          hasContent: hasSpreadsheet,
        },
        {
          key: "presentation" as AppModule,
          label: "Presentation",
          icon: Presentation,
          activeCls: "bg-orange-600 text-white shadow-md shadow-orange-600/30",
          hasContent: hasPresentation,
        },
      ];

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full bg-slate-100 select-none overflow-hidden">
      {/* Top Suite Bar */}
      <div className="h-12 bg-slate-900 flex items-center gap-3 px-4 shrink-0 shadow-sm z-20">
        <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl">
          {modules.map(m => {
            const Icon = m.icon;
            const isSelected = activeModule === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setActiveModule(m.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all relative ${
                  isSelected ? m.activeCls : "text-slate-400 hover:text-white hover:bg-slate-700/50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
                {m.hasContent && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 absolute top-1 right-1" />
                )}
              </button>
            );
          })}
        </div>

        {isTaskAttachmentMode ? (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-purple-950/80 border border-purple-700/60 rounded-xl text-purple-200">
            <Paperclip className="h-3 w-3 text-purple-400 shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-wider">File Submission Required • External Workspace</span>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-blue-950/70 border border-blue-700/60 rounded-xl text-blue-200">
            <FlaskConical className="h-3 w-3 text-blue-400 shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-wider">In-App Practical Suite</span>
          </div>
        )}

        {currentQuestion && (
          <div className="ml-2 flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-xl text-white">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
              Task {activeQuestionIndex + 1}
            </span>
            <span className="text-[10px] text-slate-500 font-bold">of {practicalQuestions.length}</span>
          </div>
        )}

        {/* Save Status Indicator */}
        <div className="ml-2">
          {saveStatus === "saving" && (
            <span className="text-[10px] font-bold text-amber-400 animate-pulse">Saving...</span>
          )}
          {saveStatus === "saved" && (
            <span className="text-[10px] font-bold text-emerald-400">Saved ✓</span>
          )}
        </div>

        {readOnly && (
          <div className="ml-2 flex items-center gap-1.5 px-3 py-1 bg-slate-700 rounded-xl text-slate-300">
            <span className="text-[10px] font-black uppercase tracking-wider">Read Only</span>
          </div>
        )}

        {isUrgent && (
          <div className="ml-auto animate-pulse flex items-center gap-2 px-3 py-1 bg-red-900/60 rounded-xl border border-red-700">
            <div className="h-2 w-2 bg-red-400 rounded-full" />
            <span className="text-[10px] font-black text-red-200 uppercase tracking-widest">Time Critical</span>
          </div>
        )}

        {/* Submit Exam Button */}
        {!readOnly && (
          <button type="button"
            onClick={() => setShowSubmitSummary(true)}
            className="ml-auto flex items-center gap-1.5 h-8 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black uppercase tracking-wide shadow-md shrink-0 transition-all hover:scale-105">
            <Send className="h-3.5 w-3.5" /> Submit Exam
          </button>
        )}

      </div>

      {/* Main Workspace Layout */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left Task Navigator */}
        {practicalQuestions.length > 0 && (
          <TaskPanel
            questions={practicalQuestions}
            activeIndex={activeQuestionIndex}
            taskWorks={taskWorks}
            onSelect={onQuestionChange}
          />
        )}

        {/* Right Active Workspace */}
        <div className="flex flex-col flex-1 overflow-hidden relative">
          {/* Task Instructions Banner */}
          {currentQuestion && (
            <div className="shrink-0 bg-amber-50/90 border-b border-amber-200 px-6 py-2.5 w-full max-w-full">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="h-5 w-5 rounded-lg bg-amber-500 flex items-center justify-center text-white shrink-0">
                  <span className="text-[10px] font-black">{activeQuestionIndex + 1}</span>
                </div>
                <span className="text-[10px] font-black text-amber-900 uppercase tracking-widest">
                  Task Instructions • {currentQuestion.scoreValue} mark{currentQuestion.scoreValue !== 1 ? "s" : ""}
                </span>

                <div className="flex items-center gap-1.5">
                  {!isTaskAttachmentMode && hasWord && (
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-blue-100 text-blue-700 border border-blue-200">
                      Word Saved
                    </span>
                  )}
                  {!isTaskAttachmentMode && hasSpreadsheet && (
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 border border-emerald-200">
                      Sheet Saved
                    </span>
                  )}
                  {!isTaskAttachmentMode && hasPresentation && (
                    <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-orange-100 text-orange-700 border border-orange-200">
                      Slide Saved
                    </span>
                  )}
                  {isTaskAttachmentMode && (
                    hasAttachment ? (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-purple-100 text-purple-700 border border-purple-200">
                        File Attached
                      </span>
                    ) : (
                      <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 animate-pulse flex items-center gap-1">
                        <AlertTriangle className="h-2.5 w-2.5" /> File Required
                      </span>
                    )
                  )}
                </div>

                <div className="ml-auto flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsQuestionExpanded(prev => !prev)}
                    className={`h-7 px-3 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-xs ${
                      isQuestionExpanded
                        ? "bg-amber-800 text-white hover:bg-amber-900 ring-2 ring-amber-400"
                        : "bg-amber-600 hover:bg-amber-700 text-white"
                    }`}
                    title={isQuestionExpanded ? "Collapse question section" : "Drop down full question view"}
                  >
                    <span>{isQuestionExpanded ? "Drop Up (Collapse)" : "Read Full Question"}</span>
                    {isQuestionExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              {!isQuestionExpanded && (
                <div
                  onClick={() => setIsQuestionExpanded(true)}
                  className="mt-1.5 text-xs text-amber-950/80 font-medium line-clamp-1 truncate cursor-pointer hover:text-amber-900 transition-colors"
                  title="Click to drop down full question"
                >
                  <RichContent html={currentQuestion.body} className="text-xs text-amber-950/80 line-clamp-1 inline" />
                </div>
              )}
            </div>
          )}

          {/* Dropped Down Question Overlay */}
          {currentQuestion && isQuestionExpanded && (
            <div className="absolute inset-x-0 top-0 z-40 max-h-[82vh] bg-amber-50/98 backdrop-blur-md border-b-2 border-amber-300 shadow-2xl flex flex-col animate-in slide-in-from-top-3 duration-200">
              <div className="px-6 py-3 bg-amber-100/90 border-b border-amber-200 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="h-6 w-6 rounded-lg bg-amber-600 flex items-center justify-center text-white shrink-0">
                    <span className="text-[11px] font-black">{activeQuestionIndex + 1}</span>
                  </div>
                  <div>
                    <span className="text-xs font-black text-amber-950 uppercase tracking-widest block leading-none">
                      Task {activeQuestionIndex + 1} • Complete Question & Instructions
                    </span>
                    <span className="text-[10px] text-amber-800 font-bold mt-0.5 block">
                      {currentQuestion.scoreValue} Mark{currentQuestion.scoreValue !== 1 ? "s" : ""} Obtainable
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsQuestionExpanded(false)}
                  className="h-8 px-3.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-black text-[10px] uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <span>Drop Up (Collapse)</span>
                  <ChevronUp className="h-4 w-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-5 max-w-4xl mx-auto w-full select-text">
                <div className="text-base text-amber-950 font-medium leading-relaxed break-words whitespace-normal">
                  <RichContent html={currentQuestion.body} className="text-base text-amber-950 break-words whitespace-normal leading-relaxed" />
                </div>

                {currentQuestion.filePrompt && (
                  <div className="mt-4 p-4 bg-purple-50 rounded-2xl border border-purple-200 text-xs text-purple-950 flex items-start gap-3">
                    <Paperclip className="h-5 w-5 text-purple-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <strong className="text-purple-900 uppercase text-[11px] tracking-wider block font-black">
                        Mandatory File Upload Instructions:
                      </strong>
                      <p className="text-purple-900 font-medium leading-relaxed">{currentQuestion.filePrompt}</p>
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-amber-200/80 flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[11px] text-amber-800 font-medium italic">
                    When you are done reading, click collapse or the button to return to your workspace.
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsQuestionExpanded(false)}
                    className="h-9 px-5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-black text-xs uppercase tracking-widest flex items-center gap-2 shadow-md transition-all ml-auto"
                  >
                    <ChevronUp className="h-4 w-4" />
                    <span>Done Reading • Drop Up</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Editor Workspace */}
          <div className="flex-1 overflow-hidden relative">
            {currentQuestion && (
              <>
                {isTaskAttachmentMode ? (
                  <FileAttachmentSuite
                    key={`${currentQuestion.id}-attachment`}
                    attachment={currentTaskWork.fileAttachment || null}
                    onAttach={handleFileAttach}
                    onRemove={handleFileRemove}
                  />
                ) : (
                  <Suspense fallback={<PracticalToolFallback />}>
                    {activeModule === "word" && (
                      <WordProcessor
                        key={`${currentQuestion.id}-word`}
                        content={currentTaskWork.word || ""}
                        onChange={v => handleToolWorkChange("word", v)}
                        readOnly={readOnly}
                      />
                    )}
                    {activeModule === "spreadsheet" && (
                      <SpreadsheetApp
                        key={`${currentQuestion.id}-spreadsheet`}
                        content={currentTaskWork.spreadsheet || ""}
                        onChange={v => handleToolWorkChange("spreadsheet", v)}
                        readOnly={readOnly}
                      />
                    )}
                    {activeModule === "presentation" && (
                      <PresentationApp
                        key={`${currentQuestion.id}-presentation`}
                        content={currentTaskWork.presentation || ""}
                        onChange={v => handleToolWorkChange("presentation", v)}
                        readOnly={readOnly}
                      />
                    )}
                  </Suspense>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Submission Summary Modal (Phase 6) ── */}
      {showSubmitSummary && !submittedAt && (
        <SubmissionSummary
          tasks={practicalQuestions.map((q, i) => ({
            questionId: q.id,
            taskNumber: i + 1,
            body: q.body,
            answer: workContent[q.id] ?? "",
            scoreValue: q.scoreValue,
          }))}
          integrityReport={getReport()}
          studentName={studentName}
          examTitle={examTitle}
          onCancel={() => setShowSubmitSummary(false)}
          onSubmit={async () => {
            // Flush any pending debounced saves first
            flushSave();
            if (onSubmit) {
              setShowSubmitSummary(false);
              await onSubmit();
            } else {
              setSubmittedAt(new Date());
              setShowSubmitSummary(false);
            }
          }}
        />
      )}

      {/* ── Exam Lock Overlay (after submission) ── */}
      {submittedAt && (
        <ExamLock
          studentName={studentName}
          examTitle={examTitle}
          submittedAt={submittedAt}
          onReturnToDashboard={onFinish}
          scoreInfo={scoreInfo ?? {
            isCbp: true,
            tasksCompleted: practicalQuestions.filter(q => Boolean(workContent[q.id]?.trim())).length,
            totalTasks: practicalQuestions.length,
            maxScore: practicalQuestions.reduce((sum, q) => sum + (q.scoreValue || 0), 0)
          }}
        />
      )}
    </div>
  );
}
