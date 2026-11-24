import { useState, useEffect, useCallback, useRef } from "react";
import {
  Plus, X, Play, ChevronLeft, ChevronRight, Image as ImageIcon,
  Columns2, LayoutTemplate, Minus, MoveUp, MoveDown, Type,
  AlignLeft, AlignCenter, AlignRight, Wand2,
} from "lucide-react";
import { ToolSep } from "./toolbar/ToolbarComponents";
import { migratePresentation, serializePresentation } from "./utils/migrate";
import type { SlideDocument, Slide, SlideElement } from "./types/presentation";

// ── Types ────────────────────────────────────────────────────────────────────

type Layout = "titleContent" | "twoColumn" | "blank" | "titleOnly" | "imageText" | "sectionHeader";
type Transition = "none" | "fade" | "slide" | "zoom";

const LAYOUT_LABELS: Record<Layout, string> = {
  titleContent: "Title + Content",
  twoColumn: "Two Column",
  blank: "Blank",
  titleOnly: "Title Only",
  imageText: "Image + Text",
  sectionHeader: "Section Header",
};

const TRANSITIONS: Transition[] = ["none", "fade", "slide", "zoom"];

// ── Gradient Themes ───────────────────────────────────────────────────────────
const GRADIENT_THEMES = [
  { name: "White", bg: "#ffffff", fg: "#1e293b", accent: "#3b82f6" },
  { name: "Slate Night", bg: "#0f172a", fg: "#f1f5f9", accent: "#38bdf8" },
  { name: "Emerald", bg: "#064e3b", fg: "#ecfdf5", accent: "#34d399" },
  { name: "Crimson", bg: "#7f1d1d", fg: "#fef2f2", accent: "#f87171" },
  { name: "Royal", bg: "#1e1b4b", fg: "#e0e7ff", accent: "#818cf8" },
  { name: "Sunset", bg: "#431407", fg: "#fff7ed", accent: "#fb923c" },
  { name: "Sky", bg: "#0c4a6e", fg: "#f0f9ff", accent: "#38bdf8" },
  { name: "Cream", bg: "#fdfbf7", fg: "#292524", accent: "#d97706" },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeTitleEl(content = "New Slide", color = "#1e293b"): SlideElement {
  return {
    id: `el-t-${Date.now()}`,
    type: "text",
    x: 48, y: 32, width: 624, height: 56, zIndex: 2,
    content,
    style: { fontSize: 32, bold: true, color },
  };
}

function makeBodyEl(content = "• Click to edit content\n• Add your points here", color = "#475569"): SlideElement {
  return {
    id: `el-b-${Date.now() + 1}`,
    type: "text",
    x: 48, y: 112, width: 624, height: 216, zIndex: 1,
    content,
    style: { fontSize: 18, color },
  };
}

function makeColEl(content: string, x: number, color = "#475569"): SlideElement {
  return {
    id: `el-c-${Date.now() + Math.random()}`,
    type: "text",
    x, y: 112, width: 290, height: 216, zIndex: 1,
    content,
    style: { fontSize: 16, color },
  };
}

function makeImageEl(src: string): SlideElement {
  return {
    id: `el-img-${Date.now()}`,
    type: "image",
    x: 48, y: 112, width: 290, height: 210, zIndex: 1,
    content: src,
    style: {},
  };
}

function buildSlide(layout: Layout, theme: typeof GRADIENT_THEMES[0]): Slide {
  const elements: SlideElement[] = [];
  if (layout === "blank") {
    // empty
  } else if (layout === "sectionHeader") {
    elements.push({ ...makeTitleEl("Section Title", theme.fg), x: 0, y: 130, width: 720, height: 80, style: { fontSize: 42, bold: true, color: theme.fg, align: "center" } });
    elements.push({ ...makeBodyEl("Subtitle or section description", theme.accent), x: 0, y: 230, width: 720, height: 40, style: { fontSize: 18, color: theme.accent, align: "center" } });
  } else if (layout === "titleOnly") {
    elements.push(makeTitleEl("Slide Title", theme.fg));
  } else if (layout === "twoColumn") {
    elements.push(makeTitleEl("Two Column Layout", theme.fg));
    elements.push(makeColEl("• Left point A\n• Left point B\n• Left point C", 48, theme.fg + "cc"));
    elements.push(makeColEl("• Right point A\n• Right point B\n• Right point C", 382, theme.fg + "cc"));
  } else if (layout === "imageText") {
    elements.push(makeTitleEl("Image + Text Layout", theme.fg));
    elements.push(makeImageEl(""));
    elements.push({ ...makeColEl("Describe the image here.\n\nAdd details, analysis, or bullet points.", 382, theme.fg + "cc"), style: { fontSize: 16, color: theme.fg + "cc" } });
  } else {
    elements.push(makeTitleEl("New Slide", theme.fg));
    elements.push(makeBodyEl("• Click to edit content", theme.fg + "cc"));
  }
  return {
    id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    layout,
    elements,
    notes: "",
    transition: "none" as Transition,
  };
}

// ── Main Component ────────────────────────────────────────────────────────────

interface PresentationAppProps {
  content: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
}

export function PresentationApp({ content, onChange, readOnly = false }: PresentationAppProps) {
  const [doc, setDoc] = useState<SlideDocument>(() => migratePresentation(content));
  const [sel, setSel] = useState(0);
  const [activeTab, setActiveTab] = useState<"Home" | "Insert" | "Design" | "Transitions" | "SlideShow">("Home");
  const [isPresenting, setIsPresenting] = useState(false);
  const [presIdx, setPresIdx] = useState(0);
  const [editingEl, setEditingEl] = useState<string | null>(null);
  const [showLayoutPicker, setShowLayoutPicker] = useState(false);
  const [activeThemeIdx, setActiveThemeIdx] = useState(0);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const activeTheme = GRADIENT_THEMES[activeThemeIdx];
  const cur = doc.slides[sel] ?? doc.slides[0];

  useEffect(() => {
    const parsed = migratePresentation(content);
    setDoc(parsed);
    setSel(prev => Math.min(prev, Math.max(0, parsed.slides.length - 1)));
  }, [content]);

  // ── Commit ─────────────────────────────────────────────────────────────────
  const commit = useCallback((newDoc: SlideDocument) => {
    setDoc(newDoc);
    onChange(serializePresentation(newDoc));
  }, [onChange]);

  const updateCurSlide = useCallback((patch: Partial<Slide>) => {
    if (readOnly) return;
    commit({ ...doc, slides: doc.slides.map((s, i) => i === sel ? { ...s, ...patch } : s) });
  }, [doc, sel, readOnly, commit]);

  const updateElement = useCallback((elId: string, patch: Partial<SlideElement>) => {
    if (readOnly) return;
    const newEls = cur.elements.map(e => e.id === elId ? { ...e, ...patch } : e);
    updateCurSlide({ elements: newEls });
  }, [cur, readOnly, updateCurSlide]);

  // ── Slide mutations ─────────────────────────────────────────────────────────
  const addSlide = (layout: Layout = "titleContent") => {
    if (readOnly) return;
    const slide = buildSlide(layout, activeTheme);
    const newSlides = [...doc.slides, slide];
    const newIdx = newSlides.length - 1;
    commit({ ...doc, slides: newSlides });
    setSel(newIdx);
    setShowLayoutPicker(false);
  };

  const duplicateSlide = () => {
    if (readOnly) return;
    const dup: Slide = {
      ...cur,
      id: `s-${Date.now()}`,
      elements: cur.elements.map(e => ({ ...e, id: `el-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` })),
    };
    const newSlides = [...doc.slides.slice(0, sel + 1), dup, ...doc.slides.slice(sel + 1)];
    commit({ ...doc, slides: newSlides });
    setSel(sel + 1);
  };

  const deleteSlide = (idx: number) => {
    if (readOnly || doc.slides.length <= 1) return;
    const newSlides = doc.slides.filter((_, i) => i !== idx);
    commit({ ...doc, slides: newSlides });
    setSel(Math.min(sel, newSlides.length - 1));
  };

  const moveSlide = (from: number, to: number) => {
    if (readOnly || to < 0 || to >= doc.slides.length) return;
    const newSlides = [...doc.slides];
    const [moved] = newSlides.splice(from, 1);
    newSlides.splice(to, 0, moved);
    commit({ ...doc, slides: newSlides });
    setSel(to);
  };

  // ── Image upload (auto-downscales large images to prevent multi-MB slide bloat) ──
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const rawSrc = ev.target?.result as string;
      if (!rawSrc) return;
      if (file.size <= 300 * 1024 || !file.type.startsWith("image/")) {
        updateCurSlide({ elements: [...cur.elements, makeImageEl(rawSrc)] });
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1280;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL("image/jpeg", 0.82);
            updateCurSlide({ elements: [...cur.elements, makeImageEl(compressed)] });
            return;
          }
        } catch {
          // Fallback to original on canvas error
        }
        updateCurSlide({ elements: [...cur.elements, makeImageEl(rawSrc)] });
      };
      img.onerror = () => {
        updateCurSlide({ elements: [...cur.elements, makeImageEl(rawSrc)] });
      };
      img.src = rawSrc;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const insertImageUrl = () => {
    const url = prompt("Image URL:");
    if (url?.trim()) updateCurSlide({ elements: [...cur.elements, makeImageEl(url.trim())] });
  };

  // ── Add text box ────────────────────────────────────────────────────────────
  const addTextBox = () => {
    if (readOnly) return;
    const el: SlideElement = {
      id: `el-txt-${Date.now()}`,
      type: "text",
      x: 100, y: 150, width: 300, height: 80, zIndex: cur.elements.length + 1,
      content: "Text box — click to edit",
      style: { fontSize: 16, color: activeTheme.fg },
    };
    updateCurSlide({ elements: [...cur.elements, el] });
  };

  // ── Apply theme to all slides ───────────────────────────────────────────────
  const applyThemeGlobal = (themeIdx: number) => {
    const theme = GRADIENT_THEMES[themeIdx];
    setActiveThemeIdx(themeIdx);
    const newSlides = doc.slides.map(slide => ({
      ...slide,
      elements: slide.elements.map(el => {
        if (el.type !== "text") return el;
        const isBold = el.style.bold;
        return {
          ...el,
          style: { ...el.style, color: isBold ? theme.fg : theme.fg + "cc" },
        };
      }),
    }));
    const newMaster = { ...doc.master, bgColor: theme.bg, titleColor: theme.fg };
    commit({ ...doc, slides: newSlides, master: newMaster });
  };

  const bgColor = doc.master?.bgColor || activeTheme.bg;
  const fgColor = doc.master?.titleColor || activeTheme.fg;

  // ── Presenter navigation ────────────────────────────────────────────────────
  useEffect(() => {
    if (!isPresenting) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === " ")
        setPresIdx(i => Math.min(doc.slides.length - 1, i + 1));
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp")
        setPresIdx(i => Math.max(0, i - 1));
      else if (e.key === "Escape") setIsPresenting(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isPresenting, doc.slides.length]);

  const startPresent = () => { setPresIdx(sel); setIsPresenting(true); };

  // ── Title + body helpers ────────────────────────────────────────────────────
  const titleEl = cur.elements.find(e => e.type === "text" && e.style.bold);

  // ── Render element on canvas ────────────────────────────────────────────────
  const renderElement = (el: SlideElement, scale = 1) => {
    if (el.type === "image") {
      return (
        <div key={el.id} className="absolute overflow-hidden rounded"
          style={{ left: el.x * scale, top: el.y * scale, width: el.width * scale, height: el.height * scale, zIndex: el.zIndex }}>
          {el.content ? (
            <img src={el.content} alt="slide" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-slate-200/50 flex items-center justify-center border-2 border-dashed border-slate-300">
              <span className="text-slate-400 text-xs font-bold">No Image</span>
            </div>
          )}
        </div>
      );
    }

    const isEditing = editingEl === el.id;
    return (
      <div key={el.id} className="absolute group"
        style={{ left: el.x * scale, top: el.y * scale, width: el.width * scale, height: el.height * scale, zIndex: el.zIndex }}
        onClick={e => { if (!readOnly) { setEditingEl(el.id); e.stopPropagation(); } }}
      >
        {(isEditing && !readOnly) ? (
          <textarea
            autoFocus
            className="w-full h-full bg-transparent border-2 border-blue-400 outline-none resize-none rounded px-1"
            style={{
              fontSize: (el.style.fontSize || 16) * scale,
              fontWeight: el.style.bold ? "bold" : "normal",
              color: el.style.color || fgColor,
              textAlign: (el.style.align as any) || "left",
              lineHeight: 1.5,
            }}
            value={el.content}
            onChange={ev => updateElement(el.id, { content: ev.target.value })}
            onBlur={() => setEditingEl(null)}
          />
        ) : (
          <div
            className="w-full h-full whitespace-pre-line cursor-text hover:ring-1 hover:ring-blue-300/50 rounded px-1"
            style={{
              fontSize: (el.style.fontSize || 16) * scale,
              fontWeight: el.style.bold ? "bold" : "normal",
              color: el.style.color || fgColor,
              textAlign: (el.style.align as any) || "left",
              lineHeight: 1.5,
            }}
          >
            {el.content}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex h-full bg-slate-200 overflow-hidden" tabIndex={0}>

      {/* ── Left Thumbnail Panel ── */}
      <div className="w-44 bg-slate-100 border-r border-slate-300 flex flex-col shrink-0 overflow-hidden">
        <div className="p-2 border-b border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider">
            {doc.slides.length} Slide{doc.slides.length !== 1 ? "s" : ""}
          </span>
          {!readOnly && (
            <div className="relative">
              <button type="button" onClick={() => setShowLayoutPicker(v => !v)}
                className="h-6 px-2 rounded bg-orange-600 text-white text-[10px] font-black flex items-center gap-1 hover:bg-orange-700">
                <Plus className="h-3 w-3" /> Add
              </button>
              {showLayoutPicker && (
                <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-2 min-w-[180px]">
                  <p className="text-[10px] font-black text-slate-400 uppercase mb-1.5">Choose Layout</p>
                  {(Object.keys(LAYOUT_LABELS) as Layout[]).map(layout => (
                    <button key={layout} type="button" onClick={() => addSlide(layout)}
                      className="w-full text-left px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-orange-50 hover:text-orange-800 rounded">
                      {LAYOUT_LABELS[layout]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 p-2 space-y-2 overflow-y-auto">
          {doc.slides.map((slide, idx) => {
            const th = slide.elements.find(e => e.type === "text" && e.style.bold);
            const bd = slide.elements.filter(e => e.type === "text" && !e.style.bold)[0];
            return (
              <div key={slide.id} onClick={() => setSel(idx)}
                className={`group relative aspect-video rounded-lg overflow-hidden cursor-pointer border-2 transition-all ${sel === idx ? "border-orange-500 shadow-lg ring-2 ring-orange-200" : "border-slate-300 hover:border-slate-400"
                  }`} style={{ backgroundColor: bgColor }}>
                <div className="absolute inset-0 flex flex-col p-1.5 pointer-events-none">
                  <p className="text-[7px] font-black truncate" style={{ color: fgColor }}>
                    {th?.content?.split("\n")[0] || "Untitled"}
                  </p>
                  <p className="text-[5.5px] opacity-60 truncate mt-0.5" style={{ color: fgColor }}>
                    {bd?.content?.split("\n")[0] || ""}
                  </p>
                </div>
                <div className="absolute top-0.5 left-1 text-[7px] font-black opacity-40 select-none" style={{ color: fgColor }}>
                  {idx + 1}
                </div>
                {!readOnly && (
                  <button type="button" onClick={e => { e.stopPropagation(); deleteSlide(idx); }}
                    className="absolute top-0.5 right-0.5 h-4 w-4 rounded bg-red-500 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Slide reorder buttons */}
        {!readOnly && (
          <div className="border-t border-slate-200 p-2 flex items-center justify-between shrink-0">
            <button type="button" onClick={() => moveSlide(sel, sel - 1)} disabled={sel === 0}
              className="h-7 flex-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-600 text-[10px] font-black flex items-center justify-center gap-1 disabled:opacity-30 mr-1">
              <MoveUp className="h-3 w-3" /> Up
            </button>
            <button type="button" onClick={() => moveSlide(sel, sel + 1)} disabled={sel === doc.slides.length - 1}
              className="h-7 flex-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-600 text-[10px] font-black flex items-center justify-center gap-1 disabled:opacity-30">
              <MoveDown className="h-3 w-3" /> Down
            </button>
          </div>
        )}
      </div>

      {/* ── Main Editor Area ── */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Ribbon */}
        <div className="bg-white border-b border-slate-200 shrink-0 select-none">
          <div className="flex border-b border-slate-100 px-3 pt-1 gap-1">
            {(["Home", "Insert", "Design", "Transitions", "SlideShow"] as const).map(tab => (
              <button key={tab} type="button" onClick={() => setActiveTab(tab)}
                className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-t border-b-2 transition-all ${activeTab === tab
                  ? "border-orange-600 text-orange-700 bg-orange-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                  }`}>
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 px-3 py-1.5 min-h-[44px]">

            {/* ── HOME ── */}
            {activeTab === "Home" && !readOnly && (
              <>
                <div className="relative">
                  <button type="button" onClick={() => setShowLayoutPicker(v => !v)}
                    className="px-2.5 py-1 bg-orange-50 hover:bg-orange-100 border border-orange-200 rounded text-xs font-bold text-orange-800 flex items-center gap-1">
                    <LayoutTemplate className="h-3.5 w-3.5" /> Change Layout
                  </button>
                  {showLayoutPicker && (
                    <div className="absolute top-full left-0 mt-1 z-50 bg-white border border-slate-200 rounded-xl shadow-xl p-2 min-w-[180px]">
                      {(Object.keys(LAYOUT_LABELS) as Layout[]).map(layout => (
                        <button key={layout} type="button"
                          onClick={() => { updateCurSlide({ layout }); setShowLayoutPicker(false); }}
                          className={`w-full text-left px-2.5 py-1.5 text-xs font-bold rounded ${cur.layout === layout ? "bg-orange-100 text-orange-800" : "text-slate-700 hover:bg-orange-50"
                            }`}>
                          {LAYOUT_LABELS[layout]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button type="button" onClick={duplicateSlide}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded text-xs font-bold text-slate-700">
                  Duplicate Slide
                </button>
                <ToolSep />
                {/* Text alignment for selected element */}
                {titleEl && (<>
                  <span className="text-[10px] font-black text-slate-400 uppercase">Align:</span>
                  {(["left", "center", "right"] as const).map(a => {
                    const Icon = a === "left" ? AlignLeft : a === "center" ? AlignCenter : AlignRight;
                    return (
                      <button key={a} type="button"
                        onClick={() => { if (titleEl) updateElement(titleEl.id, { style: { ...titleEl.style, align: a } }); }}
                        className={`h-7 w-7 rounded flex items-center justify-center transition-all ${titleEl.style.align === a ? "bg-orange-100 text-orange-700" : "text-slate-500 hover:bg-slate-100"
                          }`}>
                        <Icon className="h-3.5 w-3.5" />
                      </button>
                    );
                  })}
                </>)}
              </>
            )}

            {/* ── INSERT ── */}
            {activeTab === "Insert" && !readOnly && (
              <div className="flex items-center gap-2 flex-wrap">
                <button type="button" onClick={addTextBox}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Type className="h-3.5 w-3.5" /> Text Box
                </button>
                <button type="button" onClick={() => imageInputRef.current?.click()}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1">
                  <ImageIcon className="h-3.5 w-3.5" /> Upload Image
                </button>
                <button type="button" onClick={insertImageUrl}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1">
                  <ImageIcon className="h-3.5 w-3.5" /> Image from URL
                </button>
                <input ref={imageInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                <ToolSep />
                <button type="button" onClick={() => addSlide("twoColumn")}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Columns2 className="h-3.5 w-3.5" /> Two-Column Slide
                </button>
                <button type="button" onClick={() => addSlide("sectionHeader")}
                  className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Minus className="h-3.5 w-3.5" /> Section Header
                </button>
              </div>
            )}

            {/* ── DESIGN ── */}
            {activeTab === "Design" && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase text-slate-400">Theme:</span>
                {GRADIENT_THEMES.map((theme, idx) => (
                  <button key={theme.name} type="button"
                    onClick={() => !readOnly && applyThemeGlobal(idx)}
                    disabled={readOnly}
                    className={`h-8 px-3 rounded-lg border text-xs font-bold flex items-center gap-2 transition-all ${activeThemeIdx === idx ? "ring-2 ring-orange-500 shadow-md" : "border-slate-200 hover:shadow-sm"
                      }`}
                    style={{ backgroundColor: theme.bg, color: theme.fg }}>
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: theme.accent }} />
                    {theme.name}
                  </button>
                ))}
              </div>
            )}

            {/* ── TRANSITIONS ── */}
            {activeTab === "Transitions" && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-black uppercase text-slate-400">Slide Transition:</span>
                {TRANSITIONS.map(t => (
                  <button key={t} type="button"
                    onClick={() => !readOnly && updateCurSlide({ transition: t as any })}
                    disabled={readOnly}
                    className={`px-3 py-1 rounded text-xs font-bold uppercase transition-all ${(cur as any).transition === t ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}>
                    {t}
                  </button>
                ))}
                <ToolSep />
                <span className="text-[10px] font-black uppercase text-slate-400">Apply to:</span>
                <button type="button" disabled={readOnly}
                  onClick={() => {
                    const t = (cur as any).transition || "none";
                    commit({ ...doc, slides: doc.slides.map(s => ({ ...s, transition: t })) });
                  }}
                  className="px-3 py-1 bg-orange-50 border border-orange-200 rounded text-xs font-bold text-orange-800 hover:bg-orange-100">
                  Apply to All Slides
                </button>
              </div>
            )}

            {/* ── SLIDESHOW ── */}
            {activeTab === "SlideShow" && (
              <div className="flex items-center gap-3">
                <button type="button" onClick={startPresent}
                  className="px-4 py-1.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl text-xs font-black uppercase flex items-center gap-2 shadow-md">
                  <Play className="h-4 w-4 fill-white" /> Present (Esc to exit)
                </button>
                <button type="button" onClick={() => { setSel(0); startPresent(); }}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold">
                  From Beginning
                </button>
                <span className="text-xs text-slate-400 font-bold">← → or Space to navigate</span>
              </div>
            )}

            {/* Pinned Present button */}
            <button type="button" onClick={startPresent}
              className="ml-auto flex items-center gap-1.5 px-3 py-1 bg-orange-600 hover:bg-orange-700 text-white rounded-lg text-[10px] font-black uppercase shadow-sm shrink-0">
              <Play className="h-3 w-3 fill-white" /> Present
            </button>
          </div>
        </div>

        {/* ── Canvas ── */}
        <div className="flex-1 overflow-auto flex items-center justify-center p-8 bg-slate-300/80"
          onClick={() => { setEditingEl(null); setShowLayoutPicker(false); }}>
          <div className="shadow-2xl rounded-xl overflow-hidden relative border border-black/10"
            style={{ width: "720px", height: "405px", backgroundColor: bgColor }}
            onClick={e => e.stopPropagation()}>

            {cur.elements.map(el => renderElement(el, 1))}

            {/* Empty state */}
            {cur.elements.length === 0 && !readOnly && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="flex flex-col items-center gap-2 opacity-30">
                  <Wand2 className="h-10 w-10" style={{ color: fgColor }} />
                  <span className="text-sm font-bold" style={{ color: fgColor }}>Blank Slide — use Insert tab to add elements</span>
                </div>
              </div>
            )}

            {/* Slide number */}
            <div className="absolute bottom-3 right-4 text-[11px] font-black opacity-30 select-none"
              style={{ color: fgColor }}>
              {sel + 1} / {doc.slides.length}
            </div>

            {/* Transition badge */}
            {(cur as any).transition && (cur as any).transition !== "none" && (
              <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full text-[9px] font-black uppercase border opacity-60"
                style={{ borderColor: fgColor + "40", color: fgColor, backgroundColor: fgColor + "10" }}>
                {(cur as any).transition}
              </div>
            )}
          </div>
        </div>

        {/* ── Speaker Notes ── */}
        <div className="h-20 bg-white border-t border-slate-200 px-4 py-2 shrink-0 flex flex-col">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">
            Speaker Notes — Slide {sel + 1}
          </p>
          <textarea
            className="flex-1 text-xs text-slate-700 outline-none bg-slate-50 rounded-lg px-2 py-1 border border-slate-200 placeholder:text-slate-400 resize-none"
            placeholder="Add speaker notes for this slide here…"
            value={cur.notes || ""}
            readOnly={readOnly}
            onChange={e => updateCurSlide({ notes: e.target.value })}
          />
        </div>
      </div>

      {/* ── Presenter Mode (fullscreen overlay) ── */}
      {isPresenting && (() => {
        const presSlide = doc.slides[presIdx];
        const presBg = doc.master?.bgColor || activeTheme.bg;
        return (
          <div className="fixed inset-0 z-50 flex flex-col bg-black">
            {/* Slide canvas */}
            <div className="flex-1 flex items-center justify-center p-4">
              <div className="rounded-2xl overflow-hidden shadow-2xl relative flex flex-col"
                style={{ width: "960px", height: "540px", backgroundColor: presBg }}>
                {presSlide.elements.map(el => renderElement(el, 960 / 720))}
              </div>
            </div>

            {/* Speaker notes */}
            {presSlide.notes && (
              <div className="bg-slate-900/80 border-t border-slate-700 px-8 py-3 max-h-28 overflow-y-auto">
                <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Speaker Notes</p>
                <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">{presSlide.notes}</p>
              </div>
            )}

            {/* Controls */}
            <div className="bg-black/90 px-8 py-3 flex items-center justify-between shrink-0">
              <span className="text-sm font-bold text-white/60">{presIdx + 1} / {doc.slides.length}</span>
              <div className="flex items-center gap-3">
                <button type="button" disabled={presIdx === 0} onClick={() => setPresIdx(i => Math.max(0, i - 1))}
                  className="h-9 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold disabled:opacity-20 flex items-center gap-1">
                  <ChevronLeft className="h-4 w-4" /> Prev
                </button>
                <button type="button" disabled={presIdx === doc.slides.length - 1} onClick={() => setPresIdx(i => Math.min(doc.slides.length - 1, i + 1))}
                  className="h-9 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold disabled:opacity-20 flex items-center gap-1">
                  Next <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <button type="button" onClick={() => setIsPresenting(false)}
                className="h-9 px-4 rounded-xl bg-red-900/60 hover:bg-red-800 text-white text-xs font-bold flex items-center gap-1.5">
                <X className="h-4 w-4" /> End Show (Esc)
              </button>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
