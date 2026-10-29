// ── Column label utilities ───────────────────────────────────────────────────
// Handles multi-letter column labels: A, B, ... Z, AA, AB, ... AZ, BA, ...

/**
 * Convert a 0-based column index to an Excel-style label.
 * 0 → "A", 25 → "Z", 26 → "AA", 27 → "AB", ...
 */
export function colIndexToLabel(index: number): string {
  let label = "";
  let n = index;
  while (n >= 0) {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  }
  return label;
}

/**
 * Convert an Excel-style column label to a 0-based index.
 * "A" → 0, "Z" → 25, "AA" → 26, "AB" → 27, ...
 */
export function colLabelToIndex(label: string): number {
  let index = 0;
  for (let i = 0; i < label.length; i++) {
    index = index * 26 + (label.charCodeAt(i) - 64);
  }
  return index - 1;
}

/**
 * Build a cell key from row (0-based) and column (0-based) indices.
 * (0, 0) → "A1", (9, 26) → "AA10"
 */
export function cellKey(row: number, col: number): string {
  return `${colIndexToLabel(col)}${row + 1}`;
}

/**
 * Parse a cell key into { col, row } (both 0-based).
 * "A1"  → { col: 0, row: 0 }
 * "AA10" → { col: 26, row: 9 }
 */
export function parseCellKey(key: string): { col: number; row: number } | null {
  const match = key.match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  return {
    col: colLabelToIndex(match[1]),
    row: parseInt(match[2], 10) - 1,
  };
}

/**
 * Generate an array of column labels for a given count.
 */
export function generateColumnLabels(count: number): string[] {
  return Array.from({ length: count }, (_, i) => colIndexToLabel(i));
}
