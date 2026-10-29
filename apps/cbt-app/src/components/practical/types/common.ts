// ── Shared Types for the Practical Suite ─────────────────────────────────────

export type AppModule = "word" | "spreadsheet" | "presentation" | "attachment";

export interface PracticalQuestion {
  id: string;
  body: string;
  questionType: string;
  filePrompt?: string;
  orderIndex: number;
  scoreValue: number;
}

export interface AttachedFile {
  name: string;
  dataUrl: string;
  size: number;
  type?: string;
  uploadedAt?: string;
}

export interface TaskWorkItem {
  word?: string;
  spreadsheet?: string;       // SpreadsheetDocument JSON
  presentation?: string;      // SlideDocument JSON
  fileAttachment?: AttachedFile | null;
}

export interface PracticalSuiteProps {
  practicalQuestions: PracticalQuestion[];
  onWorkChange: (questionId: string, content: string, fileAttachment?: AttachedFile | null) => void;
  workContent: Record<string, string>;
  activeQuestionIndex: number;
  onQuestionChange: (index: number) => void;
  isUrgent?: boolean;
  allowFileUpload?: boolean;
  readOnly?: boolean;
  onSubmit?: () => Promise<void> | void;
  onFinish?: () => void;
  studentName?: string;
  examTitle?: string;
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

// ── Serialisation ────────────────────────────────────────────────────────────

export function parseTaskWork(raw: string): TaskWorkItem {
  if (!raw || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      if (parsed.__multiTool) {
        return {
          word: parsed.word || "",
          spreadsheet: parsed.spreadsheet || "",
          presentation: parsed.presentation || "",
          fileAttachment: parsed.fileAttachment || null,
        };
      }
      if (Array.isArray(parsed)) {
        return { presentation: raw };
      }
      const keys = Object.keys(parsed);
      if (keys.some(k => /^[A-Z]{1,3}\d+$/.test(k))) {
        return { spreadsheet: raw };
      }
    }
  } catch {
    // Plain HTML word processor text
  }
  return { word: raw };
}

export function serializeTaskWork(item: TaskWorkItem): string {
  return JSON.stringify({
    __multiTool: true,
    word: item.word || "",
    spreadsheet: item.spreadsheet || "",
    presentation: item.presentation || "",
    fileAttachment: item.fileAttachment || null,
  });
}
