import { useState, useRef, useCallback, useEffect } from "react";
import {
  FileText, Table2, Bold, Italic, Underline,
  AlignLeft, AlignCenter, AlignRight, AlignJustify,
  List, ListOrdered, Superscript, Subscript, Type,
  Minus, Plus, Undo2, Redo2,
  Rows3, Columns3, BarChart3, X,
  ZoomIn, ZoomOut, Copy, Clipboard,
  Strikethrough, PaintBucket, ChevronDown,
} from "lucide-react";
import { RichContent } from "./RichContent";

// ── Types ─────────────────────────────────────────────────────────────────────
type AppModule = "word" | "spreadsheet" | "presentation";

interface PracticalQuestion {
  id: string;
  body: string;
  questionType: string;
  filePrompt?: string;
  orderIndex: number;
  scoreValue: number;
}

export interface PracticalSuiteProps {
  practicalQuestions: PracticalQuestion[];
  onWorkChange: (questionId: string, content: string) => void;
  workContent: Record<string, string>;
  activeQuestionIndex: number;
  onQuestionChange: (index: number) => void;
  isUrgent?: boolean;
}

// ── Toolbar Helpers ───────────────────────────────────────────────────────────
function ToolBtn({ icon: Icon, label, onClick, active, disabled, small }: {
  icon: React.ElementType; label: string; onClick?: () => void;
  active?: boolean; disabled?: boolean; small?: boolean;
}) {
  return (
    <button title={label} onClick={onClick} disabled={disabled}
      className={`flex items-center justify-center rounded transition-all
        ${small ? "h-6 w-6" : "h-7 w-7"}
        ${active ? "bg-primary/10 text-primary border border-primary/20" : "text-slate-600 hover:bg-slate-100 hover:text-slate-800"}
        ${disabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}>
      <Icon className={small ? "h-3 w-3" : "h-3.5 w-3.5"} />
    </button>
  );
}

function ToolSep() { return <div className="h-5 w-px bg-slate-200 mx-0.5" />; }

function FontSizeCtrl({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center border border-slate-200 rounded overflow-hidden bg-white">
      <button onClick={() => onChange(Math.max(6, value - 1))} className="h-7 w-5 flex items-center justify-center hover:bg-slate-100 text-slate-500">
        <Minus className="h-2.5 w-2.5" />
      </button>
      <input type="number" value={value}
        onChange={(e) => onChange(Math.max(6, Math.min(72, Number(e.target.value))))}
        className="w-8 text-center text-xs font-bold text-slate-700 border-none outline-none py-0" min={6} max={72} />
      <button onClick={() => onChange(Math.min(72, value + 1))} className="h-7 w-5 flex items-center justify-center hover:bg-slate-100 text-slate-500">
        <Plus className="h-2.5 w-2.5" />
      </button>
    </div>
  );
}

// ── WORD PROCESSOR ────────────────────────────────────────────────────────────
function WordProcessor({ content, onChange }: { content: string; onChange: (v: string) => void }) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState(12);
  const [fontFamily, setFontFamily] = useState("Times New Roman");
  const [activeFormats, setActiveFormats] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(100);

  const exec = (cmd: string, value?: string) => {
    document.execCommand(cmd, false, value);
    editorRef.current?.focus();
    updateFormatState();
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
    setActiveFormats(f);
  };

  const handleInput = () => { onChange(editorRef.current?.innerHTML ?? ""); updateFormatState(); };

  const handleFontSize = (size: number) => {
    setFontSize(size);
    if (editorRef.current) {
      exec("fontSize", "7");
      editorRef.current.querySelectorAll('font[size="7"]').forEach((el) => {
        (el as HTMLElement).removeAttribute("size");
        (el as HTMLElement).style.fontSize = `${size}pt`;
      });
    }
  };

  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = content;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fonts = ["Times New Roman", "Arial", "Calibri", "Georgia", "Courier New", "Verdana"];
  const colors = ["#000000","#1e293b","#dc2626","#ea580c","#ca8a04","#16a34a","#0891b2","#2563eb","#7c3aed","#db2777","#ffffff","#94a3b8"];
  const highlights = ["#fef9c3","#dcfce7","#dbeafe","#f3e8ff","#fce7f3","#ffedd5","#fef3c7","#e0f2fe"];

  const wordCount = content.replace(/<[^>]*>/g, " ").trim().split(/\s+/).filter(Boolean).length;

  return (
    <div className="flex flex-col h-full">
      {/* Ribbon */}
      <div className="bg-white border-b border-slate-200 shrink-0">
        <div className="flex border-b border-slate-100 px-3 pt-1 gap-0.5">
          {["Home","Insert","Layout","Review","View"].map(tab => (
            <button key={tab} className="px-4 py-1.5 text-[10px] font-bold text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-t border-b-2 border-transparent hover:border-blue-500 transition-all">{tab}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1 px-3 py-1.5">
          <ToolBtn icon={Clipboard} label="Paste" onClick={() => exec("paste")} />
          <ToolBtn icon={Copy} label="Copy" onClick={() => exec("copy")} />
          <ToolSep />
          <select value={fontFamily} onChange={(e) => { setFontFamily(e.target.value); exec("fontName", e.target.value); }}
            className="h-7 border border-slate-200 rounded text-[11px] px-1 text-slate-700 bg-white outline-none focus:border-primary cursor-pointer">
            {fonts.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
          <FontSizeCtrl value={fontSize} onChange={handleFontSize} />
          <ToolSep />
          <ToolBtn icon={Bold} label="Bold" onClick={() => exec("bold")} active={activeFormats.has("bold")} />
          <ToolBtn icon={Italic} label="Italic" onClick={() => exec("italic")} active={activeFormats.has("italic")} />
          <ToolBtn icon={Underline} label="Underline" onClick={() => exec("underline")} active={activeFormats.has("underline")} />
          <ToolBtn icon={Strikethrough} label="Strikethrough" onClick={() => exec("strikeThrough")} active={activeFormats.has("strike")} />
          <ToolBtn icon={Superscript} label="Superscript" onClick={() => exec("superscript")} active={activeFormats.has("super")} />
          <ToolBtn icon={Subscript} label="Subscript" onClick={() => exec("subscript")} active={activeFormats.has("sub")} />
          <ToolSep />
          <ToolBtn icon={AlignLeft} label="Left" onClick={() => exec("justifyLeft")} />
          <ToolBtn icon={AlignCenter} label="Center" onClick={() => exec("justifyCenter")} />
          <ToolBtn icon={AlignRight} label="Right" onClick={() => exec("justifyRight")} />
          <ToolBtn icon={AlignJustify} label="Justify" onClick={() => exec("justifyFull")} />
          <ToolSep />
          <ToolBtn icon={List} label="Bullet List" onClick={() => exec("insertUnorderedList")} active={activeFormats.has("ul")} />
          <ToolBtn icon={ListOrdered} label="Numbered List" onClick={() => exec("insertOrderedList")} active={activeFormats.has("ol")} />
          <ToolSep />
          <div className="relative group">
            <button className="h-7 flex items-center gap-0.5 px-1.5 border border-slate-200 rounded text-slate-600 hover:bg-slate-50">
              <Type className="h-3 w-3" /><ChevronDown className="h-2 w-2" />
            </button>
            <div className="absolute top-full left-0 mt-1 hidden group-hover:block z-50 bg-white shadow-xl border border-slate-200 rounded-xl p-2.5 min-w-max">
              <p className="text-[9px] font-bold text-slate-400 mb-2 uppercase">Text Color</p>
              <div className="grid grid-cols-6 gap-1">
                {colors.map(c => <button key={c} onClick={() => exec("foreColor", c)} className="h-5 w-5 rounded border border-slate-200 hover:scale-125 transition-transform" style={{ backgroundColor: c }} />)}
              </div>
            </div>
          </div>
          <div className="relative group">
            <button className="h-7 flex items-center gap-0.5 px-1.5 border border-slate-200 rounded text-slate-600 hover:bg-slate-50">
              <PaintBucket className="h-3 w-3" /><ChevronDown className="h-2 w-2" />
            </button>
            <div className="absolute top-full left-0 mt-1 hidden group-hover:block z-50 bg-white shadow-xl border border-slate-200 rounded-xl p-2.5 min-w-max">
              <p className="text-[9px] font-bold text-slate-400 mb-2 uppercase">Highlight</p>
              <div className="grid grid-cols-4 gap-1">
                {highlights.map(c => <button key={c} onClick={() => exec("backColor", c)} className="h-5 w-5 rounded border border-slate-200 hover:scale-125 transition-transform" style={{ backgroundColor: c }} />)}
              </div>
            </div>
          </div>
          <ToolSep />
          <ToolBtn icon={Undo2} label="Undo" onClick={() => exec("undo")} />
          <ToolBtn icon={Redo2} label="Redo" onClick={() => exec("redo")} />
          <div className="flex items-center gap-1 ml-auto">
            <ToolBtn icon={ZoomOut} label="Zoom Out" small onClick={() => setZoom(z => Math.max(50, z - 10))} />
            <span className="text-[10px] font-bold text-slate-400 w-10 text-center">{zoom}%</span>
            <ToolBtn icon={ZoomIn} label="Zoom In" small onClick={() => setZoom(z => Math.min(200, z + 10))} />
          </div>
        </div>
      </div>
      <div className="flex-1 overflow-auto p-8 flex justify-center bg-[#d1d5db]">
        <div className="bg-white shadow-2xl" style={{ width: `${(210/25.4)*96*(zoom/100)}px`, minHeight: `${(297/25.4)*96*(zoom/100)}px`, padding: `${72*(zoom/100)}px` }}>
          <div ref={editorRef} contentEditable suppressContentEditableWarning
            onInput={handleInput} onKeyUp={updateFormatState} onMouseUp={updateFormatState}
            className="outline-none min-h-full w-full"
            style={{ fontFamily, fontSize: `${fontSize}pt`, lineHeight: 1.5, color: "#1e293b" }}
          />
        </div>
      </div>
      <div className="h-6 bg-blue-700 flex items-center px-4 gap-4 shrink-0">
        <span className="text-[10px] font-bold text-white/80">Words: {wordCount}</span>
        <span className="text-[10px] text-white/40">|</span>
        <span className="text-[10px] font-bold text-white/70">{fontFamily} • {fontSize}pt</span>
      </div>
    </div>
  );
}

// ── SPREADSHEET ────────────────────────────────────────────────────────────────
const SS_COLS = 12;
const SS_ROWS = 30;
const COL_LABELS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
type CellData = Record<string, string>;

function SpreadsheetApp({ content, onChange }: { content: string; onChange: (v: string) => void }) {
  const parse = (r: string): CellData => { try { return JSON.parse(r); } catch { return {}; } };
  const [data, setData] = useState<CellData>(() => parse(content));
  const [sel, setSel] = useState("A1");
  const [bar, setBar] = useState("");
  const [fs, setFs] = useState(11);
  const [bold, setBold] = useState<Set<string>>(new Set());
  const [italic, setItalic] = useState<Set<string>>(new Set());

  const ck = (r: number, c: number) => `${COL_LABELS[c]}${r+1}`;

  const compute = useCallback((raw: string): string => {
    if (!raw.startsWith("=")) return raw;
    const f = raw.slice(1).toUpperCase();
    const rRef = (ref: string): number => { const d = data[ref]??""; return parseFloat(d.startsWith("=") ? compute(d) : d) || 0; };
    const rRange = (range: string): number[] => {
      const [a,b] = range.split(":");
      const ac=a.charCodeAt(0)-65, ar=parseInt(a.slice(1))-1, bc=b.charCodeAt(0)-65, br=parseInt(b.slice(1))-1;
      const v: number[] = [];
      for(let r=ar;r<=br;r++) for(let c=ac;c<=bc;c++) v.push(rRef(ck(r,c)));
      return v;
    };
    try {
      const sm=f.match(/^SUM\(([A-Z]\d+:[A-Z]\d+)\)$/); if(sm) return String(rRange(sm[1]).reduce((a,b)=>a+b,0));
      const am=f.match(/^AVERAGE\(([A-Z]\d+:[A-Z]\d+)\)$/); if(am){const v=rRange(am[1]);return v.length?String(v.reduce((a,b)=>a+b,0)/v.length):"0";}
      const cm=f.match(/^COUNT\(([A-Z]\d+:[A-Z]\d+)\)$/); if(cm) return String(rRange(cm[1]).filter(v=>!isNaN(v)).length);
      const mxm=f.match(/^MAX\(([A-Z]\d+:[A-Z]\d+)\)$/); if(mxm) return String(Math.max(...rRange(mxm[1])));
      const mnm=f.match(/^MIN\(([A-Z]\d+:[A-Z]\d+)\)$/); if(mnm) return String(Math.min(...rRange(mnm[1])));
      const ifm=f.match(/^IF\((.+),(.+),(.+)\)$/);
      if(ifm){
        const comp=ifm[1].trim().match(/^([A-Z]\d+|[\d.]+)\s*([><=!]+)\s*([A-Z]\d+|[\d.]+)$/);
        if(comp){
          const l=/^[A-Z]\d+$/.test(comp[1])?rRef(comp[1]):parseFloat(comp[1]);
          const r2=/^[A-Z]\d+$/.test(comp[3])?rRef(comp[3]):parseFloat(comp[3]);
          const op=comp[2];
          const res=op===">"?l>r2:op==="<"?l<r2:op===">="?l>=r2:op==="<="?l<=r2:op==="="||op==="=="?l===r2:l!==r2;
          const val=res?ifm[2].trim():ifm[3].trim();
          return /^[A-Z]\d+$/.test(val)?String(rRef(val)):val.replace(/['"]/g,"");
        }
      }
      const arith=f.replace(/[A-Z]\d+/g,ref=>String(rRef(ref)));
      // eslint-disable-next-line no-new-func
      return String(Function(`"use strict";return(${arith})`)());
    } catch { return "#ERR"; }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const hChange = (key: string, val: string) => { const nd={...data,[key]:val}; setData(nd); onChange(JSON.stringify(nd)); };

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white border-b border-slate-200 shrink-0">
        <div className="flex border-b border-slate-100 px-3 pt-1 gap-0.5">
          {["Home","Formulas","Insert","Data","Page Layout","View"].map(t=>(
            <button key={t} className="px-3 py-1.5 text-[10px] font-bold text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-t border-b-2 border-transparent hover:border-emerald-500 transition-all">{t}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1 px-3 py-1.5">
          <ToolBtn icon={Bold} label="Bold" onClick={()=>{const s=new Set(bold);s.has(sel)?s.delete(sel):s.add(sel);setBold(s);}} active={bold.has(sel)} />
          <ToolBtn icon={Italic} label="Italic" onClick={()=>{const s=new Set(italic);s.has(sel)?s.delete(sel):s.add(sel);setItalic(s);}} active={italic.has(sel)} />
          <ToolBtn icon={Underline} label="Underline" />
          <ToolSep />
          <ToolBtn icon={AlignLeft} label="Left" />
          <ToolBtn icon={AlignCenter} label="Center" />
          <ToolBtn icon={AlignRight} label="Right" />
          <ToolSep />
          <FontSizeCtrl value={fs} onChange={setFs} />
          <ToolSep />
          <ToolBtn icon={Rows3} label="Insert Row" />
          <ToolBtn icon={Columns3} label="Insert Column" />
          <ToolSep />
          <ToolBtn icon={BarChart3} label="Chart" />
          <ToolSep />
          <ToolBtn icon={Undo2} label="Undo" />
          <ToolBtn icon={Redo2} label="Redo" />
        </div>
      </div>
      <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 border-b border-slate-200 shrink-0">
        <div className="h-7 w-14 border border-slate-200 rounded bg-white flex items-center justify-center text-xs font-bold text-slate-600">{sel}</div>
        <span className="text-slate-400 font-mono text-sm px-1">ƒx</span>
        <input className="flex-1 h-7 border border-slate-200 rounded bg-white px-2 text-xs font-mono text-slate-700 outline-none focus:border-emerald-400"
          value={bar} onChange={(e)=>{setBar(e.target.value);hChange(sel,e.target.value);}}
          placeholder="Enter value or =formula (e.g. =SUM(A1:A10))" />
      </div>
      <div className="flex-1 overflow-auto bg-white">
        <table className="border-collapse text-xs table-fixed">
          <thead className="sticky top-0 z-10">
            <tr>
              <th className="w-12 h-6 bg-slate-100 border border-slate-300 text-slate-400 font-bold text-[10px]" />
              {Array.from({length:SS_COLS},(_,c)=><th key={c} className="w-24 h-6 bg-slate-100 border border-slate-300 text-slate-600 font-bold text-[10px]">{COL_LABELS[c]}</th>)}
            </tr>
          </thead>
          <tbody>
            {Array.from({length:SS_ROWS},(_,r)=>(
              <tr key={r}>
                <td className="sticky left-0 z-10 w-12 h-6 bg-slate-100 border border-slate-300 text-center text-[10px] font-bold text-slate-400">{r+1}</td>
                {Array.from({length:SS_COLS},(_,c)=>{
                  const key=ck(r,c), raw=data[key]??"", disp=raw.startsWith("=")?compute(raw):raw, isSel=sel===key;
                  return (
                    <td key={c} onClick={()=>{setSel(key);setBar(data[key]??"");}}
                      className={`relative h-6 border text-xs truncate px-1 cursor-default ${isSel?"border-2 border-emerald-500":"border-slate-200"}`}>
                      {isSel
                        ? <input autoFocus className="absolute inset-0 w-full h-full px-1 outline-none bg-white text-xs"
                            value={raw} onChange={(e)=>{hChange(key,e.target.value);setBar(e.target.value);}}
                            style={{fontWeight:bold.has(key)?"bold":"normal",fontStyle:italic.has(key)?"italic":"normal"}} />
                        : <span style={{fontWeight:bold.has(key)?"bold":"normal",fontStyle:italic.has(key)?"italic":"normal"}}>{disp}</span>
                      }
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="h-8 bg-slate-100 border-t border-slate-200 flex items-end px-2 gap-0.5 shrink-0">
        <div className="h-6 px-4 bg-white border border-b-0 border-slate-300 rounded-t text-[10px] font-bold text-slate-700 flex items-center">Sheet 1</div>
        <button className="h-6 px-3 text-[10px] font-bold text-slate-400 hover:bg-slate-200 rounded-t flex items-center gap-1"><Plus className="h-3 w-3" /></button>
      </div>
    </div>
  );
}

// ── PRESENTATION ──────────────────────────────────────────────────────────────
interface Slide { id: string; title: string; content: string; bgColor: string; titleColor: string; }
const DEF_SLIDE: Slide = { id: "slide-1", title: "Click to add title", content: "Click to add content", bgColor: "#ffffff", titleColor: "#1e293b" };

function PresentationApp({ content, onChange }: { content: string; onChange: (v: string) => void }) {
  const parse = (r: string): Slide[] => { try { const p=JSON.parse(r); return Array.isArray(p)&&p.length>0?p:[{...DEF_SLIDE}]; } catch { return [{...DEF_SLIDE}]; } };
  const [slides, setSlides] = useState<Slide[]>(() => parse(content));
  const [sel, setSel] = useState(0);
  const [eTitle, setETitle] = useState(false);
  const [eContent, setEContent] = useState(false);
  const cur = slides[sel] ?? DEF_SLIDE;

  const upd = (u: Partial<Slide>) => { const ns=slides.map((s,i)=>i===sel?{...s,...u}:s); setSlides(ns); onChange(JSON.stringify(ns)); };
  const addSlide = () => { const ns=[...slides,{id:`s-${Date.now()}`,title:"New Slide",content:"Click to add content",bgColor:"#ffffff",titleColor:"#1e293b"}]; setSlides(ns);setSel(ns.length-1);onChange(JSON.stringify(ns)); };
  const del = (idx: number) => { if(slides.length===1)return; const ns=slides.filter((_,i)=>i!==idx); setSlides(ns);setSel(Math.min(sel,ns.length-1));onChange(JSON.stringify(ns)); };
  const themes=[{bg:"#ffffff",t:"#1e293b"},{bg:"#1e293b",t:"#f1f5f9"},{bg:"#1d4ed8",t:"#ffffff"},{bg:"#166534",t:"#dcfce7"},{bg:"#4c1d95",t:"#ede9fe"},{bg:"#991b1b",t:"#fee2e2"}];

  return (
    <div className="flex h-full">
      <div className="w-40 bg-slate-100 border-r border-slate-200 flex flex-col overflow-y-auto shrink-0">
        <div className="p-2 border-b border-slate-200 flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Slides</span>
          <button onClick={addSlide} className="h-5 w-5 rounded bg-orange-500 text-white flex items-center justify-center hover:opacity-90"><Plus className="h-3 w-3" /></button>
        </div>
        <div className="flex-1 p-2 space-y-2">
          {slides.map((slide,idx)=>(
            <div key={slide.id} onClick={()=>setSel(idx)} className={`group relative aspect-video rounded-lg overflow-hidden cursor-pointer border-2 transition-all ${sel===idx?"border-orange-500 shadow-lg":"border-transparent hover:border-slate-300"}`} style={{backgroundColor:slide.bgColor}}>
              <div className="absolute inset-0 flex flex-col items-center justify-center p-1">
                <p className="text-[7px] font-bold truncate w-full text-center" style={{color:slide.titleColor}}>{slide.title}</p>
                <p className="text-[6px] text-slate-400 mt-0.5 truncate w-full text-center">{slide.content.substring(0,30)}</p>
              </div>
              <div className="absolute top-0.5 left-1 text-[7px] font-bold text-slate-400">{idx+1}</div>
              {slides.length>1&&<button onClick={(e)=>{e.stopPropagation();del(idx);}} className="absolute top-0.5 right-0.5 h-3 w-3 rounded bg-red-500 text-white opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity"><X className="h-2 w-2" /></button>}
            </div>
          ))}
        </div>
      </div>
      <div className="flex-1 flex flex-col">
        <div className="bg-white border-b border-slate-200 shrink-0">
          <div className="flex border-b border-slate-100 px-3 pt-1 gap-0.5">
            {["Home","Insert","Design","Transitions","Animations","View"].map(t=>(
              <button key={t} className="px-3 py-1.5 text-[10px] font-bold text-slate-500 hover:text-orange-600 hover:bg-orange-50 rounded-t border-b-2 border-transparent hover:border-orange-500 transition-all">{t}</button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1 px-3 py-1.5">
            <ToolBtn icon={Bold} label="Bold" onClick={()=>{}} />
            <ToolBtn icon={Italic} label="Italic" onClick={()=>{}} />
            <ToolBtn icon={Underline} label="Underline" onClick={()=>{}} />
            <ToolSep />
            <ToolBtn icon={AlignLeft} label="Left" />
            <ToolBtn icon={AlignCenter} label="Center" />
            <ToolBtn icon={AlignRight} label="Right" />
            <ToolSep />
            <span className="text-[10px] font-bold text-slate-400 mr-1">Theme:</span>
            {themes.map((th,i)=>(
              <button key={i} onClick={()=>upd({bgColor:th.bg,titleColor:th.t})}
                className="h-5 w-5 rounded border-2 shadow hover:scale-125 transition-transform"
                style={{backgroundColor:th.bg,borderColor:cur.bgColor===th.bg?"#f97316":"white"}} />
            ))}
            <ToolSep />
            <ToolBtn icon={Undo2} label="Undo" />
            <ToolBtn icon={Redo2} label="Redo" />
          </div>
        </div>
        <div className="flex-1 overflow-auto bg-slate-300 flex items-center justify-center p-8">
          <div className="shadow-2xl rounded-lg overflow-hidden" style={{width:"720px",height:"405px",backgroundColor:cur.bgColor,position:"relative"}}>
            <div className="absolute top-8 left-12 right-12">
              {eTitle
                ? <input autoFocus className="w-full bg-transparent outline-none text-4xl font-black border-b-2 border-orange-500"
                    style={{color:cur.titleColor}} value={cur.title} onChange={(e)=>upd({title:e.target.value})} onBlur={()=>setETitle(false)} />
                : <div onClick={()=>setETitle(true)} className="text-4xl font-black cursor-text hover:opacity-80 transition-opacity" style={{color:cur.titleColor,minHeight:"3rem"}}>{cur.title}</div>
              }
            </div>
            <div className="absolute top-40 left-12 right-12 bottom-8">
              {eContent
                ? <textarea autoFocus className="w-full h-full bg-transparent outline-none text-xl border-b border-orange-500 resize-none"
                    style={{color:cur.titleColor+"cc"}} value={cur.content} onChange={(e)=>upd({content:e.target.value})} onBlur={()=>setEContent(false)} />
                : <div onClick={()=>setEContent(true)} className="text-xl cursor-text hover:opacity-80 whitespace-pre-line" style={{color:cur.titleColor+"cc",minHeight:"4rem"}}>{cur.content}</div>
              }
            </div>
            <div className="absolute bottom-3 right-4 text-xs font-bold opacity-40" style={{color:cur.titleColor}}>{sel+1}/{slides.length}</div>
          </div>
        </div>
        <div className="h-20 bg-white border-t border-slate-200 p-3 shrink-0">
          <p className="text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-wider">Speaker Notes</p>
          <textarea className="w-full h-12 text-xs text-slate-600 resize-none outline-none bg-transparent" placeholder="Click to add speaker notes..." />
        </div>
      </div>
    </div>
  );
}

// ── Task Panel ────────────────────────────────────────────────────────────────
function TaskPanel({ questions, activeIndex, workContent, onSelect }: {
  questions: PracticalQuestion[]; activeIndex: number; workContent: Record<string, string>; onSelect: (idx: number) => void;
}) {
  const hasWork = (q: PracticalQuestion) => {
    const c = workContent[q.id] ?? "";
    if (!c || c === "[]" || c === "{}") return false;
    if (c === JSON.stringify([DEF_SLIDE])) return false;
    return true;
  };
  return (
    <div className="w-52 bg-slate-900 text-white flex flex-col border-r border-slate-700 shrink-0">
      <div className="p-4 border-b border-slate-700">
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Task Panel</p>
        <p className="text-xs font-bold text-slate-300 mt-1">{questions.length} Task{questions.length !== 1 ? "s" : ""}</p>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {questions.map((q, idx) => (
          <button key={q.id} onClick={() => onSelect(idx)}
            className={`w-full text-left p-3 rounded-xl transition-all ${activeIndex === idx ? "bg-primary text-white" : "hover:bg-slate-800 text-slate-300"}`}>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-black uppercase tracking-wider">Task {idx + 1}</span>
              {hasWork(q) && <div className="h-2 w-2 rounded-full bg-emerald-400" />}
            </div>
            <div className="text-[11px] leading-tight opacity-80 line-clamp-2">
              <RichContent html={q.body} className="text-[11px] leading-tight" />
            </div>
            <p className="text-[10px] mt-1 opacity-50">{q.scoreValue} mark{q.scoreValue !== 1 ? "s" : ""}</p>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── MAIN EXPORT ───────────────────────────────────────────────────────────────
export function PracticalSuite({ practicalQuestions, onWorkChange, workContent, activeQuestionIndex, onQuestionChange, isUrgent }: PracticalSuiteProps) {
  const [activeModule, setActiveModule] = useState<AppModule>("word");
  const currentQuestion = practicalQuestions[activeQuestionIndex] ?? null;
  const currentContent = currentQuestion ? (workContent[currentQuestion.id] ?? "") : "";

  const handleWorkChange = useCallback((value: string) => {
    if (currentQuestion) onWorkChange(currentQuestion.id, value);
  }, [currentQuestion, onWorkChange]);

  const modules = [
    { key: "word" as AppModule, label: "Word", icon: FileText, activeCls: "bg-blue-600 text-white" },
    { key: "spreadsheet" as AppModule, label: "Spreadsheet", icon: Table2, activeCls: "bg-emerald-600 text-white" },
    { key: "presentation" as AppModule, label: "Presentation", icon: BarChart3, activeCls: "bg-orange-600 text-white" },
  ];

  return (
    <div className="flex flex-col h-full bg-slate-100">
      <div className="h-12 bg-slate-900 flex items-center gap-2 px-4 shrink-0">
        <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl">
          {modules.map(m => {
            const Icon = m.icon;
            return (
              <button key={m.key} onClick={() => setActiveModule(m.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${activeModule === m.key ? m.activeCls : "text-slate-400 hover:text-white"}`}>
                <Icon className="h-3 w-3" />{m.label}
              </button>
            );
          })}
        </div>
        {currentQuestion && (
          <div className="ml-3 flex items-center gap-2 px-3 py-1.5 bg-slate-800 rounded-xl">
            <span className="text-[10px] font-black text-slate-400 uppercase">Task {activeQuestionIndex + 1}</span>
            <span className="text-[10px] text-slate-500">of {practicalQuestions.length}</span>
          </div>
        )}
        {isUrgent && (
          <div className="ml-auto animate-pulse flex items-center gap-2 px-3 py-1.5 bg-red-900/50 rounded-xl border border-red-700">
            <div className="h-1.5 w-1.5 bg-red-400 rounded-full" />
            <span className="text-[10px] font-black text-red-300 uppercase tracking-widest">Time Critical</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 overflow-hidden">
        {practicalQuestions.length > 0 && (
          <TaskPanel questions={practicalQuestions} activeIndex={activeQuestionIndex} workContent={workContent} onSelect={onQuestionChange} />
        )}
        <div className="flex flex-col flex-1 overflow-hidden">
          {currentQuestion && (
            <div className="shrink-0 bg-amber-50 border-b border-amber-200 px-5 py-3 max-h-36 overflow-y-auto">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="h-5 w-5 rounded-lg bg-amber-500 flex items-center justify-center text-white shrink-0">
                  <span className="text-[9px] font-black">{activeQuestionIndex + 1}</span>
                </div>
                <span className="text-[10px] font-black text-amber-800 uppercase tracking-widest">
                  Task Instructions • {currentQuestion.scoreValue} mark{currentQuestion.scoreValue !== 1 ? "s" : ""}
                </span>
              </div>
              <div className="text-sm text-amber-900 font-medium leading-relaxed">
                <RichContent html={currentQuestion.body} className="text-sm text-amber-900" />
              </div>
              {currentQuestion.filePrompt && (
                <div className="mt-2 text-xs text-amber-700 bg-amber-100 rounded-lg px-3 py-1.5 border border-amber-200">
                  <strong>Reference:</strong> {currentQuestion.filePrompt}
                </div>
              )}
            </div>
          )}
          <div className="flex-1 overflow-hidden">
            {activeModule === "word" && <WordProcessor content={currentContent} onChange={handleWorkChange} />}
            {activeModule === "spreadsheet" && <SpreadsheetApp content={currentContent} onChange={handleWorkChange} />}
            {activeModule === "presentation" && <PresentationApp content={currentContent} onChange={handleWorkChange} />}
          </div>
        </div>
      </div>
    </div>
  );
}
