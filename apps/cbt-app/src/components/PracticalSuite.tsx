import React, { useState, useRef, useCallback, useEffect, useMemo } from "react";
import {
  FileText, Table2, Bold, Italic, Underline,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Superscript, Subscript, Type,
  Minus, Plus, Undo2, Redo2, BarChart3, X,
  ZoomIn, ZoomOut, Copy, Clipboard,
  Strikethrough, PaintBucket, ChevronDown, ChevronUp,
  Paperclip, Upload, Download, Trash2,
  Play, Scissors, Presentation, Indent, Outdent, FlaskConical, AlertTriangle
} from "lucide-react";
import { RichContent } from "./RichContent";

// ── Types & Multi-Tool Container ─────────────────────────────────────────────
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
  spreadsheet?: string; // CellData JSON
  presentation?: string; // Slide[] JSON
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
}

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
      if (keys.some(k => /^[A-Z]\d+$/.test(k))) {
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

// ── Toolbar Helpers ───────────────────────────────────────────────────────────
function ToolBtn({
  icon: Icon,
  label,
  onClick,
  active,
  disabled,
  small,
}: {
  icon: React.ElementType;
  label: string;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center justify-center rounded transition-all select-none
        ${small ? "h-6 w-6" : "h-7 w-7"}
        ${active ? "bg-primary/10 text-primary border border-primary/20" : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"}
        ${disabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <Icon className={small ? "h-3 w-3" : "h-3.5 w-3.5"} />
    </button>
  );
}

function ToolSep() {
  return <div className="h-5 w-px bg-slate-200 mx-1 shrink-0" />;
}

function FontSizeCtrl({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center border border-slate-200 rounded overflow-hidden bg-white">
      <button
        type="button"
        onClick={() => onChange(Math.max(6, value - 1))}
        className="h-7 w-5 flex items-center justify-center hover:bg-slate-100 text-slate-500"
      >
        <Minus className="h-2.5 w-2.5" />
      </button>
      <input
        type="number"
        value={value}
        onChange={(e) => onChange(Math.max(6, Math.min(72, Number(e.target.value))))}
        className="w-8 text-center text-xs font-bold text-slate-700 border-none outline-none py-0"
        min={6}
        max={72}
      />
      <button
        type="button"
        onClick={() => onChange(Math.min(72, value + 1))}
        className="h-7 w-5 flex items-center justify-center hover:bg-slate-100 text-slate-500"
      >
        <Plus className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

// ── WORD PROCESSOR ────────────────────────────────────────────────────────────
function WordProcessor({
  content,
  onChange,
}: {
  content: string;
  onChange: (v: string) => void;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<"Home" | "Insert" | "Layout" | "Review" | "View">("Home");
  const [fontSize, setFontSize] = useState(12);
  const [fontFamily, setFontFamily] = useState("Calibri");
  const [activeFormats, setActiveFormats] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(100);
  const [pageMargin, setPageMargin] = useState<"normal" | "narrow" | "wide">("normal");
  const [pageBg, setPageBg] = useState("#ffffff");
  const [spellCheck, setSpellCheck] = useState(true);

  // Sync content when question or initial content changes
  useEffect(() => {
    if (editorRef.current && editorRef.current.innerHTML !== content) {
      editorRef.current.innerHTML = content || "<p><br></p>";
    }
  }, [content]);

  const exec = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    editorRef.current?.focus();
    updateFormatState();
    triggerChange();
  };

  const updateFormatState = () => {
    const f = new Set<string>();
    if (document.queryCommandState("bold")) f.add("bold");
    if (document.queryCommandState("italic")) f.add("italic");
    if (document.queryCommandState("underline")) f.add("underline");
    if (document.queryCommandState("strikeThrough")) f.add("strike");
    if (document.queryCommandState("superscript")) f.add("super");
    if (document.queryCommandState("subscript")) f.add("sub");
    if (document.queryCommandState("insertOrderedList")) f.add("ol");
    if (document.queryCommandState("insertUnorderedList")) f.add("ul");
    if (document.queryCommandState("justifyLeft")) f.add("left");
    if (document.queryCommandState("justifyCenter")) f.add("center");
    if (document.queryCommandState("justifyRight")) f.add("right");
    if (document.queryCommandState("justifyFull")) f.add("justify");
    setActiveFormats(f);
  };

  const triggerChange = () => {
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const handleInput = () => {
    triggerChange();
    updateFormatState();
  };

  // Keyboard shortcut listener
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === "b") {
        e.preventDefault();
        exec("bold");
      } else if (key === "i") {
        e.preventDefault();
        exec("italic");
      } else if (key === "u") {
        e.preventDefault();
        exec("underline");
      } else if (key === "z") {
        e.preventDefault();
        if (e.shiftKey) exec("redo");
        else exec("undo");
      } else if (key === "y") {
        e.preventDefault();
        exec("redo");
      } else if (key === "e") {
        e.preventDefault();
        exec("justifyCenter");
      } else if (key === "l") {
        e.preventDefault();
        exec("justifyLeft");
      } else if (key === "r") {
        e.preventDefault();
        exec("justifyRight");
      } else if (key === "j") {
        e.preventDefault();
        exec("justifyFull");
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      exec("insertHTML", "&nbsp;&nbsp;&nbsp;&nbsp;");
    }
  };

  const handleFontSize = (size: number) => {
    setFontSize(size);
    if (editorRef.current) {
      exec("fontSize", "7");
      editorRef.current.querySelectorAll('font[size="7"]').forEach((el) => {
        (el as HTMLElement).removeAttribute("size");
        (el as HTMLElement).style.fontSize = `${size}pt`;
      });
      triggerChange();
    }
  };

  const insertTable = (rows: number, cols: number) => {
    let html = `<table style="width:100%; border-collapse: collapse; margin: 8px 0;" border="1"><tbody>`;
    for (let r = 0; r < rows; r++) {
      html += `<tr>`;
      for (let c = 0; c < cols; c++) {
        html += `<td style="border: 1px solid #cbd5e1; padding: 6px; min-width: 40px;">&nbsp;</td>`;
      }
      html += `</tr>`;
    }
    html += `</tbody></table><p><br></p>`;
    exec("insertHTML", html);
  };

  const insertSymbol = (sym: string) => {
    exec("insertHTML", sym);
  };

  const insertDateTime = () => {
    const now = new Date().toLocaleDateString("en-US", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    exec("insertHTML", `<strong>${now}</strong> `);
  };

  const fonts = ["Calibri", "Times New Roman", "Arial", "Georgia", "Courier New", "Verdana", "Trebuchet MS"];
  const colors = ["#000000", "#1e293b", "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#0891b2", "#2563eb", "#7c3aed", "#db2777"];
  const highlights = ["#fef9c3", "#dcfce7", "#dbeafe", "#f3e8ff", "#fce7f3", "#ffedd5", "#e0f2fe", "#f1f5f9"];

  const wordCount = content.replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length;
  const charCount = content.replace(/<[^>]*>/g, "").length;

  const marginPadding = pageMargin === "narrow" ? 36 : pageMargin === "wide" ? 108 : 72;

  return (
    <div className="flex flex-col h-full bg-slate-100">
      {/* Ribbon Bar */}
      <div className="bg-white border-b border-slate-200 shrink-0 select-none">
        {/* Ribbon Tabs */}
        <div className="flex border-b border-slate-100 px-3 pt-1 gap-1">
          {(["Home", "Insert", "Layout", "Review", "View"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-t border-b-2 transition-all ${
                activeTab === tab
                  ? "border-blue-600 text-blue-600 bg-blue-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab Specific Toolbar */}
        <div className="flex flex-wrap items-center gap-1 px-3 py-1.5 min-h-[44px]">
          {/* HOME TAB */}
          {activeTab === "Home" && (
            <>
              <ToolBtn icon={Clipboard} label="Paste" onClick={() => exec("paste")} />
              <ToolBtn icon={Copy} label="Copy (Ctrl+C)" onClick={() => exec("copy")} />
              <ToolBtn icon={Scissors} label="Cut (Ctrl+X)" onClick={() => exec("cut")} />
              <ToolSep />

              <select
                value={fontFamily}
                onChange={(e) => {
                  setFontFamily(e.target.value);
                  exec("fontName", e.target.value);
                }}
                className="h-7 border border-slate-200 rounded text-xs px-2 text-slate-700 bg-white outline-none focus:border-blue-500 cursor-pointer font-medium"
              >
                {fonts.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
              <FontSizeCtrl value={fontSize} onChange={handleFontSize} />
              <ToolSep />

              <ToolBtn icon={Bold} label="Bold (Ctrl+B)" onClick={() => exec("bold")} active={activeFormats.has("bold")} />
              <ToolBtn icon={Italic} label="Italic (Ctrl+I)" onClick={() => exec("italic")} active={activeFormats.has("italic")} />
              <ToolBtn icon={Underline} label="Underline (Ctrl+U)" onClick={() => exec("underline")} active={activeFormats.has("underline")} />
              <ToolBtn icon={Strikethrough} label="Strikethrough" onClick={() => exec("strikeThrough")} active={activeFormats.has("strike")} />
              <ToolBtn icon={Superscript} label="Superscript" onClick={() => exec("superscript")} active={activeFormats.has("super")} />
              <ToolBtn icon={Subscript} label="Subscript" onClick={() => exec("subscript")} active={activeFormats.has("sub")} />
              <ToolSep />

              <ToolBtn icon={AlignLeft} label="Align Left (Ctrl+L)" onClick={() => exec("justifyLeft")} active={activeFormats.has("left")} />
              <ToolBtn icon={AlignCenter} label="Align Center (Ctrl+E)" onClick={() => exec("justifyCenter")} active={activeFormats.has("center")} />
              <ToolBtn icon={AlignRight} label="Align Right (Ctrl+R)" onClick={() => exec("justifyRight")} active={activeFormats.has("right")} />
              <ToolBtn icon={AlignJustify} label="Justify (Ctrl+J)" onClick={() => exec("justifyFull")} active={activeFormats.has("justify")} />
              <ToolSep />

              <ToolBtn icon={List} label="Bulleted List" onClick={() => exec("insertUnorderedList")} active={activeFormats.has("ul")} />
              <ToolBtn icon={ListOrdered} label="Numbered List" onClick={() => exec("insertOrderedList")} active={activeFormats.has("ol")} />
              <ToolBtn icon={Outdent} label="Decrease Indent" onClick={() => exec("outdent")} />
              <ToolBtn icon={Indent} label="Increase Indent" onClick={() => exec("indent")} />
              <ToolSep />

              {/* Text Color Picker */}
              <div className="relative group">
                <button
                  type="button"
                  title="Text Color"
                  className="h-7 flex items-center gap-0.5 px-2 border border-slate-200 rounded text-slate-700 hover:bg-slate-50 text-xs font-bold"
                >
                  <Type className="h-3 w-3" />
                  <ChevronDown className="h-2 w-2" />
                </button>
                <div className="absolute top-full left-0 mt-1 hidden group-hover:block z-50 bg-white shadow-xl border border-slate-200 rounded-xl p-2.5 min-w-[140px]">
                  <p className="text-[9px] font-black text-slate-400 mb-1.5 uppercase">Color Palette</p>
                  <div className="grid grid-cols-5 gap-1.5">
                    {colors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => exec("foreColor", c)}
                        className="h-5 w-5 rounded border border-slate-200 hover:scale-125 transition-transform"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Highlight Picker */}
              <div className="relative group">
                <button
                  type="button"
                  title="Text Highlight Color"
                  className="h-7 flex items-center gap-0.5 px-2 border border-slate-200 rounded text-slate-700 hover:bg-slate-50 text-xs font-bold"
                >
                  <PaintBucket className="h-3 w-3" />
                  <ChevronDown className="h-2 w-2" />
                </button>
                <div className="absolute top-full left-0 mt-1 hidden group-hover:block z-50 bg-white shadow-xl border border-slate-200 rounded-xl p-2.5 min-w-[120px]">
                  <p className="text-[9px] font-black text-slate-400 mb-1.5 uppercase">Highlight</p>
                  <div className="grid grid-cols-4 gap-1.5">
                    {highlights.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => exec("backColor", c)}
                        className="h-5 w-5 rounded border border-slate-200 hover:scale-125 transition-transform"
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <ToolSep />

              <ToolBtn icon={Undo2} label="Undo (Ctrl+Z)" onClick={() => exec("undo")} />
              <ToolBtn icon={Redo2} label="Redo (Ctrl+Y)" onClick={() => exec("redo")} />
            </>
          )}

          {/* INSERT TAB */}
          {activeTab === "Insert" && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Tables:</span>
              <button
                type="button"
                onClick={() => insertTable(2, 2)}
                className="px-2 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1"
              >
                2x2 Table
              </button>
              <button
                type="button"
                onClick={() => insertTable(3, 3)}
                className="px-2 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1"
              >
                3x3 Table
              </button>
              <button
                type="button"
                onClick={() => insertTable(4, 4)}
                className="px-2 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1"
              >
                4x4 Table
              </button>
              <ToolSep />

              <span className="text-[10px] font-black uppercase text-slate-400">Elements:</span>
              <button
                type="button"
                onClick={() => exec("insertHorizontalRule")}
                className="px-2 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700"
              >
                Horizontal Line
              </button>
              <button
                type="button"
                onClick={insertDateTime}
                className="px-2 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700"
              >
                Date & Time
              </button>
              <ToolSep />

              <span className="text-[10px] font-black uppercase text-slate-400">Symbols:</span>
              {["π", "θ", "√", "∑", "±", "≠", "≤", "≥", "÷", "×", "°", "℃", "²", "³"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => insertSymbol(s)}
                  className="h-6 w-6 rounded border border-slate-200 hover:bg-blue-50 text-xs font-bold text-slate-700 flex items-center justify-center"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* LAYOUT TAB */}
          {activeTab === "Layout" && (
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Margins:</span>
              {(["normal", "narrow", "wide"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPageMargin(m)}
                  className={`px-3 py-1 rounded text-xs font-bold uppercase transition-all ${
                    pageMargin === m ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {m}
                </button>
              ))}
              <ToolSep />

              <span className="text-[10px] font-black uppercase text-slate-400">Page Color:</span>
              {[
                { label: "White", bg: "#ffffff" },
                { label: "Cream", bg: "#fdfbf7" },
                { label: "Soft Gray", bg: "#f8fafc" },
              ].map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setPageBg(c.bg)}
                  className={`px-2.5 py-1 rounded text-xs font-bold border transition-all ${
                    pageBg === c.bg ? "border-blue-600 ring-2 ring-blue-200" : "border-slate-200 text-slate-700"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {/* REVIEW TAB */}
          {activeTab === "Review" && (
            <div className="flex items-center gap-3 flex-wrap text-xs font-bold text-slate-700">
              <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 border border-slate-200 rounded">
                <span className="text-slate-400 uppercase text-[10px]">Words:</span>
                <span className="text-blue-600 font-black">{wordCount}</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 border border-slate-200 rounded">
                <span className="text-slate-400 uppercase text-[10px]">Characters:</span>
                <span className="text-slate-800">{charCount}</span>
              </div>
              <button
                type="button"
                onClick={() => setSpellCheck((s) => !s)}
                className={`px-3 py-1 rounded border text-xs font-bold transition-all ${
                  spellCheck ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-600"
                }`}
              >
                Spell Check: {spellCheck ? "ON" : "OFF"}
              </button>
            </div>
          )}

          {/* VIEW TAB */}
          {activeTab === "View" && (
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Zoom:</span>
              {[75, 100, 125, 150].map((z) => (
                <button
                  key={z}
                  type="button"
                  onClick={() => setZoom(z)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                    zoom === z ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {z}%
                </button>
              ))}
            </div>
          )}

          {/* Zoom controls pinned to right */}
          <div className="flex items-center gap-1 ml-auto shrink-0">
            <ToolBtn icon={ZoomOut} label="Zoom Out" small onClick={() => setZoom((z) => Math.max(50, z - 10))} />
            <span className="text-[10px] font-bold text-slate-400 w-10 text-center">{zoom}%</span>
            <ToolBtn icon={ZoomIn} label="Zoom In" small onClick={() => setZoom((z) => Math.min(200, z + 10))} />
          </div>
        </div>
      </div>

      {/* Document Viewport */}
      <div className="flex-1 overflow-auto p-6 flex justify-center bg-slate-300/80">
        <div
          className="shadow-2xl rounded-sm transition-all"
          style={{
            width: `${(210 / 25.4) * 96 * (zoom / 100)}px`,
            minHeight: `${(297 / 25.4) * 96 * (zoom / 100)}px`,
            padding: `${marginPadding * (zoom / 100)}px`,
            backgroundColor: pageBg,
          }}
        >
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            spellCheck={spellCheck}
            onInput={handleInput}
            onKeyUp={updateFormatState}
            onMouseUp={updateFormatState}
            onKeyDown={handleKeyDown}
            className="outline-none min-h-full w-full break-words whitespace-normal"
            style={{
              fontFamily,
              fontSize: `${fontSize}pt`,
              lineHeight: 1.6,
              color: "#1e293b",
              overflowWrap: "anywhere",
            }}
          />
        </div>
      </div>

      {/* Status Bar */}
      <div className="h-6 bg-blue-700 flex items-center px-4 gap-4 shrink-0 text-white select-none">
        <span className="text-[10px] font-bold text-white/90">Words: {wordCount}</span>
        <span className="text-[10px] text-white/40">|</span>
        <span className="text-[10px] font-bold text-white/90">Characters: {charCount}</span>
        <span className="text-[10px] text-white/40">|</span>
        <span className="text-[10px] font-bold text-white/80">
          {fontFamily} • {fontSize}pt
        </span>
        <span className="text-[10px] text-white/40 ml-auto">Word Processor Suite</span>
      </div>
    </div>
  );
}

// ── SPREADSHEET ────────────────────────────────────────────────────────────────
const SS_COLS = 12;
const SS_ROWS = 30;
const COL_LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
export type CellData = Record<string, string>;

function SpreadsheetApp({
  content,
  onChange,
}: {
  content: string;
  onChange: (v: string) => void;
}) {
  const parse = (r: string): CellData => {
    try {
      const p = JSON.parse(r);
      return p && typeof p === "object" && !Array.isArray(p) && !p.__multiTool ? p : {};
    } catch {
      return {};
    }
  };

  const [activeTab, setActiveTab] = useState<"Home" | "Formulas" | "Insert" | "Data" | "View">("Home");
  const [data, setData] = useState<CellData>(() => parse(content));
  const [sel, setSel] = useState("A1");
  const [bar, setBar] = useState("");
  const [boldCells, setBoldCells] = useState<Set<string>>(new Set());
  const [italicCells, setItalicCells] = useState<Set<string>>(new Set());
  const [cellAlign, setCellAlign] = useState<Record<string, "left" | "center" | "right">>({});
  const [showChart, setShowChart] = useState(false);
  const [showGrid, setShowGrid] = useState(true);

  // Re-sync when content changes externally
  useEffect(() => {
    const parsed = parse(content);
    setData(parsed);
    setBar(parsed[sel] ?? "");
  }, [content]); // eslint-disable-line react-hooks/exhaustive-deps

  const ck = (r: number, c: number) => `${COL_LABELS[c]}${r + 1}`;

  const compute = useCallback(
    (raw: string): string => {
      if (!raw.startsWith("=")) return raw;
      const f = raw.slice(1).toUpperCase();
      const rRef = (ref: string): number => {
        const d = data[ref] ?? "";
        return parseFloat(d.startsWith("=") ? compute(d) : d) || 0;
      };
      const rRange = (range: string): number[] => {
        const [a, b] = range.split(":");
        if (!a || !b) return [];
        const ac = a.charCodeAt(0) - 65,
          ar = parseInt(a.slice(1)) - 1,
          bc = b.charCodeAt(0) - 65,
          br = parseInt(b.slice(1)) - 1;
        const v: number[] = [];
        for (let r = Math.min(ar, br); r <= Math.max(ar, br); r++) {
          for (let c = Math.min(ac, bc); c <= Math.max(ac, bc); c++) {
            v.push(rRef(ck(r, c)));
          }
        }
        return v;
      };

      try {
        const sm = f.match(/^SUM\(([A-Z]\d+:[A-Z]\d+)\)$/);
        if (sm) return String(rRange(sm[1]).reduce((a, b) => a + b, 0));
        const am = f.match(/^AVERAGE\(([A-Z]\d+:[A-Z]\d+)\)$/);
        if (am) {
          const v = rRange(am[1]);
          return v.length ? String((v.reduce((a, b) => a + b, 0) / v.length).toFixed(2)) : "0";
        }
        const cm = f.match(/^COUNT\(([A-Z]\d+:[A-Z]\d+)\)$/);
        if (cm) return String(rRange(cm[1]).filter((v) => !isNaN(v)).length);
        const mxm = f.match(/^MAX\(([A-Z]\d+:[A-Z]\d+)\)$/);
        if (mxm) return String(Math.max(...rRange(mxm[1])));
        const mnm = f.match(/^MIN\(([A-Z]\d+:[A-Z]\d+)\)$/);
        if (mnm) return String(Math.min(...rRange(mnm[1])));
        const ifm = f.match(/^IF\((.+),(.+),(.+)\)$/);
        if (ifm) {
          const comp = ifm[1].trim().match(/^([A-Z]\d+|[\d.]+)\s*([><=!]+)\s*([A-Z]\d+|[\d.]+)$/);
          if (comp) {
            const l = /^[A-Z]\d+$/.test(comp[1]) ? rRef(comp[1]) : parseFloat(comp[1]);
            const r2 = /^[A-Z]\d+$/.test(comp[3]) ? rRef(comp[3]) : parseFloat(comp[3]);
            const op = comp[2];
            const res =
              op === ">"
                ? l > r2
                : op === "<"
                ? l < r2
                : op === ">="
                ? l >= r2
                : op === "<="
                ? l <= r2
                : op === "=" || op === "=="
                ? l === r2
                : l !== r2;
            const val = res ? ifm[2].trim() : ifm[3].trim();
            return /^[A-Z]\d+$/.test(val) ? String(rRef(val)) : val.replace(/['"]/g, "");
          }
        }
        const arith = f.replace(/[A-Z]\d+/g, (ref) => String(rRef(ref)));
        // eslint-disable-next-line no-new-func
        return String(Function(`"use strict";return(${arith})`)());
      } catch {
        return "#VALUE!";
      }
    },
    [data]
  );

  const hChange = (key: string, val: string) => {
    const nd = { ...data, [key]: val };
    setData(nd);
    onChange(JSON.stringify(nd));
  };

  const handleKeyDown = (e: React.KeyboardEvent, row: number, col: number) => {
    if (e.key === "ArrowUp" && row > 0) {
      e.preventDefault();
      const nKey = ck(row - 1, col);
      setSel(nKey);
      setBar(data[nKey] ?? "");
    } else if (e.key === "ArrowDown" && row < SS_ROWS - 1) {
      e.preventDefault();
      const nKey = ck(row + 1, col);
      setSel(nKey);
      setBar(data[nKey] ?? "");
    } else if (e.key === "ArrowLeft" && col > 0) {
      e.preventDefault();
      const nKey = ck(row, col - 1);
      setSel(nKey);
      setBar(data[nKey] ?? "");
    } else if (e.key === "ArrowRight" && col < SS_COLS - 1) {
      e.preventDefault();
      const nKey = ck(row, col + 1);
      setSel(nKey);
      setBar(data[nKey] ?? "");
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (row < SS_ROWS - 1) {
        const nKey = ck(row + 1, col);
        setSel(nKey);
        setBar(data[nKey] ?? "");
      }
    } else if (e.key === "Tab") {
      e.preventDefault();
      if (col < SS_COLS - 1) {
        const nKey = ck(row, col + 1);
        setSel(nKey);
        setBar(data[nKey] ?? "");
      }
    } else if (e.ctrlKey && e.key.toLowerCase() === "b") {
      e.preventDefault();
      const s = new Set(boldCells);
      s.has(sel) ? s.delete(sel) : s.add(sel);
      setBoldCells(s);
    } else if (e.ctrlKey && e.key.toLowerCase() === "i") {
      e.preventDefault();
      const s = new Set(italicCells);
      s.has(sel) ? s.delete(sel) : s.add(sel);
      setItalicCells(s);
    } else if (e.key === "Delete") {
      hChange(sel, "");
      setBar("");
    }
  };

  const insertFormula = (func: string) => {
    const templ = `=${func}(A1:A5)`;
    setBar(templ);
    hChange(sel, templ);
  };

  const sortColumn = (ascending = true) => {
    const colLetter = sel.charAt(0);
    const colIdx = colLetter.charCodeAt(0) - 65;
    const values: { row: number; val: string }[] = [];
    for (let r = 0; r < SS_ROWS; r++) {
      values.push({ row: r, val: data[ck(r, colIdx)] ?? "" });
    }
    const nonEmpties = values.filter((v) => v.val.trim() !== "");
    nonEmpties.sort((a, b) => {
      const na = parseFloat(a.val);
      const nb = parseFloat(b.val);
      if (!isNaN(na) && !isNaN(nb)) return ascending ? na - nb : nb - na;
      return ascending ? a.val.localeCompare(b.val) : b.val.localeCompare(a.val);
    });

    const nd = { ...data };
    nonEmpties.forEach((item, idx) => {
      nd[ck(idx, colIdx)] = item.val;
    });
    setData(nd);
    onChange(JSON.stringify(nd));
  };

  const chartData = useMemo(() => {
    const items: { label: string; value: number }[] = [];
    for (let r = 0; r < 8; r++) {
      const lbl = data[ck(r, 0)] || `Row ${r + 1}`;
      const rawVal = data[ck(r, 1)] || "0";
      const val = parseFloat(rawVal.startsWith("=") ? compute(rawVal) : rawVal) || 0;
      if (val > 0) items.push({ label: lbl, value: val });
    }
    return items;
  }, [data, compute]);

  const maxChartVal = Math.max(...chartData.map((d) => d.value), 10);

  return (
    <div className="flex flex-col h-full bg-white select-none">
      {/* Ribbon Bar */}
      <div className="bg-white border-b border-slate-200 shrink-0">
        {/* Ribbon Tabs */}
        <div className="flex border-b border-slate-100 px-3 pt-1 gap-1">
          {(["Home", "Formulas", "Insert", "Data", "View"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-t border-b-2 transition-all ${
                activeTab === tab
                  ? "border-emerald-600 text-emerald-700 bg-emerald-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab Specific Toolbar */}
        <div className="flex flex-wrap items-center gap-1 px-3 py-1.5 min-h-[44px]">
          {activeTab === "Home" && (
            <>
              <ToolBtn
                icon={Bold}
                label="Bold (Ctrl+B)"
                onClick={() => {
                  const s = new Set(boldCells);
                  s.has(sel) ? s.delete(sel) : s.add(sel);
                  setBoldCells(s);
                }}
                active={boldCells.has(sel)}
              />
              <ToolBtn
                icon={Italic}
                label="Italic (Ctrl+I)"
                onClick={() => {
                  const s = new Set(italicCells);
                  s.has(sel) ? s.delete(sel) : s.add(sel);
                  setItalicCells(s);
                }}
                active={italicCells.has(sel)}
              />
              <ToolSep />

              <ToolBtn
                icon={AlignLeft}
                label="Align Left"
                onClick={() => setCellAlign((prev) => ({ ...prev, [sel]: "left" }))}
                active={cellAlign[sel] === "left"}
              />
              <ToolBtn
                icon={AlignCenter}
                label="Align Center"
                onClick={() => setCellAlign((prev) => ({ ...prev, [sel]: "center" }))}
                active={cellAlign[sel] === "center"}
              />
              <ToolBtn
                icon={AlignRight}
                label="Align Right"
                onClick={() => setCellAlign((prev) => ({ ...prev, [sel]: "right" }))}
                active={cellAlign[sel] === "right"}
              />
              <ToolSep />

              <button
                type="button"
                onClick={() => {
                  const cur = data[sel] ?? "";
                  if (cur && !cur.startsWith("₦")) hChange(sel, `₦${cur}`);
                }}
                className="px-2 py-1 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded text-xs font-bold text-slate-700"
              >
                ₦ Currency
              </button>
              <button
                type="button"
                onClick={() => {
                  const cur = data[sel] ?? "";
                  if (cur && !cur.endsWith("%")) hChange(sel, `${cur}%`);
                }}
                className="px-2 py-1 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded text-xs font-bold text-slate-700"
              >
                % Percent
              </button>
              <ToolSep />

              <button
                type="button"
                onClick={() => {
                  hChange(sel, "");
                  setBar("");
                }}
                className="px-2.5 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded text-xs font-bold text-rose-700"
              >
                Clear Cell
              </button>
            </>
          )}

          {activeTab === "Formulas" && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Insert Function:</span>
              {["SUM", "AVERAGE", "COUNT", "MAX", "MIN", "IF", "ROUND"].map((fn) => (
                <button
                  key={fn}
                  type="button"
                  onClick={() => insertFormula(fn)}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 rounded text-xs font-mono font-bold"
                >
                  ={fn}()
                </button>
              ))}
              <span className="text-[10px] text-slate-400 ml-2">Tip: e.g. =SUM(A1:A5) or =A1*B1</span>
            </div>
          )}

          {activeTab === "Insert" && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowChart((v) => !v)}
                className={`px-3 py-1 rounded text-xs font-bold border flex items-center gap-1.5 transition-all ${
                  showChart
                    ? "bg-emerald-600 text-white border-emerald-600 shadow"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                {showChart ? "Hide Chart" : "Generate Bar Chart"}
              </button>
            </div>
          )}

          {activeTab === "Data" && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => sortColumn(true)}
                className="px-3 py-1 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded text-xs font-bold text-slate-700"
              >
                Sort Column (A → Z)
              </button>
              <button
                type="button"
                onClick={() => sortColumn(false)}
                className="px-3 py-1 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded text-xs font-bold text-slate-700"
              >
                Sort Column (Z → A)
              </button>
              <ToolSep />
              <button
                type="button"
                onClick={() => {
                  setData({});
                  setBar("");
                  onChange("{}");
                }}
                className="px-3 py-1 bg-red-50 hover:bg-red-100 border border-red-200 rounded text-xs font-bold text-red-700"
              >
                Clear Entire Sheet
              </button>
            </div>
          )}

          {activeTab === "View" && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowGrid((v) => !v)}
                className={`px-3 py-1 rounded text-xs font-bold border transition-all ${
                  showGrid ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-600"
                }`}
              >
                Gridlines: {showGrid ? "ON" : "OFF"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Formula Bar */}
      <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 border-b border-slate-200 shrink-0">
        <div className="h-7 w-14 border border-slate-200 rounded bg-white flex items-center justify-center text-xs font-bold text-slate-600">
          {sel}
        </div>
        <span className="text-slate-400 font-mono text-sm px-1 font-bold">ƒx</span>
        <input
          className="flex-1 h-7 border border-slate-200 rounded bg-white px-2 text-xs font-mono text-slate-700 outline-none focus:border-emerald-500"
          value={bar}
          onChange={(e) => {
            setBar(e.target.value);
            hChange(sel, e.target.value);
          }}
          placeholder="Enter value or =formula (e.g. =SUM(A1:A10), =AVERAGE(B1:B5))"
        />
      </div>

      {/* Optional Interactive Chart Preview */}
      {showChart && chartData.length > 0 && (
        <div className="p-4 bg-emerald-50/50 border-b border-emerald-200 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-black text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-emerald-600" /> Live Chart Preview (Cols A & B)
            </p>
            <button
              type="button"
              onClick={() => setShowChart(false)}
              className="text-emerald-700 hover:text-emerald-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="h-28 flex items-end gap-3 pt-2">
            {chartData.map((d, i) => {
              const hPct = Math.round((d.value / maxChartVal) * 100);
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[10px] font-bold text-emerald-800">{d.value}</span>
                  <div
                    className="w-full bg-emerald-600 rounded-t hover:bg-emerald-500 transition-all"
                    style={{ height: `${Math.max(8, hPct)}%` }}
                  />
                  <span className="text-[9px] font-black text-slate-600 truncate max-w-[60px] text-center">
                    {d.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Spreadsheet Grid */}
      <div className="flex-1 overflow-auto bg-white">
        <table className={`border-collapse text-xs table-fixed ${showGrid ? "" : "border-transparent"}`}>
          <thead className="sticky top-0 z-10 select-none">
            <tr>
              <th className="w-12 h-6 bg-slate-100 border border-slate-300 text-slate-400 font-bold text-[10px]" />
              {Array.from({ length: SS_COLS }, (_, c) => (
                <th
                  key={c}
                  className="w-24 h-6 bg-slate-100 border border-slate-300 text-slate-600 font-bold text-[10px]"
                >
                  {COL_LABELS[c]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: SS_ROWS }, (_, r) => (
              <tr key={r}>
                <td className="sticky left-0 z-10 w-12 h-6 bg-slate-100 border border-slate-300 text-center text-[10px] font-bold text-slate-400 select-none">
                  {r + 1}
                </td>
                {Array.from({ length: SS_COLS }, (_, c) => {
                  const key = ck(r, c);
                  const raw = data[key] ?? "";
                  const disp = raw.startsWith("=") ? compute(raw) : raw;
                  const isSel = sel === key;
                  const isBold = boldCells.has(key);
                  const isItalic = italicCells.has(key);
                  const align = cellAlign[key] || "left";

                  return (
                    <td
                      key={c}
                      onClick={() => {
                        setSel(key);
                        setBar(data[key] ?? "");
                      }}
                      className={`relative h-6 text-xs truncate px-1 cursor-default ${
                        showGrid ? "border border-slate-200" : ""
                      } ${isSel ? "ring-2 ring-emerald-500 z-10 bg-emerald-50/20" : ""}`}
                    >
                      {isSel ? (
                        <input
                          autoFocus
                          className="absolute inset-0 w-full h-full px-1 outline-none bg-white text-xs text-slate-900"
                          value={raw}
                          onChange={(e) => {
                            hChange(key, e.target.value);
                            setBar(e.target.value);
                          }}
                          onKeyDown={(e) => handleKeyDown(e, r, c)}
                          style={{
                            fontWeight: isBold ? "bold" : "normal",
                            fontStyle: isItalic ? "italic" : "normal",
                            textAlign: align,
                          }}
                        />
                      ) : (
                        <span
                          className="block truncate"
                          style={{
                            fontWeight: isBold ? "bold" : "normal",
                            fontStyle: isItalic ? "italic" : "normal",
                            textAlign: align,
                          }}
                        >
                          {disp}
                        </span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Spreadsheet Status Bar */}
      <div className="h-6 bg-emerald-700 flex items-center px-4 gap-4 shrink-0 text-white select-none">
        <span className="text-[10px] font-bold text-white/90">Selected: {sel}</span>
        <span className="text-[10px] text-white/40">|</span>
        <span className="text-[10px] font-bold text-white/90">
          Cells Used: {Object.keys(data).filter((k) => data[k]?.trim()).length}
        </span>
        <span className="text-[10px] text-white/40 ml-auto">Spreadsheet Suite</span>
      </div>
    </div>
  );
}

// ── PRESENTATION ──────────────────────────────────────────────────────────────
export interface Slide {
  id: string;
  title: string;
  content: string;
  bgColor: string;
  titleColor: string;
}

const DEF_SLIDE: Slide = {
  id: "slide-1",
  title: "Click to add title",
  content: "Click to add content\n• Point 1\n• Point 2",
  bgColor: "#ffffff",
  titleColor: "#1e293b",
};

function PresentationApp({
  content,
  onChange,
}: {
  content: string;
  onChange: (v: string) => void;
}) {
  const parse = (r: string): Slide[] => {
    try {
      const p = JSON.parse(r);
      return Array.isArray(p) && p.length > 0 ? p : [{ ...DEF_SLIDE }];
    } catch {
      return [{ ...DEF_SLIDE }];
    }
  };

  const [activeTab, setActiveTab] = useState<"Home" | "Insert" | "Design" | "View" | "SlideShow">("Home");
  const [slides, setSlides] = useState<Slide[]>(() => parse(content));
  const [sel, setSel] = useState(0);
  const [eTitle, setETitle] = useState(false);
  const [eContent, setEContent] = useState(false);
  const [isPresenting, setIsPresenting] = useState(false);

  // Sync external changes
  useEffect(() => {
    const parsed = parse(content);
    setSlides(parsed);
    setSel((prev) => Math.min(prev, parsed.length - 1));
  }, [content]);

  const cur = slides[sel] ?? DEF_SLIDE;

  const upd = (u: Partial<Slide>) => {
    const ns = slides.map((s, i) => (i === sel ? { ...s, ...u } : s));
    setSlides(ns);
    onChange(JSON.stringify(ns));
  };

  const addSlide = () => {
    const ns = [
      ...slides,
      {
        id: `s-${Date.now()}`,
        title: "New Slide",
        content: "Click to add bullet points\n• Topic A\n• Topic B",
        bgColor: cur.bgColor,
        titleColor: cur.titleColor,
      },
    ];
    setSlides(ns);
    setSel(ns.length - 1);
    onChange(JSON.stringify(ns));
  };

  const duplicateSlide = () => {
    const ns = [
      ...slides.slice(0, sel + 1),
      { ...cur, id: `s-${Date.now()}` },
      ...slides.slice(sel + 1),
    ];
    setSlides(ns);
    setSel(sel + 1);
    onChange(JSON.stringify(ns));
  };

  const del = (idx: number) => {
    if (slides.length === 1) return;
    const ns = slides.filter((_, i) => i !== idx);
    setSlides(ns);
    setSel(Math.min(sel, ns.length - 1));
    onChange(JSON.stringify(ns));
  };

  const themes = [
    { name: "Clean White", bg: "#ffffff", t: "#1e293b" },
    { name: "Midnight", bg: "#0f172a", t: "#f8fafc" },
    { name: "Corporate Blue", bg: "#1e3a8a", t: "#ffffff" },
    { name: "Emerald Forest", bg: "#064e3b", t: "#ecfdf5" },
    { name: "Royal Purple", bg: "#4c1d95", t: "#faf5ff" },
    { name: "Crimson Red", bg: "#881337", t: "#fff1f2" },
    { name: "Sunset Amber", bg: "#7c2d12", t: "#fffbeb" },
  ];

  // Keyboard shortcut listener
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey) {
      if (e.key.toLowerCase() === "m" || e.key.toLowerCase() === "n") {
        e.preventDefault();
        addSlide();
      }
    } else if (e.key === "Delete" && !eTitle && !eContent) {
      e.preventDefault();
      del(sel);
    } else if (e.key === "F5") {
      e.preventDefault();
      setIsPresenting(true);
    }
  };

  return (
    <div className="flex h-full bg-slate-200 select-none" onKeyDown={handleKeyDown} tabIndex={0}>
      {/* Left Thumbnail Drawer */}
      <div className="w-44 bg-slate-100 border-r border-slate-300 flex flex-col shrink-0">
        <div className="p-2 border-b border-slate-200 flex items-center justify-between">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
            Slides ({slides.length})
          </span>
          <button
            type="button"
            onClick={addSlide}
            title="New Slide (Ctrl+M)"
            className="h-6 px-2 rounded bg-orange-600 text-white text-[10px] font-black uppercase flex items-center gap-1 hover:bg-orange-700"
          >
            <Plus className="h-3 w-3" /> Add
          </button>
        </div>
        <div className="flex-1 p-2 space-y-2 overflow-y-auto">
          {slides.map((slide, idx) => (
            <div
              key={slide.id}
              onClick={() => setSel(idx)}
              className={`group relative aspect-video rounded-lg overflow-hidden cursor-pointer border-2 transition-all ${
                sel === idx ? "border-orange-500 shadow-lg ring-2 ring-orange-200" : "border-slate-300 hover:border-slate-400"
              }`}
              style={{ backgroundColor: slide.bgColor }}
            >
              <div className="absolute inset-0 flex flex-col items-center justify-center p-1.5 pointer-events-none">
                <p
                  className="text-[8px] font-black truncate w-full text-center"
                  style={{ color: slide.titleColor }}
                >
                  {slide.title}
                </p>
                <p className="text-[6px] text-slate-400 mt-0.5 truncate w-full text-center opacity-70">
                  {slide.content.substring(0, 35)}
                </p>
              </div>
              <div className="absolute top-1 left-1.5 text-[8px] font-black px-1 rounded bg-black/20 text-white">
                {idx + 1}
              </div>
              {slides.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    del(idx);
                  }}
                  title="Delete Slide"
                  className="absolute top-1 right-1 h-4 w-4 rounded bg-red-500 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"
                >
                  <X className="h-2.5 w-2.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main Slide Editor */}
      <div className="flex-1 flex flex-col">
        {/* Ribbon */}
        <div className="bg-white border-b border-slate-200 shrink-0">
          <div className="flex border-b border-slate-100 px-3 pt-1 gap-1">
            {(["Home", "Insert", "Design", "SlideShow"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-t border-b-2 transition-all ${
                  activeTab === tab
                    ? "border-orange-600 text-orange-600 bg-orange-50/50"
                    : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 px-3 py-1.5 min-h-[44px]">
            {activeTab === "Home" && (
              <>
                <button
                  type="button"
                  onClick={addSlide}
                  className="px-2.5 py-1 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded text-xs font-bold text-orange-800 flex items-center gap-1"
                >
                  <Plus className="h-3 w-3" /> New Slide
                </button>
                <button
                  type="button"
                  onClick={duplicateSlide}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-xs font-bold text-slate-700"
                >
                  Duplicate
                </button>
                <ToolSep />

                <button
                  type="button"
                  onClick={() => upd({ title: cur.title.toUpperCase() })}
                  className="px-2 py-1 bg-slate-50 border border-slate-200 rounded text-xs font-bold text-slate-700"
                >
                  Uppercase Title
                </button>
              </>
            )}

            {activeTab === "Insert" && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => upd({ content: `${cur.content}\n• New Bullet Point` })}
                  className="px-2.5 py-1 bg-orange-50 border border-orange-200 rounded text-xs font-bold text-orange-800 flex items-center gap-1"
                >
                  <List className="h-3.5 w-3.5" /> Add Bullet Point
                </button>
              </div>
            )}

            {activeTab === "Design" && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase text-slate-400">Themes:</span>
                {themes.map((th) => (
                  <button
                    key={th.name}
                    type="button"
                    onClick={() => upd({ bgColor: th.bg, titleColor: th.t })}
                    className={`h-7 px-2.5 rounded border text-xs font-bold transition-all flex items-center gap-1.5 ${
                      cur.bgColor === th.bg ? "ring-2 ring-orange-500 font-black" : "border-slate-200"
                    }`}
                    style={{ backgroundColor: th.bg, color: th.t }}
                  >
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: th.t }} />
                    {th.name}
                  </button>
                ))}
              </div>
            )}

            {activeTab === "SlideShow" && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsPresenting(true)}
                  className="px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow"
                >
                  <Play className="h-3.5 w-3.5 fill-white" /> Present from Slide 1 (F5)
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Viewport Canvas */}
        <div className="flex-1 overflow-auto bg-slate-300 flex items-center justify-center p-8">
          <div
            className="shadow-2xl rounded-xl overflow-hidden transition-all relative border border-slate-400/30"
            style={{ width: "720px", height: "405px", backgroundColor: cur.bgColor }}
          >
            {/* Slide Title */}
            <div className="absolute top-8 left-12 right-12">
              {eTitle ? (
                <input
                  autoFocus
                  className="w-full bg-transparent outline-none text-3xl font-black border-b-2 border-orange-500"
                  style={{ color: cur.titleColor }}
                  value={cur.title}
                  onChange={(e) => upd({ title: e.target.value })}
                  onBlur={() => setETitle(false)}
                />
              ) : (
                <div
                  onClick={() => setETitle(true)}
                  className="text-3xl font-black cursor-text hover:opacity-80 transition-opacity break-words"
                  style={{ color: cur.titleColor, minHeight: "3rem" }}
                >
                  {cur.title}
                </div>
              )}
            </div>

            {/* Slide Content */}
            <div className="absolute top-28 left-12 right-12 bottom-10">
              {eContent ? (
                <textarea
                  autoFocus
                  className="w-full h-full bg-transparent outline-none text-lg border-b border-orange-500 resize-none font-medium leading-relaxed"
                  style={{ color: cur.titleColor + "dd" }}
                  value={cur.content}
                  onChange={(e) => upd({ content: e.target.value })}
                  onBlur={() => setEContent(false)}
                />
              ) : (
                <div
                  onClick={() => setEContent(true)}
                  className="text-lg cursor-text hover:opacity-80 whitespace-pre-line leading-relaxed font-medium break-words"
                  style={{ color: cur.titleColor + "dd", minHeight: "5rem" }}
                >
                  {cur.content}
                </div>
              )}
            </div>

            {/* Slide Index Badge */}
            <div
              className="absolute bottom-3 right-4 text-xs font-black opacity-50"
              style={{ color: cur.titleColor }}
            >
              Slide {sel + 1} of {slides.length}
            </div>
          </div>
        </div>

        {/* Speaker Notes */}
        <div className="h-16 bg-white border-t border-slate-200 px-4 py-2 shrink-0 flex flex-col">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">
            Speaker Notes
          </p>
          <input
            className="w-full text-xs text-slate-700 outline-none bg-transparent placeholder:text-slate-400"
            placeholder="Type notes for this slide here..."
          />
        </div>
      </div>

      {/* Fullscreen Presenter Modal */}
      {isPresenting && (
        <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-center p-8 select-none">
          <button
            type="button"
            onClick={() => setIsPresenting(false)}
            className="absolute top-4 right-4 h-10 w-10 rounded-full bg-white/20 text-white flex items-center justify-center hover:bg-white/30"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="rounded-2xl shadow-2xl overflow-hidden relative flex flex-col p-12"
            style={{ width: "960px", height: "540px", backgroundColor: cur.bgColor }}
          >
            <h1 className="text-5xl font-black mb-8" style={{ color: cur.titleColor }}>
              {cur.title}
            </h1>
            <p
              className="text-2xl whitespace-pre-line leading-relaxed font-medium"
              style={{ color: cur.titleColor + "cc" }}
            >
              {cur.content}
            </p>
            <div className="mt-auto flex items-center justify-between pt-6 border-t border-black/10">
              <span className="text-sm font-bold opacity-60" style={{ color: cur.titleColor }}>
                Slide {sel + 1} / {slides.length}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={sel === 0}
                  onClick={() => setSel((s) => Math.max(0, s - 1))}
                  className="px-3 py-1 rounded bg-black/20 text-white font-bold text-xs disabled:opacity-20"
                >
                  Prev
                </button>
                <button
                  type="button"
                  disabled={sel === slides.length - 1}
                  onClick={() => setSel((s) => Math.min(slides.length - 1, s + 1))}
                  className="px-3 py-1 rounded bg-black/20 text-white font-bold text-xs disabled:opacity-20"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── FILE ATTACHMENT SUITE ─────────────────────────────────────────────────────
function FileAttachmentSuite({
  attachment,
  onAttach,
  onRemove,
}: {
  attachment: AttachedFile | null;
  onAttach: (file: AttachedFile) => void;
  onRemove: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isReading, setIsReading] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert("File size exceeds 10MB limit. Please choose a smaller file.");
      return;
    }

    setIsReading(true);
    const reader = new FileReader();
    reader.onload = () => {
      onAttach({
        name: file.name,
        dataUrl: reader.result as string,
        size: file.size,
        type: file.type,
        uploadedAt: new Date().toISOString(),
      });
      setIsReading(false);
    };
    reader.onerror = () => {
      alert("Failed to read file.");
      setIsReading(false);
    };
    reader.readAsDataURL(file);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 p-8 items-center justify-center">
      <input
        ref={fileInputRef}
        type="file"
        onChange={handleFileChange}
        className="hidden"
        accept=".pdf,.docx,.doc,.xlsx,.xls,.pptx,.txt,.csv,.jpg,.jpeg,.png,.zip"
      />

      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-lg w-full p-8 text-center space-y-6">
        <div className="h-16 w-16 mx-auto rounded-2xl bg-purple-50 border-2 border-purple-100 flex items-center justify-center text-purple-600">
          <Paperclip className="h-8 w-8" />
        </div>

        <div>
          <h2 className="text-lg font-black text-slate-800">Task File Attachment</h2>
          <p className="text-xs text-slate-400 mt-1 font-medium">
            Attach your practical work file (PDF, Word, Excel, Slide, Image, or Zip — max 10MB)
          </p>
        </div>

        {attachment ? (
          <div className="bg-purple-50/60 rounded-2xl border border-purple-200 p-4 text-left flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-10 w-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-black text-slate-800 truncate">{attachment.name}</p>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  {formatSize(attachment.size)} · Attached
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <a
                href={attachment.dataUrl}
                download={attachment.name}
                className="h-8 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 shadow-sm"
              >
                <Download className="h-3 w-3" /> Download
              </a>
              <button
                type="button"
                onClick={onRemove}
                className="h-8 w-8 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 flex items-center justify-center"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-slate-300 hover:border-purple-500 rounded-2xl p-8 cursor-pointer transition-all hover:bg-purple-50/20 group"
          >
            <Upload className="h-8 w-8 text-slate-400 group-hover:text-purple-600 mx-auto mb-2 transition-colors" />
            <p className="text-xs font-black text-slate-700 group-hover:text-purple-700 uppercase tracking-wider">
              {isReading ? "Loading file..." : "Click to select file to upload"}
            </p>
            <p className="text-[10px] text-slate-400 mt-1">Supports DOCX, XLSX, PPTX, PDF, CSV, PNG, JPG (10MB max)</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ── TASK PANEL ────────────────────────────────────────────────────────────────
function TaskPanel({
  questions,
  activeIndex,
  taskWorks,
  onSelect,
}: {
  questions: PracticalQuestion[];
  activeIndex: number;
  taskWorks: Record<string, TaskWorkItem>;
  onSelect: (idx: number) => void;
}) {
  const isQuestionAttachmentMandated = (q: PracticalQuestion) => {
    return Boolean(q.filePrompt && q.filePrompt.trim().length > 0);
  };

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

// ── MAIN EXPORT ───────────────────────────────────────────────────────────────
export function PracticalSuite({
  practicalQuestions,
  onWorkChange,
  workContent,
  activeQuestionIndex,
  onQuestionChange,
  isUrgent,
  allowFileUpload = false,
}: PracticalSuiteProps) {
  void allowFileUpload;
  // Current practical question
  const currentQuestion = practicalQuestions[activeQuestionIndex] ?? null;

  // Single source of truth per task:
  // Examiner activates file attachment for this specific task via filePrompt
  const isTaskAttachmentMode = Boolean(
    currentQuestion && Boolean(currentQuestion.filePrompt && currentQuestion.filePrompt.trim().length > 0)
  );

  // Practical Suite (Word, Spreadsheet, Presentation) vs File Attachment module
  const [activeModule, setActiveModule] = useState<AppModule>(isTaskAttachmentMode ? "attachment" : "word");
  const [isQuestionExpanded, setIsQuestionExpanded] = useState<boolean>(false);

  // When task or mode changes:
  // - If examiner turned on file attachment: deactivate practical suite, leave file attachment activated
  // - If file attachment not activated by examiner: activate practical suite, deactivate file attachment
  useEffect(() => {
    if (isTaskAttachmentMode) {
      setActiveModule("attachment");
    } else {
      setActiveModule((prev) => (prev === "attachment" ? "word" : prev));
    }
  }, [activeQuestionIndex, isTaskAttachmentMode]);

  // Parse all tasks into multi-tool items
  const taskWorks = useMemo(() => {
    const map: Record<string, TaskWorkItem> = {};
    for (const q of practicalQuestions) {
      map[q.id] = parseTaskWork(workContent[q.id] ?? "");
    }
    return map;
  }, [practicalQuestions, workContent]);

  const currentTaskWork = currentQuestion ? taskWorks[currentQuestion.id] ?? {} : {};

  // Handlers for updating each tool's content without overwriting other tools
  const handleToolWorkChange = useCallback(
    (tool: "word" | "spreadsheet" | "presentation", val: string) => {
      if (!currentQuestion) return;
      const updated: TaskWorkItem = {
        ...taskWorks[currentQuestion.id],
        [tool]: val,
      };
      const serialized = serializeTaskWork(updated);
      onWorkChange(currentQuestion.id, serialized, updated.fileAttachment);
    },
    [currentQuestion, taskWorks, onWorkChange]
  );

  const handleFileAttach = useCallback(
    (file: AttachedFile) => {
      if (!currentQuestion) return;
      const updated: TaskWorkItem = {
        ...taskWorks[currentQuestion.id],
        fileAttachment: file,
      };
      const serialized = serializeTaskWork(updated);
      onWorkChange(currentQuestion.id, serialized, file);
    },
    [currentQuestion, taskWorks, onWorkChange]
  );

  const handleFileRemove = useCallback(() => {
    if (!currentQuestion) return;
    const updated: TaskWorkItem = {
      ...taskWorks[currentQuestion.id],
      fileAttachment: null,
    };
    const serialized = serializeTaskWork(updated);
    onWorkChange(currentQuestion.id, serialized, null);
  }, [currentQuestion, taskWorks, onWorkChange]);

  const hasWord = Boolean(currentTaskWork.word && currentTaskWork.word.replace(/<[^>]*>/g, "").trim().length > 0);
  const hasSpreadsheet = Boolean(currentTaskWork.spreadsheet && currentTaskWork.spreadsheet !== "{}");
  const hasPresentation = Boolean(currentTaskWork.presentation && currentTaskWork.presentation !== "[]");
  const hasAttachment = Boolean(currentTaskWork.fileAttachment);

  // Per task determination:
  // - Examiner activated file attachment: only Attachment tab is active (Practical suite deactivated)
  // - Examiner did not activate file attachment: Practical suite (Word, Spreadsheet, Presentation) active, Attachment tab deactivated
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

  return (
    <div className="flex flex-col h-full bg-slate-100 select-none overflow-hidden">
      {/* Top Suite Bar */}
      <div className="h-12 bg-slate-900 flex items-center gap-3 px-4 shrink-0 shadow-sm z-20">
        <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl">
          {modules.map((m) => {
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
            <span className="text-[10px] font-black uppercase tracking-wider">File Attachment Task</span>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 bg-blue-950/70 border border-blue-700/60 rounded-xl text-blue-200">
            <FlaskConical className="h-3 w-3 text-blue-400 shrink-0" />
            <span className="text-[10px] font-black uppercase tracking-wider">Practical Suite</span>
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

        {isUrgent && (
          <div className="ml-auto animate-pulse flex items-center gap-2 px-3 py-1 bg-red-900/60 rounded-xl border border-red-700">
            <div className="h-2 w-2 bg-red-400 rounded-full" />
            <span className="text-[10px] font-black text-red-200 uppercase tracking-widest">Time Critical</span>
          </div>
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
          {/* Task Instructions Banner - Compact with Dropdown Toggle */}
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

                {/* Drop Down / Collapse Toggle Button */}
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

              {/* Compact 1-line preview when collapsed */}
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
              {/* Header inside dropped down view */}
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
                  title="Collapse full question view"
                >
                  <span>Drop Up (Collapse)</span>
                  <ChevronUp className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Rich Question Content */}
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

                {/* Bottom Done Reading Button */}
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

          {/* Editor Workspace - Keyed by question ID and tool to guarantee clean isolation */}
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
                  <>
                    {activeModule === "word" && (
                      <WordProcessor
                        key={`${currentQuestion.id}-word`}
                        content={currentTaskWork.word || ""}
                        onChange={(v) => handleToolWorkChange("word", v)}
                      />
                    )}
                    {activeModule === "spreadsheet" && (
                      <SpreadsheetApp
                        key={`${currentQuestion.id}-spreadsheet`}
                        content={currentTaskWork.spreadsheet || ""}
                        onChange={(v) => handleToolWorkChange("spreadsheet", v)}
                      />
                    )}
                    {activeModule === "presentation" && (
                      <PresentationApp
                        key={`${currentQuestion.id}-presentation`}
                        content={currentTaskWork.presentation || ""}
                        onChange={(v) => handleToolWorkChange("presentation", v)}
                      />
                    )}
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
