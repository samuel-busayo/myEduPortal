import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import HyperFormula from "hyperformula";
import {
  Bold, Italic, Underline, AlignLeft, AlignCenter, AlignRight,
  Plus, X, BarChart3, Undo2, Redo2,
  Scissors, Copy, Clipboard,
  ArrowDownToLine, ArrowRightToLine, PinIcon,
} from "lucide-react";
import { ToolBtn, ToolSep, ColorPicker, CELL_BG_COLORS, TEXT_COLORS } from "./toolbar/ToolbarComponents";
import { migrateSpreadsheet, serializeSpreadsheet } from "./utils/migrate";
import { cellKey, parseCellKey, generateColumnLabels } from "./utils/columns";
import type { SpreadsheetDocument, CellData, CellStyle } from "./types/spreadsheet";
import { DEFAULT_COL_COUNT, DEFAULT_ROW_COUNT } from "./types/spreadsheet";

// ── Types ────────────────────────────────────────────────────────────────────

interface CellCoord { row: number; col: number }
interface SelectionRange { start: CellCoord; end: CellCoord }
type CopyBuffer = { cells: Record<string, CellData>; rows: number; cols: number } | null;

const FORMULA_FUNCTIONS = [
  "SUM","AVERAGE","COUNT","COUNTA","MAX","MIN","IF","AND","OR",
  "ROUND","ROUNDUP","ROUNDDOWN","COUNTIF","COUNTIFS","SUMIF","SUMIFS",
  "AVERAGEIF","AVERAGEIFS","VLOOKUP","HLOOKUP","INDEX","MATCH",
  "CONCATENATE","TEXT","LEFT","RIGHT","MID","LEN","TRIM","UPPER","LOWER",
  "TODAY","NOW","DATE","YEAR","MONTH","DAY","IFERROR","ISBLANK",
  "ABS","SQRT","POWER","MOD","INT","CEILING","FLOOR","PRODUCT",
];

// ── SpreadsheetApp ───────────────────────────────────────────────────────────

interface SpreadsheetAppProps {
  content: string;
  onChange: (v: string) => void;
  readOnly?: boolean;
}

export function SpreadsheetApp({ content, onChange, readOnly = false }: SpreadsheetAppProps) {
  // ── Document ───────────────────────────────────────────────────────────────
  const [doc, setDoc] = useState<SpreadsheetDocument>(() => migrateSpreadsheet(content));
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);
  const sheet = doc.sheets[activeSheetIdx] ?? doc.sheets[0];

  // ── Selection ──────────────────────────────────────────────────────────────
  const [sel, setSel] = useState<CellCoord>({ row: 0, col: 0 });
  const [range, setRange] = useState<SelectionRange | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fillDragging, setFillDragging] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const copyBuffer = useRef<CopyBuffer>(null);

  // ── UI state ───────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<"Home" | "Formulas" | "Insert" | "Data" | "View">("Home");
  const [bar, setBar] = useState("");
  const [editingCell, setEditingCell] = useState<CellCoord | null>(null);
  const [saveIndicator, setSaveIndicator] = useState<"idle" | "saving" | "saved">("idle");
  const [showChart, setShowChart] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [frozenRows, setFrozenRows] = useState(0);
  const [frozenCols, setFrozenCols] = useState(0);
  const [formulaSuggest, setFormulaSuggest] = useState<string[]>([]);
  const [showCtxMenu, setShowCtxMenu] = useState<{ x: number; y: number; row: number; col: number } | null>(null);

  // ── Undo/Redo ──────────────────────────────────────────────────────────────
  const undoStack = useRef<SpreadsheetDocument[]>([]);
  const redoStack = useRef<SpreadsheetDocument[]>([]);

  const pushUndo = useCallback((prev: SpreadsheetDocument) => {
    undoStack.current.push(JSON.parse(JSON.stringify(prev)));
    if (undoStack.current.length > 80) undoStack.current.shift();
    redoStack.current = [];
  }, []);

  const undo = useCallback(() => {
    if (!undoStack.current.length) return;
    const prev = undoStack.current.pop()!;
    redoStack.current.push(JSON.parse(JSON.stringify(doc)));
    setDoc(prev); onChange(serializeSpreadsheet(prev));
  }, [doc, onChange]);

  const redo = useCallback(() => {
    if (!redoStack.current.length) return;
    const next = redoStack.current.pop()!;
    undoStack.current.push(JSON.parse(JSON.stringify(doc)));
    setDoc(next); onChange(serializeSpreadsheet(next));
  }, [doc, onChange]);

  // ── HyperFormula engine ─────────────────────────────────────────────────────
  const hf = useMemo(() => {
    const sheetData: Record<string, (string | number | null)[][]> = {};
    doc.sheets.forEach((s) => {
      const grid: (string | number | null)[][] = Array.from({ length: DEFAULT_ROW_COUNT }, () =>
        Array.from({ length: DEFAULT_COL_COUNT }, () => null)
      );
      for (const [key, cell] of Object.entries(s.cells)) {
        const pos = parseCellKey(key);
        if (!pos || pos.row >= DEFAULT_ROW_COUNT || pos.col >= DEFAULT_COL_COUNT) continue;
        const val = cell.v;
        if (val === "" || val === null) { grid[pos.row][pos.col] = null; }
        else if (!isNaN(Number(val)) && !val.startsWith("=")) { grid[pos.row][pos.col] = Number(val); }
        else { grid[pos.row][pos.col] = val; }
      }
      sheetData[s.name] = grid;
    });
    return HyperFormula.buildFromSheets(sheetData, { licenseKey: "gpl-v3" });
  }, [doc]);

  // Sync external content changes
  useEffect(() => {
    const parsed = migrateSpreadsheet(content);
    setDoc(parsed);
    setActiveSheetIdx(Math.min(parsed.activeSheet, parsed.sheets.length - 1));
  }, [content]);

  // ── Computed value via HyperFormula ────────────────────────────────────────
  const getComputed = useCallback((row: number, col: number): string => {
    try {
      const sheetId = hf.getSheetId(sheet.name);
      if (sheetId === undefined) return "";
      const val = hf.getCellValue({ sheet: sheetId, col, row });
      if (val === null || val === undefined) return "";
      if (typeof val === "object" && "type" in val) return `#${val.type}`;
      return String(val);
    } catch { return ""; }
  }, [hf, sheet]);

  // ── Cell accessors ─────────────────────────────────────────────────────────
  const getCell = useCallback((row: number, col: number): CellData =>
    sheet.cells[cellKey(row, col)] ?? { v: "" }, [sheet]);

  const getStyle = useCallback((row: number, col: number): CellStyle =>
    sheet.cells[cellKey(row, col)]?.style ?? {}, [sheet]);

  // ── Commit document update ─────────────────────────────────────────────────
  const commitDoc = useCallback((newDoc: SpreadsheetDocument, addUndo = true) => {
    if (addUndo) pushUndo(doc);
    setDoc(newDoc);
    setSaveIndicator("saving");
    onChange(serializeSpreadsheet(newDoc));
    setTimeout(() => setSaveIndicator("saved"), 300);
    setTimeout(() => setSaveIndicator("idle"), 2000);
  }, [doc, pushUndo, onChange]);

  // ── Cell mutation ──────────────────────────────────────────────────────────
  const setCell = useCallback((row: number, col: number, value: string, style?: Partial<CellStyle>, noUndo = false) => {
    if (readOnly) return;
    const key = cellKey(row, col);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const existing = s.cells[key] ?? { v: "" };
      const newCells = { ...s.cells, [key]: {
        v: value !== undefined ? value : existing.v,
        style: style ? { ...(existing.style ?? {}), ...style } : existing.style,
      }};
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, !noUndo);
  }, [doc, activeSheetIdx, readOnly, commitDoc]);

  // ── Style-only mutation (applies to entire selection range) ────────────────
  const applyStyleToRange = useCallback((style: Partial<CellStyle>) => {
    if (readOnly) return;
    const { minR, maxR, minC, maxC } = normalizeRange(range, sel);
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells = { ...s.cells };
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const key = cellKey(r, c);
          const ex = newCells[key] ?? { v: "" };
          newCells[key] = { ...ex, style: { ...(ex.style ?? {}), ...style } };
        }
      }
      return { ...s, cells: newCells };
    })};
    setDoc(newDoc);
    onChange(serializeSpreadsheet(newDoc));
  }, [doc, activeSheetIdx, range, sel, readOnly, pushUndo, onChange]);

  // ── Formula bar sync ───────────────────────────────────────────────────────
  useEffect(() => {
    setBar(getCell(sel.row, sel.col).v);
    setEditingCell(null);
  }, [sel, sheet, getCell]);

  // ── Formula auto-suggest ───────────────────────────────────────────────────
  const updateSuggest = useCallback((val: string) => {
    if (val.startsWith("=")) {
      const typed = val.slice(1).toUpperCase().split("(")[0];
      if (typed.length > 0) {
        setFormulaSuggest(FORMULA_FUNCTIONS.filter(f => f.startsWith(typed)).slice(0, 8));
        return;
      }
    }
    setFormulaSuggest([]);
  }, []);

  // ── Selection range helpers ────────────────────────────────────────────────
  function normalizeRange(r: SelectionRange | null, anchor: CellCoord) {
    if (!r) return { minR: anchor.row, maxR: anchor.row, minC: anchor.col, maxC: anchor.col };
    return {
      minR: Math.min(r.start.row, r.end.row),
      maxR: Math.max(r.start.row, r.end.row),
      minC: Math.min(r.start.col, r.end.col),
      maxC: Math.max(r.start.col, r.end.col),
    };
  }

  const isInRange = useCallback((row: number, col: number): boolean => {
    const { minR, maxR, minC, maxC } = normalizeRange(range, sel);
    return row >= minR && row <= maxR && col >= minC && col <= maxC;
  }, [range, sel]);

  const selKey = cellKey(sel.row, sel.col);
  const selStyle = getStyle(sel.row, sel.col);

  // ── Selection range label (for name box) ───────────────────────────────────
  const rangeLabel = useMemo(() => {
    if (!range) return selKey;
    const { minR, maxR, minC, maxC } = normalizeRange(range, sel);
    const start = cellKey(minR, minC);
    const end = cellKey(maxR, maxC);
    return start === end ? start : `${start}:${end}`;
  }, [range, sel, selKey]);

  // ── Clipboard: Copy ────────────────────────────────────────────────────────
  const doCopy = useCallback(() => {
    const { minR, maxR, minC, maxC } = normalizeRange(range, sel);
    const buffer: Record<string, CellData> = {};
    let text = "";
    for (let r = minR; r <= maxR; r++) {
      const rowParts: string[] = [];
      for (let c = minC; c <= maxC; c++) {
        const key = cellKey(r, c);
        buffer[cellKey(r - minR, c - minC)] = { ...(sheet.cells[key] ?? { v: "" }) };
        const disp = getCell(r, c).v.startsWith("=") ? getComputed(r, c) : getCell(r, c).v;
        rowParts.push(disp);
      }
      text += rowParts.join("\t") + "\n";
    }
    copyBuffer.current = { cells: buffer, rows: maxR - minR + 1, cols: maxC - minC + 1 };
    navigator.clipboard.writeText(text).catch(() => {});
  }, [range, sel, sheet, getCell, getComputed]);

  // ── Clipboard: Cut ─────────────────────────────────────────────────────────
  const doCut = useCallback(() => {
    if (readOnly) return;
    doCopy();
    const { minR, maxR, minC, maxC } = normalizeRange(range, sel);
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells = { ...s.cells };
      for (let r = minR; r <= maxR; r++)
        for (let c = minC; c <= maxC; c++)
          delete newCells[cellKey(r, c)];
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
  }, [readOnly, doCopy, range, sel, doc, activeSheetIdx, pushUndo, commitDoc]);

  // ── Clipboard: Paste ───────────────────────────────────────────────────────
  const doPaste = useCallback(() => {
    if (readOnly || !copyBuffer.current) return;
    const { cells } = copyBuffer.current;
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells = { ...s.cells };
      for (const [relKey, cell] of Object.entries(cells)) {
        const pos = parseCellKey(relKey);
        if (!pos) continue;
        const nr = sel.row + pos.row;
        const nc = sel.col + pos.col;
        if (nr >= DEFAULT_ROW_COUNT || nc >= DEFAULT_COL_COUNT) continue;
        newCells[cellKey(nr, nc)] = { ...cell };
      }
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
  }, [readOnly, doc, activeSheetIdx, sel, pushUndo, commitDoc]);

  // ── Delete selected range ──────────────────────────────────────────────────
  const deleteRange = useCallback(() => {
    if (readOnly) return;
    const { minR, maxR, minC, maxC } = normalizeRange(range, sel);
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells = { ...s.cells };
      for (let r = minR; r <= maxR; r++)
        for (let c = minC; c <= maxC; c++)
          delete newCells[cellKey(r, c)];
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
    setBar("");
  }, [readOnly, range, sel, doc, activeSheetIdx, pushUndo, commitDoc]);

  // ── Fill Down ──────────────────────────────────────────────────────────────
  const fillDown = useCallback(() => {
    if (readOnly || !range) return;
    const { minR, maxR, minC, maxC } = normalizeRange(range, sel);
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells = { ...s.cells };
      for (let c = minC; c <= maxC; c++) {
        const srcCell = newCells[cellKey(minR, c)] ?? { v: "" };
        for (let r = minR + 1; r <= maxR; r++) {
          newCells[cellKey(r, c)] = { ...srcCell };
        }
      }
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
  }, [readOnly, range, sel, doc, activeSheetIdx, pushUndo, commitDoc]);

  // ── Fill Right ─────────────────────────────────────────────────────────────
  const fillRight = useCallback(() => {
    if (readOnly || !range) return;
    const { minR, maxR, minC, maxC } = normalizeRange(range, sel);
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells = { ...s.cells };
      for (let r = minR; r <= maxR; r++) {
        const srcCell = newCells[cellKey(r, minC)] ?? { v: "" };
        for (let c = minC + 1; c <= maxC; c++) {
          newCells[cellKey(r, c)] = { ...srcCell };
        }
      }
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
  }, [readOnly, range, sel, doc, activeSheetIdx, pushUndo, commitDoc]);

  // ── Insert row ─────────────────────────────────────────────────────────────
  const insertRow = useCallback((atRow: number) => {
    if (readOnly) return;
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells: typeof s.cells = {};
      for (const [key, cell] of Object.entries(s.cells)) {
        const pos = parseCellKey(key);
        if (!pos) continue;
        if (pos.row >= atRow) newCells[cellKey(pos.row + 1, pos.col)] = cell;
        else newCells[key] = cell;
      }
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
  }, [readOnly, doc, activeSheetIdx, pushUndo, commitDoc]);

  // ── Delete row ─────────────────────────────────────────────────────────────
  const deleteRow = useCallback((atRow: number) => {
    if (readOnly) return;
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells: typeof s.cells = {};
      for (const [key, cell] of Object.entries(s.cells)) {
        const pos = parseCellKey(key);
        if (!pos || pos.row === atRow) continue;
        if (pos.row > atRow) newCells[cellKey(pos.row - 1, pos.col)] = cell;
        else newCells[key] = cell;
      }
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
  }, [readOnly, doc, activeSheetIdx, pushUndo, commitDoc]);

  // ── Insert column ──────────────────────────────────────────────────────────
  const insertCol = useCallback((atCol: number) => {
    if (readOnly) return;
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells: typeof s.cells = {};
      for (const [key, cell] of Object.entries(s.cells)) {
        const pos = parseCellKey(key);
        if (!pos) continue;
        if (pos.col >= atCol) newCells[cellKey(pos.row, pos.col + 1)] = cell;
        else newCells[key] = cell;
      }
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
  }, [readOnly, doc, activeSheetIdx, pushUndo, commitDoc]);

  // ── Delete column ──────────────────────────────────────────────────────────
  const deleteCol = useCallback((atCol: number) => {
    if (readOnly) return;
    pushUndo(doc);
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const newCells: typeof s.cells = {};
      for (const [key, cell] of Object.entries(s.cells)) {
        const pos = parseCellKey(key);
        if (!pos || pos.col === atCol) continue;
        if (pos.col > atCol) newCells[cellKey(pos.row, pos.col - 1)] = cell;
        else newCells[key] = cell;
      }
      return { ...s, cells: newCells };
    })};
    commitDoc(newDoc, false);
  }, [readOnly, doc, activeSheetIdx, pushUndo, commitDoc]);

  // ── Autosum ────────────────────────────────────────────────────────────────
  const autosum = useCallback(() => {
    if (readOnly) return;
    // Find the last non-empty cell above current selection column
    let topRow = sel.row - 1;
    while (topRow >= 0 && getCell(topRow, sel.col).v.trim() !== "") topRow--;
    const fromRow = topRow + 1;
    const formula = `=SUM(${cellKey(fromRow, sel.col)}:${cellKey(sel.row - 1, sel.col)})`;
    setCell(sel.row, sel.col, formula);
    setBar(formula);
  }, [readOnly, sel, getCell, setCell]);

  // ── Sheet management ───────────────────────────────────────────────────────
  const addSheet = useCallback(() => {
    if (readOnly) return;
    const name = `Sheet ${doc.sheets.length + 1}`;
    const newDoc: SpreadsheetDocument = {
      ...doc,
      sheets: [...doc.sheets, { id: `sheet-${Date.now()}`, name, cells: {} }],
      activeSheet: doc.sheets.length,
    };
    commitDoc(newDoc);
    setActiveSheetIdx(newDoc.sheets.length - 1);
  }, [doc, readOnly, commitDoc]);

  const deleteSheet = useCallback((idx: number) => {
    if (readOnly || doc.sheets.length <= 1) return;
    const newSheets = doc.sheets.filter((_, i) => i !== idx);
    const newIdx = Math.min(activeSheetIdx, newSheets.length - 1);
    const newDoc: SpreadsheetDocument = { ...doc, sheets: newSheets, activeSheet: newIdx };
    commitDoc(newDoc);
    setActiveSheetIdx(newIdx);
  }, [doc, activeSheetIdx, readOnly, commitDoc]);

  const renameSheet = useCallback((idx: number, name: string) => {
    if (readOnly) return;
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => i === idx ? { ...s, name } : s) };
    commitDoc(newDoc);
  }, [doc, readOnly, commitDoc]);

  // ── Sort column ────────────────────────────────────────────────────────────
  const sortColumn = (asc: boolean) => {
    pushUndo(doc);
    const c = sel.col;
    const entries: { row: number; data: CellData }[] = [];
    for (let r = 0; r < DEFAULT_ROW_COUNT; r++) {
      const d = getCell(r, c);
      if (d.v.trim()) entries.push({ row: r, data: d });
    }
    entries.sort((a, b) => {
      const na = parseFloat(a.data.v), nb = parseFloat(b.data.v);
      if (!isNaN(na) && !isNaN(nb)) return asc ? na - nb : nb - na;
      return asc ? a.data.v.localeCompare(b.data.v) : b.data.v.localeCompare(a.data.v);
    });
    const newDoc = { ...doc, sheets: doc.sheets.map((s, i) => {
      if (i !== activeSheetIdx) return s;
      const nc = { ...s.cells };
      entries.forEach((entry, idx) => { nc[cellKey(idx, c)] = entry.data; });
      return { ...s, cells: nc };
    })};
    commitDoc(newDoc, false);
  };

  // ── Mouse handlers (range selection + fill handle) ─────────────────────────
  const handleCellMouseDown = useCallback((e: React.MouseEvent, row: number, col: number) => {
    if (e.button !== 0) return;
    if (e.shiftKey && range) {
      setRange(r => r ? { ...r, end: { row, col } } : { start: sel, end: { row, col } });
    } else {
      setSel({ row, col });
      setRange({ start: { row, col }, end: { row, col } });
      setIsDragging(true);
      setEditingCell(null);
    }
    e.preventDefault();
  }, [range, sel]);

  const handleCellMouseEnter = useCallback((row: number, col: number) => {
    if (isDragging) {
      setRange(r => r ? { ...r, end: { row, col } } : null);
    }
    if (fillDragging) {
      const { minR: _minR, maxR, minC: _minC, maxC } = normalizeRange(range, sel);
      if (row > maxR) setRange(r => r ? { ...r, end: { row, col: maxC } } : null);
      else if (col > maxC) setRange(r => r ? { ...r, end: { row: maxR, col } } : null);
    }
  }, [isDragging, fillDragging, range, sel]);

  const handleCellDoubleClick = useCallback((row: number, col: number) => {
    if (!readOnly) { setSel({ row, col }); setEditingCell({ row, col }); }
  }, [readOnly]);

  useEffect(() => {
    const up = () => { setIsDragging(false); setFillDragging(false); };
    window.addEventListener("mouseup", up);
    return () => window.removeEventListener("mouseup", up);
  }, []);

  // ── Context menu ───────────────────────────────────────────────────────────
  const handleContextMenu = useCallback((e: React.MouseEvent, row: number, col: number) => {
    e.preventDefault();
    setShowCtxMenu({ x: e.clientX, y: e.clientY, row, col });
  }, []);

  useEffect(() => {
    const close = () => setShowCtxMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────
  const handleGridKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (editingCell) return; // Let input handle it
    const { row, col } = sel;
    const mod = e.ctrlKey || e.metaKey;

    if (mod) {
      switch (e.key.toLowerCase()) {
        case "z": e.preventDefault(); e.shiftKey ? redo() : undo(); return;
        case "y": e.preventDefault(); redo(); return;
        case "c": e.preventDefault(); doCopy(); return;
        case "x": e.preventDefault(); doCut(); return;
        case "v": e.preventDefault(); doPaste(); return;
        case "b": e.preventDefault(); applyStyleToRange({ bold: !selStyle.bold }); return;
        case "i": e.preventDefault(); applyStyleToRange({ italic: !selStyle.italic }); return;
        case "a": e.preventDefault();
          setRange({ start: { row: 0, col: 0 }, end: { row: DEFAULT_ROW_COUNT - 1, col: DEFAULT_COL_COUNT - 1 } });
          return;
      }
    }

    const move = (nr: number, nc: number, extend = false) => {
      const bounded = { row: Math.max(0, Math.min(DEFAULT_ROW_COUNT - 1, nr)), col: Math.max(0, Math.min(DEFAULT_COL_COUNT - 1, nc)) };
      setSel(bounded);
      if (extend) { setRange(r => r ? { ...r, end: bounded } : { start: sel, end: bounded }); }
      else setRange(null);
    };

    switch (e.key) {
      case "ArrowUp":    e.preventDefault(); move(row - 1, col, e.shiftKey); break;
      case "ArrowDown":  e.preventDefault(); move(row + 1, col, e.shiftKey); break;
      case "ArrowLeft":  e.preventDefault(); move(row, col - 1, e.shiftKey); break;
      case "ArrowRight": e.preventDefault(); move(row, col + 1, e.shiftKey); break;
      case "Tab":        e.preventDefault(); move(row, col + (e.shiftKey ? -1 : 1)); break;
      case "Enter":      e.preventDefault(); e.shiftKey ? move(row - 1, col) : move(row + 1, col); break;
      case "Delete": case "Backspace": deleteRange(); break;
      case "F2": setEditingCell(sel); break;
      case "Escape": setRange(null); setEditingCell(null); break;
      default:
        if (!mod && e.key.length === 1) {
          setEditingCell(sel);
          setBar(e.key);
          setCell(sel.row, sel.col, e.key);
        }
    }
  }, [sel, editingCell, selStyle, range, undo, redo, doCopy, doCut, doPaste, applyStyleToRange, deleteRange, setCell]);

  // ── Formula insert shortcut ────────────────────────────────────────────────
  const insertFormula = (fn: string) => {
    const f = `=${fn}(A1:A10)`;
    setBar(f); setCell(sel.row, sel.col, f);
  };

  // ── Chart data ─────────────────────────────────────────────────────────────
  const chartData = useMemo(() => {
    const items: { label: string; value: number }[] = [];
    for (let r = 0; r < 8; r++) {
      const lbl = getCell(r, 0).v || `Row ${r + 1}`;
      const raw = getCell(r, 1).v || "0";
      const computed = raw.startsWith("=") ? getComputed(r, 1) : raw;
      const val = parseFloat(computed) || 0;
      if (val > 0) items.push({ label: lbl, value: val });
    }
    return items;
  }, [getCell, getComputed]);

  const maxChartVal = Math.max(...chartData.map(d => d.value), 1);
  const colLabels = useMemo(() => generateColumnLabels(DEFAULT_COL_COUNT), []);
  const cellCount = Object.values(sheet.cells).filter(c => c.v.trim()).length;

  const displayVal = (row: number, col: number): string => {
    const cell = getCell(row, col);
    const style = cell.style ?? {};
    let disp = cell.v.startsWith("=") ? getComputed(row, col) : cell.v;
    if (style.numberFormat === "currency" && !isNaN(Number(disp)))
      disp = `₦${Number(disp).toLocaleString("en-NG", { minimumFractionDigits: 2 })}`;
    else if (style.numberFormat === "percent" && !isNaN(Number(disp)))
      disp = `${(Number(disp) * 100).toFixed(1)}%`;
    else if (style.numberFormat === "0.00" && !isNaN(Number(disp)))
      disp = Number(disp).toFixed(2);
    else if (style.numberFormat === "#,##0" && !isNaN(Number(disp)))
      disp = Number(disp).toLocaleString();
    return disp;
  };

  // Freeze range helpers
  const { minR: selMinR, maxR: selMaxR, minC: selMinC, maxC: selMaxC } = normalizeRange(range, sel);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div
      className="flex flex-col h-full bg-white select-none outline-none"
      tabIndex={0}
      onKeyDown={handleGridKeyDown}
      ref={gridRef}
    >
      {/* ── Ribbon ── */}
      <div className="bg-white border-b border-slate-200 shrink-0">
        {/* Tabs */}
        <div className="flex border-b border-slate-100 px-3 pt-1 gap-1">
          {(["Home", "Formulas", "Insert", "Data", "View"] as const).map(tab => (
            <button key={tab} type="button" onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 text-[11px] font-black uppercase tracking-wider rounded-t border-b-2 transition-all ${
                activeTab === tab
                  ? "border-emerald-600 text-emerald-700 bg-emerald-50/50"
                  : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"
              }`}>
              {tab}
            </button>
          ))}
        </div>

        {/* Toolbar content */}
        <div className="flex flex-wrap items-center gap-1 px-3 py-1.5 min-h-[44px]">

          {/* ── HOME ── */}
          {activeTab === "Home" && (<>
            <ToolBtn icon={Undo2} label="Undo (Ctrl+Z)" onClick={undo} disabled={!undoStack.current.length} />
            <ToolBtn icon={Redo2} label="Redo (Ctrl+Y)" onClick={redo} disabled={!redoStack.current.length} />
            <ToolSep />
            <ToolBtn icon={Copy} label="Copy (Ctrl+C)" onClick={doCopy} />
            <ToolBtn icon={Scissors} label="Cut (Ctrl+X)" onClick={doCut} disabled={readOnly} />
            <ToolBtn icon={Clipboard} label="Paste (Ctrl+V)" onClick={doPaste} disabled={readOnly} />
            <ToolSep />
            <ToolBtn icon={Bold} label="Bold (Ctrl+B)" onClick={() => applyStyleToRange({ bold: !selStyle.bold })} active={!!selStyle.bold} disabled={readOnly} />
            <ToolBtn icon={Italic} label="Italic (Ctrl+I)" onClick={() => applyStyleToRange({ italic: !selStyle.italic })} active={!!selStyle.italic} disabled={readOnly} />
            <ToolBtn icon={Underline} label="Underline" onClick={() => applyStyleToRange({ underline: !selStyle.underline })} active={!!selStyle.underline} disabled={readOnly} />
            <ToolSep />
            <ToolBtn icon={AlignLeft} label="Align Left" onClick={() => applyStyleToRange({ align: "left" })} active={selStyle.align === "left"} disabled={readOnly} />
            <ToolBtn icon={AlignCenter} label="Align Center" onClick={() => applyStyleToRange({ align: "center" })} active={selStyle.align === "center"} disabled={readOnly} />
            <ToolBtn icon={AlignRight} label="Align Right" onClick={() => applyStyleToRange({ align: "right" })} active={selStyle.align === "right"} disabled={readOnly} />
            <ToolSep />
            <ColorPicker colors={TEXT_COLORS} onSelect={c => applyStyleToRange({ color: c })}
              icon={() => <span className="text-[10px] font-black" style={{ color: selStyle.color || "#000" }}>A</span>}
              label="Text Color" heading="Text Color" />
            <ColorPicker colors={CELL_BG_COLORS} onSelect={c => applyStyleToRange({ bgColor: c })}
              icon={() => <div className="h-3 w-3 rounded border border-slate-300" style={{ backgroundColor: selStyle.bgColor || "#fff" }} />}
              label="Fill Color" heading="Cell Fill" />
            <ToolSep />
            <select onChange={e => applyStyleToRange({ numberFormat: e.target.value })} defaultValue=""
              disabled={readOnly}
              className="h-7 border border-slate-200 rounded text-[11px] px-1.5 bg-white text-slate-700 outline-none focus:border-emerald-500 cursor-pointer">
              <option value="">Format</option>
              <option value="0.00">Decimal (0.00)</option>
              <option value="#,##0">Thousands (#,##0)</option>
              <option value="currency">Currency (₦)</option>
              <option value="percent">Percent (%)</option>
            </select>
            <ToolSep />
            <button type="button" onClick={autosum} disabled={readOnly}
              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded text-xs font-black text-emerald-800">
              Σ Autosum
            </button>
          </>)}

          {/* ── FORMULAS ── */}
          {activeTab === "Formulas" && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Quick Insert:</span>
              {["SUM","AVERAGE","COUNT","COUNTA","MAX","MIN","IF","ROUND","COUNTIF","SUMIF","VLOOKUP","HLOOKUP","INDEX","MATCH","CONCATENATE","TODAY","IFERROR"].map(fn => (
                <button key={fn} type="button" onClick={() => insertFormula(fn)}
                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 rounded text-xs font-mono font-bold">
                  ={fn}()
                </button>
              ))}
            </div>
          )}

          {/* ── INSERT ── */}
          {activeTab === "Insert" && (
            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" onClick={() => insertRow(sel.row)} disabled={readOnly}
                className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1">
                <Plus className="h-3 w-3" /> Insert Row Above
              </button>
              <button type="button" onClick={() => deleteRow(sel.row)} disabled={readOnly}
                className="px-2.5 py-1 bg-red-50 hover:bg-red-100 border border-red-200 rounded text-xs font-bold text-red-700 flex items-center gap-1">
                <X className="h-3 w-3" /> Delete Row
              </button>
              <ToolSep />
              <button type="button" onClick={() => insertCol(sel.col)} disabled={readOnly}
                className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1">
                <Plus className="h-3 w-3" /> Insert Column Left
              </button>
              <button type="button" onClick={() => deleteCol(sel.col)} disabled={readOnly}
                className="px-2.5 py-1 bg-red-50 hover:bg-red-100 border border-red-200 rounded text-xs font-bold text-red-700 flex items-center gap-1">
                <X className="h-3 w-3" /> Delete Column
              </button>
              <ToolSep />
              <button type="button" onClick={() => setShowChart(v => !v)}
                className={`px-2.5 py-1 rounded text-xs font-bold border flex items-center gap-1.5 transition-all ${
                  showChart ? "bg-emerald-600 text-white border-emerald-600" : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}>
                <BarChart3 className="h-3.5 w-3.5" />
                {showChart ? "Hide Chart" : "Bar Chart (cols A & B)"}
              </button>
            </div>
          )}

          {/* ── DATA ── */}
          {activeTab === "Data" && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-black uppercase text-slate-400">Fill:</span>
              <button type="button" onClick={fillDown} disabled={readOnly || !range}
                className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1 disabled:opacity-40">
                <ArrowDownToLine className="h-3 w-3" /> Fill Down (Ctrl+D)
              </button>
              <button type="button" onClick={fillRight} disabled={readOnly || !range}
                className="px-2.5 py-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded text-xs font-bold text-slate-700 flex items-center gap-1 disabled:opacity-40">
                <ArrowRightToLine className="h-3 w-3" /> Fill Right (Ctrl+R)
              </button>
              <ToolSep />
              <span className="text-[10px] font-black uppercase text-slate-400">Sort:</span>
              <button type="button" onClick={() => sortColumn(true)}
                className="px-2.5 py-1 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded text-xs font-bold text-slate-700">
                Sort A→Z
              </button>
              <button type="button" onClick={() => sortColumn(false)}
                className="px-2.5 py-1 bg-slate-50 hover:bg-emerald-50 border border-slate-200 rounded text-xs font-bold text-slate-700">
                Sort Z→A
              </button>
              <ToolSep />
              <button type="button" onClick={() => {
                pushUndo(doc);
                const nd = { ...doc, sheets: doc.sheets.map((s, i) => i === activeSheetIdx ? { ...s, cells: {} } : s) };
                commitDoc(nd, false);
              }}
                className="px-2.5 py-1 bg-red-50 border border-red-200 rounded text-xs font-bold text-red-700">
                Clear Sheet
              </button>
            </div>
          )}

          {/* ── VIEW ── */}
          {activeTab === "View" && (
            <div className="flex items-center gap-3 flex-wrap">
              <button type="button" onClick={() => setShowGrid(v => !v)}
                className={`px-2.5 py-1 rounded text-xs font-bold border transition-all ${
                  showGrid ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-slate-50 text-slate-600 border-slate-200"
                }`}>
                Gridlines: {showGrid ? "ON" : "OFF"}
              </button>
              <ToolSep />
              <span className="text-[10px] font-black uppercase text-slate-400">Freeze:</span>
              <button type="button"
                onClick={() => setFrozenRows(r => r ? 0 : sel.row + 1)}
                className={`px-2.5 py-1 rounded text-xs font-bold border transition-all flex items-center gap-1 ${
                  frozenRows ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-slate-50 text-slate-600 border-slate-200"
                }`}>
                <PinIcon className="h-3 w-3" />
                {frozenRows ? `Frozen (${frozenRows} rows) — Click to Unfreeze` : "Freeze Rows Here"}
              </button>
              <button type="button"
                onClick={() => setFrozenCols(c => c ? 0 : sel.col + 1)}
                className={`px-2.5 py-1 rounded text-xs font-bold border transition-all flex items-center gap-1 ${
                  frozenCols ? "bg-blue-50 text-blue-700 border-blue-200" : "bg-slate-50 text-slate-600 border-slate-200"
                }`}>
                <PinIcon className="h-3 w-3 rotate-90" />
                {frozenCols ? `Frozen (${frozenCols} cols) — Click to Unfreeze` : "Freeze Columns Here"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Formula Bar ── */}
      <div className="flex items-center gap-2 px-3 py-1 bg-slate-50 border-b border-slate-200 shrink-0 relative">
        <div className="h-7 min-w-[80px] px-2 border border-slate-200 rounded bg-white flex items-center justify-center text-xs font-bold text-slate-600">
          {rangeLabel}
        </div>
        <span className="text-slate-400 font-mono text-sm px-1 font-bold">ƒx</span>
        <input
          className="flex-1 h-7 border border-slate-200 rounded bg-white px-2 text-xs font-mono text-slate-700 outline-none focus:border-emerald-500"
          value={bar}
          readOnly={readOnly}
          onChange={e => {
            const v = e.target.value;
            setBar(v);
            setCell(sel.row, sel.col, v, undefined, true);
            updateSuggest(v);
          }}
          onKeyDown={e => {
            if (e.key === "Enter") { setFormulaSuggest([]); }
          }}
          placeholder="Enter value or formula (e.g. =SUM(A1:A10), =IF(A1>5,&quot;Yes&quot;,&quot;No&quot;))"
        />
        {/* Formula auto-suggest dropdown */}
        {formulaSuggest.length > 0 && (
          <div className="absolute left-32 top-full mt-0.5 z-50 bg-white border border-slate-200 rounded-lg shadow-xl min-w-[180px]">
            {formulaSuggest.map(fn => (
              <button key={fn} type="button"
                onClick={() => {
                  const v = `=${fn}(`;
                  setBar(v); setCell(sel.row, sel.col, v, undefined, true);
                  setFormulaSuggest([]);
                }}
                className="w-full text-left px-3 py-1.5 text-xs font-mono hover:bg-emerald-50 hover:text-emerald-700 text-slate-700">
                {fn}
              </button>
            ))}
          </div>
        )}
        {saveIndicator === "saving" && <span className="text-[10px] font-bold text-amber-600 animate-pulse ml-2">Saving...</span>}
        {saveIndicator === "saved" && <span className="text-[10px] font-bold text-emerald-600 ml-2">Saved ✓</span>}
      </div>

      {/* ── Chart Preview ── */}
      {showChart && chartData.length > 0 && (
        <div className="px-4 py-3 bg-emerald-50/60 border-b border-emerald-200 shrink-0">
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs font-black text-emerald-900 uppercase tracking-wider flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-emerald-600" /> Bar Chart (Columns A & B)
            </p>
            <button type="button" onClick={() => setShowChart(false)} className="text-emerald-700 hover:text-emerald-900">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="h-24 flex items-end gap-2">
            {chartData.map((d, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-0.5 h-full justify-end">
                <span className="text-[9px] font-bold text-emerald-800">{d.value}</span>
                <div className="w-full bg-emerald-500 hover:bg-emerald-400 rounded-t transition-all"
                  style={{ height: `${Math.max(6, (d.value / maxChartVal) * 100)}%` }} />
                <span className="text-[8px] font-black text-slate-600 truncate max-w-[56px] text-center">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Grid ── */}
      <div className="flex-1 overflow-auto" onMouseLeave={() => { if (isDragging) setIsDragging(false); }}>
        <table className="border-collapse text-xs table-fixed">
          <thead className="sticky top-0 z-20">
            <tr>
              {/* Corner */}
              <th className="sticky left-0 z-30 w-10 h-6 bg-slate-100 border border-slate-300 text-slate-400 font-bold text-[10px] cursor-pointer"
                onClick={() => { setSel({ row: 0, col: 0 }); setRange({ start: { row: 0, col: 0 }, end: { row: DEFAULT_ROW_COUNT - 1, col: DEFAULT_COL_COUNT - 1 } }); }}>
                ⊞
              </th>
              {colLabels.map((label, c) => (
                <th key={c}
                  className={`w-24 h-6 border border-slate-300 text-[10px] font-bold cursor-pointer transition-colors select-none
                    ${c < frozenCols ? "sticky z-20 bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}
                    ${c >= selMinC && c <= selMaxC ? "!bg-emerald-200 text-emerald-900" : ""}`}
                  style={{ left: c < frozenCols ? `${40 + c * 96}px` : undefined }}
                  onClick={() => { setSel({ row: 0, col: c }); setRange({ start: { row: 0, col: c }, end: { row: DEFAULT_ROW_COUNT - 1, col: c } }); }}
                  onContextMenu={e => { e.preventDefault(); setShowCtxMenu({ x: e.clientX, y: e.clientY, row: -1, col: c }); }}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: DEFAULT_ROW_COUNT }, (_, r) => (
              <tr key={r}
                className={r < frozenRows ? "sticky z-10 bg-white" : ""}
                style={{ top: r < frozenRows ? `${24 + r * 24}px` : undefined }}
              >
                {/* Row header */}
                <td
                  className={`sticky left-0 z-10 w-10 h-6 border border-slate-300 text-center text-[10px] font-bold cursor-pointer transition-colors select-none
                    ${r < frozenRows ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-400 hover:bg-slate-200"}
                    ${r >= selMinR && r <= selMaxR ? "!bg-emerald-200 text-emerald-900" : ""}`}
                  onClick={() => { setSel({ row: r, col: 0 }); setRange({ start: { row: r, col: 0 }, end: { row: r, col: DEFAULT_COL_COUNT - 1 } }); }}
                  onContextMenu={e => { e.preventDefault(); setShowCtxMenu({ x: e.clientX, y: e.clientY, row: r, col: -1 }); }}
                >
                  {r + 1}
                </td>

                {colLabels.map((_, c) => {
                  const cell = getCell(r, c);
                  const style = cell.style ?? {};
                  const isActive = sel.row === r && sel.col === c;
                  const isSelected = isInRange(r, c);
                  const isEditing = editingCell?.row === r && editingCell?.col === c;
                  const isFillCorner = isActive && r === selMaxR && c === selMaxC;
                  const disp = displayVal(r, c);

                  return (
                    <td
                      key={c}
                      className={`relative h-6 text-xs truncate px-1 transition-colors
                        ${showGrid ? "border border-slate-200" : "border-transparent"}
                        ${c < frozenCols ? "sticky z-10" : ""}
                        ${isActive ? "ring-2 ring-emerald-500 ring-inset z-10" : ""}
                        ${isSelected && !isActive ? "bg-emerald-100/40" : ""}
                        ${r < frozenRows && c < frozenCols ? "z-20" : ""}`}
                      style={{
                        backgroundColor: isActive ? undefined : style.bgColor || undefined,
                        left: c < frozenCols ? `${40 + c * 96}px` : undefined,
                        width: "96px",
                      }}
                      onMouseDown={e => handleCellMouseDown(e, r, c)}
                      onMouseEnter={() => handleCellMouseEnter(r, c)}
                      onDoubleClick={() => handleCellDoubleClick(r, c)}
                      onContextMenu={e => handleContextMenu(e, r, c)}
                    >
                      {isEditing || (isActive && !readOnly) ? (
                        <input
                          autoFocus
                          className="absolute inset-0 w-full h-full px-1 outline-none bg-white text-xs ring-2 ring-emerald-500 z-20"
                          value={cell.v}
                          onChange={e => {
                            const v = e.target.value;
                            setCell(r, c, v, undefined, true);
                            setBar(v);
                            updateSuggest(v);
                          }}
                          onKeyDown={e => {
                            if (e.key === "Enter") { setEditingCell(null); setSel({ row: r + 1, col: c }); setRange(null); e.preventDefault(); }
                            else if (e.key === "Tab") { setEditingCell(null); setSel({ row: r, col: c + 1 }); setRange(null); e.preventDefault(); }
                            else if (e.key === "Escape") { setEditingCell(null); e.preventDefault(); }
                            else if (e.key === "ArrowUp" && !editingCell) { setSel({ row: r - 1, col: c }); e.preventDefault(); }
                            else if (e.key === "ArrowDown" && !editingCell) { setSel({ row: r + 1, col: c }); e.preventDefault(); }
                          }}
                          onBlur={() => { setEditingCell(null); setCell(r, c, cell.v); }}
                          style={{
                            fontWeight: style.bold ? "bold" : "normal",
                            fontStyle: style.italic ? "italic" : "normal",
                            textDecoration: style.underline ? "underline" : "none",
                            textAlign: style.align || "left",
                            color: style.color || undefined,
                          }}
                        />
                      ) : (
                        <span className="block truncate pointer-events-none" style={{
                          fontWeight: style.bold ? "bold" : "normal",
                          fontStyle: style.italic ? "italic" : "normal",
                          textDecoration: style.underline ? "underline" : "none",
                          textAlign: style.align || "left",
                          color: style.color || undefined,
                        }}>
                          {disp}
                        </span>
                      )}

                      {/* Fill handle: bottom-right corner of the active+selection end */}
                      {isFillCorner && !readOnly && (
                        <div
                          className="absolute bottom-0 right-0 h-2.5 w-2.5 bg-emerald-600 cursor-crosshair z-30 translate-x-1/2 translate-y-1/2"
                          onMouseDown={e => { e.stopPropagation(); setFillDragging(true); }}
                          title="Drag to fill"
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Sheet Tabs ── */}
      <div className="h-7 bg-slate-50 border-t border-slate-200 flex items-center px-2 gap-1 shrink-0 overflow-x-auto">
        {doc.sheets.map((s, idx) => (
          <div key={s.id} className="flex items-center shrink-0">
            <button type="button"
              onClick={() => { setActiveSheetIdx(idx); setSel({ row: 0, col: 0 }); setRange(null); setBar(""); }}
              onDoubleClick={() => {
                if (readOnly) return;
                const name = prompt("Rename sheet:", s.name);
                if (name?.trim()) renameSheet(idx, name.trim());
              }}
              className={`px-3 py-1 text-[10px] font-bold rounded-t transition-all ${
                activeSheetIdx === idx
                  ? "bg-white text-emerald-700 border border-b-0 border-slate-200 -mb-px shadow-sm"
                  : "text-slate-500 hover:text-slate-700 hover:bg-slate-100"
              }`}>
              {s.name}
            </button>
            {doc.sheets.length > 1 && !readOnly && (
              <button type="button" onClick={e => { e.stopPropagation(); deleteSheet(idx); }}
                className="h-4 w-4 text-slate-400 hover:text-red-500 flex items-center justify-center">
                <X className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        ))}
        {!readOnly && (
          <button type="button" onClick={addSheet} title="Add sheet"
            className="h-5 w-5 rounded bg-slate-200 hover:bg-emerald-200 text-slate-500 hover:text-emerald-700 flex items-center justify-center ml-1 shrink-0">
            <Plus className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* ── Status Bar ── */}
      <div className="h-6 bg-emerald-700 flex items-center px-4 gap-4 shrink-0 text-white">
        <span className="text-[10px] font-bold">Cell: {selKey}</span>
        <span className="text-[10px] text-white/40">|</span>
        {range && <><span className="text-[10px] font-bold text-emerald-200">Selected: {rangeLabel}</span><span className="text-[10px] text-white/40">|</span></>}
        <span className="text-[10px] font-bold">Used: {cellCount}</span>
        <span className="text-[10px] text-white/40">|</span>
        <span className="text-[10px] font-bold">{sheet.name}</span>
        {frozenRows > 0 && <><span className="text-[10px] text-white/40">|</span><span className="text-[10px] text-emerald-300 font-bold flex items-center gap-1"><PinIcon className="h-2.5 w-2.5" /> {frozenRows}R frozen</span></>}
        {frozenCols > 0 && <><span className="text-[10px] text-white/40">|</span><span className="text-[10px] text-emerald-300 font-bold flex items-center gap-1"><PinIcon className="h-2.5 w-2.5" /> {frozenCols}C frozen</span></>}
        <span className="text-[10px] text-white/40 ml-auto">HyperFormula • 400+ Functions</span>
      </div>

      {/* ── Context Menu ── */}
      {showCtxMenu && (
        <div className="fixed z-50 bg-white border border-slate-200 rounded-xl shadow-2xl py-1.5 min-w-[180px] text-xs font-bold"
          style={{ top: showCtxMenu.y, left: showCtxMenu.x }}>
          {showCtxMenu.row >= 0 && (<>
            <button className="w-full text-left px-4 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
              onClick={() => { insertRow(showCtxMenu.row); setShowCtxMenu(null); }}>
              <Plus className="h-3 w-3" /> Insert Row Above
            </button>
            <button className="w-full text-left px-4 py-1.5 hover:bg-red-50 text-red-700 flex items-center gap-2"
              onClick={() => { deleteRow(showCtxMenu.row); setShowCtxMenu(null); }}>
              <X className="h-3 w-3" /> Delete Row {showCtxMenu.row + 1}
            </button>
          </>)}
          {showCtxMenu.col >= 0 && (<>
            <button className="w-full text-left px-4 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
              onClick={() => { insertCol(showCtxMenu.col); setShowCtxMenu(null); }}>
              <Plus className="h-3 w-3" /> Insert Column Left
            </button>
            <button className="w-full text-left px-4 py-1.5 hover:bg-red-50 text-red-700 flex items-center gap-2"
              onClick={() => { deleteCol(showCtxMenu.col); setShowCtxMenu(null); }}>
              <X className="h-3 w-3" /> Delete Column
            </button>
          </>)}
          {showCtxMenu.row >= 0 && showCtxMenu.col >= 0 && (
            <div className="border-t border-slate-100 mt-1 pt-1">
              <button className="w-full text-left px-4 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                onClick={() => { doCopy(); setShowCtxMenu(null); }}>
                <Copy className="h-3 w-3" /> Copy
              </button>
              <button className="w-full text-left px-4 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                onClick={() => { doCut(); setShowCtxMenu(null); }}>
                <Scissors className="h-3 w-3" /> Cut
              </button>
              <button className="w-full text-left px-4 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-slate-700"
                onClick={() => { doPaste(); setShowCtxMenu(null); }}>
                <Clipboard className="h-3 w-3" /> Paste
              </button>
              <button className="w-full text-left px-4 py-1.5 hover:bg-red-50 text-red-700 flex items-center gap-2 border-t border-slate-100 mt-1 pt-1.5"
                onClick={() => { deleteRange(); setShowCtxMenu(null); }}>
                <X className="h-3 w-3" /> Clear Cell(s)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
