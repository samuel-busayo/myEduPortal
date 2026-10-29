import { useEffect, useCallback, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-color";
import Highlight from "@tiptap/extension-highlight";
import FontFamily from "@tiptap/extension-font-family";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import CharacterCount from "@tiptap/extension-character-count";
import Typography from "@tiptap/extension-typography";
import {
  Bold, Italic, Underline as UnderlineIcon, Strikethrough,
  Superscript as SuperscriptIcon, Subscript as SubscriptIcon,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Indent, Outdent,
  Type, PaintBucket, Undo2, Redo2,
  ZoomIn, ZoomOut, Link2, Image as ImageIcon,
  Pilcrow, Minus, Code2, Quote,
} from "lucide-react";
import {
  ToolBtn, ToolSep, FontSizeCtrl, ColorPicker,
  TEXT_COLORS, HIGHLIGHT_COLORS, FONTS,
} from "./toolbar/ToolbarComponents";
import { FontSize } from "./editor/FontSizeExtension";
import { sanitizeWordHtml } from "./utils/sanitize";

// ── Styles injected once ──────────────────────────────────────────────────────
const EDITOR_STYLES = `
.tiptap-word-editor .ProseMirror {
  outline: none;
  min-height: 100%;
  line-height: 1.65;
  color: #1e293b;
  font-size: 12pt;
  font-family: 'Calibri', 'Arial', sans-serif;
  overflow-wrap: anywhere;
  white-space: pre-wrap;
}
.tiptap-word-editor .ProseMirror p { margin: 0 0 0.6em; }
.tiptap-word-editor .ProseMirror h1 { font-size: 2em; font-weight: 900; margin-bottom: 0.4em; }
.tiptap-word-editor .ProseMirror h2 { font-size: 1.5em; font-weight: 800; margin-bottom: 0.35em; }
.tiptap-word-editor .ProseMirror h3 { font-size: 1.2em; font-weight: 700; margin-bottom: 0.3em; }
.tiptap-word-editor .ProseMirror ul, .tiptap-word-editor .ProseMirror ol { padding-left: 1.5em; margin: 0.4em 0; }
.tiptap-word-editor .ProseMirror li { margin-bottom: 0.25em; }
.tiptap-word-editor .ProseMirror blockquote { border-left: 4px solid #94a3b8; padding-left: 1em; color: #475569; margin: 0.5em 0; }
.tiptap-word-editor .ProseMirror code { background: #f1f5f9; padding: 0.1em 0.35em; border-radius: 3px; font-size: 0.9em; font-family: 'Courier New', monospace; }
.tiptap-word-editor .ProseMirror pre { background: #0f172a; color: #e2e8f0; padding: 1em; border-radius: 8px; font-family: 'Courier New', monospace; overflow-x: auto; margin: 0.5em 0; }
.tiptap-word-editor .ProseMirror hr { border: none; border-top: 2px solid #e2e8f0; margin: 1em 0; }
.tiptap-word-editor .ProseMirror table { width: 100%; border-collapse: collapse; margin: 0.5em 0; }
.tiptap-word-editor .ProseMirror td, .tiptap-word-editor .ProseMirror th { border: 1px solid #cbd5e1; padding: 0.4em 0.6em; min-width: 2.5em; position: relative; }
.tiptap-word-editor .ProseMirror th { background: #f8fafc; font-weight: 700; }
.tiptap-word-editor .ProseMirror .selectedCell { background: #dbeafe !important; }
.tiptap-word-editor .ProseMirror img { max-width: 100%; height: auto; border-radius: 4px; }
.tiptap-word-editor .ProseMirror a { color: #2563eb; text-decoration: underline; }
.tiptap-word-editor .ProseMirror p.is-editor-empty:first-child::before {
  color: #94a3b8; content: attr(data-placeholder); float: left; pointer-events: none; height: 0;
}
/* Heading dropdown menu selectors */
.tiptap-word-editor .ProseMirror:focus-visible { outline: none; }
`;

// ── WordProcessor ─────────────────────────────────────────────────────────────

interface WordProcessorProps {
  content: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
}

const FONT_SIZES = ["8", "9", "10", "11", "12", "14", "16", "18", "20", "24", "28", "32", "36", "48", "72"];

// Heading name map
const HEADING_LABELS: Record<string, string> = {
  paragraph: "Normal Text",
  h1: "Heading 1",
  h2: "Heading 2",
  h3: "Heading 3",
  h4: "Heading 4",
};

export function WordProcessor({ content, onChange, readOnly = false }: WordProcessorProps) {
  const [activeTab, setActiveTab] = useState<"Home" | "Insert" | "Layout" | "Review" | "View">("Home");
  const [zoom, setZoom] = useState(100);
  const [pageMargin, setPageMargin] = useState<"normal" | "narrow" | "wide">("normal");
  const [pageBg, setPageBg] = useState("#ffffff");
  const [fontSize, setFontSize] = useState("12");
  const [fontFamily, setFontFamily] = useState("Calibri");

  // ── Inject styles once ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!document.getElementById("tiptap-word-styles")) {
      const el = document.createElement("style");
      el.id = "tiptap-word-styles";
      el.textContent = EDITOR_STYLES;
      document.head.appendChild(el);
    }
  }, []);

  // ── TipTap editor instance ─────────────────────────────────────────────────
  const editor = useEditor({
    extensions: [
      StarterKit.configure({}),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Underline,
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      FontFamily.configure({ types: ["textStyle"] }),
      FontSize,
      Typography,
      Subscript,
      Superscript,
      CharacterCount,
      Placeholder.configure({ placeholder: "Start typing your document here…" }),
      Image.configure({ allowBase64: true }),
      Link.configure({ openOnClick: false, HTMLAttributes: { rel: "noopener noreferrer" } }),
      Table.configure({ resizable: true }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    content: content || "<p></p>",
    editable: !readOnly,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      const sanitised = sanitizeWordHtml(html);
      onChange(sanitised);
    },
  }, []);

  // Sync readOnly prop
  useEffect(() => { editor?.setEditable(!readOnly); }, [editor, readOnly]);

  // Sync external content (e.g. task switch)
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    const incoming = content || "<p></p>";
    if (current !== incoming) {
      editor.commands.setContent(incoming);
    }
  }, [content, editor]);

  // ── Font size change ────────────────────────────────────────────────────────
  const applyFontSize = useCallback((size: string) => {
    setFontSize(size);
    editor?.chain().focus().setFontSize(`${size}pt`).run();
  }, [editor]);

  // ── Font family change ──────────────────────────────────────────────────────
  const applyFontFamily = useCallback((family: string) => {
    setFontFamily(family);
    editor?.chain().focus().setFontFamily(family).run();
  }, [editor]);

  // ── Insert table ────────────────────────────────────────────────────────────
  const insertTable = useCallback((rows: number, cols: number) => {
    editor?.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run();
  }, [editor]);

  // ── Insert link ─────────────────────────────────────────────────────────────
  const insertLink = useCallback(() => {
    const url = prompt("Enter URL:", "https://");
    if (url) editor?.chain().focus().toggleLink({ href: url }).run();
  }, [editor]);

  // ── Insert image from URL ───────────────────────────────────────────────────
  const insertImage = useCallback(() => {
    const url = prompt("Image URL:");
    if (url) editor?.chain().focus().setImage({ src: url }).run();
  }, [editor]);

  // ── Heading selector ────────────────────────────────────────────────────────
  const getActiveHeading = (): string => {
    if (!editor) return "paragraph";
    if (editor.isActive("heading", { level: 1 })) return "h1";
    if (editor.isActive("heading", { level: 2 })) return "h2";
    if (editor.isActive("heading", { level: 3 })) return "h3";
    if (editor.isActive("heading", { level: 4 })) return "h4";
    return "paragraph";
  };

  const applyHeading = (val: string) => {
    if (!editor) return;
    if (val === "paragraph") editor.chain().focus().setParagraph().run();
    else {
      const level = parseInt(val.replace("h", "")) as 1 | 2 | 3 | 4;
      editor.chain().focus().toggleHeading({ level }).run();
    }
  };

  // ── Stats ──────────────────────────────────────────────────────────────────
  const wordCount = editor?.storage.characterCount.words() ?? 0;
  const charCount = editor?.storage.characterCount.characters() ?? 0;

  const marginPx = pageMargin === "narrow" ? 36 : pageMargin === "wide" ? 108 : 72;
  const pageWidthPx = (210 / 25.4) * 96 * (zoom / 100);

  if (!editor) return <div className="flex-1 bg-slate-100 animate-pulse" />;

  return (
    <div className="flex flex-col h-full bg-slate-100 overflow-hidden">

      {/* ── Ribbon ── */}
      <div className="bg-white border-b border-slate-200 shrink-0 select-none">

        {/* Tab row */}
        <div className="flex border-b border-slate-100 px-3 pt-1 gap-1">
          {(["Home", "Insert", "Layout", "Review", "View"] as const).map(tab => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-t border-b-2 transition-all ${
                activeTab === tab
                  ? "border-blue-600 text-blue-700 bg-blue-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
              }`}>
              {tab}
            </button>
          ))}
        </div>

        {/* Tool rows */}
        <div className="flex flex-wrap items-center gap-1 px-3 py-1.5 min-h-[44px]">

          {/* ── HOME ── */}
          {activeTab === "Home" && (<>
            <ToolBtn icon={Undo2} label="Undo (Ctrl+Z)" onClick={() => editor.chain().focus().undo().run()} disabled={!editor.can().undo()} />
            <ToolBtn icon={Redo2} label="Redo (Ctrl+Y)" onClick={() => editor.chain().focus().redo().run()} disabled={!editor.can().redo()} />
            <ToolSep />

            {/* Heading style */}
            <select value={getActiveHeading()} onChange={e => applyHeading(e.target.value)}
              className="h-7 border border-slate-200 rounded text-[11px] px-1.5 bg-white text-slate-700 outline-none focus:border-blue-500 cursor-pointer font-medium"
              disabled={readOnly}>
              {Object.entries(HEADING_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>

            {/* Font family */}
            <select value={fontFamily} onChange={e => applyFontFamily(e.target.value)}
              className="h-7 border border-slate-200 rounded text-[11px] px-1.5 bg-white text-slate-700 outline-none focus:border-blue-500 cursor-pointer font-medium"
              disabled={readOnly}>
              {FONTS.map(f => <option key={f} value={f}>{f}</option>)}
            </select>

            {/* Font size */}
            <FontSizeCtrl value={parseInt(fontSize)} onChange={s => applyFontSize(String(s))} />
            <select value={fontSize} onChange={e => applyFontSize(e.target.value)}
              className="h-7 w-14 border border-slate-200 rounded text-[11px] px-1 bg-white text-slate-700 outline-none focus:border-blue-500 cursor-pointer"
              disabled={readOnly}>
              {FONT_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
            <ToolSep />

            <ToolBtn icon={Bold} label="Bold (Ctrl+B)" onClick={() => editor.chain().focus().toggleBold().run()} active={editor.isActive("bold")} disabled={readOnly} />
            <ToolBtn icon={Italic} label="Italic (Ctrl+I)" onClick={() => editor.chain().focus().toggleItalic().run()} active={editor.isActive("italic")} disabled={readOnly} />
            <ToolBtn icon={UnderlineIcon} label="Underline (Ctrl+U)" onClick={() => editor.chain().focus().toggleUnderline().run()} active={editor.isActive("underline")} disabled={readOnly} />
            <ToolBtn icon={Strikethrough} label="Strikethrough" onClick={() => editor.chain().focus().toggleStrike().run()} active={editor.isActive("strike")} disabled={readOnly} />
            <ToolBtn icon={SuperscriptIcon} label="Superscript" onClick={() => editor.chain().focus().toggleSuperscript().run()} active={editor.isActive("superscript")} disabled={readOnly} />
            <ToolBtn icon={SubscriptIcon} label="Subscript" onClick={() => editor.chain().focus().toggleSubscript().run()} active={editor.isActive("subscript")} disabled={readOnly} />
            <ToolBtn icon={Code2} label="Inline Code" onClick={() => editor.chain().focus().toggleCode().run()} active={editor.isActive("code")} disabled={readOnly} />
            <ToolSep />

            <ToolBtn icon={AlignLeft} label="Align Left" onClick={() => editor.chain().focus().setTextAlign("left").run()} active={editor.isActive({ textAlign: "left" })} disabled={readOnly} />
            <ToolBtn icon={AlignCenter} label="Align Center" onClick={() => editor.chain().focus().setTextAlign("center").run()} active={editor.isActive({ textAlign: "center" })} disabled={readOnly} />
            <ToolBtn icon={AlignRight} label="Align Right" onClick={() => editor.chain().focus().setTextAlign("right").run()} active={editor.isActive({ textAlign: "right" })} disabled={readOnly} />
            <ToolBtn icon={AlignJustify} label="Justify" onClick={() => editor.chain().focus().setTextAlign("justify").run()} active={editor.isActive({ textAlign: "justify" })} disabled={readOnly} />
            <ToolSep />

            <ToolBtn icon={List} label="Bullet List" onClick={() => editor.chain().focus().toggleBulletList().run()} active={editor.isActive("bulletList")} disabled={readOnly} />
            <ToolBtn icon={ListOrdered} label="Numbered List" onClick={() => editor.chain().focus().toggleOrderedList().run()} active={editor.isActive("orderedList")} disabled={readOnly} />
            <ToolBtn icon={Outdent} label="Decrease Indent" onClick={() => editor.chain().focus().liftListItem("listItem").run()} disabled={readOnly} />
            <ToolBtn icon={Indent} label="Increase Indent" onClick={() => editor.chain().focus().sinkListItem("listItem").run()} disabled={readOnly} />
            <ToolBtn icon={Quote} label="Blockquote" onClick={() => editor.chain().focus().toggleBlockquote().run()} active={editor.isActive("blockquote")} disabled={readOnly} />
            <ToolSep />

            <ColorPicker colors={TEXT_COLORS} onSelect={c => editor.chain().focus().setColor(c).run()}
              icon={() => (
                <div className="flex flex-col items-center -gap-0.5">
                  <Type className="h-3.5 w-3.5" />
                  <div className="h-0.5 w-4 rounded-full mt-0" style={{ backgroundColor: editor.getAttributes("textStyle").color || "#000" }} />
                </div>
              )}
              label="Text Color" />
            <ColorPicker colors={HIGHLIGHT_COLORS} onSelect={c => editor.chain().focus().toggleHighlight({ color: c }).run()}
              icon={PaintBucket} label="Highlight" heading="Highlight Color" columns={4} />
          </>)}

          {/* ── INSERT ── */}
          {activeTab === "Insert" && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Tables:</span>
              {[{ r: 2, c: 2 }, { r: 3, c: 3 }, { r: 4, c: 4 }, { r: 5, c: 5 }].map(({ r, c }) => (
                <button key={`${r}x${c}`} type="button" onClick={() => insertTable(r, c)} disabled={readOnly}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700">
                  {r}×{c} Table
                </button>
              ))}

              <ToolSep />
              <span className="text-[10px] font-black uppercase text-slate-400">Elements:</span>
              <ToolBtn icon={Minus} label="Horizontal Rule" small onClick={() => editor.chain().focus().setHorizontalRule().run()} disabled={readOnly} />
              <ToolBtn icon={Link2} label="Insert Link" small onClick={insertLink} disabled={readOnly} />
              <ToolBtn icon={ImageIcon} label="Insert Image (URL)" small onClick={insertImage} disabled={readOnly} />
              <ToolBtn icon={Pilcrow} label="Code Block" small onClick={() => editor.chain().focus().toggleCodeBlock().run()} active={editor.isActive("codeBlock")} disabled={readOnly} />

              <ToolSep />
              <span className="text-[10px] font-black uppercase text-slate-400">Symbols:</span>
              {["π", "θ", "√", "∑", "±", "≠", "≤", "≥", "÷", "×", "°", "℃", "²", "³"].map(s => (
                <button key={s} type="button" onClick={() => editor.chain().focus().insertContent(s).run()} disabled={readOnly}
                  className="h-6 w-6 rounded border border-slate-200 hover:bg-blue-50 text-xs font-bold text-slate-700 flex items-center justify-center">
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* ── LAYOUT ── */}
          {activeTab === "Layout" && (
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Margins:</span>
              {(["normal", "narrow", "wide"] as const).map(m => (
                <button key={m} type="button" onClick={() => setPageMargin(m)}
                  className={`px-3 py-1 rounded text-xs font-bold uppercase transition-all ${
                    pageMargin === m ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}>
                  {m}
                </button>
              ))}
              <ToolSep />
              <span className="text-[10px] font-black uppercase text-slate-400">Page Color:</span>
              {[{ label: "White", bg: "#ffffff" }, { label: "Cream", bg: "#fdfbf7" }, { label: "Soft Gray", bg: "#f8fafc" }].map(c => (
                <button key={c.label} type="button" onClick={() => setPageBg(c.bg)}
                  className={`px-2.5 py-1 rounded text-xs font-bold border transition-all ${
                    pageBg === c.bg ? "border-blue-600 ring-2 ring-blue-200" : "border-slate-200 text-slate-700"
                  }`}>
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {/* ── REVIEW ── */}
          {activeTab === "Review" && (
            <div className="flex items-center gap-3 flex-wrap text-xs font-bold text-slate-700">
              <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 border border-slate-200 rounded">
                <span className="text-slate-400 uppercase text-[10px]">Words:</span>
                <span className="text-blue-600 font-black text-sm">{wordCount}</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 border border-slate-200 rounded">
                <span className="text-slate-400 uppercase text-[10px]">Characters:</span>
                <span className="text-slate-800">{charCount}</span>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 bg-slate-50 border border-slate-200 rounded">
                <span className="text-slate-400 uppercase text-[10px]">Paragraphs:</span>
                <span className="text-slate-800">{editor.getJSON().content?.length ?? 0}</span>
              </div>
              <ToolSep />
              <button type="button" onClick={() => editor.chain().focus().selectAll().run()}
                className="px-3 py-1 bg-slate-100 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700">
                Select All (Ctrl+A)
              </button>
              <button type="button" onClick={() => editor.commands.clearContent(true)}
                disabled={readOnly}
                className="px-3 py-1 bg-red-50 hover:bg-red-100 border border-red-200 rounded text-xs font-bold text-red-700">
                Clear Document
              </button>
            </div>
          )}

          {/* ── VIEW ── */}
          {activeTab === "View" && (
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Zoom:</span>
              {[75, 100, 125, 150].map(z => (
                <button key={z} type="button" onClick={() => setZoom(z)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                    zoom === z ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}>
                  {z}%
                </button>
              ))}
            </div>
          )}

          {/* Zoom pinned right */}
          <div className="flex items-center gap-1 ml-auto shrink-0">
            <ToolBtn icon={ZoomOut} label="Zoom Out" small onClick={() => setZoom(z => Math.max(50, z - 10))} />
            <span className="text-[10px] font-bold text-slate-400 w-10 text-center">{zoom}%</span>
            <ToolBtn icon={ZoomIn} label="Zoom In" small onClick={() => setZoom(z => Math.min(200, z + 10))} />
          </div>
        </div>

        {/* Table context toolbar — appears when cursor is inside a table */}
        {editor.isActive("table") && !readOnly && (
          <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 border-t border-blue-200 text-xs">
            <span className="font-black text-blue-900 uppercase text-[10px] tracking-widest">Table:</span>
            <button type="button" onClick={() => editor.chain().focus().addColumnBefore().run()} className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-800 hover:bg-blue-100">+ Col Before</button>
            <button type="button" onClick={() => editor.chain().focus().addColumnAfter().run()} className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-800 hover:bg-blue-100">+ Col After</button>
            <button type="button" onClick={() => editor.chain().focus().addRowBefore().run()} className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-800 hover:bg-blue-100">+ Row Before</button>
            <button type="button" onClick={() => editor.chain().focus().addRowAfter().run()} className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-800 hover:bg-blue-100">+ Row After</button>
            <button type="button" onClick={() => editor.chain().focus().deleteColumn().run()} className="px-2 py-0.5 bg-red-50 border border-red-200 rounded font-bold text-red-700 hover:bg-red-100">✕ Col</button>
            <button type="button" onClick={() => editor.chain().focus().deleteRow().run()} className="px-2 py-0.5 bg-red-50 border border-red-200 rounded font-bold text-red-700 hover:bg-red-100">✕ Row</button>
            <button type="button" onClick={() => editor.chain().focus().deleteTable().run()} className="px-2 py-0.5 bg-red-50 border border-red-200 rounded font-bold text-red-700 hover:bg-red-100">✕ Table</button>
            <button type="button" onClick={() => editor.chain().focus().mergeCells().run()} className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-800 hover:bg-blue-100">Merge</button>
            <button type="button" onClick={() => editor.chain().focus().splitCell().run()} className="px-2 py-0.5 bg-white border border-blue-200 rounded font-bold text-blue-800 hover:bg-blue-100">Split</button>
          </div>
        )}
      </div>

      {/* ── Page Viewport ── */}
      <div className="flex-1 overflow-auto p-6 flex justify-center bg-slate-300/80">
        <div
          className="shadow-2xl rounded-sm transition-all tiptap-word-editor"
          style={{
            width: `${pageWidthPx}px`,
            minHeight: `${(297 / 25.4) * 96 * (zoom / 100)}px`,
            padding: `${marginPx * (zoom / 100)}px`,
            backgroundColor: pageBg,
            fontSize: `${zoom}%`,
          }}
        >
          <EditorContent
            editor={editor}
            className="h-full"
          />
        </div>
      </div>

      {/* ── Status Bar ── */}
      <div className="h-6 bg-blue-700 flex items-center px-4 gap-4 shrink-0 text-white select-none">
        <span className="text-[10px] font-bold text-white/90">Words: {wordCount}</span>
        <span className="text-[10px] text-white/40">|</span>
        <span className="text-[10px] font-bold text-white/90">Characters: {charCount}</span>
        <span className="text-[10px] text-white/40">|</span>
        <span className="text-[10px] font-bold text-white/80">{fontFamily} • {fontSize}pt</span>
        {editor.isActive("table") && (
          <><span className="text-[10px] text-white/40">|</span>
          <span className="text-[10px] font-bold text-blue-200">Inside Table</span></>
        )}
        <span className="text-[10px] text-white/40 ml-auto">TipTap ProseMirror Engine</span>
      </div>
    </div>
  );
}
