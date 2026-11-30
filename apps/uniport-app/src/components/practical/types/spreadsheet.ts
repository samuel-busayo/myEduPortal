// ── Spreadsheet Data Model (v2) ──────────────────────────────────────────────

export interface SpreadsheetDocument {
  version: 2;
  sheets: Sheet[];
  activeSheet: number;
  meta: { createdAt: string; updatedAt: string };
}

export interface Sheet {
  id: string;
  name: string;
  cells: Record<string, CellData>;  // "A1" -> CellData
  colWidths?: Record<number, number>;
  rowHeights?: Record<number, number>;
  frozenRows?: number;
  frozenCols?: number;
}

export interface CellData {
  v: string;          // raw value or formula text
  style?: CellStyle;  // formatting metadata
}

export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  align?: "left" | "center" | "right";
  fontFamily?: string;
  fontSize?: number;
  color?: string;
  bgColor?: string;
  borderTop?: string;
  borderBottom?: string;
  borderLeft?: string;
  borderRight?: string;
  numberFormat?: string;  // "currency" | "percent" | "date" | "0.00" | "#,##0"
  wrap?: boolean;
  merge?: { rows: number; cols: number };
}

// ── Defaults ─────────────────────────────────────────────────────────────────

export const DEFAULT_SHEET: Sheet = {
  id: "sheet-1",
  name: "Sheet 1",
  cells: {},
};

export function createEmptyDocument(): SpreadsheetDocument {
  return {
    version: 2,
    sheets: [{ ...DEFAULT_SHEET }],
    activeSheet: 0,
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  };
}

// ── Grid Constants ───────────────────────────────────────────────────────────

export const DEFAULT_COL_COUNT = 26;   // A-Z initially
export const DEFAULT_ROW_COUNT = 50;
export const DEFAULT_COL_WIDTH = 96;   // px
export const DEFAULT_ROW_HEIGHT = 24;  // px
